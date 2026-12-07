// Turns the screenshots in hero-src/ into the blurred frames the landing
// preview shows. Originals stay out of git (hero-src/ is ignored): only the
// blurred, downsized copies in public/hero/ are published.
//
//   npm run hero:blur              default blur
//   npm run hero:blur -- --blur 10 stronger blur (sharp sigma)

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, parse } from "node:path";
import sharp from "sharp";

const SOURCE_DIR = "hero-src";
const OUTPUT_DIR = join("public", "hero");
const MANIFEST = join("src", "components", "hero-images.json");
const TILE_NAMES = ["match", "watch-along", "other-angle", "stats"];
const EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const WIDTH = 640;
const HEIGHT = 360;
const DEFAULT_BLUR = 8;
const QUALITY = 70;

function blurSigma() {
  const index = process.argv.indexOf("--blur");
  if (index === -1) return DEFAULT_BLUR;
  const value = Number(process.argv[index + 1]);
  if (!Number.isFinite(value) || value < 0.3 || value > 100) {
    throw new Error(`--blur needs a number from 0.3 to 100, got ${process.argv[index + 1]}`);
  }
  return value;
}

function findSource(name) {
  if (!existsSync(SOURCE_DIR)) return null;
  const file = readdirSync(SOURCE_DIR).find((entry) => {
    const { name: base, ext } = parse(entry);
    return base === name && EXTENSIONS.has(ext.toLowerCase());
  });
  return file ? join(SOURCE_DIR, file) : null;
}

const sigma = blurSigma();
mkdirSync(OUTPUT_DIR, { recursive: true });
const written = [];
for (const name of TILE_NAMES) {
  const source = findSource(name);
  if (!source) {
    console.log(`skip  ${name}: no ${SOURCE_DIR}/${name}.(png|jpg|webp)`);
    continue;
  }
  const output = join(OUTPUT_DIR, `${name}.webp`);
  try {
    await sharp(source)
      .resize(WIDTH, HEIGHT, { fit: "cover" })
      .blur(sigma)
      .webp({ quality: QUALITY })
      .toFile(output);
  } catch (error) {
    throw new Error(`could not convert ${source}`, { cause: error });
  }
  written.push(name);
  console.log(`done  ${source} -> ${output}`);
}

// Tiles listed here show their photo; the others keep the drawn scene.
writeFileSync(MANIFEST, `${JSON.stringify(written, null, 2)}\n`);
console.log(`${written.length}/${TILE_NAMES.length} tiles use photos (blur ${sigma})`);
