// F28: tangkapan layar kartu grafik per produk. node scripts/f28_shot.mjs BASE OUTDIR LABEL
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openTab } from './f14_visual.mjs';
const [base, out, label] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const tab = await openTab(); await tab.send('Page.enable');
await tab.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
await tab.goto(`${base}/compiler`, "!!document.getElementById('prodPick') && document.getElementById('prodPick').options.length>0"); await tab.sleep(1500);
const prods = await tab.ev("[...document.getElementById('prodPick').options].map(o=>[o.value,o.textContent])");
for (const [id, name] of prods) {
  await tab.goto(`${base}/compiler?p=${id}`, "!!document.querySelector('#panels article')"); await tab.sleep(1800);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const r = await tab.ev("(() => { const b = document.getElementById('rightCard').getBoundingClientRect(); return [b.x, b.y + scrollY, b.width, b.height]; })()");
  const s = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: r[0], y: r[1], width: r[2], height: r[3], scale: 1 } });
  writeFileSync(join(out, `${slug}_${label}.png`), Buffer.from(s.data, 'base64')); console.log(name, slug);
}
await tab.close();
