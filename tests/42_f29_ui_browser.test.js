// F29 (UI nyata lewat Chrome agen, CDP 9222): matriks tanpa kolom Air (muncul otomatis bila ada data), tata letak SATU untuk semua produk (1366/1920, terang/gelap, produk kosong, tanpa pembanding),
// hapus lunak produk lewat dialog (nama analis + alasan wajib, jumlah run) + Produk terhapus + pulihkan, pilihan batch pada menu Unduh hasil, cetak SATU halaman A4 lanskap (ukur pada media print + printToPDF).
// Bukti tangkapan layar ke evidence/f29/uji/ bila UDT_F29_EVID diset. Bila Chrome agen tidak aktif, uji ini dilewati (dilaporkan, bukan gagal).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createTestDb, APP_PW, TEST_PASSWORD, READER_PASSWORD } from './helpers/db.js';
import { loginAs } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';
import { openTab } from '../scripts/f14_visual.mjs';

const CDP = 'http://localhost:9222';
const cdpUp = async () => { try { return (await fetch(CDP + '/json/version', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } };
const EVID = process.env.UDT_F29_EVID || '';
let db, A, srv, base, tab, P = {};
const T = [5, 10, 15, 20, 30, 45, 60];
const vs = (f) => [1, 2, 3].map((v) => ({ no: v, values: T.map((t) => Math.min(100, f(t) + v - 2)) }));
const uid = (n) => `00000000-0000-4000-b000-${String(n).padStart(12, '0')}`;
let nU = 0;
const run = (id, o) => A.post(`/api/products/${id}/runs`, { push_id: uid(++nU), medium: '1,2', variant: '', test_date: '2026-12-01', timepoints: T, meta: { volume_text: '900 ml', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC A' }, ...o });
async function mk(name, media, { comparator = true, batches = ['B-A', 'B-B', 'B-C'] } = {}) {
  const r = await A.post('/api/products', { product_name: name, strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(r.status, 201, JSON.stringify(r.json)); const id = r.json.compile_id;
  for (const [mi, m] of media.entries()) {
    if (comparator) { const o = await run(id, { medium: m, kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vs((t) => 20 + t * (1.4 + mi / 10)) }); assert.equal(o.status, 201, JSON.stringify(o.json)); }
    for (const [bi, b] of batches.entries()) { const o = await run(id, { medium: m, kind: 'uji', batch: b, vessels: vs((t) => 25 + bi * 3 + t * (1.2 + mi / 12)) }); assert.equal(o.status, 201, JSON.stringify(o.json)); }
  }
  return id;
}
before(async () => {
  if (!(await cdpUp())) return;
  db = await createTestDb('f29ui'); A = await loginAs('Admin F29 UI', 'admin', '10.29.5.1');
  P.penuh = await mk('Penuh', ['1,2', '4,5', '6,8', 'Release']);
  P.air = await mk('ZAir', ['1,2', '4,5', '6,8', 'Air']);
  P.tanpa = await mk('TanpaPembanding', ['4,5'], { comparator: false, batches: ['AV-01', 'AV-02'] });
  P.satu = await mk('SatuMedium', ['Release'], { batches: ['S-1'] });
  const k = await A.post('/api/products', { product_name: 'KosongUI', strength: '1 mg', dosage_form: 'Tablet' }); P.kosong = k.json.compile_id;
  await loginAs('Formdev F29 UI', 'formdev', '10.29.5.2'); await loginAs('Pembaca F29 UI', 'pembaca', '10.29.5.3', READER_PASSWORD);
  const port = 19100 + Math.floor(Math.random() * 9); base = `http://127.0.0.1:${port}`;
  const u = new URL(db.ownerUrl); const url = `${u.protocol}//udt_app:${APP_PW}@${u.host}/${db.name}`;
  srv = spawn(process.execPath, ['server/node-server.mjs', String(port)], { cwd: REPO, env: { ...process.env, DATABASE_URL: url, SESSION_SECRET: process.env.SESSION_SECRET, APP_ENV: 'dev' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((x) => setTimeout(x, 150)); } }
  tab = await openTab(); await tab.send('Page.enable'); await tab.send('Network.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
});
after(async () => { try { if (tab) await tab.close(); } catch { /* */ } if (srv) srv.kill(); if (db) await db.drop(); });
const skipMsg = 'Chrome agen (CDP 9222) tidak aktif';
async function as(email, password) {
  const lr = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ identity: email, password }) });
  const sid = /udt_session=([^;]+)/.exec(lr.headers.get('set-cookie'))[1];
  await tab.send('Network.setCookie', { name: 'udt_session', value: sid, url: base, httpOnly: true });
}
const open = async (id, w = 1600, theme = 'light') => {
  await tab.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false });
  await tab.goto(`${base}/compiler?p=${id}`, "!!document.getElementById('dashTitle') && /\u2014/.test(document.getElementById('dashTitle').textContent) && !!document.getElementById('matrix').children.length"); await tab.sleep(700);
  await tab.ev(`document.documentElement.setAttribute('data-theme','${theme}')`);
};
const shot = async (name) => { if (!EVID) return; mkdirSync(EVID, { recursive: true }); const s = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(join(EVID, name), Buffer.from(s.data, 'base64')); };
const cols = () => tab.ev("[...document.querySelectorAll('#matrix .rw.hd > [role=columnheader]')].map(c => c.firstElementChild ? c.firstElementChild.textContent.trim() : c.textContent.trim()).filter(x => /^(pH|Air|Release)/.test(x))");
const metrics = () => tab.ev(`(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.width)]; }; const arts = [...document.querySelectorAll('#panels > article')];
  return { wide: document.querySelector('.split').classList.contains('wide'), left: r(document.getElementById('leftCard')), right: r(document.getElementById('rightCard')), cards: arts.length, cw: [...new Set(arts.map((a) => Math.round(a.getBoundingClientRect().width)))], ch: [...new Set(arts.map((a) => Math.round(a.getBoundingClientRect().height)))], hs: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    mxOverflow: document.getElementById('matrix').scrollWidth > document.getElementById('matrix').parentElement.clientWidth + 1 }; })()`);

test('A matriks tanpa kolom Air; Air hanya muncul otomatis bila produk punya data Air; legenda/ringkasan/grafik tidak menyebut Air; tetap 4 kartu 2x2', async (t) => {
  if (!tab) return t.skip(skipMsg); await as(A.email, TEST_PASSWORD);
  await open(P.penuh); const c1 = await cols(); assert.deepEqual(c1, ['pH 1,2', 'pH 4,5', 'pH 6,8', 'Release']);
  assert.ok(!c1.some((x) => /^Air/.test(x)));
  const txt = await tab.ev("document.getElementById('stats').innerText + ' ' + document.getElementById('legend').innerText + ' ' + document.getElementById('panels').innerText + ' ' + document.getElementById('matrix').innerText"); assert.ok(!/\bAir\b/.test(txt), 'tidak ada kata Air di dashboard produk tanpa data Air');
  assert.equal((await metrics()).cards, 4); await shot('a_penuh_tanpa_air.png');
  await open(P.air); const c2 = await cols(); assert.ok(c2.some((x) => /^Air/.test(x)), 'Air muncul otomatis: ' + c2.join('|')); assert.equal(c2.filter((x) => /^(pH|Air|Release)/.test(x)).length, 4);
  assert.equal((await metrics()).cards, 4); await shot('a_air_muncul.png');
});

test('B tata letak SATU untuk semua produk: 5 produk (penuh, Air, tanpa pembanding, satu medium, kosong) x 1366/1920 x terang/gelap', { timeout: 180000 }, async (t) => {
  if (!tab) return t.skip(skipMsg); await as(A.email, TEST_PASSWORD);
  const sig = {};
  for (const w of [1366, 1920]) for (const th of ['light', 'dark']) for (const [name, id] of Object.entries(P)) {
    await open(id, w, th); const m = await metrics();
    assert.equal(m.wide, true, `${name} ${w} ${th}: matriks lebar penuh di atas`); assert.equal(m.cards, 4, `${name}: 4 kartu`); assert.equal(m.cw.length === 1 || Math.max(...m.cw) - Math.min(...m.cw) <= 1, true, `${name}: kartu sama lebar ${m.cw}`);
    assert.equal(m.hs, false, `${name} ${w} ${th}: tanpa gulir horizontal halaman`); assert.equal(m.mxOverflow, false, `${name}: matriks tidak meluap`);
    assert.deepEqual(m.left, m.right, `${name} ${w}: kartu kiri dan kanan sejajar dan selebar sama`);
    const k = `${w}|${th}`; (sig[k] ||= new Set()).add(JSON.stringify({ x: m.left[0], w: m.left[1], cw: m.cw[0], wide: m.wide }));
    if (th === 'light' || name === 'kosong') await shot(`b_${name}_${w}_${th}.png`);
  }
  for (const [k, s] of Object.entries(sig)) assert.equal(s.size, 1, `tata letak sama untuk semua produk pada ${k}: ${[...s].join(' / ')}`);
});

test('C produk tanpa pembanding: profil batch tetap digambar, f2 tidak dikarang; produk kosong: keadaan kosong rapi', async (t) => {
  if (!tab) return t.skip(skipMsg); await as(A.email, TEST_PASSWORD);
  await open(P.tanpa); const r = await tab.ev("(() => ({ lines: document.querySelectorAll('#panels polyline.ln[data-kind=batch]').length, chips: [...document.querySelectorAll('#panels .chip')].map(c => c.textContent.trim()), title: document.getElementById('mxTitle').textContent, head: document.querySelector('#matrix .rw.hd').innerText.replace(/\\s+/g,' ') }))()");
  assert.equal(r.lines, 2, 'dua batch digambar'); assert.ok(r.chips.length === 2 && r.chips.every((c) => !/\d,\d/.test(c)), r.chips.join('|')); assert.match(r.title, /belum ada produk pembanding/); assert.match(r.head, /Tanpa pembanding/);
  await open(P.kosong); const e = await tab.ev("({ empty: document.querySelectorAll('#panels .plot.empty').length, rows: document.querySelectorAll('#matrix .rw:not(.hd)').length, msg: document.getElementById('matrix').innerText })");
  assert.equal(e.empty, 4); assert.match(e.msg, /Belum ada data/); assert.equal(e.rows, 0);
});

test('D hapus lunak lewat UI: dialog menyebut jumlah run, nama analis + alasan wajib, produk hilang dari daftar, Produk terhapus + pulihkan; peran pembaca tak punya menu', async (t) => {
  if (!tab) return t.skip(skipMsg);
  await as('pembaca.f29.ui@uji.test', READER_PASSWORD); await open(P.penuh);
  assert.equal(await tab.ev("getComputedStyle(document.getElementById('prodMenuWrap')).display"), 'none', 'pembaca tanpa menu produk');
  await as('formdev.f29.ui@uji.test', TEST_PASSWORD); await open(P.penuh);
  assert.notEqual(await tab.ev("getComputedStyle(document.getElementById('prodMenuWrap')).display"), 'none', 'formdev punya menu produk');
  await tab.ev("document.getElementById('prodMenuBtn').click()"); await tab.sleep(200); await tab.ev("document.querySelector('[data-prodact=del]').click()"); await tab.sleep(400);
  const d1 = await tab.ev("document.getElementById('dpv').innerText"); assert.match(d1, /Penuh 10 mg Tablet/); assert.match(d1, /16 run/); assert.match(d1, /bisa dipulihkan|disembunyikan/);
  await shot('d_dialog_hapus.png');
  const go = () => tab.ev("document.querySelector('[data-dp=go]').click()");
  await tab.ev("document.getElementById('dp-ana').value=''; document.getElementById('dp-ana').dispatchEvent(new Event('input',{bubbles:true}))"); await go(); await tab.sleep(200);
  assert.match(await tab.ev("document.getElementById('dpv').innerText"), /Ketik nama analis/);
  await tab.ev("(() => { const a = document.getElementById('dp-ana'); a.value='Analis Hapus'; a.dispatchEvent(new Event('input',{bubbles:true})); })()"); await go(); await tab.sleep(200);
  assert.match(await tab.ev("document.getElementById('dpv').innerText"), /Alasan hapus wajib/);
  await tab.ev("document.getElementById('dp-rs').value='dibuat salah oleh uji'"); await go(); await tab.sleep(200);
  assert.match(await tab.ev("document.getElementById('dpv').innerText"), /Centang konfirmasi/); assert.equal(await tab.ev("document.getElementById('dp-ana').value + '|' + document.getElementById('dp-rs').value"), 'Analis Hapus|dibuat salah oleh uji', 'isian tidak hilang setelah galat');
  await tab.ev("document.getElementById('dp-ok').checked = true"); await go(); await tab.sleep(1800);
  const opts = await tab.ev("[...document.getElementById('prodPick').options].map(o => o.textContent)"); assert.ok(!opts.some((x) => /^Penuh/.test(x)), opts.join('|'));
  assert.match(await tab.ev("document.getElementById('dlgRoot').innerText"), /disembunyikan/);
  await tab.ev("document.querySelector('#dlgBtns button').click()"); await tab.sleep(300); await shot('d_setelah_hapus.png');
  await tab.ev("document.getElementById('prodMenuBtn').click()"); await tab.sleep(150); await tab.ev("document.querySelector('[data-prodact=list]').click()"); await tab.sleep(700);
  const l = await tab.ev("document.getElementById('dpl').innerText"); assert.match(l, /Penuh 10 mg Tablet/); assert.match(l, /16 run/); assert.match(l, /dibuat salah oleh uji/); await shot('d_produk_terhapus.png');
  await tab.ev(`document.getElementById('dp-rs-${P.penuh}').value=''`); await tab.ev(`document.querySelector('[data-prestore="${P.penuh}"]').click()`); await tab.sleep(500);
  assert.match(await tab.ev("document.getElementById('dpl').innerText"), /Alasan pulihkan wajib/);
  await tab.ev(`document.getElementById('dp-rs-${P.penuh}').value='salah hapus'`); await tab.ev(`document.querySelector('[data-prestore="${P.penuh}"]').click()`); await tab.sleep(1800);
  assert.ok((await tab.ev("[...document.getElementById('prodPick').options].map(o => o.textContent)")).some((x) => /^Penuh/.test(x)), 'produk kembali di daftar');
});

test('E menu Unduh hasil: Batch terpilih (standar) / Semua batch; parameter batches dikirim sesuai centang; tanpa centang ada pesan', async (t) => {
  if (!tab) return t.skip(skipMsg); await as(A.email, TEST_PASSWORD); await open(P.penuh);
  await tab.ev("window.__urls = []; window.fetch = (u, o) => { window.__urls.push(String(u)); return Promise.resolve(new Response(new Blob(['x']), { status: 200, headers: { 'content-disposition': 'attachment; filename=\"x.zip\"' } })); }; window.URL.createObjectURL = () => 'blob:x';");
  await tab.ev("document.getElementById('expBtn').click()"); await tab.sleep(200);
  const m = await tab.ev("({ radios: [...document.querySelectorAll('input[name=exscope]')].map(r => r.value + ':' + r.checked), text: document.getElementById('expMenu').innerText })"); assert.deepEqual(m.radios, ['sel:true', 'all:false']); assert.match(m.text, /Batch terpilih \(standar\)/); assert.match(m.text, /Semua batch/); await shot('e_menu_unduh.png');
  const sel = await tab.ev("window.__udt.state.sel.slice()"); assert.ok(sel.length >= 1 && sel.length <= 3, sel.join('|'));
  await tab.ev("document.querySelector('[data-dl=calcreport]').click()"); await tab.sleep(400);
  let urls = await tab.ev('window.__urls'); const u1 = new URL(urls.at(-1), base); assert.equal(u1.searchParams.get('format'), 'calcreport'); assert.deepEqual(u1.searchParams.getAll('batches'), sel);
  await tab.ev("document.getElementById('expBtn').click()"); await tab.sleep(150); await tab.ev("document.querySelector('input[name=exscope][value=all]').click()"); await tab.ev("document.querySelector('[data-dl=summary]').click()"); await tab.sleep(400);
  urls = await tab.ev('window.__urls'); const u2 = new URL(urls.at(-1), base); assert.equal(u2.searchParams.get('format'), 'summary'); assert.deepEqual(u2.searchParams.getAll('batches'), [], 'Semua batch = tanpa parameter batches');
  await tab.ev("document.getElementById('expBtn').click()"); await tab.sleep(150); await tab.ev("document.querySelector('input[name=exscope][value=sel]').click()");
  await tab.ev("window.__udt.state.sel = []; window.__udt.render()"); await tab.ev("document.getElementById('expBtn').click()"); await tab.sleep(150);
  const n0 = (await tab.ev('window.__urls')).length; await tab.ev("document.querySelector('[data-dl=summary]').click()"); await tab.sleep(400);
  assert.equal((await tab.ev('window.__urls')).length, n0, 'tanpa centang dan pilihan terpilih: tidak mengunduh'); assert.match(await tab.ev("document.getElementById('dlgRoot').innerText"), /Belum ada batch yang dicentang/);
});

test('F cetak: SATU halaman A4 lanskap (printToPDF), isi muat (tinggi diukur pada media print), teks grafik >= 7 pt, tombol/menu tidak tercetak, judul + tanggal cetak + status approval tampil; gelap tetap terang di kertas', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg); await as(A.email, TEST_PASSWORD);
  for (const [name, id, theme] of [['penuh', P.penuh, 'light'], ['penuh', P.penuh, 'dark'], ['air', P.air, 'light'], ['tanpa', P.tanpa, 'light'], ['kosong', P.kosong, 'light']]) {
    await open(id, 1366, theme); await tab.send('Emulation.setEmulatedMedia', { media: 'print' }); await tab.ev('window.__udtPrintFit()'); await tab.sleep(200);
    const m = await tab.ev(`(() => { const z = window.__printFit.zoom, d = document.getElementById('dashboard'), vis = (s) => [...document.querySelectorAll(s)].filter((e) => getComputedStyle(e).display !== 'none' && e.offsetParent !== null).length;
      const pts = []; document.querySelectorAll('#panels svg').forEach((svg) => { const k = svg.clientWidth / 400; svg.querySelectorAll('text').forEach((x) => pts.push(parseFloat(getComputedStyle(x).fontSize) * k * z * 0.75)); });
      return { z, h: window.__printFit.height, hz: d.scrollHeight * z, w: d.scrollWidth * z, minChartPt: pts.length ? Math.min(...pts) : null, hidden: ['#expBtn', '#expMenu', '#printBtn', '#pngBtn', '#rmBtn', '#prodMenuWrap', '#addRunLink', '#colorBtn', '#topnav', '.udt-side', '#flagSection', 'section[aria-label="Filter dan pembanding"]'].filter((s) => document.querySelector(s) && document.querySelector(s).getClientRects().length > 0),
      head: document.getElementById('printHead').innerText, headVisible: getComputedStyle(document.getElementById('printHead')).display, bg: getComputedStyle(document.body).backgroundColor, ink: getComputedStyle(document.documentElement).getPropertyValue('--pharos-white').trim(), flag: document.getElementById('flagPrint').innerText.slice(0, 40) }; })()`);
    assert.ok(m.h * m.z <= 726, `${name} ${theme}: tinggi isi ${m.h * m.z} px muat dalam halaman (725 px)`); assert.ok(m.w <= 1063, `${name}: lebar ${m.w}`);
    if (m.minChartPt !== null) assert.ok(m.minChartPt >= 7, `${name}: teks grafik ${m.minChartPt} pt >= 7`);
    assert.deepEqual(m.hidden, [], `${name}: tombol/menu tidak tercetak`); assert.equal(m.headVisible, 'block'); assert.match(m.head, /Compile profil disolusi/); assert.match(m.head, /Dicetak: \d+ \w+ \d{4} \d\d:\d\d/); assert.match(m.head, /Status approval/); assert.match(m.flag, /Perlu dicek/);
    assert.equal(m.bg, 'rgb(255, 255, 255)', `${name} ${theme}: latar putih saat cetak`); assert.equal(m.ink.toLowerCase(), '#fff');
    await tab.ev('window.__udtPrintDone()');
    const pdf = await tab.send('Page.printToPDF', { landscape: true, paperWidth: 11.69, paperHeight: 8.27, marginTop: 0.315, marginBottom: 0.315, marginLeft: 0.315, marginRight: 0.315, printBackground: true, preferCSSPageSize: true });
    const buf = Buffer.from(pdf.data, 'base64'), pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; assert.equal(pages, 1, `${name} ${theme}: tepat 1 halaman PDF`);
    if (EVID) { mkdirSync(EVID, { recursive: true }); writeFileSync(join(EVID, `f_cetak_${name}_${theme}.pdf`), buf); }
    await tab.send('Emulation.setEmulatedMedia', { media: '' });
  }
});
