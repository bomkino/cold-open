import type { FontRef, FontWeightName, searchFonts } from '@canva/asset';
import type { Slide } from '../engine/types.ts';

export type CanvaFontRef = (family: string, weight: FontWeightName) => FontRef | undefined;

const weights: Readonly<Record<number, FontWeightName>> = {
  100: 'thin', 200: 'extralight', 300: 'light', 400: 'normal', 500: 'medium',
  600: 'semibold', 700: 'bold', 800: 'ultrabold', 900: 'heavy',
};

export function canvaFontWeight(weight: number): FontWeightName {
  const name = weights[weight];
  if (!name) throw new RangeError(`Unsupported Canva font weight ${weight}.`);
  return name;
}

function familyKey(family: string): string {
  return family.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

export async function lookupCanvaFonts(slides: readonly Slide[], search: typeof searchFonts): Promise<CanvaFontRef> {
  const queries = new Map<string, { name: string; weights: Set<FontWeightName> }>();
  for (const slide of slides) {
    for (const box of slide.boxes) {
      if (box.type !== 'text' || !box.text) continue;
      const key = familyKey(box.canvaFont);
      const weight = canvaFontWeight(box.fontWeight);
      const query = queries.get(key);
      if (query) query.weights.add(weight);
      else queries.set(key, { name: box.canvaFont.trim(), weights: new Set([weight]) });
    }
  }

  const refs = new Map<string, Map<FontWeightName, FontRef>>();
  for (const [key, query] of queries) {
    const matches = new Map<FontWeightName, FontRef>();
    const { pages } = await search({ query: query.name });
    for await (const fonts of pages) {
      for (const font of fonts) {
        if (familyKey(font.name) !== key) continue;
        for (const { weight, styles } of font.weights) {
          if (query.weights.has(weight) && !matches.has(weight) && styles.includes('normal')) {
            matches.set(weight, font.ref);
          }
        }
      }
      if (matches.size === query.weights.size) break;
    }
    refs.set(key, matches);
  }
  return (family, weight) => refs.get(familyKey(family))?.get(weight);
}
