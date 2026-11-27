// Génère les icônes PNG de l'application à partir de public/icone.svg.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const svg = readFileSync(new URL('../public/icone.svg', import.meta.url), 'utf8');
const b = await chromium.launch();
for (const t of [192, 512]) {
  const p = await b.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<style>html,body{margin:0}svg{width:${t}px;height:${t}px;display:block}</style>${svg}`);
  await p.screenshot({ path: new URL(`../public/icone-${t}.png`, import.meta.url).pathname });
}
await b.close();
