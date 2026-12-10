import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { contrast } from '../src/color/index.ts';
import { countWords } from '../src/copyin/index.ts';
import { deriveGrid, layoutGeometry, layoutStage } from '../src/engine/grid.ts';
import { contrastFinding, flatTextBackground } from '../src/engine/slide-check.ts';
import { fitPositionedText, isLoneShortWord } from '../src/engine/text-fit.ts';
import { applyVariant } from '../src/variants/index.ts';
import { auditLayout, auditTypeScales } from './check-library.mjs';
import { collection, copyCandidates, fitSlide, loadFaces, makeSlide, sampleCopy } from './library.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';
import { readJson, validateJson } from './schema.mjs';

const displayRoles = new Set(['display', 'title', 'quote']);
const hardBreak = /\r\n|[\r\n\u2028\u2029]/u;

function teachingIssues(slots) {
  const issues = [];
  for (const layer of slots) {
    const { minWords, maxWords, placeholder, example } = layer.teaching;
    const words = countWords(example);
    if (words < minWords || words > maxWords) {
      issues.push(`${layer.id}/teaching.example has ${words} words. Use ${minWords}–${maxWords} or update the budget.`);
    }
    if (!placeholder.trim()) issues.push(`${layer.id}/teaching.placeholder needs a visible writing prompt.`);
  }
  return issues;
}

function caseCopy(layer, samples, chosen) {
  const cases = new Map();
  const add = (text, source) => {
    if (text && !cases.has(text)) cases.set(text, source);
  };
  add(chosen, 'gallery example');
  add(layer.teaching.example, 'teaching example');
  if (!layer.hideWhenEmpty) add(layer.teaching.placeholder, 'writing prompt');
  for (const sample of samples) for (const text of copyCandidates(layer, sample)) add(text, `${sample.id} sample or paste`);
  return cases;
}

function fitIssues(slots, library, grid, samples, bound, metrics, prefix, report) {
  for (const layer of slots) {
    const fontRole = library.typeRoles[layer.role].font;
    const faces = new Map(library.pairs.map((pair) => [pair.faces[fontRole].preview, pair.id]));
    const cases = caseCopy(layer, samples, bound?.[layer.id]);
    for (const [text, source] of cases) for (const scale of library.scales) for (const [file, pair] of faces) {
      const font = metrics.get(file);
      const box = { text, role: layer.role, beat: layer.beat, w: layer.box.w * grid.step, h: layer.box.h * grid.step, ...scale.roles[layer.role] };
      const fitted = fitPositionedText(box, font);
      const where = `${prefix}${layer.id} · ${source} · ${pair}/${scale.id}`;
      report.fitChecks++;
      if (!fitted.fits) {
        const overset = [fitted.overflowX ? `${fitted.overflowX.toFixed(1)} px across` : '',
          fitted.overflowY ? `${fitted.overflowY.toFixed(1)} px down` : ''].filter(Boolean).join(' and ');
        if (overset) report.issues.push(`${where} exceeds the box by ${overset}. Give it room or shorten the example.`);
        if (fitted.missingCodePoints.length) {
          const codes = fitted.missingCodePoints.map((point) => `U+${point.toString(16).toUpperCase().padStart(4, '0')}`).join(', ');
          report.issues.push(`${where} needs characters ${codes} in ${file}.`);
        }
      }
      if (displayRoles.has(layer.role) && fitted.lines.length > 1 && isLoneShortWord(fitted.lines.at(-1))) {
        const lastParagraph = text.split(hardBreak).at(-1).trim();
        if (/\S\s+\S/u.test(lastParagraph)) report.issues.push(`${where} leaves “${fitted.lines.at(-1)}” on its own line. Adjust the measure.`);
      }
    }
  }
}

function nominalContrast(layout, library, copy, pictures, prefix, report) {
  const pair = library.pairs[0];
  const scale = library.scales.find(({ id }) => id === 'S') ?? library.scales[0];
  const lightestWeight = Object.fromEntries(Object.entries(library.typeRoles).map(([role, tokens]) =>
    [role, Math.min(...library.pairs.map(({ faces }) => faces[tokens.font].weight))]));
  const weak = new Map();
  const deferred = new Set();
  for (const palette of library.palettes) for (const mode of layout.modes) {
    const slide = makeSlide(library, { layout, palette, pair, scale, mode, copy, pictures });
    for (const [index, box] of slide.boxes.entries()) {
      if (box.type !== 'text') continue;
      const surface = flatTextBackground(slide, index);
      if (!surface) {
        deferred.add(`${prefix}${box.id}`);
        continue;
      }
      report.flatChecks++;
      const ratio = contrast(box.color, surface);
      const finding = contrastFinding(1, { ...box, fontWeight: lightestWeight[box.role] }, ratio);
      if (finding && (!weak.has(box.id) || ratio < weak.get(box.id).ratio)) weak.set(box.id, { ratio, mode, palette: palette.id, finding });
    }
  }
  for (const [id, { mode, palette, finding }] of weak) {
    report.issues.push(`${prefix}${id} · ${palette}/${mode} · ${finding.message} Adjust its text color role or its surface.`);
  }
  report.layeredContrast.push(...deferred);
}

async function nativeProofs(layout, library, geometry, gallery, report) {
  const [{ chromium }, { articleHtml, pictureContrast, routeAssets, settled }, { captureProof }, projectStyles] = await Promise.all([
    import('playwright'), import('./contact-sheet.mjs'), import('./native-proof.mjs'), readJson('library/images/deck-art.json'),
  ]);
  const style = projectStyles[gallery.sample?.id]?.style;
  const palette = library.palettes.find(({ id }) => id === (style?.palette ?? 'pool-light')) ?? library.palettes[0];
  const pair = library.pairs.find(({ id }) => id === (style?.pair ?? 'instrument-dm')) ?? library.pairs[0];
  const scale = library.scales.find(({ id }) => id === 'M') ?? library.scales[0];
  const root = `build/renders/check-layout/${layout.id}`;
  await mkdir(root, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: geometry.canvas.width, height: geometry.canvas.height } });
    await routeAssets(context);
    for (const mode of layout.modes) {
      const slide = makeSlide(library, { layout, palette, pair, scale, mode, copy: gallery.copy, pictures: gallery.pictures });
      const rendered = fitSlide(slide, gallery.metrics).slide;
      const page = await context.newPage();
      try {
        await page.setContent(articleHtml(rendered));
        await settled(page);
        const file = `${root}/${mode}.png`;
        await captureProof(page, file);
        report.proofs.push(`${file} · ${palette.id}/${pair.id}/${scale.id}`);
        const nativeOversets = await page.locator('.co-copy').evaluateAll((slots) => slots.flatMap((slot) => {
          const content = slot.firstElementChild;
          const width = content.scrollWidth - slot.clientWidth;
          const height = content.getBoundingClientRect().height - slot.getBoundingClientRect().height;
          return Math.max(width, height) > 1 ? [{ id: slot.dataset.layer, width, height }] : [];
        }));
        for (const { id, width, height } of nativeOversets) {
          report.issues.push(`${id} · ${mode} Chromium proof exceeds the box by ${Math.max(0, width).toFixed(1)} px across and ${Math.max(0, height).toFixed(1)} px down.`);
        }
        const photoChecks = rendered.boxes.some((box) => box.type === 'image' && box.asset)
          ? await pictureContrast(page, layout, rendered) : [];
        for (const { id, ratio, minimum, samples } of photoChecks) {
          report.photoChecks += samples;
          if (ratio < minimum) report.issues.push(`${id} · ${mode} Chromium proof has sampled contrast ${ratio.toFixed(2)} to 1. Aim for ${minimum} to 1 under the text.`);
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}

export async function checkLayoutFile(file, { proof = false } = {}) {
  const report = { id: undefined, width: 0, height: 0, step: 0, fitChecks: 0, flatChecks: 0, photoChecks: 0,
    arrangements: 0, proofs: [], unbound: [], layeredContrast: [], issues: [] };
  const schema = await readJson('library/schema/layout.schema.json');
  let layout;
  try { layout = await readJson(file); }
  catch (error) {
    report.issues.push(error instanceof SyntaxError ? `Invalid JSON. ${error.message}` : error.message);
    return report;
  }
  report.issues.push(...validateJson(schema, layout));
  if (report.issues.length) return report;
  report.id = layout.id;
  const [canvas, grid, typeRoles] = await Promise.all(['canvas', 'grid', 'type-roles'].map((token) => readJson(`library/tokens/${token}.json`)));
  const geometry = layoutGeometry(layout, canvas, grid);
  deriveGrid(geometry.canvas, geometry.grid);
  report.width = geometry.canvas.width;
  report.height = geometry.canvas.height;
  report.step = geometry.grid.step;
  const slots = layout.layers.filter(({ type }) => type === 'text');
  report.issues.push(...auditLayout(layout, canvas, grid), ...teachingIssues(slots));
  if (report.issues.length) return report;

  const [palettes, pairs, scales, samples, images] = await Promise.all([
    collection('library/palettes'), collection('library/fontpairs'), collection('library/scales'), collection('library/samples'),
    readJson('library/images/manifest.json'),
  ]);
  const library = { canvas, grid, typeRoles, palettes, pairs, scales };
  const usedRoles = Object.fromEntries(slots.map(({ role }) => [role, typeRoles[role]]));
  report.issues.push(...auditTypeScales(scales, usedRoles));
  if (report.issues.length) return report;
  try {
    const examples = await compileLayoutExamples([layout], samples, images, new Set([layout.id]));
    const example = examples[layout.id];
    const eligible = samples.filter(({ deckType }) => layout.deckTypes.includes(deckType));
    const sample = samples.find(({ id }) => id === example?.sample) ?? eligible[0];
    const copy = sampleCopy(layout, sample, example);
    const pictures = Object.fromEntries(Object.entries(example?.pictures ?? {}).map(([slot, id]) => {
      const asset = images.find((image) => image.id === id);
      return [slot, { ...asset, src: asset.file }];
    }));
    report.unbound = layout.layers.filter(({ type, id }) => type === 'image' && !pictures[id]).map(({ id }) => id);
    const metrics = await loadFaces(pairs);
    const allSlots = Object.fromEntries(slots.map((layer) => [layer.id, copy[layer.id] ?? layer.teaching.example]));
    fitIssues(slots, library, geometry.grid, eligible, copy, metrics, '', report);
    nominalContrast(layout, library, allSlots, pictures, '', report);
    const stage = layoutStage(layout, canvas, grid);
    for (const { id } of layout.axes.arrangements ?? []) {
      const prefix = `axes.arrangements/${id} · `;
      try {
        const alternative = applyVariant(layout, { id: layout.id, values: { arrangement: id } }, stage);
        const issues = auditLayout(alternative, canvas, grid);
        report.issues.push(...issues.map((issue) => `${prefix}${issue}`));
        if (issues.length) continue;
        report.arrangements++;
        fitIssues(alternative.layers.filter(({ type }) => type === 'text'), library, geometry.grid, eligible, copy, metrics, prefix, report);
        nominalContrast(alternative, library, allSlots, pictures, prefix, report);
      } catch (error) {
        report.issues.push(`${prefix}${error.message}`);
      }
    }
    if (proof) await nativeProofs(layout, library, geometry, { sample, copy, pictures, metrics }, report);
  } catch (error) {
    report.issues.push(error.message);
  }
  return report;
}

async function main() {
  const arguments_ = process.argv.slice(2);
  const help = arguments_.includes('--help') || arguments_.includes('-h');
  const files = arguments_.filter((argument) => !argument.startsWith('-'));
  if (help || files.length !== 1 || arguments_.some((argument) => argument.startsWith('-') && argument !== '--proof')) {
    console.log('Run node tools/check-layout.mjs <layout.json> [--proof] from the repository root.');
    process.exitCode = help ? 0 : 1;
    return;
  }
  const [file] = files;
  const report = await checkLayoutFile(file, { proof: arguments_.includes('--proof') });
  if (report.id) console.log(`${report.id} · ${report.width} × ${report.height} px · ${report.step} px grid`);
  if (report.arrangements) console.log(`Checked ${report.arrangements} authored arrangements alongside the base.`);
  if (report.fitChecks || report.flatChecks) console.log(`${report.fitChecks} text measurements · ${report.flatChecks} flat contrast checks.`);
  if (report.unbound.length) console.log(`Gallery images to bind for ${report.unbound.join(', ')}.`);
  if (report.layeredContrast.length) console.log(`Layered text to review against its actual background in ${report.layeredContrast.join(', ')}.`);
  if (report.proofs.length) console.log(report.proofs.join('\n'));
  if (report.photoChecks) console.log(`${report.photoChecks} sampled picture contrast points.`);
  if (report.issues.length) {
    for (const issue of report.issues) console.error(`${file} · ${issue}`);
    process.exitCode = 1;
  } else console.log('Layout check passed. Read the rendered page before sharing it.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { await main(); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
