import { mkdir, stat, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { chromium } from 'playwright';
import { escapeHtml, fontStyles, renderSlide, slideStyles } from '../src/render-html/index.ts';
import { applyVariant } from '../src/variants/index.ts';
import { fitSlide, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { readJson } from './schema.mjs';

const origin = 'http://cold-open-contacts.local';
const day = 'pool-light';
const night = 'monitor-room';

const coverFilms = {
  'cover-at-the-waterline': 'the-pool-at-six', 'cover-a-deadline': 'the-pool-at-six',
  'cover-horizon': 'the-tide-has-a-timetable', 'cover-sound-arrives-first': 'a-voice-below-the-toll',
  'cover-two-people-speaking': 'the-window-for-exceptions', 'cover-cast-shares-a-wall': 'the-window-for-exceptions',
  'cover-face-and-reply': 'the-second-first-course', 'cover-empty-place-at-the-table': 'the-second-first-course',
  'cover-change-of-material': 'juniper-and-the-weather-wardrobe', 'cover-rule-and-exception': 'juniper-and-the-weather-wardrobe',
  'cover-piece-of-the-record': 'carbon-season', 'cover-hand-drawn-route': 'carbon-season',
  'cover-first-thing-the-audience-knows': 'the-tide-has-a-timetable', 'cover-two-names-for-one-film': 'the-pool-at-six',
};

export function projectFor(layout, samples) {
  const byFamily = { documentary: 'documentary', animation: 'animation', series: 'series', proof: 'feature', 'festival-grant': 'documentary' };
  const representative = byFamily[layout.family];
  const eligible = samples.filter((film) => layout.deckTypes.includes(film.deckType));
  const exact = samples.find((film) => film.id === coverFilms[layout.id.split('.')[0]]);
  const choices = eligible.length ? eligible : samples;
  const spread = [...layout.id].reduce((hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0, 0);
  return exact ?? eligible.find((film) => film.deckType === representative) ?? choices[spread % choices.length];
}

export function selectArt(layout, sample, pictures, standIns) {
  const preferred = pictures.filter((asset) => asset.film === sample.id);
  const exactAsset = layout.id.startsWith('tone-in-close-up') ? 'pool-ladder' : undefined;
  const matching = (entry) => entry.beat === layout.beat || entry.id === exactAsset;
  const works = [...preferred.filter(matching), ...preferred.filter((entry) => !matching(entry)), ...standIns.filter((entry) => entry.film === sample.id),
    ...standIns.filter((entry) => entry.film !== sample.id)];
  return Object.fromEntries(layout.layers.filter((layer) => layer.type === 'image').map((layer, index) => {
    const asset = works[index];
    return [layer.id, asset && { ...asset, src: asset.file }];
  }));
}

async function routeAssets(page) {
  await page.route(`${origin}/**`, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
    if (!/^(?:library|fonts|build\/renders)\/[\w.-]+(?:\/[\w.-]+)*$/u.test(path) || path.includes('..') ||
        !(await stat(path).catch(() => undefined))?.isFile()) {
      await route.fulfill({ status: 404 });
    } else await route.fulfill({ path });
  });
}

async function settled(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
}

function articleHtml(slide) {
  const url = (path) => `${origin}/${path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>html,body{margin:0}${slideStyles}${fontStyles([slide], { fontUrl: url })}</style></head><body>${renderSlide(slide, {assetUrl: url})}</body></html>`;
}

export async function contactSheet(page, rows, target, { tileWidth = 480, columns = 3, quality = 82 } = {}) {
  const tileHeight = tileWidth * 9 / 16;
  const titleHeight = 30;
  const gap = 12;
  const rim = 16;
  const width = columns * tileWidth + (columns - 1) * gap + rim * 2;
  const height = Math.ceil(rows.length / columns) * (tileHeight + titleHeight + gap) - gap + rim * 2;
  const tiles = rows.map(({ id, file }) => `<figure><img alt="" src="${origin}/${file}" width="${tileWidth}" height="${tileHeight}"><figcaption>${escapeHtml(id)}</figcaption></figure>`).join('');
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    body{margin:${rim}px;display:grid;grid-template-columns:repeat(${columns},${tileWidth}px);gap:${gap}px;background:#ede9dd;color:#202923;font:15px system-ui}
    figure{margin:0;height:${tileHeight + titleHeight}px}img{display:block}figcaption{margin-top:6px}
  </style></head><body>${tiles}</body></html>`);
  await settled(page);
  for (let compression = quality; compression >= 36; compression -= 6) {
    const jpg = await page.screenshot({ type: 'jpeg', quality: compression });
    if (jpg.byteLength >= 500_000) continue;
    await writeFile(target, jpg);
    return jpg.byteLength;
  }
  throw new Error(`${target} is larger than the review sheet limit. Reduce the pages per sheet.`);
}

async function main() {
  const argument = process.argv[2];
  const library = await loadLibrary();
  const metrics = await loadFaces(library.pairs);
  const manifest = await readJson('library/images/manifest.json');
  const generated = await readJson('library/plates/manifest.json');
  const stills = generated.stills.map((asset) => ({ ...asset, file: `library/plates/${asset.file}`,
    film: asset.project ?? asset.id, width: asset.width ?? 832, height: asset.height ?? 468,
    alt: asset.description ?? 'Procedural stand-in' }));
  const scale = library.scales.find((item) => item.id === 'M');
  const defaultPair = library.pairs.find((item) => item.id === 'instrument-dm');
  const contrastPair = library.pairs.find((item) => item.id === 'barlow-work');
  const matches = argument && argument !== 'variants' ? library.layouts.filter((layout) => layout.family === argument || layout.id === argument) : library.layouts;
  if (!matches.length) throw new Error(`No masters match ${argument}.`);
  const stage = { x: 0, y: 0, w: library.canvas.width / library.grid.step, h: library.canvas.height / library.grid.step };
  let layouts = matches;
  if (argument === 'variants') {
    const bank = await readJson('library/variant-index.json');
    const entries = matches.flatMap((layout) => (bank[layout.id] ?? []).map((variant) => applyVariant(layout, variant, stage)));
    const sampleSize = Math.min(entries.length, 100);
    layouts = Array.from({ length: sampleSize }, (_, i) => entries[Math.floor(i * entries.length / sampleSize)]);
  }
  const section = argument ?? 'masters';
  const root = `build/renders/bank/${section}`;
  const output = `codex/reviews/bank/${section}`;
  await Promise.all([mkdir(root, { recursive: true }), mkdir(output, { recursive: true })]);
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await routeAssets(page);
    const findings = [];
    for (const mode of argument === 'variants' ? ['day'] : ['day', 'night']) {
      await page.setViewportSize({ width: library.canvas.width, height: library.canvas.height });
      const palette = library.palettes.find((item) => item.id === (mode === 'day' ? day : night));
      const images = [];
      for (const layout of layouts) {
        const sample = projectFor(layout, library.samples);
        const pair = mode === 'day' ? defaultPair : contrastPair;
        const copy = sampleCopy(layout, sample);
        const art = selectArt(layout, sample, manifest, stills);
        const rendered = fitSlide(makeSlide(library, { layout, palette, scale, pair, mode, copy, pictures: art }), metrics);
        const file = `${root}/${layout.id}-${mode}.png`;
        await page.setContent(articleHtml(rendered.slide));
        await settled(page);
        await page.screenshot({ path: file, animations: 'disabled' });
        const overset = await page.locator('.co-copy').evaluateAll((slots) => slots.flatMap((slot) => {
          const box = slot.getBoundingClientRect();
          const content = slot.firstElementChild;
          return content.scrollWidth > slot.clientWidth + 1 || content.getBoundingClientRect().height > box.height + 1 ? [slot.getAttribute('data-layer')] : [];
        }));
        findings.push({ layout: layout.id, mode, film: sample.id, overset,
          measured: rendered.fit.filter((item) => !item.fits).map(({ id, overflowX, overflowY }) => ({ id, overflowX, overflowY })),
          pictures: Object.values(art).map((asset) => asset?.file ?? null) });
        images.push({ id: `${layout.id} / ${mode}`, file });
      }
      for (let index = 0; index < images.length; index += 12) {
        await contactSheet(page, images.slice(index, index + 12), `${output}/${mode}-${String(index / 12 + 1).padStart(2, '0')}.jpg`);
      }
      console.log(`Rendered ${images.length} at full size in ${mode}.`);
    }
    await writeFile(`${root}/review-data.json`, `${JSON.stringify(findings, null, 2)}\n`);
    console.log(`${findings.filter((item) => item.overset.length || item.measured.length).length}/${findings.length} proofs reported text fit findings.`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && basename(process.argv[1]) === 'contact-sheet.mjs') await main();
