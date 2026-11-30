// After `next build`: writes resized WebP copies of every photo in site/out to
// site/out/_img/<width>/<path>.webp (picked by src/lib/image-loader.ts).
// Copies made by an earlier build are reused when the photo didn't change.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "site");
const sharp = createRequire(path.join(SITE, "package.json"))("sharp");
const OUT = path.join(SITE, "out");
const CACHE = path.join(SITE, ".image-cache");
const WIDTHS = [96, 256, 384, 640, 828, 1080, 1600, 2048];
const SKIP = /^(_img|_next|models|vendor)\//;

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = path.join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const images = walk(OUT).map((p) => path.relative(OUT, p).split(path.sep).join("/")).filter((r) => /\.(webp|png|jpe?g|avif)$/i.test(r) && !SKIP.test(r));

let made = 0, reused = 0;
for (const rel of images) {
  const src = readFileSync(path.join(OUT, rel));
  const key = createHash("sha1").update(src).digest("hex");
  let meta;
  try { meta = await sharp(src).metadata(); } catch { console.warn("not an image:", rel); continue; }
  for (const w of WIDTHS) {
    const name = rel.replace(/\.[a-z]+$/i, ".webp");
    const dest = path.join(OUT, "_img", String(w), name);
    const cached = path.join(CACHE, `${key}-${w}.webp`);
    mkdirSync(path.dirname(dest), { recursive: true });
    if (existsSync(cached)) { copyFileSync(cached, dest); reused++; continue; }
    const buf = await sharp(src).rotate().resize({ width: Math.min(w, meta.width ?? w), withoutEnlargement: true }).webp({ quality: w <= 384 ? 78 : 82, effort: 4 }).toBuffer();
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(cached, buf);
    writeFileSync(dest, buf);
    made++;
  }
}
console.log(`Images: ${images.length} photos, ${made} sizes made, ${reused} reused.`);
