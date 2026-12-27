const DIRECT_TYPES = {
  mp4: { mime: 'video/mp4', label: 'MP4' },
  m4v: { mime: 'video/mp4', label: 'M4V' },
  mov: { mime: 'video/quicktime', label: 'MOV' },
  webm: { mime: 'video/webm', label: 'WebM' },
  ogv: { mime: 'video/ogg', label: 'Ogg video' },
  ogg: { mime: 'video/ogg', label: 'Ogg video' },
};

const HOSTS = [
  { test: h => /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(h), name: 'YouTube', mode: 'platform' },
  { test: h => /(^|\.)vimeo\.com$/.test(h), name: 'Vimeo', mode: 'platform' },
  { test: h => /(^|\\.)facebook\\.com$/.test(h) || h === 'fb.watch', name: 'Facebook', mode: 'platform' },
  { test: h => h === 't.me' || h === 'telegram.me', name: 'Telegram', mode: 'platform' },
  { test: h => h === 'd.tube' || h === 'play.d.tube', name: 'DTube', mode: 'platform' },
  { test: h => h === 'rumble.com', name: 'Rumble', mode: 'platform' },
];

export function classifyMediaUrl(value) {
  let url;
  try {
    url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
  } catch {
    return { platform: 'Nepoznata poveznica', kind: 'invalid', message: 'Poveznica nije valjana HTTP/HTTPS adresa.' };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const provider = HOSTS.find(item => item.test(host));
  if (provider) {
    return {
      platform: provider.name,
      kind: 'platform',
      message: 'Platforma upravlja vlastitim playerom. Zbog sigurnosnih ograničenja preglednik ne dopušta da unaprijed pregledamo video unutar tuđeg iframea.',
    };
  }

  const extension = url.pathname.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (['m3u8', 'mpd'].includes(extension)) {
    return {
      platform: 'Izravni streaming',
      kind: extension === 'm3u8' ? 'hls' : 'dash',
      message: extension === 'm3u8'
        ? 'Pronađen je HLS streaming. Reprodukcija ovisi o podršci preglednika ili HLS adapteru.'
        : 'Pronađen je MPEG-DASH streaming. Reprodukcija ovisi o DASH adapteru.',
    };
  }
  if (extension && DIRECT_TYPES[extension]) {
    return {
      platform: 'Izravna video-datoteka',
      kind: 'direct',
      extension,
      mime: DIRECT_TYPES[extension].mime,
      format: DIRECT_TYPES[extension].label,
    };
  }
  return {
    platform: 'Vanjska poveznica',
    kind: 'unknown',
    message: 'Nije prepoznata izravna video-datoteka. Player će pokušati pronaći podržani način reprodukcije.',
  };
}

export function inspectDirectMedia(value, timeoutMs = 12000) {
  const source = classifyMediaUrl(value);
  if (source.kind !== 'direct') return Promise.resolve(source);

  return new Promise(resolve => {
    const video = document.createElement('video');
    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve({ ...source, ...result });
    };
    const timer = setTimeout(() => finish({
      check: 'timeout',
      message: 'Provjera je istekla. Izvor nije dovoljno brzo vratio metapodatke; player će ipak pokušati reprodukciju.',
    }), timeoutMs);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.addEventListener('loadedmetadata', () => {
      finish({
        check: 'ok',
        duration: Number.isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        message: 'Preglednik je pročitao metapodatke video-datoteke. To je dobar znak kompatibilnosti; premotavanje se potvrđuje zasebnim testom reprodukcije.',
      });
    }, { once: true });
    video.addEventListener('error', () => finish({
      check: 'error',
      message: 'Preglednik nije uspio pročitati metapodatke. Mogući uzroci su nepodržan kodek/spremnik, nedostupan izvor ili ograničenje poslužitelja. Player će ipak pokušati reprodukciju.',
    }), { once: true });
    video.src = value;
    video.load();
  });
}

export function formatMediaCheck(result) {
  if (result.kind === 'direct' && result.check === 'ok') {
    const dimensions = result.width && result.height ? `${result.width}×${result.height}` : 'dimenzije nisu dostupne';
    const duration = result.duration ? `${Math.floor(result.duration / 60)}:${String(Math.floor(result.duration % 60)).padStart(2, '0')}` : 'trajanje nije dostupno';
    return `Provjera: ${result.format} · ${dimensions} · ${duration}. ${result.message}`;
  }
  return `Provjera: ${result.platform}. ${result.message || 'Player će pokušati reprodukciju.'}`;
}
