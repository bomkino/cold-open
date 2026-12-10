import { strict as assert } from 'node:assert';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { toHex } from '../src/color/index.ts';
import { copyIn } from '../src/copyin/index.ts';
import { layoutStage } from '../src/engine/grid.ts';
import { assignSampleArt, preferredSampleVariant, samplePictureSlots } from '../src/engine/sample-art.ts';
import { fitPositionedText } from '../src/engine/text-fit.ts';
import { planDeck } from '../src/planner/index.ts';
import { renderDeck } from '../src/render-html/index.ts';
import { renderPptx } from '../src/render-pptx/index.ts';
import { applyVariant } from '../src/variants/index.ts';
import { loadFaces, loadLibrary, makeSlide } from './library.mjs';
import { readJson } from './schema.mjs';
import { sampleArtSources } from './sample-art.mjs';

const exec = promisify(execFile);
const output = 'build/pptx-matrix';
const styles = [
  { palette: 'pool-light', mode: 'night', pair: 'instrument-dm' },
  { palette: 'monitor-room', mode: 'day', pair: 'space-source' },
];
const sampleFor = {
  short: 'the-pool-at-six',
  feature: 'a-voice-below-the-toll',
  series: 'night-shift-at-the-spare-sky',
  'limited-series': 'the-window-for-exceptions',
  documentary: 'the-tide-has-a-timetable',
  animation: 'juniper-and-the-weather-wardrobe',
  lookbook: 'carbon-season',
  festival: 'the-pool-at-six',
  'proof-of-concept': 'a-voice-below-the-toll',
  'one-sheet': 'the-second-first-course',
};
const [library, stills, plates, variantIndex, designs] = await Promise.all([
  loadLibrary(), sampleArtSources(), readJson('library/plates/manifest.json'),
  readJson('library/variant-index.json'), readJson('library/images/deck-art.json'),
]);
const select = (entries, id) => {
  const entry = entries.find((entry) => entry.id === id);
  assert.ok(entry, `Library entry missing for ${id}.`);
  return entry;
};
const { canvas, grid } = library;
const variants = Object.fromEntries(library.layouts.map((master) => {
  const stage = layoutStage(master, canvas, grid);
  return [master.id, (variantIndex[master.id] ?? []).map((choice) => applyVariant(master, choice, stage))];
}));
const metrics = await loadFaces(styles.map(({ pair }) => select(library.pairs, pair)));
const imageBytes = new Map();
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function registerPicture(entry, source, dimensions) {
  assert.equal(entry.license, 'CC0-1.0');
  const bytes = await readFile(source);
  assert.equal(sha256(bytes), entry.sha256, `Source picture digest changed for ${source}.`);
  const mime = source.endsWith('.png') ? 'image/png' : 'image/jpeg';
  imageBytes.set(source, { bytes, mime });
  return { src: source, width: dimensions.width, height: dimensions.height, alt: entry.alt ?? entry.description };
}

const images = await Promise.all(stills.map(async (entry) =>
  ({ ...entry, ...await registerPicture(entry, entry.file, entry) })));
const fallback = new Map(await Promise.all(plates.stills.map(async (entry) => [
  entry.id, { ...await registerPicture(entry, `library/plates/${entry.file}`, entry.settings), standIn: true },
])));

function picturesFor(layout, beat, sampleId, used, copy) {
  const source = images.filter(({ film }) => film === sampleId);
  const pictureIds = samplePictureSlots(layout, designs[sampleId]?.pages[beat], copy);
  const slots = Object.fromEntries(Object.entries(pictureIds ?? {}).map(([slot, id]) => [slot, select(source, id).src]));
  const fallbackPicture = fallback.get(sampleId);
  assert.ok(fallbackPicture, `No licensed fallback picture for ${sampleId}.`);
  const assigned = assignSampleArt(layout, [...source, fallbackPicture], { slots, used });
  for (const picture of Object.values(assigned)) if (!picture.standIn) used.add(picture.src);
  return assigned;
}

function fitChecker(style) {
  const geometry = new Map();
  const checked = new Map();
  return (layout, copy) => {
    if (!geometry.has(layout.id)) {
      geometry.set(layout.id, makeSlide(library, { ...style, layout }).boxes.filter(({ type }) => type === 'text'));
    }
    return geometry.get(layout.id).every((box) => {
      const value = copy[box.id];
      if (!value) return true;
      const key = JSON.stringify([box.fontFile, box.role, box.size, box.lineHeight, box.letterSpacing, box.w, box.h, value.text]);
      if (!checked.has(key)) {
        const font = metrics.get(box.fontFile);
        assert.ok(font, `Missing font metrics for ${box.fontFile}.`);
        const result = fitPositionedText({ ...box, text: value.text }, font, { balance: false });
        checked.set(key, result.fits);
      }
      return checked.get(key);
    });
  };
}

function expectedReadback(slides) {
  return {
    runs: slides.map((slide) => slide.boxes.filter(({ type }) => type === 'text')
      .map((box) => box.lines ?? box.text.split(/\r\n|[\r\n\u2028\u2029]/u))),
    pictures: slides.map((slide) => slide.boxes.filter((box) => box.type === 'image' && box.asset).length),
    notes: slides.map((slide) => {
      const lines = slide.boxes.filter(({ type }) => type === 'text').flatMap(({ beat, id, teaching }, index) => [
        ...(index === 0 ? [] : ['']),
        `${beat} (${id})`,
        `${teaching.minWords === teaching.maxWords ? teaching.minWords : `${teaching.minWords}–${teaching.maxWords}`} words`,
        teaching.placeholder,
        'Example',
        teaching.example,
        teaching.caveat,
      ]);
      return lines.length ? lines : [''];
    }),
  };
}

async function openBrowserExporter(browser) {
  const moduleDirectory = join(output, 'browser');
  await exec(process.execPath, [
    'node_modules/typescript/bin/tsc', '--ignoreConfig', '--target', 'ES2023', '--module', 'NodeNext',
    '--moduleResolution', 'NodeNext', '--lib', 'ES2023,DOM', '--strict', '--verbatimModuleSyntax',
    '--rewriteRelativeImportExtensions', '--rootDir', 'src', '--outDir', moduleDirectory, 'src/render-pptx/index.ts',
  ]);
  const page = await browser.newPage();
  await page.route('http://localhost/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>PPTX matrix proof</title>' });
    if (pathname.startsWith('/writer/')) {
      return route.fulfill({ contentType: 'text/javascript', path: join(moduleDirectory, pathname.slice('/writer/'.length)) });
    }
    const image = imageBytes.get(pathname.slice(1));
    return image ? route.fulfill({ contentType: image.mime, body: image.bytes }) : route.abort();
  });
  await page.goto('http://localhost/');
  return async (slides, { title, theme }) => page.evaluate(async ({ slides, title, theme }) => {
    const { renderPptx } = await import('/writer/render-pptx/index.js');
    const bytes = await renderPptx(slides, { title, theme, async resolveImage(src) {
      const response = await fetch(`/${src}`);
      if (!response.ok) throw new Error(`Missing browser export picture "${src}".`);
      return { bytes: new Uint8Array(await response.arrayBuffer()), mime: response.headers.get('content-type') };
    } });
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }, { slides, title, theme });
}

async function exportDeck(name, slides, options, browserDigest, render = false) {
  const deck = join(output, `${name}.pptx`);
  const expected = join(output, `${name}.expected.json`);
  const bytes = await renderPptx(slides, options);
  assert.deepEqual(bytes, await renderPptx(slides, options), `Byte mismatch on rerun for ${name}.`);
  const digest = sha256(bytes);
  assert.equal(await browserDigest(slides, options), digest, `Browser export bytes differ for ${name}.`);
  await Promise.all([
    writeFile(deck, bytes),
    writeFile(join(output, `${name}.html`), renderDeck(slides, options.title, {
      assetUrl: (path) => `/${path}`, fontUrl: (path) => `/${path}`,
    })),
    writeFile(expected, JSON.stringify(expectedReadback(slides))),
  ]);
  const env = render ? { ...process.env, FONTCONFIG_FILE: await fontConfiguration(options.theme.fonts) } : process.env;
  const args = ['tools/verify-pptx.py', deck, '--expect', expected, ...(render ? ['--render', output] : [])];
  const { stdout } = await exec('python3', args, { env });
  console.log(stdout.trim());
  return { name, slides: slides.length, bytes: bytes.length, sha256: digest };
}

async function fontConfiguration(fonts) {
  const config = resolve(output, 'fonts.conf');
  const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  await writeFile(config, '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">' +
    `<fontconfig><include>/etc/fonts/fonts.conf</include><dir>${escape(resolve('fonts'))}</dir></fontconfig>`);
  for (const family of Object.values(fonts)) {
    const { stdout } = await exec('fc-match', ['--format', '%{family}\t%{file}\n', family], {
      env: { ...process.env, FONTCONFIG_FILE: config },
    });
    const [matched, file] = stdout.trim().split('\t');
    assert.ok(matched.split(',').includes(family) && file.startsWith(resolve('fonts')),
      `Fontconfig selected "${matched}" for "${family}".`);
    console.log(`LibreOffice font: ${matched} (${file.split('/').slice(-2).join('/')})`);
  }
  return config;
}

async function verifyCombination(recipe, sample, raw, setup, scale, browserDigest) {
  const palette = select(library.palettes, setup.palette);
  const pair = select(library.pairs, setup.pair);
  const style = { palette, pair, scale, mode: setup.mode };
  const name = `${recipe.id}-${palette.id}-${setup.mode}-${scale.id}`;
  const answers = { deckType: recipe.id, genre: sample.genre, length: 'lean', hasStills: true, hasCast: true, room: 'email' };
  const design = sample.deckType === recipe.id ? designs[sample.id] : undefined;
  const preferredMasters = design ? Object.fromEntries(Object.entries(design.pages).map(([beat, { layout }]) => [beat, layout])) : undefined;
  const plan = planDeck(answers, raw.blocks, library.layouts, {
    recipe, mode: style.mode, variants, fits: fitChecker(style),
    preferredMasters, opening: design?.opening,
    preferredVariant: (beat, pieces) => preferredSampleVariant(design?.pages[beat], pieces),
  });
  const problems = [];
  const placements = plan.pages.flatMap((page) => page.placements);
  for (const block of raw.blocks) {
    const pieces = placements.filter(({ sourceId }) => sourceId === block.id).sort((a, b) => a.start - b.start);
    let offset = 0;
    const continuous = pieces.every((piece) => {
      if (piece.start !== offset || piece.end !== offset + piece.text.length) return false;
      offset = piece.end;
      return true;
    });
    const plain = block.text;
    const labeled = block.label ? `${block.label}\n${plain}` : plain;
    const allowed = block.contextualLabel ? [labeled] : [plain, labeled];
    if (!continuous || !allowed.includes(pieces.map(({ text }) => text).join(''))) {
      problems.push(`Copy block ${block.id} (${block.beat}) differs from the source.`);
    }
  }
  const usedPictures = new Set();
  const pages = plan.pages.flatMap((page) => {
    if (!page.layout) {
      problems.push(`${page.id} (${page.beat}) omitted ${page.held.length} held text pieces.`);
      return [];
    }
    const pictures = picturesFor(page.layout, page.beat, sample.id, usedPictures, page.copy);
    const slide = makeSlide(library, { ...style, layout: page.layout, copy: page.copy, pictures, title: page.beat });
    for (const box of slide.boxes) {
      if (box.type !== 'text') continue;
      const font = metrics.get(box.fontFile);
      assert.ok(font, `Missing font metrics for ${box.fontFile}.`);
      const fit = fitPositionedText(box, font);
      if (!fit.fits) problems.push(`${page.id} ${page.layout.id}/${box.id} has ${fit.overflowX.toFixed(2)} × ${fit.overflowY.toFixed(2)} px overflow and ${fit.missingCodePoints.length} missing code points.`);
      if (!fit.missingCodePoints.length) box.lines = fit.lines;
    }
    return [{ beat: page.beat, master: page.masterId, slide }];
  });
  const theme = {
    name: palette.name,
    colors: Object.fromEntries(Object.entries(palette.colors[style.mode]).map(([role, color]) => [role, toHex(color)])),
    fonts: { display: pair.faces.display.canva, body: pair.faces.body.canva },
  };
  const options = { title: sample.title, theme, images: imageBytes };
  const result = await exportDeck(name, pages.map(({ slide }) => slide), options, browserDigest);
  let comparison;
  if (name === 'short-pool-light-night-L') {
    const beats = ['cover', 'logline', 'creator-note', 'synopsis', 'tone'];
    const chosen = pages.slice(0, beats.length);
    assert.deepEqual(chosen.map(({ beat }) => beat), beats, 'The comparison needs the actual five sample opening pages.');
    const proof = await exportDeck('the-pool-at-six', chosen.map(({ slide }) => slide), options, browserDigest, true);
    await exec(process.execPath, ['tools/verify-pptx-contact-sheet.mjs', join(output, 'the-pool-at-six.html'), output, '--full-size']);
    comparison = { ...proof, masters: chosen.map(({ beat, master, slide }) => ({ beat, master, layout: slide.id })) };
  }
  return {
    ...result, sample: sample.id, deckType: recipe.id, palette: palette.id, mode: style.mode, scale: scale.id,
    sourceBlocks: raw.blocks.length, textBoxes: pages.reduce((count, { slide }) => count + slide.boxes.filter(({ type }) => type === 'text').length, 0),
    imageBoxes: pages.reduce((count, { slide }) => count + slide.boxes.filter(({ type }) => type === 'image').length, 0),
    advisories: plan.warnings, problems, comparison,
  };
}

await mkdir(output, { recursive: true });
const samples = new Map(library.samples.map((sample) => [sample.id, copyIn(sample.raw)]));
const results = [];
const failed = [];
const filter = process.argv[2];
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  const browserDigest = await openBrowserExporter(browser);
  for (const recipe of library.recipes) {
    if (filter && filter !== recipe.id) continue;
    const sample = select(library.samples, sampleFor[recipe.id]);
    for (const style of styles) {
      for (const scale of library.scales) {
        try {
          results.push(await verifyCombination(recipe, sample, samples.get(sample.id), style, scale, browserDigest));
        } catch (error) {
          failed.push({ deckType: recipe.id, palette: style.palette, mode: style.mode, scale: scale.id, error: String(error) });
          console.error(failed.at(-1));
        }
      }
    }
  }
} finally {
  await browser.close();
}
const report = {
  decks: results.length, pages: results.reduce((count, result) => count + result.slides, 0),
  textBoxes: results.reduce((count, result) => count + result.textBoxes, 0),
  imageBoxes: results.reduce((count, result) => count + result.imageBoxes, 0),
  decksWithFitProblems: results.filter(({ problems }) => problems.length).length, failed, results,
};
await writeFile(join(output, filter ? `report-${filter}.json` : 'report.json'), JSON.stringify(report, null, 2));
console.log(`${report.decks} decks and ${report.pages} pages, with ${report.decksWithFitProblems} fit exceptions and ${failed.length} failed exports.`);
if (!results.length || failed.length || report.decksWithFitProblems) process.exitCode = 1;
