import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { platform, arch } from 'node:process';
import { chromium } from 'playwright';
import { articleHtml, projectFor, routeAssets, selectArt, settled } from './contact-sheet.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';
import { fitSlide, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { captureProof } from './native-proof.mjs';
import { sampleArtSources } from './sample-art.mjs';
import { readJson } from './schema.mjs';

const baseline = 'codex/reviews/goldens';
const maxBytes = 500_000;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function options(args) {
  let update = false;
  let layout;
  for (const arg of args) {
    if (arg === '--update' && !update) update = true;
    else if (arg.startsWith('--case=') && !layout && slug.test(arg.slice(7))) layout = arg.slice(7);
    else throw new Error(`Unknown option "${arg}". Use --case=LAYOUT or --update.`);
  }
  return { update, layout };
}

function readCases(catalogue, selection) {
  const { browser, cases, longEdge, minimumLongEdge } = catalogue;
  if (browser.platform !== platform || browser.architecture !== arch) {
    throw new Error(`Golden PNGs require ${browser.platform}/${browser.architecture}; this host is ${platform}/${arch}.`);
  }
  if (cases.length !== 40 || new Set(cases.map(({ layout }) => layout)).size !== 40 ||
      new Set(cases.map(({ sample }) => sample)).size !== 8 ||
      cases.some(({ layout, sample }) => !slug.test(layout) || !slug.test(sample))) {
    throw new Error('The golden catalogue needs 40 distinct layouts across the eight sample films.');
  }
  if (!Number.isSafeInteger(longEdge) || !Number.isSafeInteger(minimumLongEdge) ||
      minimumLongEdge < 640 || longEdge < minimumLongEdge || longEdge > 1920) {
    throw new Error('Golden PNG long edges must be between 640 and 1920 pixels.');
  }
  const chosen = cases.filter(({ layout }) => !selection || layout === selection);
  if (!chosen.length) throw new Error(`No golden case uses layout "${selection}".`);
  return chosen;
}

function galleryProof(entry, library, examples, designs, images, metrics) {
  const layout = library.layouts.find(({ id }) => id === entry.layout);
  if (!layout) throw new Error(`The layout "${entry.layout}" is missing from the library.`);
  const example = examples[layout.id];
  const sample = projectFor(layout, library.samples, example);
  if (sample.id !== entry.sample) {
    throw new Error(`The gallery now uses "${sample.id}", but the case names "${entry.sample}".`);
  }
  const style = designs[sample.id]?.style;
  const requestedMode = style?.mode ?? 'night';
  const mode = layout.modes.includes(requestedMode) ? requestedMode : layout.modes[0];
  const palette = library.palettes.find(({ id }) => id === (style?.palette ?? 'pool-light'));
  const pair = library.pairs.find(({ id }) => id === (style?.pair ?? 'instrument-dm'));
  const scale = library.scales.find(({ id }) => id === 'M');
  const copy = sampleCopy(layout, sample, example);
  // Golden cases deliberately use reviewed stills from their own project.
  const pictures = selectArt(layout, sample, images, [], layout, example);
  const resolved = makeSlide(library, { layout, palette, pair, scale, mode, copy, pictures });
  for (const box of resolved.boxes) {
    if (box.type === 'image' && !box.asset?.src.startsWith(`library/images/${entry.sample}/`)) {
      throw new Error(`Picture "${box.id}" needs a reviewed still from "${entry.sample}".`);
    }
  }
  const { slide, fit } = fitSlide(resolved, metrics);
  const failed = fit.find(({ fits }) => !fits);
  if (failed) throw new Error(`Copy does not fit "${failed.id}".`);
  return slide;
}

async function decodeOriginalStills(page, slide) {
  const paths = new Set(slide.boxes.filter(({ type }) => type === 'image').map(({ asset }) => asset.src));
  if (!paths.size) return;
  const sources = Object.fromEntries(await Promise.all([...paths].map(async (path) =>
    [path, (await readFile(path)).toString('base64')])));
  await page.evaluate(async (sources) => {
    const decoded = new Map();
    // Decode each original JPEG at its full size before painting its native aperture.
    // Chromium can otherwise choose different scaled JPEG decodes for identical image boxes.
    for (const img of document.images) {
      const path = new URL(img.src).pathname.slice(1);
      if (!decoded.has(path)) {
        const original = new Image();
        original.src = `data:image/jpeg;base64,${sources[path]}`;
        await original.decode();
        const canvas = document.createElement('canvas');
        canvas.width = original.naturalWidth;
        canvas.height = original.naturalHeight;
        canvas.getContext('2d', { alpha: false }).drawImage(original, 0, 0);
        const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        decoded.set(path, URL.createObjectURL(png));
      }
      img.src = decoded.get(path);
    }
  }, sources);
}

async function renderPng(context, slide, { longEdge, minimumLongEdge }) {
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: slide.width, height: slide.height });
    await page.setContent(articleHtml(slide));
    await decodeOriginalStills(page, slide);
    await settled(page);
    const unloaded = await page.evaluate(() => [...document.fonts]
      .filter(({ status }) => status !== 'loaded').map(({ family }) => family));
    if (unloaded.length) throw new Error(`Preview fonts did not load: ${unloaded.join(', ')}.`);
    const native = await captureProof(page);
    // Downsample the actual native screenshot so the saved PNGs mirror gallery paint.
    const base64 = await page.evaluate(async ({ source, longEdge, minimumLongEdge, maxBytes }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      const drawing = canvas.getContext('2d');
      for (let edge = longEdge; ; edge = Math.max(minimumLongEdge, edge - 32)) {
        const ratio = edge / Math.max(image.naturalWidth, image.naturalHeight);
        canvas.width = Math.round(image.naturalWidth * ratio);
        canvas.height = Math.round(image.naturalHeight * ratio);
        drawing.imageSmoothingQuality = 'high';
        drawing.drawImage(image, 0, 0, canvas.width, canvas.height);
        const base64 = canvas.toDataURL('image/png').split(',')[1];
        const size = base64.length * 3 / 4 - (base64.match(/=+$/u)?.[0].length ?? 0);
        if (size < maxBytes || edge === minimumLongEdge) return base64;
      }
    }, { source: native.toString('base64'), longEdge, minimumLongEdge, maxBytes });
    return Buffer.from(base64, 'base64');
  } finally {
    await page.close();
  }
}

async function expectedPng(path) {
  try {
    return await readFile(path);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function saveApproved(changed) {
  if (!changed.length) return;
  const staging = await mkdtemp(`${baseline}/.update-`);
  try {
    await Promise.all(changed.map(({ id, actual }) => writeFile(`${staging}/${id}.png`, actual)));
    for (const { id, path } of changed) await rename(`${staging}/${id}.png`, path);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

async function compareGoldens(update, selected) {
  const catalogue = await readJson(`${baseline}/cases.json`);
  const chosen = readCases(catalogue, selected);
  const [library, images, designs] = await Promise.all([
    loadLibrary(), sampleArtSources(), readJson('library/images/deck-art.json'),
  ]);
  const usedPairs = new Set(chosen.map(({ sample }) => designs[sample]?.style?.pair ?? 'instrument-dm'));
  const [examples, metrics] = await Promise.all([
    compileLayoutExamples(library.layouts, library.samples, images),
    loadFaces(library.pairs.filter(({ id }) => usedPairs.has(id))),
  ]);
  // Keep JPEG decoding and raster scheduling on one path for exact comparisons.
  const browser = await chromium.launch({ headless: true, args: [
    '--disable-gpu', '--disable-yuv-image-decoding', '--num-raster-threads=1', '--force-color-profile=srgb',
  ] });
  const changed = [];
  let totalBytes = 0;
  let largest = 0;
  let smallestEdge = catalogue.longEdge;
  let largestEdge = 0;
  try {
    if (browser.version() !== catalogue.browser.version) {
      throw new Error(`Golden PNGs require bundled Chromium ${catalogue.browser.version}; started ${browser.version()}.`);
    }
    const context = await browser.newContext({ deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' });
    await routeAssets(context);
    for (const entry of chosen) {
      const id = entry.layout;
      const path = `${baseline}/${id}.png`;
      try {
        const slide = galleryProof(entry, library, examples, designs, images, metrics);
        const actual = await renderPng(context, slide, catalogue);
        if (actual.length >= maxBytes) throw new Error(`The PNG is ${actual.length} bytes; limit is ${maxBytes - 1}.`);
        totalBytes += actual.length;
        largest = Math.max(largest, actual.length);
        const edge = Math.max(actual.readUInt32BE(16), actual.readUInt32BE(20));
        smallestEdge = Math.min(smallestEdge, edge);
        largestEdge = Math.max(largestEdge, edge);
        const expected = await expectedPng(path);
        if (!expected?.equals(actual)) changed.push({ id, path, actual, missing: !expected });
      } catch (error) {
        throw new Error(`${id} (${entry.sample}): ${error.message}`, { cause: error });
      }
    }
  } finally {
    await browser.close();
  }
  if (update) {
    await saveApproved(changed);
    console.log(`Updated ${changed.length} golden PNGs: ${changed.map(({ id }) => id).join(', ') || 'no changes'}.`);
  } else if (changed.length) {
    await mkdir('build/goldens', { recursive: true });
    const output = await mkdtemp('build/goldens/actual-');
    for (const { id, path, actual, missing } of changed) {
      const file = `${output}/${id}.png`;
      await writeFile(file, actual);
      console.error(`${id}: ${missing ? 'missing' : 'differs from'} ${path}\n  Actual: ${file}`);
    }
    throw new Error(`${changed.length} of ${chosen.length} golden PNGs failed. Review the new images before updating.`);
  }
  const action = update ? 'Captured' : 'Verified';
  const count = chosen.length === 1 ? '1 golden PNG' : `${chosen.length} golden PNGs`;
  const edges = smallestEdge === largestEdge ? String(largestEdge) : `${smallestEdge}–${largestEdge}`;
  console.log(`${action} ${count}, ${totalBytes} bytes total, largest ${largest} bytes, long edge ${edges} px, Chromium ${catalogue.browser.version}.`);
}

try {
  const { update, layout } = options(process.argv.slice(2));
  await compareGoldens(update, layout);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
