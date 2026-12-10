import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { layoutStage } from '../src/engine/grid.ts';
import { fitPositionedText, isLoneShortWord } from '../src/engine/text-fit.ts';
import { fontStyles, renderSlide, slideStyles } from '../src/render-html/index.ts';
import { applyVariant } from '../src/variants/index.ts';
import { copyCandidates, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';
import { routeAssets, settled } from './contact-sheet.mjs';
import { readJson } from './schema.mjs';

const library = await loadLibrary();
const examples = await compileLayoutExamples(library.layouts, library.samples, await readJson('library/images/manifest.json'));
const includeVariants = process.argv.includes('--with-variants');
const wantedFamily = process.argv.find((value, index) => index > 1 && !value.startsWith('--'));
const layouts = library.layouts.filter((layout) => !wantedFamily || layout.family === wantedFamily || layout.id === wantedFamily);
if (!layouts.length) throw new Error('No matching layouts for the fit audit.');
const firstPalette = library.palettes.find(({ id }) => id === 'pool-light');
const styles = ['instrument-dm','barlow-work'].map((id) => library.pairs.find((pair) => pair.id === id));
const metrics = await loadFaces(library.pairs);
const origin = 'http://cold-open-contacts.local';
const tight = new Set(['display', 'title', 'quote']);
const report = { layoutCount: layouts.length, ownBoxes: 0, browserBoxes: 0, zeroSlack: 0, differences: [], overflows: [], loneWords: [], outOfBudget: 0 };
const cache = new Map();

function ownFit(box) {
  const signature = JSON.stringify([box.fontFile, box.text, box.w, box.h, box.role, box.size, box.lineHeight, box.letterSpacing]);
  let result = cache.get(signature);
  if (!result) {
    result = fitPositionedText(box, metrics.get(box.fontFile));
    cache.set(signature, result);
  }
  return result;
}

function reportScope(context, box, fit) {
  const id = `${context}/${box.id}`;
  report.ownBoxes++;
  if (!fit.fits) report.overflows.push({ id, origin:'metrics', overflowX: fit.overflowX, overflowY: fit.overflowY, missing: fit.missingCodePoints });
  if (fit.slackLines < 1) report.zeroSlack++;
  if (tight.has(box.role) && fit.lines.length > 1 && isLoneShortWord(fit.lines.at(-1))) report.loneWords.push(id);
}

function copies(layout, project) {
  const value = {};
  for (const slot of layout.layers) if (slot.type === 'text') {
    const data = copyCandidates(slot, project);
    const available = project.blocks.filter((block) => block.beat === slot.beat || block.beat === 'cover' && slot.beat === 'title');
    report.outOfBudget += available.filter((block) => block.words > slot.teaching.maxWords).length;
    value[slot.id] = data.sort((left, right) => right.length - left.length)[0];
  }
  return value;
}

async function measure(page, batch) {
  if (!batch.length) return;
  const fontUrl = (path) => `${origin}/${path}`;
  const markup = batch.map(({ slide }, index) => `<div data-proof="${index}">${renderSlide(slide)}</div>`).join('');
  await page.setContent(`<!doctype html><html><head><style>body{margin:0}${slideStyles}${fontStyles(batch.map(({ slide }) => slide), { fontUrl })}</style></head><body>${markup}</body></html>`);
  await settled(page);
  const native = await page.locator('[data-proof]').evaluateAll((proofs) => proofs.map((proof) =>
    [...proof.querySelectorAll('.co-copy')].map((box) => {
      const child = box.firstElementChild;
      const height = child.getBoundingClientRect().height;
      const lineHeight = Number.parseFloat(getComputedStyle(child).lineHeight);
      const lines = Math.round(height / lineHeight);
      const overflowY = Math.max(0, height - box.clientHeight);
      const overflowX = Math.max(0, child.scrollWidth - box.clientWidth);
      return { id: box.getAttribute('data-layer'), lines, overflowX, overflowY };
    })));
  for (const [index, result] of native.entries()) {
    const { label, fits } = batch[index];
    for (const box of result) {
      report.browserBoxes++;
      const predicted = fits.get(box.id);
      const distance = Math.abs(box.lines - predicted);
      if (distance) report.differences.push({ id: `${label}/${box.id}`, native: box.lines, measured: predicted, distance });
      if (Math.max(box.overflowX,box.overflowY) > 1) report.overflows.push({ ...box, id: `${label}/${box.id}`, origin: 'browser' });
    }
  }
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await routeAssets(page);
  const variantIndex = includeVariants ? await readJson('library/variant-index.json') : {};
  const batch = [];
  for (const master of layouts) {
    const stage = layoutStage(master, library.canvas, library.grid);
    const cases = [master,...(variantIndex[master.id] ?? []).map((item) => applyVariant(master, item, stage))];
    for (const layout of cases) {
      const projects = library.samples.filter((sample) => layout.deckTypes.includes(sample.deckType));
      if (!projects.length) projects.push(library.samples[0]);
      for (const project of projects) {
        const input = [{ copy: copies(layout, project), suffix: '' }];
        const example = examples[master.id];
        if (example?.sample === project.id) input.push({ copy: sampleCopy(layout, project, example), suffix: '/example' });
        for (const { copy, suffix } of input) {
          for (const scale of library.scales) {
            for (const [index, pair] of library.pairs.entries()) {
              const mode = index % 2 ? 'night' : 'day';
              const slide = makeSlide(library, { layout, pair, scale, mode, palette: firstPalette, copy });
              const label = `${layout.id}/${project.id}/${pair.id}/${scale.id}${suffix}`;
              const fits = new Map();
              for (const box of slide.boxes.filter(({type})=>type==='text')) {
                const measured = ownFit(box);
                reportScope(label,box,measured);
                fits.set(box.id, measured.lines.length);
              }
              if (styles.some((style) => style.id === pair.id)) batch.push({ slide, label, fits });
              if (batch.length >= 28) await measure(page, batch.splice(0));
            }
          }
        }
      }
    }
  }
  await measure(page, batch);
} finally {
  await browser.close();
}
await mkdir('build', { recursive: true });
await writeFile(`build/fit${wantedFamily ? `-${wantedFamily}` : ''}.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`${report.ownBoxes} measured boxes, ${report.browserBoxes} Chromium boxes; ${report.overflows.length} oversets, ${report.loneWords.length} short final lines, ${report.differences.filter(({distance})=>distance>1).length} differences above one line.`);
if (report.overflows.length || report.loneWords.length || report.differences.some(({ distance }) => distance > 1)) process.exitCode = 1;
