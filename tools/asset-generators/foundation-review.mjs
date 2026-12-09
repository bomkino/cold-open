import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { deriveGrid, resolve } from '../../src/engine/index.ts';
import { renderDeck } from '../../src/render-html/index.ts';
import { readJson } from '../schema.mjs';

const sampleLines = {
  display: 'The Pool at Six', title: 'The last morning', subtitle: 'One more lap before the handover', body: 'On the last morning of a neighborhood pool,\nthe cleaner has twelve minutes to give her brother\nthe swim she owes him.',
  caption: 'The water is too still for a room this big.', label: 'SHORT DRAMA / TWELVE MINUTES', stat: '12 minutes', quote: '“Turn the lights back on.”', folio: '02 / STORY', credits: 'Written for a single location',
};

const cells = [
  [8, 10, 94, 18], [8, 30, 94, 14], [8, 46, 94, 12], [8, 60, 94, 24], [8, 88, 94, 10],
  [113, 10, 71, 14], [113, 30, 71, 18], [113, 52, 71, 23], [113, 78, 71, 10], [113, 90, 71, 10],
];

export async function generate() {
  const [canvas, grid, typeRoles, palette, fontPair] = await Promise.all([
    'library/tokens/canvas.json', 'library/tokens/grid.json', 'library/tokens/type-roles.json',
    'library/palettes/pool-light.json', 'library/fontpairs/instrument-dm.json',
  ].map(readJson));
  const derived = deriveGrid(canvas, grid);
  const labels = Object.keys(sampleLines);
  const layout = {
    id: 'foundation-type', name: 'Type on the Cold Open grid', background: 'paper', modes: ['day', 'night'],
    layers: labels.map((role, index) => ({
      type: 'text', id: role, beat: role, role, color: index === 5 || index === 8 ? 'ink-muted' : 'ink',
      box: Object.fromEntries(['x', 'y', 'w', 'h'].map((key, dim) => [key, cells[index][dim]])),
      align: 'left', anchor: 'top', teaching: { placeholder: sampleLines[role], minWords: 1, maxWords: 80, example: '', caveat: '' },
    })),
  };
  const fonts = new Map(await Promise.all(Object.values(fontPair.faces).map(async ({ preview }) => [
    preview, `data:font/${preview.endsWith('.woff2') ? 'woff2' : 'ttf'};base64,${(await readFile(preview)).toString('base64')}`,
  ])));
  const browser = await chromium.launch({ headless: true });
  const review = 'codex/reviews/foundations';
  const renders = 'build/renders/foundations';
  await Promise.all([mkdir(review, { recursive: true }), mkdir(renders, { recursive: true })]);
  try {
    const page = await browser.newPage({ viewport: { width: canvas.width, height: canvas.height } });
    const columns = Array.from({ length: grid.columns }, (_, index) =>
      `<div style="position:absolute;inset:80px auto 80px ${grid.margin + index * derived.pitch}px;width:${derived.column}px;background:#dfaf6b22;border-inline:1px solid #dfaf6b70"><span style="position:absolute;top:12px;left:12px;font:20px monospace;color:#422d16">${index + 1}</span></div>`).join('');
    await page.setContent(`<!doctype html><html lang="en"><title>Cold Open grid proof</title><body style="background:#f5eee2;margin:0;color:#2c251e;font:24px system-ui"><div style="position:absolute;inset:80px;background:repeating-linear-gradient(transparent 0 19px,#8d705930 19px 20px)"></div>${columns}<div style="position:absolute;left:80px;top:1012px">1920 × 1080 · 12 columns · 10 px step · 20 px baseline</div></body></html>`);
    await page.screenshot({ path: `${renders}/grid.png` });
    const images = [{ label: 'Grid', path: `${renders}/grid.png` }];
    for (const size of ['S', 'M', 'L']) {
      const slide = resolve({ layout, palette, fontPair, mode: size === 'M' ? 'night' : 'day', canvas, grid, typeRoles, scale: await readJson(`library/scales/${size}.json`), copy: sampleLines });
      await page.setContent(renderDeck([slide], `Size ${size}`, { fontUrl: (path) => fonts.get(path) }));
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const path = `${renders}/size-${size}.png`;
      await page.screenshot({ path });
      images.push({ label: `Type scale ${size}`, path });
    }
    const tiles = await Promise.all(images.map(async ({ label, path }) => `<figure style="margin:0"><img alt="${label}" src="data:image/png;base64,${(await readFile(path)).toString('base64')}" width="480" height="270"><figcaption>${label}</figcaption></figure>`));
    await page.setViewportSize({ width: 1012, height: 636 });
    await page.setContent(`<body style="margin:16px;display:grid;grid-template-columns:480px 480px;gap:20px;background:#e9e3d9;font:16px system-ui;color:#211e19">${tiles.join('')}</body>`);
    await page.screenshot({ path: `${review}/contact.jpg`, type: 'jpeg', quality: 83 });
  } finally {
    await browser.close();
  }
}
