// Gerçek ses burada çalar; popup kapansa da devam eder.
// offscreen.html bu dosyayı yükler (service worker'da ses çalamaz).
// Gerekli: stations.js (ext, API) önce yüklenmiş olmalı.
const audio = new Audio();
audio.preload = "none";
let current = null; // { id, title, stream }
let status = "idle"; // idle | loading | playing | error

// Offscreen belgesinde action API'si yoktur; rozeti service worker (background.js) günceller.
function setBadge(playing) {
  ext.runtime.sendMessage({ target: "background", type: "playback-state", playing }).catch(() => {});
}

function push() {
  setBadge(status === "playing" || status === "loading");
  ext.runtime.sendMessage({ target: "popup", type: "state", state: snapshot() }).catch(() => {});
}
const EMPTY_META = { track: "", artist: "", artwork: null };
let meta = EMPTY_META;
let metaTimer = null;
const snapshot = () => ({ station: current, status, volume: audio.volume, meta });

// Yayın akışı "Sanatçı - Şarkı" başlığını ICY meta verisiyle taşır. İlk meta bloğu okunup bağlantı kapatılır
// (birkaç KB). Site API'si bazı kanallarda (Classic, Lo-Fi...) şarkı vermediği için yedek olarak kullanılır.
async function icyTitle(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, { headers: { "Icy-MetaData": "1" }, signal: ctl.signal, cache: "no-store" });
    const n = Number(r.headers.get("icy-metaint"));
    if (!n || !r.body) return null;
    const rd = r.body.getReader();
    let buf = new Uint8Array(0);
    while (!(buf.length > n && buf.length >= n + 1 + buf[n] * 16)) {
      const { value, done } = await rd.read();
      if (done) break;
      const b = new Uint8Array(buf.length + value.length); b.set(buf); b.set(value, buf.length); buf = b;
      if (buf.length > n + 1 + 4081) break;
    }
    rd.cancel().catch(() => {});
    if (buf.length <= n) return null;
    const text = new TextDecoder().decode(buf.slice(n + 1, n + 1 + buf[n] * 16));
    const t = /StreamTitle='(.*?)';/s.exec(text)?.[1]?.trim();
    if (!t || /^radiotedu\b/i.test(t)) return null; // "RadioTEDU Live Broadcast" gibi genel başlıklar şarkı değildir
    const i = t.indexOf(" - ");
    return i > 0 ? { artist: t.slice(0, i).trim(), track: t.slice(i + 3).trim() } : { artist: "", track: t };
  } catch { return null; } finally { clearTimeout(timer); ctl.abort(); }
}

// Şarkı bilgisini popup açılmadan önce hazır tut; kapağı da önceden indir (önbelleğe girer).
async function fetchMeta(once = false) {
  clearTimeout(metaTimer);
  const id = current?.id;
  if (!id) return;
  try {
    // Site de ?player=1 ile çağırıyor; onsuz şarkı bilgisi boş geliyor.
    const d = await (await fetch(`${API}/stations/${id}/live?player=1`, { cache: "no-store" })).json();
    if (current?.id !== id) return; // bu arada kanal değişti
    meta = { track: d.track || "", artist: d.artist || "", artwork: d.track ? d.artwork_url || null : null };
    if (!meta.track) { // site API şarkı vermiyorsa yayının kendi başlığını (ICY) oku
      const icy = await icyTitle(current.stream);
      if (current?.id !== id) return;
      if (icy) meta = { ...icy, artwork: null };
    }
    if (meta.artwork) new Image().src = meta.artwork;
    push();
  } catch { /* bir sonraki turda tekrar dene */ }
  // çalarken 10 sn'de bir yenile; durdurulmuşken yalnızca popup isteyince (refresh-meta)
  if (!once && status !== "idle") metaTimer = setTimeout(() => fetchMeta(), 10000);
}

let wantPlay = false; // kullanıcı çalmak istiyor mu (durdurana kadar true)
let retries = 0;
let retryTimer = null;

// Yayın koparsa (internet kesintisi, sunucu yeniden başlaması) birkaç kez yeniden bağlan.
function scheduleRetry() {
  if (!wantPlay || !current) return;
  if (retries >= 6) { status = "error"; push(); return; }
  status = "loading";
  push();
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    if (!wantPlay) return;
    retries++;
    audio.src = current.stream;
    audio.play().catch(() => scheduleRetry());
  }, Math.min(2000 * (retries + 1), 10000));
}

audio.addEventListener("playing", () => { status = "playing"; retries = 0; push(); });
audio.addEventListener("waiting", () => { status = "loading"; push(); });
audio.addEventListener("error", scheduleRetry);
audio.addEventListener("ended", scheduleRetry); // canlı yayın "bitmez"; bittiyse koptu demektir
globalThis.addEventListener("online", () => { if (wantPlay && status !== "playing") { retries = 0; scheduleRetry(); } });

ext.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg.target !== "offscreen") return;
  switch (msg.type) {
    case "play":
      if (current?.id !== msg.station.id) meta = EMPTY_META;
      current = msg.station;
      wantPlay = true;
      retries = 0;
      clearTimeout(retryTimer);
      status = "loading";
      fetchMeta();
      audio.src = current.stream; // not: ?t= gibi parametreler bazı kanallarda (jazz, rock) hata veriyor
      audio.play().catch(() => { status = "error"; push(); });
      push();
      break;
    case "stop":
      wantPlay = false;
      clearTimeout(retryTimer);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      status = "idle";
      clearTimeout(metaTimer);
      push();
      fetchMeta(true); // durdurulmuş kanalın o an çalan şarkısı güncel kalsın
      break;
    case "volume":
      audio.volume = msg.value;
      break;
    case "refresh-meta":
      // popup açıldığında: durdurulmuş / yeni açılmış olsa da seçili kanalın şarkısını getir
      if (!current && msg.station) current = msg.station;
      fetchMeta(true);
      break;
    case "get-state":
      sendResponse(snapshot());
      break;
  }
});
