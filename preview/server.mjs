import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 8080);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.ogg': 'audio/ogg',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.mpd': 'application/dash+xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { windowsHide: true });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); if (stderr.length > 12000) stderr = stderr.slice(-12000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(stderr || 'FFmpeg exit code ' + code)));
  });
}

async function convertMov(source, destination) {
  const temp = destination.replace(/\.mp4$/i, '.working.mp4');
  try { await fs.promises.unlink(temp); } catch {}
  try {
    await runFfmpeg(['-hide_banner', '-y', '-i', source, '-map', '0:v:0', '-map', '0:a?', '-c', 'copy', '-movflags', '+faststart', temp]);
  } catch (copyError) {
    try { await fs.promises.unlink(temp); } catch {}
    try {
      await runFfmpeg(['-hide_banner', '-y', '-i', source, '-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', temp]);
    } catch (encodeError) {
      try { await fs.promises.unlink(temp); } catch {}
      throw new Error('Remux nije uspio (' + copyError.message.slice(-900) + '); ni ponovno kodiranje nije uspjelo (' + encodeError.message.slice(-900) + ').');
    }
  }
  await fs.promises.rename(temp, destination);
}


async function handleUpload(req, res, requestUrl) {
  const rawName = requestUrl.searchParams.get('filename') || 'video';
  const baseName = path.basename(rawName).replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  const ext = path.extname(baseName).toLowerCase();
  const allowed = new Set(['.mp4', '.mov', '.webm', '.m4v', '.ogv', '.ogg']);
  if (!allowed.has(ext)) return sendJson(res, 415, { error: 'Podržani su MP4, MOV, WebM, M4V, OGV i OGG.' });
  const safeStem = path.basename(baseName, ext).slice(0, 100) || 'video';
  const filename = safeStem + '-' + Date.now() + ext;
  const destination = path.join(ROOT, 'videos', filename);
  const temporary = destination + '.uploading';
  const maxBytes = 2 * 1024 * 1024 * 1024;
  const declaredLength = Number(req.headers['content-length'] || 0);
  if (declaredLength > maxBytes) return sendJson(res, 413, { error: 'Datoteka je veća od dopuštenih 2 GB.' });
  let total = 0;
  const output = fs.createWriteStream(temporary, { flags: 'wx' });
  try {
    for await (const chunk of req) {
      total += chunk.length;
      if (total > maxBytes) throw new Error('Datoteka je veća od dopuštenih 2 GB.');
      if (!output.write(chunk)) await new Promise((resolve, reject) => {
        output.once('drain', resolve);
        output.once('error', reject);
      });
    }
    await new Promise((resolve, reject) => {
      output.once('error', reject);
      output.end(resolve);
    });
    if (!total) throw new Error('Odabrana datoteka je prazna.');
    await fs.promises.rename(temporary, destination);
    sendJson(res, 200, {
      ok: true,
      url: '/videos/' + encodeURIComponent(filename),
      filename,
      bytes: total
    });
  } catch (error) {
    output.destroy();
    try { await fs.promises.unlink(temporary); } catch {}
    sendJson(res, 400, { error: 'Prijenos datoteke nije uspio. ' + error.message });
  }
}

async function handleRumbleOembed(req, res, requestUrl) {
  const rawUrl = requestUrl.searchParams.get('url') || '';
  let videoUrl;
  try { videoUrl = new URL(rawUrl); } catch { return sendJson(res, 400, { error: 'Neispravna Rumble poveznica.' }); }
  const host = videoUrl.hostname.toLowerCase();
  if (videoUrl.protocol !== 'https:' || !(host === 'rumble.com' || host.endsWith('.rumble.com')) ||
      !/^\\/v[^/]+(?:-[^/]*)?\\.html$/i.test(videoUrl.pathname)) {
    return sendJson(res, 400, { error: 'Dopuštene su samo javne Rumble video poveznice.' });
  }
  try {
    const endpoint = new URL('https://rumble.com/api/Media/oembed.json');
    endpoint.searchParams.set('url', videoUrl.href);
    const response = await fetch(endpoint, { headers: { 'User-Agent': 'Mozilla/5.0 VideoPrevoditelj/1.0', 'Accept': 'application/json' } });
    if (!response.ok) throw new Error('Rumble oEmbed odgovorio je statusom ' + response.status + '.');
    const data = await response.json();
    const match = String(data.html || '').match(/<iframe\\b[^>]*\\bsrc=["']([^"']+)["']/i);
    if (!match) throw new Error('Rumble nije vratio adresu ugrađenog playera za ovaj video.');
    const embedUrl = new URL(match[1].replace(/&amp;/g, '&'));
    if (embedUrl.protocol !== 'https:' || !['rumble.com', 'www.rumble.com'].includes(embedUrl.hostname.toLowerCase()) ||
        !/^\\/embed\\//.test(embedUrl.pathname)) {
      throw new Error('Rumble je vratio neočekivanu adresu playera.');
    }
    return sendJson(res, 200, {
      ok: true,
      embedUrl: embedUrl.href,
      title: String(data.title || 'Rumble video'),
      width: Number(data.width) || 16,
      height: Number(data.height) || 9
    });
  } catch (error) {
    return sendJson(res, 502, { error: 'Ne mogu dohvatiti službeni Rumble player. ' + error.message });
  }
}

async function handleConvert(req, res) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 16000) return sendJson(res, 413, { error: 'Zahtjev je prevelik.' });
  }
  let payload;
  try { payload = JSON.parse(body || '{}'); } catch { return sendJson(res, 400, { error: 'Neispravan JSON zahtjev.' }); }

  let parsed;
  try { parsed = new URL(String(payload.url || '')); } catch { return sendJson(res, 400, { error: 'Neispravna poveznica.' }); }
  if (!['localhost', '127.0.0.1'].includes(parsed.hostname) || !/^\/videos\/[^/]+\.mov$/i.test(parsed.pathname)) {
    return sendJson(res, 400, { error: 'Za testiranje su dopuštene samo lokalne MOV datoteke iz mape preview/videos.' });
  }

  const filename = path.basename(decodeURIComponent(parsed.pathname));
  const source = path.join(ROOT, 'videos', filename);
  const outputName = filename.replace(/\.mov$/i, '.mp4');
  const destination = path.join(ROOT, 'videos', outputName);
  try {
    const sourceStat = await fs.promises.stat(source);
    if (!sourceStat.isFile()) throw new Error('Izvor nije datoteka.');
    let outputStat = null;
    try { outputStat = await fs.promises.stat(destination); } catch {}
    if (!outputStat || outputStat.mtimeMs < sourceStat.mtimeMs) {
      await convertMov(source, destination);
    }
    const finalStat = await fs.promises.stat(destination);
    sendJson(res, 200, {
      ok: true,
      url: '/videos/' + encodeURIComponent(outputName),
      filename: outputName,
      bytes: finalStat.size,
      message: 'MOV je uspješno pripremljen kao MP4.'
    });
  } catch (error) {
    sendJson(res, 500, { error: 'Pretvorba MOV → MP4 nije uspjela. Provjeri je li FFmpeg instaliran i dostupan u PATH-u. ' + error.message });
  }
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://' + HOST + ':' + PORT);
  if (req.method === 'POST' && requestUrl.pathname === '/api/upload') return handleUpload(req, res, requestUrl);
  if (req.method === 'GET' && requestUrl.pathname === '/api/rumble-oembed') return handleRumbleOembed(req, res, requestUrl);
  if (req.method === 'POST' && requestUrl.pathname === '/api/convert') return handleConvert(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD, POST' }); return res.end('Method Not Allowed');
  }

  let pathname;
  try { pathname = decodeURIComponent(requestUrl.pathname); } catch {
    res.writeHead(400); return res.end('Bad Request');
  }
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.resolve(ROOT, '.' + pathname);
  if (!filePath.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }

  let stat;
  try { stat = await fs.promises.stat(filePath); } catch {
    res.writeHead(404); return res.end('Not Found');
  }
  if (!stat.isFile()) { res.writeHead(404); return res.end('Not Found'); }

  const headers = {
    'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache'
  };
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) { res.writeHead(416); return res.end(); }
    const start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
    const end = match[2] && match[1] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || end < start) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size }); return res.end();
    }
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
    headers['Content-Length'] = end - start + 1;
    res.writeHead(206, headers);
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  headers['Content-Length'] = stat.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log('Video Prevoditelj testni poslužitelj: http://' + HOST + ':' + PORT);
  console.log('FFmpeg obrada MOV → MP4 dostupna na /api/convert');
});
