import { supplementalPages } from '../copyin/rules.js';
export function sampleBlocks(sample) {
    return [...sample.blocks, ...(sample.stories?.lean ?? []), ...(sample.stories?.expansive ?? []), ...sample.rawExpected];
}
export function layoutExampleCopy(layout, sample, example) {
    const configured = sample?.id === example?.sample ? example : undefined;
    const copy = {};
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
        }
        else if (!hideWhenEmpty) {
            copy[id] = teaching.example;
            illustrative = true;
        }
    }
    return { copy, illustrative };
}
