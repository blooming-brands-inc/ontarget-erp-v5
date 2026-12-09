/**
 * Generates the OnTarget ERP brand assets in /public/brand from the flat
 * two-colour logo artwork (navy + emerald on pure white).
 *
 * Usage:
 *   node scripts/generate-brand-assets.mjs [path-to-source-image]
 *
 * The source is expected to be flat brand art on a white background. The
 * script keys out the white, keeps the original brand navy and emerald for the
 * light lockup, and produces a dark-theme lockup where the navy is remapped to
 * a light neutral and the emerald is lifted so both stay legible on the dark
 * surface used by the marketing theme.
 */
import path from "node:path";
import { mkdir, stat } from "node:fs/promises";
import sharp from "sharp";

const DEFAULT_SOURCE = path.resolve(
  process.cwd(),
  "../../.cloud-attachments/74ed96c568590f1737868e419b0acbeb762f4cb1b6bbfd766f73a1b4f42c92be.webp"
);

const OUT_DIR = path.resolve(process.cwd(), "public/brand");

/* Target colours for the dark-theme lockup. */
const DARK_NAVY = [230, 234, 239]; // #E6EAEF
const DARK_EMERALD = [63, 221, 155]; // #3FDD9B

const source = path.resolve(process.argv[2] ?? DEFAULT_SOURCE);

function clamp(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/**
 * Reads the artwork, replaces the white background with alpha, and returns a
 * tight RGBA buffer plus its content bounds. Pixels that are almost fully
 * covered keep their exact brand colour so flat fills stay crisp; edge pixels
 * are un-premultiplied against white so antialiasing survives.
 */
async function loadKeyedArtwork(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const out = Buffer.alloc(width * height * 4);

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  const columnInk = new Uint32Array(width);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const coverage = 1 - Math.min(r, g, b) / 255;
      const alpha = coverage <= 0.02 ? 0 : coverage;

      let cr = 255;
      let cg = 255;
      let cb = 255;

      if (alpha > 0) {
        if (alpha >= 0.85) {
          cr = r;
          cg = g;
          cb = b;
        } else {
          cr = clamp((r - (1 - alpha) * 255) / alpha);
          cg = clamp((g - (1 - alpha) * 255) / alpha);
          cb = clamp((b - (1 - alpha) * 255) / alpha);
        }
      }

      out[i] = cr;
      out[i + 1] = cg;
      out[i + 2] = cb;
      out[i + 3] = Math.round(alpha * 255);

      if (alpha > 0.04) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        columnInk[x] += 1;
      }
    }
  }

  return { data: out, width, height, bounds: { minX, maxX, minY, maxY }, columnInk };
}

/** Finds the widest fully-empty column band inside the content bounds. */
function findSeparator(columnInk, { minX, maxX }) {
  let best = null;
  let runStart = -1;

  for (let x = minX; x <= maxX; x++) {
    if (columnInk[x] === 0) {
      if (runStart === -1) runStart = x;
    } else if (runStart !== -1) {
      const width = x - runStart;
      if (width >= 8 && (!best || width > best.width)) {
        best = { start: runStart, end: x - 1, width };
      }
      runStart = -1;
    }
  }

  return best;
}

/** Crops a sub-rectangle out of the keyed RGBA buffer. */
function crop({ data, width }, left, top, cropWidth, cropHeight) {
  const out = Buffer.alloc(cropWidth * cropHeight * 4);
  for (let y = 0; y < cropHeight; y++) {
    const from = ((top + y) * width + left) * 4;
    data.copy(out, y * cropWidth * 4, from, from + cropWidth * 4);
  }
  return out;
}

/** Remaps brand navy to a light neutral and lifts the emerald for dark surfaces. */
function recolourForDark(buffer) {
  const out = Buffer.from(buffer);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];

    const isNavy = b >= r + 10 && b >= g + 6 && Math.max(r, g, b) < 120;
    const isEmerald = g >= r + 40 && g > b;

    if (isNavy) {
      out[i] = DARK_NAVY[0];
      out[i + 1] = DARK_NAVY[1];
      out[i + 2] = DARK_NAVY[2];
    } else if (isEmerald) {
      out[i] = DARK_EMERALD[0];
      out[i + 1] = DARK_EMERALD[1];
      out[i + 2] = DARK_EMERALD[2];
    }
  }
  return out;
}

async function writePng(name, buffer, width, height, targetHeight) {
  const file = path.join(OUT_DIR, name);
  await sharp(buffer, { raw: { width, height, channels: 4 } })
    .resize({ height: targetHeight, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(file);
  const { size } = await stat(file);
  console.log(`  ${name}  ${Math.round(size / 1024)} KB`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`source: ${source}`);

  const art = await loadKeyedArtwork(source);
  const { minX, maxX, minY, maxY } = art.bounds;
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;

  const separator = findSeparator(art.columnInk, art.bounds);
  if (!separator) throw new Error("Could not find the gap between mark and wordmark");

  const lockup = crop(art, minX, minY, width, height);
  const markWidth = separator.start - minX;
  const mark = crop(art, minX, minY, markWidth, height);

  console.log("assets:");
  await writePng("ontarget-logo-light.png", lockup, width, height, 240);
  await writePng("ontarget-logo-dark.png", recolourForDark(lockup), width, height, 240);
  await writePng("ontarget-mark-light.png", mark, markWidth, height, 512);
  await writePng("ontarget-mark-dark.png", recolourForDark(mark), markWidth, height, 512);
  await writePng("ontarget-mark.png", mark, markWidth, height, 256);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
