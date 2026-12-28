// Puts the web app into ios/www for Xcode. Usage: npm run ios
// The recordings are Opus in an Ogg box, which older iPhones cannot open. The same sound goes into Apple's own box (CAF), bit for bit.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const out = 'ios/www';

export function caf(ogg) {
  const packets = []; let held = [], end = 0n;
  for (let p = 0; p < ogg.length;) {                                       // every Ogg page: a header, a list of piece sizes, the pieces
    if (ogg.toString('latin1', p, p + 4) !== 'OggS') throw new Error('not Ogg');
    const n = ogg[p + 26], at = ogg.readBigInt64LE(p + 6); if (at > 0n) end = at; let q = p + 27 + n;
    for (let i = 0; i < n; i++) { const size = ogg[p + 27 + i]; held.push(ogg.subarray(q, q + size)); q += size; if (size < 255) { packets.push(Buffer.concat(held)); held = []; } }
    p = q;
  }
  const head = packets.shift(); packets.shift(); if (head.toString('latin1', 0, 8) !== 'OpusHead') throw new Error('not Opus');
  const channels = head[9], skip = head.readUInt16LE(10), frame = 960;     // 20 ms at 48000 a second
  const ms = (b) => { const c = b[0] >> 3; return c < 12 ? [10, 20, 40, 60][c & 3] : c < 16 ? [10, 20][c & 1] : [2.5, 5, 10, 20][c & 3]; };
  if (packets.some((b) => ms(b) !== 20 || b[0] & 3)) throw new Error('a piece that is not one frame of 20 ms');
  const chunk = (type, ...parts) => { const b = Buffer.concat(parts), h = Buffer.alloc(12); h.write(type, 'latin1'); h.writeBigInt64BE(BigInt(b.length), 4); return Buffer.concat([h, b]); };
  const desc = Buffer.alloc(32); desc.writeDoubleBE(48000, 0); desc.write('opus', 8, 'latin1'); desc.writeUInt32BE(frame, 20); desc.writeUInt32BE(channels, 24);
  const total = packets.length * frame, valid = Math.min(total - skip, Number(end) - skip), pakt = Buffer.alloc(24);
  pakt.writeBigInt64BE(BigInt(packets.length), 0); pakt.writeBigInt64BE(BigInt(valid), 8); pakt.writeInt32BE(skip, 16); pakt.writeInt32BE(total - skip - valid, 20);
  const sizes = Buffer.from(packets.flatMap((b) => (b.length < 128 ? [b.length] : [128 | b.length >> 7, b.length & 127])));
  return Buffer.concat([Buffer.from([0x63, 0x61, 0x66, 0x66, 0, 1, 0, 0]), chunk('desc', desc), chunk('pakt', pakt, sizes), chunk('data', Buffer.alloc(4), ...packets)]);
}

if (process.argv[1] && path.basename(process.argv[1]) === 'ios.mjs') {
  for (const f of fs.readdirSync('www/js').filter((x) => x.endsWith('.js'))) execFileSync(process.execPath, ['--check', `www/js/${f}`], { stdio: 'inherit' });     // one slip here and the app shows nothing
  fs.rmSync(out, { recursive: true, force: true }); let n = 0;
  for (const f of fs.readdirSync('www', { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue; const from = path.join(f.parentPath, f.name), to = path.join(out, path.relative('www', from)); fs.mkdirSync(path.dirname(to), { recursive: true });
    if (f.name.endsWith('.ogg')) { fs.writeFileSync(to.replace(/ogg$/, 'caf'), caf(fs.readFileSync(from))); n++; } else fs.copyFileSync(from, to);
  }
  fs.copyFileSync('docs/research/meditation-research.md', `${out}/research.md`); console.log(`${out} is ready, with ${n} recordings`);
}
