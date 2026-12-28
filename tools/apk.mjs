// Reads an APK's file names byte for byte, the way Android does. (Many zip tools on Windows turn \ into / and hide mistakes.)
import fs from 'node:fs'; import zlib from 'node:zlib';
export function readApk(file) {
  const b = fs.readFileSync(file); let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--;
  const out = new Map(); let p = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i--;) {
    const method = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + n);
    out.set(name, () => { const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), d = b.subarray(s, s + size); return method ? zlib.inflateRawSync(d) : d; });
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
