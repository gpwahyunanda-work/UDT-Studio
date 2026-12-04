// F32: buat ekspor Summary + Calculation/Report (3 produk: Zemyc, Empagliflozin 25 mg, Vastrol) dari klaster uji lokal ke folder OUT (untuk diperiksa di Excel asli lewat COM).
// Pakai: UDT_TEST_PG... (lihat scripts/f31_testall.sh) node scripts/f32_gen_exports.mjs OUT
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { createTestDb } from '../tests/helpers/db.js';
import { loginAs } from '../tests/helpers/http.js';
import { loadWorkbook } from '../tests/helpers/fixtures.js';
import { readWorkbook } from '../server/import/sheetReader.js';
import { handle } from '../server/app.js';
const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true });
const db = await createTestDb('f32gen'); const A = await loginAs('Admin F32', 'admin', '10.32.9.1');
try {
  const sets = [['Zemyc150', 'Development of Zemyc 150 mg Kapsul.xlsx', /Zemyc/, 'Zemyc'], ['Empagliflozin25', 'Development of Empagliflozin 25 mg Tablet.xlsx', /Empagliflozin 25/, 'Empagliflozin25'], ['Vastrol20', 'Development of Vastrol 20 mg Tablet.xlsx', /Vastrol/, 'Vastrol']];
  for (const [pre, file, re, tag] of sets) {
    const P = pre === 'Empagliflozin25' ? 'UDT_' : '', tabs = [`${P}pH_1_2`, `${P}pH_4_5`, `${P}pH_6_8`]; if (pre !== 'Vastrol20') tabs.unshift(`${P}Release`);
    const r = await A.post('/api/imports', readWorkbook(loadWorkbook(pre, file, tabs))); if (r.status !== 201) { console.log(tag, 'impor gagal', r.status, JSON.stringify(r.json).slice(0, 200)); continue; }
    const id = (await A.get('/api/products')).json.products.find((p) => re.test(p.name)).id, dir = join(OUT, tag); mkdirSync(dir, { recursive: true });
    for (const fmt of ['summary', 'calcreport']) {
      const res = await handle(new Request(`https://udt.test/api/products/${id}/export?format=${fmt}`, { headers: { cookie: A.cookie, 'x-forwarded-for': A.ip } }));
      const buf = Buffer.from(await res.arrayBuffer()); if (res.status !== 200) { console.log(tag, fmt, res.status); continue; }
      if (fmt === 'summary') writeFileSync(join(dir, `SUMMARY ${tag}.xlsx`), buf);
      else { const z = await JSZip.loadAsync(buf); for (const n of Object.keys(z.files).filter((x) => x.endsWith('.xlsx'))) writeFileSync(join(dir, n.replace(/[\/]/g, '_')), await z.file(n).async('nodebuffer')); }
    }
    console.log(tag, 'ok');
  }
} finally { await db.drop(); }
