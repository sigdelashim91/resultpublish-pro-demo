// npm start: serves the built website and the backend together.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { api, closeDb, FILES, MIN_PASSWORD, resetLogin, setPassword, setupNotice } from './api.mjs';

if (process.argv[2] === '--password') {
  const text = (process.argv[3] || '').trim();
  if (text.length < MIN_PASSWORD) console.log(`Use at least ${MIN_PASSWORD} characters: node server.mjs --password <new password>`);
  else console.log(setPassword(text) ? 'Admin password changed.' : 'There is no admin login yet. Start the site and open /admin to make one.');
  await closeDb(); process.exit();
}
if (process.argv[2] === '--reset-login') {
  resetLogin(); console.log('Admin login removed. Schools and results are kept. Start the site and open /admin to make a new login.');
  await closeDb(); process.exit();
}
const dist = path.join(import.meta.dirname, 'dist'), port = Number(process.env.PORT || 3000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.xlsx': 'application/octet-stream' };

const packed = new Map(); // compressed once per file version
const pack = (file) => { const key = file + fs.statSync(file).mtimeMs; if (!packed.has(key)) packed.set(key, gzipSync(fs.readFileSync(file))); return packed.get(key); };

const server = http.createServer((req, res) => api(req, res, () => {
  let name; try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.statusCode = 400; return res.end(); }
  let file = path.join(dist, name);
  if (name.startsWith('/assets/') && !fs.existsSync(file)) { res.statusCode = 404; return res.end(); } // the first page under this address would be kept for a year
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(dist, 'index.html');
  if (!fs.existsSync(file)) { res.statusCode = 503; return res.end('Run "npm run build" first.'); }
  const small = /\.(html|js|css|svg)$/.test(file) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', Vary: 'Accept-Encoding', ...(small && { 'Content-Encoding': 'gzip' }), 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN',
    'Cache-Control': name.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  if (small) return res.end(pack(file));
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}));
server.requestTimeout = 15 * 60e3; // long enough for a big Excel file on a slow line
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Close the other copy first.` : e.message); process.exit(1); });
const localOnly = process.env.LOCAL_ONLY === '1';
server.listen(port, localOnly ? '127.0.0.1' : undefined, () => {
  if (localOnly) {
    console.log(`Website: http://127.0.0.1:${port}\nAdmin: http://127.0.0.1:${port}/admin\n${setupNotice()}`);
    return;
  }
  const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${port}`);
  console.log(`\nWebsite: http://localhost:${port}\nAdmin:   http://localhost:${port}/admin\nPhones on the same Wi-Fi: ${ips.join('  or  ')}\nSchool files: ${FILES}\n${setupNotice()}`);
});
