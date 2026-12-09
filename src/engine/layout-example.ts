import { supplementalPages } from '../copyin/rules.ts';
import type { Layout, SampleBlock, SampleProject } from './types.ts';

export interface LayoutExample {
  sample: string;
  copy: Record<string, string>;
  pictures: Record<string, string>;
  illustrative: boolean;
}

export function sampleBlocks(sample: SampleProject): readonly SampleBlock[] {
  return [...sample.blocks, ...(sample.stories?.lean ?? []), ...(sample.stories?.expansive ?? []), ...sample.rawExpected];
}

export function layoutExampleCopy(layout: Layout, sample: SampleProject | undefined, example?: LayoutExample) {
  const configured = sample?.id === example?.sample ? example : undefined;
  const copy: Record<string, string> = {};
  const used = new Set(Object.values(configured?.copy ?? {}));
  const blocks = sample ? sampleBlocks(sample) : [];
  const slots = layout.layers.filter((layer) => layer.type === 'text');
  const usesRaw = slots.some(({ beat }) => supplementalPages.get(beat) === layout.beat && sample?.rawExpected.some((block) => block.beat === beat));
  const sources = sample && usesRaw ? [...sample.rawExpected, ...blocks] : blocks;
  let illustrative = configured?.illustrative ?? false;

  for (const slot of slots) {
    const { id, beat, hideWhenEmpty, teaching } = slot;
    const explicit = configured?.copy[id];
    if (explicit !== undefined) {
      copy[id] = explicit;
      continue;
    }
    if (beat === 'page-heading' || slot.role === 'folio') {
      copy[id] = teaching.placeholder;
      continue;
    }
    const sourceBeat = beat === 'title' ? 'cover' : beat;
    const value = sources.find((block) => block.beat === sourceBeat && !used.has(block.text) &&
      block.words >= teaching.minWords && block.words <= teaching.maxWords);
    if (value) {
      copy[id] = value.text;
      used.add(value.text);
    } else if (!hideWhenEmpty) {
      copy[id] = teaching.example;
      illustrative = true;
    }
  }

  return { copy, illustrative };
}
