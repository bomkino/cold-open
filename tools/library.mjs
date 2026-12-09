import { readFile } from 'node:fs/promises';
import { jsonFiles, readJson } from './schema.mjs';
import { resolve } from '../src/engine/resolve.ts';
import { fitPositionedText } from '../src/engine/text-fit.ts';
import { readFontMetrics } from '../src/engine/text-metrics.ts';
import { supplementalPages } from '../src/copyin/rules.ts';
import { copyIn, countWords } from '../src/copyin/index.ts';

export async function collection(directory) {
  return Promise.all((await jsonFiles(directory)).map(readJson));
}

export async function loadLibrary() {
  const [canvas, grid, typeRoles, layouts, samples, palettes, pairs, scales, recipes] = await Promise.all([
    readJson('library/tokens/canvas.json'), readJson('library/tokens/grid.json'), readJson('library/tokens/type-roles.json'),
    collection('library/layouts'), collection('library/samples'), collection('library/palettes'),
    collection('library/fontpairs'), collection('library/scales'), collection('library/recipes'),
  ]);
  return { canvas, grid, typeRoles, layouts, samples, palettes, pairs, scales, recipes };
}

export async function loadFaces(pairs) {
  const faces = [...new Set(pairs.flatMap((pair) => Object.values(pair.faces).map((face) => face.preview)))];
  return new Map(await Promise.all(faces.map(async (path) => [path, readFontMetrics(await readFile(path.replace(/\.woff2$/u, '.ttf')))])));
}

const fallbacks = { title: 'cover', 'page-heading': null };
const pastedCopy = new WeakMap();

export function copyCandidates(layer, project) {
  if (!pastedCopy.has(project)) {
    pastedCopy.set(project, copyIn(project.raw).blocks.map((block) => {
      const text = block.label && block.contextualLabel ? `${block.label}\n${block.text}` : block.text;
      return { beat: block.beat, text, words: countWords(text) };
    }));
  }
  const variants = project.stories ? [...project.stories.lean, ...project.stories.expansive] : [];
  const possible = [...project.blocks, ...variants, ...pastedCopy.get(project)].filter((block) =>
    (block.beat === layer.beat || block.beat === fallbacks[layer.beat]) &&
    block.words >= layer.teaching.minWords && block.words <= layer.teaching.maxWords);
  return possible.length ? [...new Set(possible.map(({ text }) => text))] : [layer.beat === 'page-heading' ? layer.teaching.placeholder : layer.teaching.example];
}

export function sampleCopy(layout, sample) {
  const usesRawFields = layout.layers.some((layer) => layer.type === 'text' && supplementalPages.get(layer.beat) === layout.beat &&
    sample.rawExpected.some((block) => block.beat === layer.beat));
  return Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text').map((slot) => {
    const field = usesRawFields ? sample.rawExpected.find((block) =>
      (block.beat === slot.beat || block.beat === fallbacks[slot.beat]) && block.words <= slot.teaching.maxWords) : undefined;
    return [slot.id, field?.text ?? copyCandidates(slot, sample).sort((a, b) => b.length - a.length)[0]];
  }));
}

export function fitSlide(slide, metrics) {
  const fit = [];
  const boxes = slide.boxes.map((box) => {
    const font = box.type === 'text' && metrics.get(box.fontFile);
    if (!font) return box;
    const measured = fitPositionedText(box, font);
    fit.push({ id: box.id, ...measured });
    return measured.fits ? { ...box, lines: measured.lines } : box;
  });
  return { slide: { ...slide, boxes }, fit };
}

export function makeSlide(library, options) {
  const { layout, palette, scale, pair, mode, copy, pictures, plates, title } = options;
  return resolve({ ...library, layout, palette, scale, fontPair: pair, mode, copy, pictures, plates, title });
}
