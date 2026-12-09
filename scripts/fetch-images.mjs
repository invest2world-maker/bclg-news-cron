// Скачивает тематические картинки с Unsplash (доступен на GitHub-раннере, не из РФ)
// и сохраняет в ./public/market-*.webp. Затем admin заменяет imageUrl на эти файлы.
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const IMAGES = {
  "market-factory-web.webp": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=800&q=60",
  "market-factory-2.webp": "https://images.unsplash.com/photo-1565043666747-69f6646db940?auto=format&fit=crop&w=800&q=60",
  "market-office.webp": "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=800&q=60",
  "market-logistics.webp": "https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?auto=format&fit=crop&w=800&q=60",
  "market-warehouse.webp": "https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=800&q=60",
};

mkdirSync(path.join(ROOT, "public"), { recursive: true });
let ok = 0;
for (const [name, url] of Object.entries(IMAGES)) {
  try {
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok) { console.log("fail", name, res.status); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(path.join(ROOT, "public", name), buf);
    console.log("ok", name, buf.length);
    ok++;
  } catch (e) { console.log("err", name, e.message); }
}
console.log("downloaded:", ok);