// Chrome paketini üretir (bağımlılık yok):  node build.mjs
// Çıktı: dist/chrome/ ve dist/radiotedu-chrome-v<sürüm>.zip  (Chrome Web Store'a bu zip yüklenir)
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const version = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")).version;
const name = "chrome";

// pakete girecek dosyalar
const INCLUDE = ["manifest.json", "background.js", "offscreen.html", "popup.html", "popup.css", "popup.js", "theme-init.js", "stations.js", "i18n.js", "player.js", "README.md", "assets", "icons"];

const walk = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((n) => walk(path.join(p, n))) : [p]);

// --- minimal zip yazıcı (deflate, '/' ayraçlı yollar: AMO ve Chrome Web Store bunu ister) ---
function zip(files) { // files: [{ name, data }]
  const chunks = [], central = [];
  let offset = 0;
  const date = new Date(), dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, "utf8"), comp = zlib.deflateRawSync(data, { level: 9 }), crc = zlib.crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt16LE(dosTime, 10); h.writeUInt16LE(dosDate, 12); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nameBuf.length, 26);
    chunks.push(h, nameBuf, comp);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt16LE(dosTime, 12); c.writeUInt16LE(dosDate, 14); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nameBuf);
    offset += h.length + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cd, end]);
}

fs.rmSync(dist, { recursive: true, force: true });
const out = path.join(dist, name);
const files = [];
for (const item of INCLUDE) for (const f of walk(path.join(root, item))) files.push({ name: path.relative(root, f).split(path.sep).join("/"), src: f });
for (const f of files) {
  const dest = path.join(out, f.name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(f.src, dest);
}
const zipPath = path.join(dist, `radiotedu-${name}-v${version}.zip`);
fs.writeFileSync(zipPath, zip(files.map((f) => ({ name: f.name, data: fs.readFileSync(f.src) }))));
console.log(`${name}: ${files.length} dosya -> ${path.relative(root, zipPath)} (${Math.round(fs.statSync(zipPath).size / 1024)} KB)`);
