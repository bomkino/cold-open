import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { contrast, toHex } from '../src/color/index.ts';
import { layoutGeometry, layoutStage } from '../src/engine/grid.ts';
import { fitPositionedText, isLoneShortWord } from '../src/engine/text-fit.ts';
import { hashDistance, proposeVariants, thumbnailHash } from '../src/variants/index.ts';
import { fontStyles, renderSlide, slideStyles } from '../src/render-html/index.ts';
import { auditLayout } from './check-library.mjs';
import { projectFor, selectArt, settled } from './contact-sheet.mjs';
import { copyCandidates, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';
import { captureProof } from './native-proof.mjs';
import { readJson } from './schema.mjs';
import { sampleArtSources } from './sample-art.mjs';

const thumbnailWidth = 112;
const renderOrigin = 'http://cold-open-review.local';
const importantText = new Set(['display', 'title', 'quote']);
let typesChecked = 0;

function textGate(library, fonts, samples, pairs, layout, cache, example) {
  const { grid } = layoutGeometry(layout, library.canvas, library.grid);
  let slack = Infinity;
  let checked = 0;
  for (const layer of layout.layers) {
    if (layer.type !== 'text') continue;
    const eligible = samples.filter((sample) => layout.deckTypes.includes(sample.deckType));
    const basic = [layer.teaching.example, ...eligible.flatMap((sample) => copyCandidates(layer, sample))];
    const explicit = example?.copy[layer.id];
    if (explicit) basic.push(explicit);
    const texts = [...new Set(basic)];
    const faceRole = library.typeRoles[layer.role].font;
    const set = new Set(pairs.map((pair) => pair.faces[faceRole].preview));
    for (const scale of library.scales) for (const path of set) for (const text of texts) {
      const style = scale.roles[layer.role];
      const w = layer.box.w * grid.step;
      const h = layer.box.h * grid.step;
      const key = JSON.stringify([path, w, h, style, layer.role, text]);
      let fit = cache.get(key);
      if (!fit) {
        fit = fitPositionedText({ w, h, text, ...style, role: layer.role }, fonts.get(path));
        cache.set(key, fit);
      }
      typesChecked++;
      checked++;
      const detail = `${layer.id}/${scale.id}/${path.split('/')[1]}`;
      if (!fit.fits) return { issue: `Fit: ${detail}, ${Math.max(fit.overflowX, fit.overflowY).toFixed(1)} px overflow, ${fit.missingCodePoints.length} missing glyphs.` };
      if (importantText.has(layer.role) && fit.lines.length > 1 && isLoneShortWord(fit.lines.at(-1))) return { issue: `Lone last word: ${detail}.` };
      slack = Math.min(slack, fit.slackLines);
    }
  }
  return { slack: Number.isFinite(slack) ? slack : 4, checked };
}

function paletteGate(library, layout) {
  const pair = library.pairs[0];
  const scale = library.scales.find(({ id }) => id === 'S');
  const copy = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text' && layer.hideWhenEmpty)
    .map((layer) => [layer.id, layer.teaching.example]));
  for (const palette of library.palettes) for (const mode of layout.modes) {
    const slide = makeSlide(library, { layout, palette, scale, pair, mode, copy });
    const textures = layout.layers.filter((layer) => layer.type === 'image');
    for (const box of slide.boxes) if (box.type === 'text') {
      const floor = box.role === 'display' || box.role === 'title' || box.role === 'stat' ? 3 : 4.5;
      if (contrast(box.color, box.background) < floor) return `Contrast: ${box.id} in ${palette.id}/${mode}.`;
      if (box.background === toHex(palette.colors[mode]['picture-scrim']) && textures.length === 0) {
        return `Contrast: ${box.id} expects a picture scrim without an image.`;
      }
    }
  }
  return undefined;
}

async function localReviewContext(browser) {
  const context = await browser.newContext();
  await context.route(`${renderOrigin}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.slice(1);
    if (!/^(?:library|fonts)\/[\w./-]+$/u.test(path) || path.includes('..')) {
      await route.fulfill({ status: 404 });
      return;
    }
    await route.fulfill({ path });
  });
  return context;
}

async function hashSlides(context, slides) {
  const { width, height } = slides[0];
  const thumb = { w: thumbnailWidth, h: Math.ceil(thumbnailWidth * height / width), columns: 8 };
  const output = [];
  for (let start = 0; start < slides.length; start += 64) {
    const batch = slides.slice(start, start + 64);
    const rows = Math.ceil(batch.length / thumb.columns);
    const page = await context.newPage();
    try {
      await page.setViewportSize({ width: thumb.w * thumb.columns, height: thumb.h * rows });
      const asset = (path) => `${renderOrigin}/${path}`;
      const markup = batch.map((slide) => `<div class="tile">${renderSlide(slide, { assetUrl: asset })}</div>`).join('');
      await page.setContent(`<!doctype html><html lang="en"><head><style>${fontStyles(batch,{ fontUrl:asset })}${slideStyles}
        *{box-sizing:border-box}html,body{margin:0}body{display:grid;grid-template-columns:repeat(${thumb.columns},${thumb.w}px)}
        .tile{width:${thumb.w}px;height:${thumb.h}px;overflow:hidden}.co-slide{transform:scale(${thumb.w / batch[0].width});transform-origin:left top}
        </style></head><body>${markup}</body></html>`);
      await settled(page);
      const png = await captureProof(page);
      const samples = await page.evaluate(async ({ png, count, thumb }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingQuality = 'high';
        return Array.from({ length: count }, (_, index) => {
          const x = index % thumb.columns * thumb.w;
          const y = Math.floor(index / thumb.columns) * thumb.h;
          ctx.drawImage(image, x, y, thumb.w, thumb.h, 0, 0, 16, 16);
          const rgba = ctx.getImageData(0, 0, 16, 16).data;
          return Array.from({ length: 256 }, (_, pixel) => {
            const offset = 4 * pixel;
            return rgba[offset] * .2126 + rgba[offset + 1] * .7152 + rgba[offset + 2] * .0722;
          });
        });
      }, { png: png.toString('base64'), count: batch.length, thumb });
      output.push(...samples.map((fine) => {
        const coarse = Array.from({ length: 64 }, (_, i) => {
          const k = (Math.floor(i / 8) * 16 + i % 8) * 2;
          return (fine[k] + fine[k + 1] + fine[k + 16] + fine[k + 17]) / 4;
        });
        return { fine, hash: thumbnailHash(coarse) };
      }));
    } finally {
      await page.close();
    }
  }
  return output;
}

function closeThumbnails(left, right, guidesOnly) {
  const total = left.fine.reduce((sum, value, index) => sum + Math.abs(value - right.fine[index]), 0);
  if (guidesOnly) {
    // Compare the ink on an editable guide against the ink it actually uses.
    // A large blank field otherwise makes every thin arrangement look alike.
    const guideInk = ({ fine }) => {
      const paper = [...fine].sort((a, b) => a - b)[Math.floor(fine.length / 2)];
      return fine.reduce((sum, value) => sum + Math.abs(value - paper), 0);
    };
    return total <= 0.22 * (guideInk(left) + guideInk(right));
  }
  const mean = total / left.fine.length;
  // Flat and text-led pages can share a coarse hash even when their reading fields move.
  // Keep a fine luminance check so those changes are visible to the comparison.
  return mean < 1.5 || (mean < 3.5 && hashDistance(left.hash, right.hash) <= 3);
}

async function run() {
  const library = await loadLibrary();
  const selection = process.argv[2];
  const masters = selection ? library.layouts.filter(({ family, id }) => selection === family || selection === id) : library.layouts;
  if (!masters.length) throw new Error(`No masters match ${selection}.`);
  const fonts = await loadFaces(library.pairs);
  const images = await sampleArtSources();
  const examples = await compileLayoutExamples(library.layouts, library.samples, images);
  const generated = await readJson('library/plates/manifest.json');
  const stills = generated.stills.map((asset) => ({ ...asset, file: `library/plates/${asset.file}`,
    film: asset.project ?? asset.id, width: asset.width ?? 832, height: asset.height ?? 468, alt: asset.description }));
  const browser = await chromium.launch({ headless: true });
  const context = await localReviewContext(browser);
  const index = {};
  const audit = [];
  const cache = new Map();
  const mode = 'day';
  const pair = library.pairs.find((item) => item.id === 'instrument-dm') ?? library.pairs[0];
  const scale = library.scales.find((item) => item.id === 'M');
  const palette = library.palettes.find((item) => item.id === 'pool-light') ?? library.palettes[0];
  try {
    for (const master of masters) {
      const stage = layoutStage(master, library.canvas, library.grid);
      const { candidates, same } = proposeVariants(master, stage);
      const example = examples[master.id];
      const sample = projectFor(master, library.samples, example);
      const standIn = stills.find((item) => item.film === sample.id) ?? stills[0];
      const plates = standIn ? { 'variant-plate': { ...standIn, src: standIn.file } } : {};
      const reject = same.map((id) => ({ id, reason: 'Identical layer geometry and styling.' }));
      const tested = [];
      for (const candidate of candidates) {
        const { layout, choice } = candidate;
        const geometry = auditLayout(layout, library.canvas, library.grid);
        const color = geometry.length ? undefined : paletteGate(library, layout);
        const fit = geometry.length || color ? {} : textGate(library, fonts, library.samples, library.pairs, layout, cache, example);
        const reason = geometry[0] || color || fit.issue;
        if (reason) reject.push({ id: choice.id, reason });
        else tested.push({ ...candidate, score: Math.round((candidate.score + Math.min(3, fit.slack ?? 0) * 2) * 100) / 100 });
      }
      tested.sort((first, second) => second.score - first.score || first.choice.id.localeCompare(second.choice.id, 'en'));
      const toSlide = (layout) => makeSlide(library, { layout, mode, pair, palette, scale, copy: sampleCopy(layout, sample, example),
        pictures: selectArt(layout, sample, images, stills, master, example), plates });
      const hashes = tested.length ? await hashSlides(context, [toSlide(master), ...tested.map(({ layout }) => toSlide(layout))]) : [];
      const distinct = [];
      const seen = hashes.length ? [{ id: master.id, signature: hashes[0] }] : [];
      const guidesOnly = master.layers.every(({ type }) => type === 'shape');
      for (const [i, item] of tested.entries()) {
        const signature = hashes[i + 1];
        const match = seen.find((earlier) => closeThumbnails(earlier.signature, signature, guidesOnly));
        if (match) reject.push({ id: item.choice.id, reason: `Thumbnail too close to ${match.id}.` });
        else {
          distinct.push(item);
          seen.push({ id: item.choice.id, signature });
        }
      }
      const lower = Math.floor(distinct.length * 0.2);
      const kept = distinct.slice(0, distinct.length - lower);
      for (const item of distinct.slice(distinct.length - lower)) reject.push({ id: item.choice.id, reason: 'Bottom fifth by space, balance, grid alignment and measured slack.' });
      if (kept.length) index[master.id] = kept.map(({ choice }) => choice);
      audit.push({ master: master.id, proposed: candidates.length + same.length,
        kept: kept.map(({ choice, score }) => ({ id: choice.id, score })), rejected: reject });
      if (audit.length % 20 === 0) console.log(`Culled ${audit.length}/${masters.length} masters.`);
    }
  } finally {
    await browser.close();
  }
  const review = selection ? `build/renders/bank/cull-${selection}` : 'codex/reviews/bank';
  const indexPath = selection ? `${review}/variant-index.json` : 'library/variant-index.json';
  await mkdir(review, { recursive: true });
  const summary = {
    masters: audit.length, proposed: audit.reduce((total, entry) => total + entry.proposed, 0),
    kept: Object.values(index).reduce((total, list) => total + list.length, 0),
    rejected: audit.reduce((total, entry) => total + entry.rejected.length, 0), typesChecked,
  };
  await Promise.all([
    writeFile(indexPath, `${JSON.stringify(index)}\n`),
    writeFile(`${review}/cull.json`, `${JSON.stringify({ ...summary, audit }, null, 2)}\n`),
  ]);
  console.log(summary);
}

await run();
