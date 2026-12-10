import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { chromium } from 'playwright';
import { contrast } from '../src/color/index.ts';
import { layoutStage } from '../src/engine/grid.ts';
import { assignSampleArt } from '../src/engine/sample-art.ts';
import { escapeHtml, fontStyles, renderSlide, slideStyles } from '../src/render-html/index.ts';
import { applyVariant } from '../src/variants/index.ts';
import { captureProof } from './native-proof.mjs';
import { fitSlide, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';
import { readJson } from './schema.mjs';
import { sampleArtSources } from './sample-art.mjs';

const origin = 'http://cold-open-contacts.local';
const day = 'pool-light';
const night = 'monitor-room';

const proofFilms = {
  'cover-at-the-waterline': 'the-pool-at-six', 'cover-a-deadline': 'the-pool-at-six',
  'cover-horizon': 'the-tide-has-a-timetable', 'cover-sound-arrives-first': 'a-voice-below-the-toll',
  'cover-two-people-speaking': 'the-window-for-exceptions', 'cover-cast-shares-a-wall': 'the-window-for-exceptions',
  'cover-face-and-reply': 'the-second-first-course', 'cover-empty-place-at-the-table': 'the-second-first-course',
  'cover-change-of-material': 'juniper-and-the-weather-wardrobe', 'cover-rule-and-exception': 'juniper-and-the-weather-wardrobe',
  'cover-piece-of-the-record': 'carbon-season', 'cover-hand-drawn-route': 'carbon-season',
  'cover-first-thing-the-audience-knows': 'the-tide-has-a-timetable', 'cover-two-names-for-one-film': 'the-pool-at-six',
  'synopsis-direct-sequence': 'the-pool-at-six', 'a-testable-scene': 'the-pool-at-six', 'creator-first-underwater': 'the-pool-at-six',
  'episode-open-and-turn': 'the-window-for-exceptions', 'future-seasons-space': 'night-shift-at-the-spare-sky',
  'story-choice-transfer': 'carbon-season', 'story-theme-cost': 'the-tide-has-a-timetable',
  'wild-a-line-before-we-see': 'the-pool-at-six',
  'wild-one-object-returns': 'the-pool-at-six',
  'cover-poster-on-paper': 'the-pool-at-six',
  'cover-page-from-the-script': 'the-pool-at-six',
  'cover-entrance-in-vertical-format': 'the-pool-at-six',
  'cover-the-service-changes': 'the-tide-has-a-timetable',
  'archive-pair-provenance': 'the-tide-has-a-timetable', 'artist-note-at-work': 'the-tide-has-a-timetable',
  'look-costume-through-use': 'juniper-and-the-weather-wardrobe',
};

const proofPictures = {
  'a-testable-scene': { 'proof-frame': 'detail-pool-plant-room' },
  'creator-first-underwater': { 'camera-point-of-view': 'next-pool-last-length-underwater' },
  'cover-poster-on-paper': { 'unlettered-poster': 'third-pool-key-at-the-waterline' },
  'cover-entrance-in-vertical-format': { 'vertical-entry': 'third-pool-proof-at-the-plant-door', 'vertical-destination': 'detail-pool-plant-room' },
  'cover-the-service-changes': { 'journey-frame': 'tide-overland-wait' },
  'archive-pair-provenance': { 'record-a': 'next-master-archive-pair-provenance-record-a', 'record-b': 'next-master-archive-pair-provenance-record-b' },
  'artist-note-at-work': { 'working-material': 'tide-nevin' },
  'look-costume-through-use': { 'whole-garment': 'third-juniper-juniper-person-in-action', 'garment-is-changed': 'third-juniper-garment-garment-is-changed' },
  'wild-a-line-before-we-see': { 'revealing-fragment': 'next-pool-last-length-underwater' },
  'wild-one-object-returns': { 'object-first-seen': 'next-pool-pool-door-before', 'object-has-returned': 'detail-pool-pool-door-after' },
  'animated-size-at-a-glance': { 'full-body-scale': 'third-juniper-juniper-person-in-action', 'reach-detail': 'third-juniper-hand-in-fold-native' },
  'animation-method-material': { material: 'third-juniper-dawn-planes-pole-a-surface', 'finished-style-frame': 'third-juniper-hand-in-fold-animated-depth-for-a-reason' },
  'story-choice-transfer': {
    'first-choice-frame': 'carbon-clerk-ledger-columns', 'second-choice-frame': 'detail-carbon-episode-four',
    'third-choice-frame': 'support-carbon-03-new-street-hearing',
  },
};

export function projectFor(layout, samples, example) {
  const byFamily = { documentary: 'documentary', animation: 'animation', series: 'series', proof: 'feature', 'festival-grant': 'documentary' };
  const representative = byFamily[layout.family];
  const eligible = samples.filter((film) => layout.deckTypes.includes(film.deckType));
  const exact = samples.find((film) => film.id === (example?.sample ?? proofFilms[layout.id.split('.')[0]]));
  const choices = eligible.length ? eligible : samples;
  const spread = [...layout.id.split('.')[0]].reduce((hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0, 0);
  return exact ?? eligible.find((film) => film.deckType === representative) ?? choices[spread % choices.length];
}

export function selectArt(layout, sample, pictures, standIns, original = layout, example) {
  const sameFilm = pictures.filter((asset) => asset.film === sample.id);
  const exactAsset = layout.id.startsWith('tone-in-close-up') ? 'detail-pool-sock-and-block' : undefined;
  const fallbacks = [...standIns.filter((entry) => entry.film === sample.id), ...standIns.filter((entry) => entry.film !== sample.id)];
  const candidates = [...sameFilm, ...fallbacks.map((entry) => ({ ...entry, standIn: true }))]
    .map((entry) => ({ ...entry, src: entry.file }));
  const preferred = sameFilm.find(({ id }) => id === exactAsset)?.file;
  const slots = Object.fromEntries(Object.entries({ ...proofPictures[original.id], ...example?.pictures }).flatMap(([slot, id]) => {
    const exact = candidates.find((entry) => entry.id === id);
    return exact ? [[slot, exact.src]] : [];
  }));
  const base = assignSampleArt(original, candidates, { preferred, slots });
  if (layout === original) return base;
  const used = new Set(Object.values(base).map(({ src }) => src));
  const extra = assignSampleArt(layout, candidates.filter(({ src }) => !used.has(src)));
  return { ...extra, ...base };
}

export async function routeAssets(page) {
  await page.route(`${origin}/**`, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
    if (!/^(?:library|fonts|build\/renders)\/[\w.-]+(?:\/[\w.-]+)*$/u.test(path) || path.includes('..') ||
        !(await stat(path).catch(() => undefined))?.isFile()) {
      await route.fulfill({ status: 404 });
    } else await route.fulfill({ path });
  });
}

export async function settled(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => {
      image.decoding = 'sync';
      return image.decode();
    }));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

export function articleHtml(slide) {
  const url = (path) => `${origin}/${path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>html,body{margin:0}${slideStyles}${fontStyles([slide], { fontUrl: url })}</style></head><body>${renderSlide(slide, {assetUrl: url})}</body></html>`;
}

export async function pictureContrast(page, layout, slide) {
  const ids = new Set(layout.layers.filter((layer) => layer.type === 'text' && layer.color === 'ink-on-picture').map(({id})=>id));
  const pictures = slide.boxes.filter(({ type, asset }) => type === 'image' && asset);
  for (const box of slide.boxes) {
    if (box.type !== 'text') continue;
    if (pictures.some((picture) => box.x < picture.x + picture.w && box.x + box.w > picture.x &&
        box.y < picture.y + picture.h && box.y + box.h > picture.y)) ids.add(box.id);
  }
  if (!ids.size) return [];
  const regions = await page.locator('.co-copy').evaluateAll((elements, wanted) => elements.flatMap((element) => {
    const id = element.getAttribute('data-layer');
    if (!wanted.includes(id)) return [];
    const range = document.createRange();
    range.selectNodeContents(element.firstElementChild);
    const points = [...range.getClientRects()].flatMap((rect) => rect.width < 2 ? [] : [0.15,0.32,0.5,0.68,0.85].flatMap((x)=>([0.26,0.52,0.76].map((y)=>[
      Math.round(rect.left+rect.width*x),Math.round(rect.top+rect.height*y),
    ]))));
    return [{id,points}];
  }), [...ids]);
  const hide = await page.addStyleTag({ content: '.co-copy{visibility:hidden}' });
  const png = await captureProof(page);
  await hide.evaluate((style)=>style.remove());
  const sampled = await page.evaluate(async ({png,regions}) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    return regions.map(({id,points})=>({id,colors:points.filter(([x,y])=>x>=0&&y>=0&&x<canvas.width&&y<canvas.height)
      .map(([x,y])=>'#'+[...ctx.getImageData(x,y,1,1).data].slice(0,3).map((v)=>v.toString(16).padStart(2,'0')).join(''))}));
  },{png:png.toString('base64'),regions});
  return sampled.flatMap(({id,colors})=>{
    const box=slide.boxes.find((item)=>item.id===id);
    if (!box || box.type!=='text' || !colors.length) return [];
    const minimum=(box.size>=32||box.fontWeight>=700&&box.size>=24)?3:4.5;
    const ratio=Math.min(...colors.map((background)=>contrast(box.color,background)));
    return [{id,ratio,minimum,samples:colors.length}];
  });
}

export async function contactSheet(page, rows, target, { tileWidth = 480, columns = 3, quality = 82 } = {}) {
  const tileHeight = rows.some(({ width, height }) => height > width) ? tileWidth * 1.2 : tileWidth * 9 / 16;
  const titleHeight = 30;
  const gap = 12;
  const rim = 16;
  const width = columns * tileWidth + (columns - 1) * gap + rim * 2;
  const height = Math.ceil(rows.length / columns) * (tileHeight + titleHeight + gap) - gap + rim * 2;
  const tiles = rows.map(({ id, file }) => `<figure><img alt="" src="${origin}/${file}" width="${tileWidth}" height="${tileHeight}"><figcaption>${escapeHtml(id)}</figcaption></figure>`).join('');
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    body{margin:${rim}px;display:grid;grid-template-columns:repeat(${columns},${tileWidth}px);gap:${gap}px;background:#ede9dd;color:#202923;font:15px system-ui}
    figure{margin:0;height:${tileHeight + titleHeight}px}img{display:block;object-fit:contain}figcaption{margin-top:6px}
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
  const args = process.argv.slice(2);
  const [argument, filter] = args.filter((value) => !value.startsWith('--'));
  const familySelection = argument === 'variants' ? filter : undefined;
  const projectStyles = args.includes('--project-styles') ? await readJson('library/images/deck-art.json') : undefined;
  const library = await loadLibrary();
  const metrics = await loadFaces(library.pairs);
  const manifest = await sampleArtSources();
  const examples = await compileLayoutExamples(library.layouts, library.samples, manifest);
  const generated = await readJson('library/plates/manifest.json');
  const stills = generated.stills.map((asset) => ({ ...asset, file: `library/plates/${asset.file}`,
    film: asset.project ?? asset.id, width: asset.width ?? 832, height: asset.height ?? 468,
    alt: asset.description ?? 'Procedural stand-in' }));
  const scale = library.scales.find((item) => item.id === 'M');
  const defaultPair = library.pairs.find((item) => item.id === 'instrument-dm');
  const contrastPair = library.pairs.find((item) => item.id === 'barlow-work');
  const selection = familySelection ?? (argument === 'variants' ? undefined : argument);
  const matches = selection ? library.layouts.filter((layout) => layout.family === selection || layout.id === selection) : library.layouts;
  if (!matches.length) throw new Error(`No masters match ${argument}.`);
  let layouts = matches;
  if (argument === 'variants') {
    const scoped = familySelection && process.argv.includes('--scoped') ? `build/renders/bank/cull-${familySelection}` : undefined;
    const bank = await readJson(scoped ? `${scoped}/variant-index.json` : 'library/variant-index.json');
    const entries = matches.flatMap((layout) => {
      const stage = layoutStage(layout, library.canvas, library.grid);
      return (bank[layout.id] ?? []).map((variant) => applyVariant(layout, variant, stage));
    });
    const audit = familySelection ? await readJson(scoped ? `${scoped}/cull.json` : 'codex/reviews/bank/cull.json') : undefined;
    const scores = new Map(audit?.audit.flatMap(({ kept }) => kept.map(({ id, score }) => [id, score])));
    const weakest = familySelection ? [...entries].sort((a, b) => (scores.get(a.id) ?? Infinity) - (scores.get(b.id) ?? Infinity) || a.id.localeCompare(b.id)).slice(0, 12) : [];
    const weakestIds = new Set(weakest.map(({ id }) => id));
    const random = entries.filter(({ id }) => !weakestIds.has(id));
    let seed = 0x434f4c44;
    for (let i = random.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const k = seed % (i + 1);
      [random[i], random[k]] = [random[k], random[i]];
    }
    if (familySelection) {
      const byMaster = new Map();
      for (const variant of random) {
        const master = variant.id.split('.')[0];
        if (!byMaster.has(master)) byMaster.set(master, []);
        byMaster.get(master).push(variant);
      }
      const sampled = [];
      for (let round = 0; sampled.length < Math.min(24, random.length); round++) {
        for (const choices of byMaster.values()) if (choices[round] && sampled.length < 24) sampled.push(choices[round]);
      }
      layouts = [...sampled, ...weakest];
    } else {
      layouts = random.slice(0, 100);
    }
    if (!layouts.length) throw new Error('There are no kept variants in this selection.');
  }
  const selectionName = familySelection ? `variants-${familySelection}` : argument ?? 'masters';
  const section = projectStyles ? `${selectionName}-gallery` : selectionName;
  const root = `build/renders/bank/${section}`;
  const output = `codex/reviews/bank/${section}`;
  await Promise.all([mkdir(root, { recursive: true }), mkdir(output, { recursive: true })]);
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    await routeAssets(context);
    const sheetPage = await context.newPage();
    const findings = [];
    const sheets = new Set();
    const passes = projectStyles ? ['gallery'] : argument === 'variants' ? ['day'] : ['day', 'night'];
    for (const pass of passes) {
      const images = [];
      for (const layout of layouts) {
        const masterId = layout.id.split('.')[0];
        const example = examples[masterId];
        const sample = projectFor(layout, library.samples, example);
        const style = projectStyles?.[sample.id]?.style;
        const requestedMode = style?.mode ?? (pass === 'gallery' ? 'night' : pass);
        const mode = layout.modes.includes(requestedMode) ? requestedMode : layout.modes[0];
        const paletteId = style?.palette ?? (mode === 'day' || projectStyles ? day : night);
        const palette = library.palettes.find((item) => item.id === paletteId);
        const pair = library.pairs.find((item) => item.id === style?.pair) ?? (mode === 'day' || projectStyles ? defaultPair : contrastPair);
        const copy = sampleCopy(layout, sample, example);
        const master = library.layouts.find(({ id }) => id === masterId);
        const art = selectArt(layout, sample, manifest, stills, master, example);
        const slide = makeSlide(library, { layout, palette, scale, pair, mode, copy, pictures: art });
        const rendered = fitSlide(slide, metrics);
        const proof = rendered.slide;
        const file = `${root}/${layout.id}-${pass}.png`;
        // Chromium can keep stale image tiles when replacing a proof in a reused page.
        const page = await context.newPage();
        try {
          await page.setViewportSize({ width: proof.width, height: proof.height });
          await page.setContent(articleHtml(proof));
          await settled(page);
          await captureProof(page, file);
          const photoContrast = await pictureContrast(page, layout, proof);
          const { overset, bodyWidows } = await page.locator('.co-copy').evaluateAll((slots) => {
            const overset = [];
            const bodyWidows = [];
            for (const slot of slots) {
              const id = slot.getAttribute('data-layer');
              const box = slot.getBoundingClientRect();
              const content = slot.firstElementChild;
              if (content.scrollWidth > slot.clientWidth + 1 || content.getBoundingClientRect().height > box.height + 1) overset.push(id);
              const node = content.firstChild;
              if (slot.dataset.role !== 'body' || node?.nodeType !== Node.TEXT_NODE) continue;
              const text = node.textContent;
              const words = [...text.matchAll(/\S+/gu)].slice(-2);
              if (words.length !== 2) continue;
              const rows = words.map((word) => {
                const range = document.createRange();
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);
                return Array.from(range.getClientRects()).at(-1)?.top;
              });
              const gap = text.slice(words[0].index + words[0][0].length, words[1].index);
              if (rows.every(Number.isFinite) && rows[1] - rows[0] > 2 && !gap.includes('\n\n')) {
                bodyWidows.push({ id, word: words[1][0] });
              }
            }
            return { overset, bodyWidows };
          });
          findings.push({ layout: layout.id, mode, film: sample.id, overset, bodyWidows, photoContrast,
            measured: rendered.fit.filter((item) => !item.fits).map(({ id, overflowX, overflowY }) => ({ id, overflowX, overflowY })),
            pictures: Object.values(art).map((asset) => asset?.file ?? null) });
        } finally {
          await page.close();
        }
        images.push({ id: `${layout.id} / ${mode}`, file, width: proof.width, height: proof.height });
      }
      for (let index = 0; index < images.length; index += 12) {
        const name = `${pass}-${String(index / 12 + 1).padStart(2, '0')}.jpg`;
        await contactSheet(sheetPage, images.slice(index, index + 12), `${output}/${name}`);
        sheets.add(name);
      }
      console.log(`Rendered ${images.length} at full size in ${pass}.`);
    }
    await writeFile(`${root}/review-data.json`, `${JSON.stringify(findings, null, 2)}\n`);
    const stale = (await readdir(output)).filter((name) => /^(?:day|night|gallery)-\d+\.jpg$/u.test(name) && !sheets.has(name));
    await Promise.all(stale.map((name) => rm(`${output}/${name}`, { force: true })));
    console.log(`${findings.filter((item) => item.overset.length || item.measured.length).length}/${findings.length} proofs reported text fit findings.`);
    console.log(`${findings.flatMap((item)=>item.photoContrast).filter(({ratio,minimum})=>ratio<minimum).length} picture text regions missed contrast.`);
    console.log(`${findings.flatMap((item) => item.bodyWidows).length} body slots end with a single word. See the review data.`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && basename(process.argv[1]) === 'contact-sheet.mjs') await main();
