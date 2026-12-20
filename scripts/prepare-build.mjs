import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execSync } from 'child_process';

const resDir = path.resolve('build-resources');
const binDir = path.join(resDir, 'bin');
fs.mkdirSync(binDir, { recursive: true });

// CRC32 + PNG Chunk helpers
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function roundedBoxDist(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const dx = Math.max(0, Math.abs(px - cx) - hw);
  const dy = Math.max(0, Math.abs(py - cy) - hh);
  return Math.hypot(dx, dy) - r;
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax, v0y = cy - ay;
  const v1x = bx - ax, v1y = by - ay;
  const v2x = px - ax, v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

// Rasterize Favicon C (Timeline Playhead Monogram) on a 64x64 coordinate grid with 4x4 supersampling
function sampleFaviconC(u, v) {
  // Base rounded tile: x=4..60, y=4..60, r=12
  const bgDist = roundedBoxDist(u, v, 4, 4, 56, 56, 12);
  if (bgDist > 0) return [0, 0, 0, 0];

  // Subtle 1.5px structural border
  let r = 23, g = 25, b = 28; // #17191C
  if (bgDist > -1.5) {
    r = 47; g = 51; b = 60; // #2F333C
  }

  // Top clips
  if (roundedBoxDist(u, v, 11, 18, 18, 11, 2) <= 0) {
    r = 228; g = 228; b = 231; // #E4E4E7
  } else if (roundedBoxDist(u, v, 33, 18, 20, 11, 2) <= 0) {
    r = 156; g = 163; b = 175; // #9CA3AF
  }

  // Bottom clips
  if (roundedBoxDist(u, v, 15, 35, 25, 11, 2) <= 0) {
    r = 212; g = 163; b = 115; // #D4A373
  } else if (roundedBoxDist(u, v, 44, 35, 9, 11, 2) <= 0) {
    r = 82; g = 82; b = 91; // #52525B
  }

  // Playhead needle + triangle cap (#EF4444)
  if (
    roundedBoxDist(u, v, 30.5, 16, 3, 37, 1.5) <= 0 ||
    pointInTriangle(u, v, 27, 11, 37, 11, 32, 18)
  ) {
    r = 239; g = 68; b = 68;
  }

  return [r, g, b, 255];
}

function createFaviconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const ss = 4; // 4x4 supersampling for clean anti-aliased edges at every icon scale

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 64;
          const v = ((y + (sy + 0.5) / ss) / size) * 64;
          const [cr, cg, cb, ca] = sampleFaviconC(u, v);
          sr += cr * (ca / 255);
          sg += cg * (ca / 255);
          sb += cb * (ca / 255);
          sa += ca;
        }
      }
      const totalA = sa / (ss * ss);
      const px = rowOff + 1 + x * 4;
      if (totalA > 0) {
        const inv = 255 / sa;
        raw[px] = Math.round(sr * inv);
        raw[px + 1] = Math.round(sg * inv);
        raw[px + 2] = Math.round(sb * inv);
        raw[px + 3] = Math.round(totalA);
      } else {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// The app icon is drawn by hand (build-resources/icon-source.png) and its icon.png, icon.ico and icon.icns are
// committed next to it. Only without that source is the old geometric "Favicon C" icon generated here.
if (fs.existsSync(path.join(resDir, 'icon-source.png'))) {
  console.log('Using the committed app icon (icon-source.png → icon.png, icon.ico, icon.icns)');
} else {
  // 1. Write 512x512 icon.png
  const png512 = createFaviconPng(512);
  fs.writeFileSync(path.join(resDir, 'icon.png'), png512);

  // 2. Write multi-size Windows icon.ico (16, 32, 48, 256)
  const icoSizes = [16, 32, 48, 256];
  const icoPngs = icoSizes.map((s) => createFaviconPng(s));
  const icoHeader = Buffer.alloc(6);
  icoHeader.writeUInt16LE(0, 0);
  icoHeader.writeUInt16LE(1, 2);
  icoHeader.writeUInt16LE(icoSizes.length, 4);

  let offset = 6 + icoSizes.length * 16;
  const entries = icoSizes.map((s, idx) => {
    const buf = icoPngs[idx];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s;
    entry[1] = s >= 256 ? 0 : s;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buf.length;
    return entry;
  });
  fs.writeFileSync(path.join(resDir, 'icon.ico'), Buffer.concat([icoHeader, ...entries, ...icoPngs]));

  // 3. Write Apple icon.icns (ic07=128px, ic08=256px, ic09=512px PNG chunks)
  const icnsEntries = [
    ['ic07', createFaviconPng(128)],
    ['ic08', createFaviconPng(256)],
    ['ic09', png512],
  ].map(([tag, data]) => {
    const h = Buffer.alloc(8);
    h.write(tag, 0, 4, 'ascii');
    h.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([h, data]);
  });
  const icnsBody = Buffer.concat(icnsEntries);
  const icnsHead = Buffer.alloc(8);
  icnsHead.write('icns', 0, 4, 'ascii');
  icnsHead.writeUInt32BE(icnsBody.length + 8, 4);
  fs.writeFileSync(path.join(resDir, 'icon.icns'), Buffer.concat([icnsHead, icnsBody]));

  console.log('Generated Favicon C assets: icon.png (512), multi-size icon.ico, and Apple icon.icns');
}

const isWin = process.platform === 'win32';
const osBinDir = path.join(binDir, isWin ? 'win' : 'mac');
fs.mkdirSync(osBinDir, { recursive: true });
const tools = isWin ? ['ffmpeg.exe', 'ffprobe.exe'] : ['ffmpeg', 'ffprobe'];

function findTool(name) {
  try {
    const cmd = isWin ? `where ${name}` : `which ${name}`;
    const out = execSync(cmd, { encoding: 'utf8' }).trim();
    const first = out.split(/\r?\n/)[0]?.trim();
    if (first && fs.existsSync(first)) return first;
  } catch {
    // ignore
  }
  return null;
}

for (const tool of tools) {
  const dest = path.join(osBinDir, tool);
  const legacy = path.join(binDir, tool);
  if (fs.existsSync(dest)) {
    console.log(`${tool} already staged in build-resources/bin/${isWin ? 'win' : 'mac'}`);
    continue;
  }
  if (fs.existsSync(legacy)) {
    fs.renameSync(legacy, dest);
    console.log(`Moved ${legacy} -> ${dest}`);
    continue;
  }
  const src = findTool(tool.replace('.exe', ''));
  if (src) {
    fs.copyFileSync(src, dest);
    if (!isWin) fs.chmodSync(dest, 0o755);
    console.log(`Copied ${src} -> ${dest}`);
  } else {
    console.warn(`Warning: Could not locate ${tool} on PATH`);
  }
}
