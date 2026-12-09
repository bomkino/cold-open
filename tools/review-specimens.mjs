import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { toHex, hexToRgb } from '../src/color/index.ts';
import { articleHtml, contactSheet, routeAssets, selectArt, settled } from './contact-sheet.mjs';
import { fitSlide, loadFaces, loadLibrary, makeSlide, sampleCopy } from './library.mjs';
import { sampleArtSources } from './sample-art.mjs';

const library = await loadLibrary();
const metrics = await loadFaces(library.pairs);
const palette = library.palettes.find(({ id }) => id === 'pool-light');
const pair = library.pairs.find(({ id }) => id === 'instrument-dm');
const project = library.samples.find(({ id }) => id === 'the-pool-at-six');
const pictures = await sampleArtSources();
const scale = library.scales.find(({ id }) => id === 'M');
const layouts = ['cover-title-on-color', 'logline-page-turn', 'tone-beside-the-still']
  .map((id) => library.layouts.find((layout) => layout.id === id));
if (layouts.some((layout) => !layout)) throw new Error('The review needs the three sample proof masters.');
const reports = [];
const root = 'build/renders/specimens';
const destination = 'codex/reviews/specimens';
await Promise.all([mkdir(root, { recursive: true }), mkdir(destination, { recursive: true })]);
const browser = await chromium.launch({ headless: true });

function writeReport(specific) {
  return writeFile(`${root}/report${specific.modes.length === 1 ? '-' + specific.modes[0] : ''}.json`, `${JSON.stringify({ ...specific, reports }, null, 2)}\n`);
}

function orderForPalette(palettes) {
  return [...palettes].sort((a, b) => a.genres[0].localeCompare(b.genres[0]) || a.id.localeCompare(b.id));
}

function minimumColorDistance(palettes) {
  const roles = ['paper','accent','ink-muted'];
  let nearest = { distance: Infinity };
  for (let i = 0; i < palettes.length; i++) for (let j = i + 1; j < palettes.length; j++) {
    const a = palettes[i];
    const b = palettes[j];
    const differences = [];
    for (const mode of ['day','night']) for (const role of roles) {
      const left = hexToRgb(toHex(a.colors[mode][role]));
      const right = hexToRgb(toHex(b.colors[mode][role]));
      differences.push(...left.map((value, index) => (value - right[index]) ** 2));
    }
    const distance = Math.sqrt(differences.reduce((total, value) => total + value, 0) / differences.length);
    if (distance < nearest.distance) nearest = { paletteA: a.id, paletteB: b.id, distance };
  }
  return nearest;
}

try {
  const page = await browser.newPage();
  await routeAssets(page);
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('DOM.enable');
  await devtools.send('CSS.enable');
  async function capture(slide, id, fit, typeSample = false) {
    await page.setViewportSize({ width: library.canvas.width, height: library.canvas.height });
    await page.setContent(articleHtml(slide));
    await settled(page);
    const file = `${root}/${id}.png`;
    await page.screenshot({ path: file, animations: 'disabled' });
    const overset = await page.locator('.co-copy').evaluateAll((boxes) => boxes.flatMap((box) =>
      box.firstElementChild.getBoundingClientRect().height > box.clientHeight + 1 ||
      box.firstElementChild.scrollWidth > box.clientWidth + 1 ? [box.getAttribute('data-layer')] : []));
    let type;
    if (typeSample) {
      const { root: { nodeId } } = await devtools.send('DOM.getDocument');
      type = await Promise.all(['title', 'body'].map(async (slot) => {
        const selector = `.co-copy[data-layer="${slot}"]`;
        const child = await devtools.send('DOM.querySelector', { nodeId, selector });
        const { fonts } = await devtools.send('CSS.getPlatformFontsForNode', child);
        const { fontFamily, fontWeight } = await page.locator(selector).evaluate((element) => {
          const style = getComputedStyle(element);
          return { fontFamily: style.fontFamily, fontWeight: Number(style.fontWeight) };
        });
        const expected = slide.boxes.find((box) => box.type === 'text' && box.id === slot);
        if (fontWeight !== expected.fontWeight || !fonts.length || fonts.some(({ isCustomFont }) => !isCustomFont)) {
          throw new Error(`${id}/${slot} uses an unexpected font or weight.`);
        }
        return { slot, fontFamily, fontWeight, fonts };
      }));
    }
    reports.push({ id, overset, type, measured: fit.filter((item) => !item.fits).map(({ id, slack }) => ({ slot: id, slack })) });
    return { id, file };
  }

  const modeFilter = process.argv.find((argument) => argument.startsWith('--mode='))?.slice(7);
  if (modeFilter && modeFilter !== 'day' && modeFilter !== 'night') throw new Error('Choose day or night for --mode.');
  const modes = modeFilter ? [modeFilter] : ['day', 'night'];
  for (const mode of modes) {
    const tiles = [];
    for (const current of orderForPalette(library.palettes)) {
      for (const layout of layouts) {
        const artProject = project;
        const copy = sampleCopy(layout, artProject);
        const tone = layout.beat === 'tone';
        if (tone) copy['main-copy'] = artProject.rawExpected.find(({ beat }) => beat === 'tone').text;
        const example = tone ? { pictures: { 'tone-still': 'detail-pool-sock-and-block' } } : undefined;
        const { slide, fit } = fitSlide(makeSlide(library, { layout, palette: current, pair, scale, mode,
          copy, pictures: selectArt(layout, artProject, pictures, [], layout, example) }), metrics);
        tiles.push(await capture(slide, `${current.id}-${layout.beat}-${mode}`, fit));
      }
    }
    for (let i = 0; i < tiles.length; i += 12) {
      await contactSheet(page, tiles.slice(i,i+12), `${destination}/palettes-${mode}-${String(i/12+1).padStart(2,'0')}.jpg`);
    }
    console.log(`Rendered ${tiles.length} ${mode} palette specimens.`);
  }

  const typeTiles = [];
  const typeLayout = {
    id: 'type-specimen', name: 'Title and body specimen', background: 'paper', modes: ['day','night'],
    layers: [
      { type: 'text', id: 'title', beat: 'title', role: 'display', color: 'ink', box: { x: 8, y: 10, w: 176, h: 38 }, align: 'left', anchor: 'bottom' },
      { type: 'text', id: 'body', beat: 'logline', role: 'body', color: 'ink', box: { x: 8, y: 54, w: 126, h: 45 }, align: 'left', anchor: 'top' },
    ].map((layer) => layer.type === 'text' ? { ...layer, teaching: { placeholder: '', example: '', caveat: '', minWords: 0, maxWords: 50 } } : layer),
  };
  for (const [index, current] of library.pairs.entries()) {
    const example = library.samples.find((sample) => current.genres.includes(sample.genre)) ?? library.samples[index % library.samples.length];
    const body = example.blocks.find(({ beat }) => beat === 'logline').text.replace(/(\p{L})'(?=\p{L})/gu, '$1’');
    const { slide, fit } = fitSlide(makeSlide(library, { layout: typeLayout, palette, scale, mode: index % 2 ? 'night' : 'day',
      pair: current, copy: { title: example.title, body } }), metrics);
    typeTiles.push(await capture(slide, current.id, fit, true));
  }
  for (let i = 0; i < typeTiles.length; i += 12) {
    await contactSheet(page, typeTiles.slice(i,i+12), `${destination}/type-${String(i/12+1).padStart(2,'0')}.jpg`);
  }
  await writeReport({ palettes: library.palettes.length, pairs: library.pairs.length, modes, closestPaletteRoles: minimumColorDistance(library.palettes) });
  const issues = reports.filter((row) => row.overset.length || row.measured.length);
  console.log(`Rendered ${typeTiles.length} type specimens, ${issues.length}/${reports.length} specimens reported fit findings.`);
  if (issues.length) process.exitCode = 1;
} finally {
  await browser.close();
}
