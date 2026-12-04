// F28: tangkapan layar hover menit-kadar + sorotan batch + warna. node scripts/f28_hover_shot.mjs BASE OUTDIR
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openTab } from './f14_visual.mjs';
const [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const tab = await openTab(); await tab.send('Page.enable');
await tab.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
await tab.goto(`${base}/compiler`, "!!document.getElementById('prodPick') && document.getElementById('prodPick').options.length>0"); await tab.sleep(1200);
const prods = await tab.ev("[...document.getElementById('prodPick').options].map(o=>[o.value,o.textContent])");
const clip = async (name) => { const r = await tab.ev("(() => { const b = document.getElementById('rightCard').getBoundingClientRect(); return [b.x, b.y + scrollY, b.width, b.height]; })()"); const s = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: r[0], y: r[1], width: r[2], height: r[3], scale: 1 } }); writeFileSync(join(out, name), Buffer.from(s.data, 'base64')); };
const view = async (name) => { const s = await tab.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(s.data, 'base64')); };
const hoverAt = async (n, frac) => { const R = await tab.ev(`(()=>{const p=document.querySelectorAll('#panels .plot')[${n}];p.scrollIntoView({block:'center'});const s=p.querySelector('svg').getBoundingClientRect();return [s.x,s.y,s.width,s.height]})()`); await tab.sleep(250); await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: R[0] + R[2] * 0.1, y: R[1] + R[3] * 0.3 }); await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: R[0] + R[2] * frac, y: R[1] + R[3] * 0.3 }); await tab.sleep(300); };
for (const [id, name] of prods) {
  await tab.goto(`${base}/compiler?p=${id}`, "!!document.querySelector('#panels article')"); await tab.sleep(1500);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  await hoverAt(0, 0.62); await view(`${slug}_hover.png`);
  await hoverAt(1, 0.97); await view(`${slug}_hover_tepi_kanan.png`);   // tooltip membalik ke kiri
  await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }); await tab.sleep(200);
  const first = await tab.ev("document.querySelector('#panels [data-hlk]') && document.querySelector('#panels [data-hlk]').getAttribute('data-hlk')");
  if (first) { await tab.ev(`document.querySelector('#panels .chip[data-hlk=\"${first}\"]').click()`); await tab.sleep(250); const hs = await tab.ev("[...document.querySelectorAll('#panels polyline[data-k]')].map(n=>n.getAttribute('data-k')+':'+n.style.opacity+':'+n.style.strokeWidth).join(' ')"); console.log('sorot', hs); await clip(`${slug}_sorot.png`);
    await tab.ev("document.getElementById('colorBtn').click()"); await tab.sleep(300);
    await tab.ev("document.querySelector('.swatch[data-cs=\"#A8467F\"]').click()"); await tab.sleep(300);
    const s = await tab.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${slug}_dialog_warna.png`), Buffer.from(s.data, 'base64'));
    await tab.ev("document.getElementById('clrReset').click()"); await tab.sleep(200);
    await tab.ev("document.querySelector('#dlgBtns button').click()"); await tab.sleep(200); }
  console.log(name);
}
await tab.close();
