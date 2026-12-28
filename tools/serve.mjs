// Small static server for trying the app in a browser.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.md': 'text/plain; charset=utf-8' };
http.createServer((q, s) => {
  const p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  const f = p.endsWith(path.sep) ? path.join(p, 'index.html') : p;
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
}).listen(5188, '127.0.0.1');
