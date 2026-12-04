// F29: survei tata letak dashboard semua produk. node scripts/f29_layout.mjs BASE OUTDIR LABEL [lebar,lebar] [tema,tema]
// Menyimpan metrik DOM (JSON) dan tangkapan layar tiap produk x lebar x tema.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openTab } from './f14_visual.mjs';
const [base, out, label, ws = '1366,1920', ths = 'light,dark'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const METRIC = `(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y + scrollY), Math.round(b.width), Math.round(b.height)]; };
  const sp = document.querySelector('.split'), mx = document.getElementById('matrix');
  const cols = mx ? [...mx.querySelectorAll('.rw.hd > [role=columnheader]')].map((c) => c.textContent.trim().slice(0, 24)) : [];
  const arts = [...document.querySelectorAll('#panels > article')];
  return { title: document.getElementById('dashTitle').textContent, wide: sp ? sp.classList.contains('wide') : null, mc: mx ? getComputedStyle(mx).getPropertyValue('--mc') : null, cols, rows: mx ? mx.querySelectorAll('.rw').length : 0,
    matrix: r(mx), left: r(document.getElementById('leftCard')), right: r(document.getElementById('rightCard')), cards: arts.length, cardSizes: arts.map((a) => r(a).slice(2)), emptyCards: arts.filter((a) => a.querySelector('.plot.empty')).length,
    hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, mxScroll: mx ? mx.scrollWidth > mx.clientWidth + 1 : null, mxParentScroll: mx && mx.parentElement ? mx.parentElement.scrollWidth > mx.parentElement.clientWidth + 1 : null,
    stats: document.getElementById('stats').innerText.replace(/\\s+/g, ' ').slice(0, 200), legend: document.getElementById('legend').innerText.replace(/\\s+/g, ' ').slice(0, 160) };
})()`;
const tab = await openTab(); await tab.send('Page.enable');
const res = {};
for (const w of ws.split(',').map(Number)) for (const th of ths.split(',')) {
  await tab.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
  await tab.goto(`${base}/compiler`, "!!document.getElementById('prodPick') && document.getElementById('prodPick').options.length>0"); await tab.sleep(800);
  await tab.ev(`localStorage.setItem('udt_theme','${th}')`);
  const prods = await tab.ev("[...document.getElementById('prodPick').options].map(o=>[o.value,o.textContent])");
  for (const [id, name] of prods) {
    await tab.goto(`${base}/compiler?p=${id}`, "!!document.getElementById('dashTitle') && /—/.test(document.getElementById('dashTitle').textContent)"); await tab.sleep(1200);
    await tab.ev(`document.documentElement.setAttribute('data-theme','${th}')`); await tab.sleep(200);
    const m = await tab.ev(METRIC);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    res[`${slug}|${w}|${th}`] = m;
    const h = await tab.ev('Math.max(document.getElementById("dashboard").scrollHeight, 900)');
    await tab.send('Emulation.setDeviceMetricsOverride', { width: w, height: Math.min(h + 160, 3600), deviceScaleFactor: 1, mobile: false }); await tab.sleep(250);
    const s = await tab.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${slug}_${w}_${th}_${label}.png`), Buffer.from(s.data, 'base64'));
    await tab.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
  }
}
writeFileSync(join(out, `metrik_${label}.json`), JSON.stringify(res, null, 1));
await tab.close(); console.log('selesai', Object.keys(res).length);
