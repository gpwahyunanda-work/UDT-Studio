// F29: cetak ke PDF lewat Chromium agen (CDP 9222) + ukuran isi. node scripts/f29_print.mjs BASE OUTDIR "Nama produk (sebagian)" [tema]
// Hasil: <slug>.pdf, <slug>.json (jumlah halaman, skala, tinggi isi, ukuran teks efektif grafik dalam pt).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openTab } from './f14_visual.mjs';
const [base, out, ...names] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const theme = process.env.F29_THEME || 'light';
const tab = await openTab(); await tab.send('Page.enable');
await tab.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
await tab.goto(`${base}/compiler`, "!!document.getElementById('prodPick') && document.getElementById('prodPick').options.length>0"); await tab.sleep(600);
await tab.ev(`localStorage.setItem('udt_theme','${theme}')`);
const prods = await tab.ev("[...document.getElementById('prodPick').options].map(o=>[o.value,o.textContent])");
const MEASURE = `(() => {
  const z = (window.__printFit || {}).zoom || 1, res = { zoom: z, height: (window.__printFit || {}).height, charts: [], html: [] };
  document.querySelectorAll('#panels svg').forEach((svg) => { const k = svg.clientWidth / 400; svg.querySelectorAll('text').forEach((t) => { const fs = parseFloat(getComputedStyle(t).fontSize); res.charts.push(+(fs * k * z * 0.75).toFixed(2)); }); });
  const small = []; document.querySelectorAll('#printHead *, #matrix *, #flagPrint *, #legend *, #panels .chip, #panels h3').forEach((e) => { if (e.children.length === 0 && e.textContent.trim() && e.offsetParent !== null) { const fs = parseFloat(getComputedStyle(e).fontSize), pt = +(fs * z * 0.75).toFixed(2); res.html.push(pt); if (pt < 7) small.push(pt + ' ' + e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 20)); } }); res.small = small.slice(0, 8);
  const d = document.getElementById('dashboard'); res.dashW = d.scrollWidth; res.clientW = d.clientWidth;
  const ex = []; document.querySelectorAll('#dashboard *').forEach((e) => { if (getComputedStyle(e).display === 'none') return; }); res.visibleButtons = [...document.querySelectorAll('#dashboard button, #dashboard select, #dashboard input')].filter((e) => e.offsetParent !== null && getComputedStyle(e).display !== 'none').length;
  return res; })()`;
for (const name of names) {
  const hit = prods.find(([, n]) => n.toLowerCase().includes(name.toLowerCase())); if (!hit) { console.log('tidak ada', name); continue; }
  await tab.goto(`${base}/compiler?p=${hit[0]}#dashboard`, "!!document.querySelector('#panels article') && /—/.test(document.getElementById('dashTitle').textContent)"); await tab.sleep(1200);
  await tab.ev(`document.documentElement.setAttribute('data-theme','${theme}')`);
  const slug = hit[1].toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + theme;
  // ukur pada tata letak cetak (sama dengan yang dipakai beforeprint)
  await tab.ev('window.__udtPrintFit()'); await tab.sleep(150);
  const m = await tab.ev(MEASURE); await tab.ev('window.__udtPrintDone()');
  await tab.ev('window.__printFit = null');
  const pdf = await tab.send('Page.printToPDF', { landscape: true, paperWidth: 11.69, paperHeight: 8.27, marginTop: 0.315, marginBottom: 0.315, marginLeft: 0.315, marginRight: 0.315, printBackground: true, preferCSSPageSize: true });
  const buf = Buffer.from(pdf.data, 'base64'); writeFileSync(join(out, slug + '.pdf'), buf);
  const pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  const real = await tab.ev('window.__printFit'); // ada bila beforeprint ikut berjalan pada printToPDF
  const info = { produk: hit[1], tema: theme, halaman: pages, skala_ukur: m.zoom, tinggi_isi: m.height, skala_printToPDF: real ? real.zoom : null, teks_grafik_pt_min: Math.min(...m.charts), teks_html_pt_min: Math.min(...m.html), lebar_isi: m.dashW, tombol_terlihat: m.visibleButtons, kecil_lt7pt: m.small, bytes: buf.length };
  writeFileSync(join(out, slug + '.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info));
}
await tab.close();
