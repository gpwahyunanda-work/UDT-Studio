// F31 bukti (bukan rilis): tulis Report dengan kesimpulan very_rapid (dua baris) ke berkas, untuk dirender LibreOffice. UDT_TEST_PG wajib. node scripts/f31_report_xlsx.mjs OUTDIR
import { writeFileSync, mkdirSync } from 'node:fs';
import JSZip from 'jszip';
import { createTestDb } from '../tests/helpers/db.js';
import { adminLoggedIn } from '../tests/helpers/http.js';
import { handle } from '../server/app.js';
const out = process.argv[2] || '.'; mkdirSync(out, { recursive: true });
const db = await createTestDb('f31rep'), A = await adminLoggedIn('10.31.9.1');
const T = [5, 10, 15, 20, 30, 45, 60], vs = (b) => [1, 2, 3].map((v) => ({ no: v, values: T.map((t) => Math.min(100, b + t * 3 + v)) }));
const p = (await A.post('/api/products', { product_name: 'CepatUji', strength: '10 mg', dosage_form: 'Tablet' })).json.compile_id;
let n = 0; const uid = () => `00000000-0000-4000-e000-${String(++n).padStart(12, '0')}`;
for (const o of [{ kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vs(70) }, { kind: 'uji', batch: 'U-1', vessels: vs(72) }]) { const r = await A.post(`/api/products/${p}/runs`, { push_id: uid(), medium: '4,5', variant: '', test_date: '2026-12-01', timepoints: T, ...o }); if (r.status !== 201) throw new Error(JSON.stringify(r.json)); }
const res = await handle(new Request(`https://udt.test/api/products/${p}/export?format=calcreport`, { headers: { cookie: A.cookie, 'x-forwarded-for': A.ip } }));
const z = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
for (const nm of Object.keys(z.files)) if (/Report\.xlsx$/.test(nm)) { writeFileSync(out + '/report_very_rapid.xlsx', await z.file(nm).async('nodebuffer')); console.log('ditulis', nm); }
await db.drop();
