const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const assetsDir = path.resolve(__dirname, '../../../frontend/dist/assets');

if (!fs.existsSync(assetsDir)) {
  console.log('[compress-dist-assets] No dist/assets directory found. Skipping compression.');
  process.exit(0);
}

let totalOriginal = 0;
let totalCompressed = 0;
let count = 0;

let skippedAlreadyGzipped = 0;

function isGzipped(buf) {
  return buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

function compressFile(fullPath) {
  const content = fs.readFileSync(fullPath);
  if (isGzipped(content)) {
    skippedAlreadyGzipped++;
    return;
  }
  totalOriginal += content.length;

  const compressed = zlib.gzipSync(content, { level: 9 });
  totalCompressed += compressed.length;
  fs.writeFileSync(fullPath, compressed);
  count++;
}

for (const file of fs.readdirSync(assetsDir)) {
  const ext = path.extname(file).toLowerCase();
  if (ext !== '.js' && ext !== '.css') continue;
  const fullPath = path.join(assetsDir, file);
  if (fs.statSync(fullPath).isFile()) compressFile(fullPath);
}

const silhouettesDir = path.join(assetsDir, 'silhouettes');
if (fs.existsSync(silhouettesDir)) {
  function walkJson(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkJson(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) {
        compressFile(fullPath);
      }
    }
  }
  walkJson(silhouettesDir);
}

if (count > 0) {
  const savedPercent = Math.round((1 - totalCompressed / totalOriginal) * 100);
  console.log(
    `[compress-dist-assets] Compressed ${count} assets (JS/CSS/silhouettes JSON) with gzip (level 9): ` +
    `${Math.round(totalOriginal / 1024)} KB -> ${Math.round(totalCompressed / 1024)} KB ` +
    `(-${savedPercent}%)`
  );
} else {
  console.log('[compress-dist-assets] No JS, CSS, or silhouette JSON assets found to compress.');
}
