// F29: peladen bukti lokal. Basis data uji + sesi tertanam; mengimpor SEMUA sheet nyata (5 + 10) lalu menambah 'Avram' (produk input baru: hanya data uji, tanpa pembanding) dan 'Kosong' (0 run).
// Bukan bagian rilis. UDT_TEST_PG (+ UDT_TEST_PG_PASSWORD) wajib menunjuk klaster uji lokal. node scripts/f29_serve.mjs [port] [peran: admin|andev|formdev|pembaca]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTestDb } from '../tests/helpers/db.js';
import { loginAs } from '../tests/helpers/http.js';
import { handle } from '../server/app.js';
import { PUBLIC_PATTERNS } from './public_manifest.mjs';
import { PAGE_HEADERS } from '../server/pageHeaders.js';
import { isPagePath } from '../server/pages.js';
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..'), DATA = join(ROOT, '..', 'data'), port = Number(process.argv[2] || 8794), role = process.argv[3] || 'admin';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
const db = await createTestDb('f29srv'), A = await loginAs('Analis Bukti F29', role === 'pembaca' ? 'admin' : role, '10.29.9.9');
const ADM = role === 'admin' ? A : await loginAs('Admin Bukti F29', 'admin', '10.29.9.8');
for (const dir of ['sheets', 'sheets_tambahan']) {
  for (const f of readdirSync(join(DATA, dir)).filter((x) => x.endsWith('.xlsx'))) {
    const hd = { 'x-file-name': encodeURIComponent(f) };
    if (/Candesartan/.test(f)) Object.assign(hd, { 'x-product-name': 'Candesartan-Amlodipine', 'x-strength': '16/5 mg', 'x-dosage-form': 'Tablet' });
    const r = await ADM.call('POST', '/api/imports/xlsx', undefined, { raw: readFileSync(join(DATA, dir, f)), headers: hd });
    console.log(f, r.status, r.status >= 400 ? JSON.stringify(r.json).slice(0, 200) : '');
  }
}
const T = [5, 10, 15, 20, 30, 45, 60], prof = (b) => T.map((_, i) => Math.min(100, b + i * 9)), vs = (b) => Array.from({ length: 3 }, (_, v) => ({ no: v + 1, values: prof(b + v) }));
const av = await ADM.post('/api/products', { product_name: 'Avram', strength: '5 mg', dosage_form: 'Tablet' });
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
for (const [i, b] of [['AV-01', 30], ['AV-02', 36]].entries()) console.log('Avram run', (await ADM.post(`/api/products/${av.json.compile_id}/runs`, { push_id: uid(i + 1), medium: '4,5', batch: b[0], variant: '', test_date: '2026-12-01', timepoints: T, vessels: vs(b[1]), kind: 'uji' })).status);
console.log('Kosong', (await ADM.post('/api/products', { product_name: 'Kosong', strength: '1 mg', dosage_form: 'Tablet' })).status);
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
}).listen(port, '127.0.0.1', () => console.log('f29 serve http://localhost:' + port + '/compiler (peran ' + role + ')'));
process.on('SIGTERM', async () => { await db.drop(); process.exit(0); });
