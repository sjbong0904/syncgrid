// Renders the extension's toolbar and store icons from the site emblem.
//
//   npm run extension:icons

import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const SOURCE = join("src", "app", "icon.svg");
const OUTPUT_DIR = join("extension", "icons");
const SIZES = [16, 32, 48, 128];

const svg = readFileSync(SOURCE);
mkdirSync(OUTPUT_DIR, { recursive: true });

for (const size of SIZES) {
  const file = join(OUTPUT_DIR, `icon-${size}.png`);
  await sharp(svg, { density: 72 * (size / 64) * 4 })
    .resize(size, size)
    .png()
    .toFile(file);
  console.log(file);
}
