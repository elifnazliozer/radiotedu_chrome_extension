// Service worker: offscreen belgesini yönetir ve rozeti günceller.
const OFFSCREEN = "offscreen.html";

async function ensureOffscreen(fresh) {
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length) {
    if (!fresh) return;
    // Chrome sessiz belgeyi ~30 sn sonra kapatır. Durmuş bir belgede çalmaya başlarken süre dolmak üzere
    // olabilir (yayın bağlanırken belge kapanır), o yüzden yenisi açılır.
    await chrome.offscreen.closeDocument().catch(() => {});
  }
  await chrome.offscreen.createDocument({
    url: OFFSCREEN,
    reasons: ["AUDIO_PLAYBACK"],
    justification: "RadioTEDU canlı yayınını arka planda çalmak için."
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target === "background") {
    if (msg.type === "ensure-offscreen") {
      ensureOffscreen(msg.fresh).then(() => sendResponse({ ok: true }));
      return true; // async cevap
    }
    if (msg.type === "playback-state") {
      chrome.action.setBadgeBackgroundColor({ color: "#e11d48" });
      chrome.action.setBadgeText({ text: msg.playing ? "ON" : "" });
    }
  }
});
