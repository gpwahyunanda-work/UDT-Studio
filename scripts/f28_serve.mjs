// F28: peladen bukti lokal (basis data uji + sesi tertanam) dengan 3 produk nyata: Aprion 150 mg (kadar >100%), Empagliflozin 25 mg, Vastrol 20 mg. Bukan bagian rilis.
// UDT_TEST_PG (+ UDT_TEST_PG_PASSWORD) wajib menunjuk klaster uji lokal. node scripts/f28_serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTestDb } from '../tests/helpers/db.js';
import { loggedIn } from '../tests/helpers/http.js';
import { readWorkbook } from '../server/import/sheetReader.js';
import { readXlsxTabs } from '../server/import/xlsxReader.js';
import { handle } from '../server/app.js';
import { PUBLIC_PATTERNS } from './public_manifest.mjs';
import { PAGE_HEADERS } from '../server/pageHeaders.js';
import { isPagePath } from '../server/pages.js';
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..'), DATA = join(ROOT, '..', 'data'), port = Number(process.argv[2] || 8793);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
const db = await createTestDb('f28srv'), A = await loggedIn('Analis Bukti F28', 'admin', '10.28.9.9');
for (const [dir, f] of [['sheets_tambahan', 'Development of Aprion 150 mg Kapsul.xlsx'], ['sheets', 'Development of Empagliflozin 25 mg Tablet.xlsx'], ['sheets', 'Development of Vastrol 20 mg Tablet.xlsx']]) {
  const r = await A.post('/api/imports', readWorkbook({ fileName: f, tabs: await readXlsxTabs(readFileSync(join(DATA, dir, f))) }));
  console.log(f, r.status);
}
createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/') || isPagePath(url.pathname)) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const h = { ...req.headers, cookie: A.cookie, 'x-forwarded-for': A.ip };
      const o = await handle(new Request(url, { method: req.method, headers: h, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }));
      const hh = {}; o.headers.forEach((v, k) => { hh[k] = v; }); res.writeHead(o.status, hh); return res.end(Buffer.from(await o.arrayBuffer()));
    }
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, ''), full = normalize(join(ROOT, rel));
    if (!full.startsWith(ROOT + sep) || !PUBLIC_PATTERNS.some((p) => p.test(rel))) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[extname(full)] || 'application/octet-stream', ...(extname(full) === '.html' ? PAGE_HEADERS : {}) }); res.end(await readFile(full));
  } catch { res.writeHead(404); res.end('404'); }
}).listen(port, '127.0.0.1', () => console.log('f28 serve http://localhost:' + port + '/compiler'));
process.on('SIGTERM', async () => { await db.drop(); process.exit(0); });
