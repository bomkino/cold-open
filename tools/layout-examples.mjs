import { sampleBlocks } from '../src/engine/layout-example.ts';
import { countWords } from '../src/copyin/index.ts';
import { jsonFiles, readJson } from './schema.mjs';

const normalizeSpace = (text) => text.trim().replace(/\s+/gu, ' ');

export async function compileLayoutExamples(layouts, samples, images, onlyIds) {
  const files = await jsonFiles('library/layout-examples').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  });
  const examples = {};
  const byLayout = new Map(layouts.map((layout) => [layout.id, layout]));
  const bySample = new Map(samples.map((sample) => [sample.id, sample]));
  const byImage = new Map(images.map((image) => [image.id, image]));
  for (const file of files) for (const [id, example] of Object.entries(await readJson(file))) {
    if (onlyIds && !onlyIds.has(id)) continue;
    if (Object.hasOwn(examples, id)) throw new Error(`${file}: duplicate layout example ${id}.`);
    const layout = byLayout.get(id);
    const sample = bySample.get(example.sample);
    if (!layout || !sample) throw new Error(`${file}: ${id} needs a known master and sample.`);
    const blocks = new Map(sampleBlocks(sample).map((block) => [block.id, block]));
    const copy = {};
    let illustrative = false;
    for (const [slot, reference] of Object.entries(example.copy ?? {})) {
      const layer = layout.layers.find((layer) => layer.id === slot && layer.type === 'text');
      const source = reference.block && blocks.get(reference.block);
      const text = reference.text ?? source?.text;
      const labeledSource = source?.label ? `${source.label}\n${source.text}` : source?.text;
      const exactWords = labeledSource && text && normalizeSpace(labeledSource).includes(normalizeSpace(text));
      if (!layer || !text || (reference.block && !exactWords)) {
        throw new Error(`${file}: ${id}/${slot} needs copy from its own sample or a supplied illustration.`);
      }
      const words = countWords(text);
      if (words < layer.teaching.minWords || words > layer.teaching.maxWords) {
        throw new Error(`${file}: ${id}/${slot} has ${words} words outside its ${layer.teaching.minWords}–${layer.teaching.maxWords} budget.`);
      }
      copy[slot] = text;
      illustrative ||= !reference.block && layer.beat !== 'page-heading' && layer.role !== 'folio';
    }
    const pictures = example.pictures ?? {};
    for (const [slot, picture] of Object.entries(pictures)) {
      if (byImage.get(picture)?.film !== sample.id || !layout.layers.some((layer) => layer.type === 'image' && layer.id === slot)) {
        throw new Error(`${file}: ${id}/${slot} needs a picture from ${sample.id}.`);
      }
    }
    examples[id] = { sample: sample.id, copy, pictures, illustrative };
  }
  return examples;
}
