(() => {
  const form = document.getElementById("url-form");
  const input = document.getElementById("video-url");
  const player = document.getElementById("player");
  const status = document.getElementById("status");

  const showMessage = (message) => {
    player.replaceChildren();
    const box = document.createElement("div");
    box.className = "empty-state";
    const strong = document.createElement("strong");
    strong.textContent = message;
    box.append(strong);
    player.append(box);
  };

  function youtubeId(url) {
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || null;
    if (!["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) return null;
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const parts = url.pathname.split("/").filter(Boolean);
    return ["embed", "shorts", "live"].includes(parts[0]) ? parts[1] || null : null;
  }

  function openYouTube(id) {
    const frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id);
    frame.title = "YouTube video player";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    player.replaceChildren(frame);
    status.textContent = "Prepoznat servis: YouTube · reprodukcija putem službenog YouTube embed playera.";
  }

  function telegramPost(url) {
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (!["t.me", "telegram.me"].includes(host)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "s") parts.shift();
    if (parts.length < 2 || !/^\d+$/.test(parts[1])) return null;
    return parts[0] + "/" + parts[1];
  }

  function openTelegram(post) {
    player.replaceChildren();
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "width:100%;height:100%;min-height:220px;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:12px;background:#0b1423";
    const blockquote = document.createElement("blockquote");
    blockquote.className = "telegram-post";
    blockquote.setAttribute("data-telegram-post", post);
    blockquote.setAttribute("data-width", "100%");
    blockquote.setAttribute("data-dark", "1");
    wrapper.append(blockquote);
    player.append(wrapper);
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-post", post);
    script.setAttribute("data-width", "100%");
    script.setAttribute("data-dark", "1");
    wrapper.append(script);
    status.textContent = "Prepoznat servis: Telegram · učitava se ugrađena javna objava. Privatni kanali i sadržaj s ograničenim pristupom nisu podržani.";
  }

  function openDirectVideo(url) {
    if (!/\.(mp4|webm|ogv|ogg)(?:$|\?)/i.test(url.pathname + url.search)) return false;
    const video = document.createElement("video");
    video.src = url.href;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    player.replaceChildren(video);
    status.textContent = "Prepoznata je izravna video datoteka.";
    return true;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let url;
    try { url = new URL(input.value.trim()); }
    catch { showMessage("Poveznica nije valjana."); status.textContent = "Unesite potpunu HTTPS ili HTTP poveznicu."; return; }
    if (!["http:", "https:"].includes(url.protocol)) { showMessage("Ovaj protokol nije podržan."); return; }

    const id = youtubeId(url);
    if (id && /^[\w-]{11}$/.test(id)) return openYouTube(id);

    const post = telegramPost(url);
    if (post) return openTelegram(post);

    if (openDirectVideo(url)) return;

    if (url.hostname.endsWith("d.tube") || url.hostname.endsWith("dtube.video")) {
      showMessage("DTube poveznica je prepoznata, ali novi playback format još provjeravamo.");
      status.textContent = "DTube adapter nije aktiviran: nećemo prikazati lažni player dok ne potvrdimo stvarni izvor reprodukcije za /watch/ videozapise.";
      return;
    }

    showMessage("Ovaj servis još nije uključen.");
    status.textContent = "Prepoznajemo YouTube, javne Telegram objave i izravne MP4/WebM datoteke. Ostale servise dodavat ćemo kroz zasebne adaptere.";
  });
})();