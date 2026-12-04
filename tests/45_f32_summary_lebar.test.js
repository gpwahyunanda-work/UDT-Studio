// F32: Summary tidak boleh menampilkan '####' di Excel asli: tiap sel angka (General) harus muat di lebar kolomnya (digit bulat + tanda + 1 >= lebar tak boleh; yaitu lebar >= digit + 1).
// Jangkar grafik Summary tetap oneCellAnchor (ukuran mutlak) sehingga pelebaran kolom tidak menggeser/merenggangkan grafik.
// [LAPTOP: PostgreSQL 17 biasa]
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers/db.js';
import { loginAs } from './helpers/http.js';
import { loadWorkbook, hasFixtures } from './helpers/fixtures.js';
import { readWorkbook } from '../server/import/sheetReader.js';
import { handle } from '../server/app.js';
import { Pkg, Sheet } from '../server/lib/xlsxTemplate.js';
import { widthNeeds } from '../server/exportTemplates.js';

const skip = hasFixtures ? false : 'fixture sheet tidak ada';
let db, A, emp;
before(async () => {
  if (skip) return;
  db = await createTestDb('f32'); A = await loginAs('Admin F32', 'admin', '10.32.1.1');
  const r = await A.post('/api/imports', readWorkbook(loadWorkbook('Empagliflozin25', 'Development of Empagliflozin 25 mg Tablet.xlsx', ['UDT_Release', 'UDT_pH_1_2', 'UDT_pH_4_5', 'UDT_pH_6_8']))); assert.equal(r.status, 201, JSON.stringify(r.json));
  emp = (await A.get('/api/products')).json.products.find((p) => /Empagliflozin 25/.test(p.name)).id;
});
after(async () => { if (db) await db.drop(); });

const need = (x) => String(Math.trunc(Math.abs(x))).length + (x < 0 ? 1 : 0) + 1;   // perkiraan karakter minimum (bulat + tanda + 1)

test('F32-1 widthNeeds: angka 4-5 digit meminta kolom lebih lebar dari 3,88; teks diabaikan', () => {
  const sh = { rows: new Map([[1, { cells: new Map([[14, { v: '1421.3', attrs: {} }], [15, { v: '99999', attrs: {} }], [16, { v: 'x', attrs: { t: 's' } }], [17, { is: '<t>7</t>', v: null, attrs: {} }]]) }]]) };
  const n = widthNeeds(sh, 13, 21);
  assert.ok(n.get(14) >= 8.5 - 1e-9); assert.ok(n.get(15) >= 6.5 - 1e-9); assert.equal(n.has(16), false); assert.equal(n.has(17), false);
});

test('F32-1b widenCols: hanya menaikkan, atribut lain dipertahankan, kolom lain tidak berubah', () => {
  const sh = new Sheet('<worksheet><cols><col customWidth="1" min="1" max="3" width="5.0"/><col customWidth="1" min="14" max="20" width="3.88"/></cols><sheetData/></worksheet>');
  sh.widenCols(new Map([[14, 8], [15, 2], [3, 9]]));
  assert.deepEqual([1, 2, 3, 13, 14, 15, 16, 20].map((c) => sh.colWidth(c)), [5, 5, 9, 12.63, 8, 3.88, 3.88, 3.88]);
  assert.match(sh.head, /customWidth="1"/);
});

test('F32-2 ekspor Summary nyata: tiap sel angka muat di lebar kolom; jangkar grafik tetap oneCellAnchor', { skip }, async () => {
  const res = await handle(new Request(`https://udt.test/api/products/${emp}/export?format=summary`, { headers: { cookie: A.cookie, 'x-forwarded-for': A.ip } }));
  assert.equal(res.status, 200);
  const pkg = await Pkg.load(Buffer.from(await res.arrayBuffer())); let checked = 0, big = 0;
  for (const name of pkg.names()) {
    const sh = await pkg.sheet(name);
    assert.ok(/<col\b/.test(sh.head), `${name}: <cols> tidak boleh kosong`); assert.equal(sh.colWidth(2), 34, `${name}: lebar kolom B (template) tetap`); assert.equal(sh.colWidth(12), 36.5, `${name}: kolom L tetap (jangkar grafik)`);
    for (const [, rw] of sh.rows) { if (rw.attrs.hidden) continue; for (const [c, cell] of rw.cells) {
      if (cell.v == null || cell.is != null || cell.attrs.t === 's' || cell.attrs.t === 'str') continue;
      if (c === 1) continue;   // kolom A = tanggal (format tanggal, bukan General)
      const x = Number(cell.v); if (!Number.isFinite(x)) continue;
      checked++; if (Math.abs(x) >= 1000) big++;
      assert.ok(sh.colWidth(c) >= need(x), `${name}!${cell.attrs.r} nilai ${x} butuh >= ${need(x)}, lebar kolom ${sh.colWidth(c)}`);
    } }
    const d = await pkg.drawingOf(pkg.rec(name).path), xml = await pkg.text(d.path);
    assert.ok(!/twoCellAnchor/.test(xml), `${name}: grafik tidak boleh twoCellAnchor (ikut melebar)`); assert.ok(/oneCellAnchor/.test(xml));
  }
  assert.ok(checked > 100, 'sel angka terpindai: ' + checked); console.log(`F32: ${checked} sel angka dipindai, ${big} bernilai >= 1000`);
});
