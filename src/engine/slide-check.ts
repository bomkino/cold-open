import { contrast } from '../color/index.ts';
import { patternRules } from '../copyin/rules.ts';
import { placeImage } from './resolve.ts';
import { fitPositionedText, fitText, isLoneShortWord } from './text-fit.ts';
import type { FontMetrics } from './text-metrics.ts';
import type { PositionedBox, PositionedText, Rect, Slide } from './types.ts';

export interface SlideCheckPage {
  number: number;
  slide?: Slide;
  held?: number;
  intentionalPictureLayers?: ReadonlySet<string>;
}

export interface PictureIdentity {
  key: string;
  standIn?: boolean;
}

export interface SlideFinding {
  code: 'held-copy' | 'missing-layout' | 'writing-prompt' | 'missing-font' | 'overset' | 'missing-glyphs' |
    'lone-word' | 'missing-picture' | 'picture-repeat' | 'folio' | 'contrast' | 'contrast-unchecked';
  level: 'review' | 'unchecked' | 'info';
  page: number;
  layer?: string;
  message: string;
}

export interface SlideCheckReport {
  pages: number;
  slides: number;
  textBoxes: number;
  numericFolios: number;
  flatContrast: number;
  sampledContrast: number;
  findings: SlideFinding[];
}

const hardBreak = /\r\n|[\r\n\u2028\u2029]/u;
const bodyRoles = new Set(['body', 'subtitle']);
const displayRoles = new Set(['display', 'title', 'quote']);

export function isWritingPrompt(box: PositionedBox): boolean {
  return box.type === 'text' && box.placeholder && box.teaching.maxWords > 0 && box.beat !== 'page-heading' && box.role !== 'folio';
}

export function overlaps(first: Rect, second: Rect): boolean {
  return first.x < second.x + second.w && second.x < first.x + first.w &&
    first.y < second.y + second.h && second.y < first.y + first.h;
}

function covers(surface: Rect, box: Rect): boolean {
  return surface.x <= box.x && surface.y <= box.y &&
    surface.x + surface.w >= box.x + box.w && surface.y + surface.h >= box.y + box.h;
}

/** Area actually painted by an image or shape, including the contain inset. */
export function paintedBounds(box: PositionedBox): Rect | undefined {
  if (box.type === 'text' || box.type === 'shape' && box.opacity === 0) return undefined;
  if (box.type === 'image' && box.asset) return placeImage(box.asset, box, box.focal, box.fit).target;
  return box;
}

/** Return the actual uniform background when layer geometry establishes it. */
export function flatTextBackground(slide: Slide, index: number): string | undefined {
  const text = slide.boxes[index];
  if (text?.type !== 'text') return undefined;
  for (let current = slide.boxes.length - 1; current >= 0; current--) {
    const layer = slide.boxes[current];
    const bounds = paintedBounds(layer);
    if (!bounds || !overlaps(bounds, text)) continue;
    if (current > index) return undefined;
    return layer.type === 'shape' && layer.shape === 'rect' && layer.opacity === 1 && covers(layer, text)
      ? layer.color : undefined;
  }
  return slide.background;
}

export function contrastFinding(page: number, box: PositionedText, ratio: number, sampled = false): SlideFinding | undefined {
  // Match the conservative thresholds used for native bank proofs.
  const floor = box.size >= 32 || (box.fontWeight >= 700 && box.size >= 24) ? 3 : 4.5;
  if (ratio >= floor) return undefined;
  return {
    code: 'contrast', level: 'review', page, layer: box.id,
    message: `${sampled ? 'Lowest sampled contrast' : 'Contrast'} is ${ratio.toFixed(2)} to 1. Aim for at least ${floor} to 1.`,
  };
}

function numericFolio(value: string): { number: number; total?: number } | undefined {
  const numeric = /^(?:page\s+)?(\d+)(?:\s*(?:\/|of\s+)\s*(\d+))?$/iu.exec(value.trim());
  if (numeric) return { number: Number(numeric[1]), ...(numeric[2] ? { total: Number(numeric[2]) } : {}) };
  const section = /^(\d+)\s*\/\s*[\p{L}][\p{L}\s-]*$/u.exec(value.trim());
  return section ? { number: Number(section[1]) } : undefined;
}

function wrappedEndings(box: PositionedText, metrics: FontMetrics, lines: readonly string[]): string[] {
  const prose = bodyRoles.has(box.role) && box.beat !== 'page-heading';
  if (!prose && !displayRoles.has(box.role)) return [];
  const paragraphs = box.text.split(hardBreak);
  if (box.beat === 'scene-excerpt' || paragraphs.some((line) => patternRules.scene.pattern.test(line.trimStart()))) return [];
  const counts = paragraphs.length === 1 ? [lines.length] : paragraphs.map((text) =>
    fitPositionedText({ ...box, text }, metrics, { balance: false }).lines.length);
  if (counts.reduce((sum, count) => sum + count, 0) !== lines.length) return [];
  const endings: string[] = [];
  let firstLine = 0;
  for (const [index, count] of counts.entries()) {
    const last = lines[firstLine + count - 1]?.trim() ?? '';
    firstLine += count;
    if (count <= 1 || !/\S\s+\S/u.test(paragraphs[index])) continue;
    const single = prose ? /^\S+$/u.test(last) && /[\p{L}\p{N}]/u.test(last) : isLoneShortWord(last);
    if (single) endings.push(last);
  }
  return endings;
}

function textFindings(page: number, box: PositionedText, metrics: FontMetrics | undefined): SlideFinding[] {
  const location = { page, layer: box.id };
  if (!metrics) return [{
    ...location, code: 'missing-font', level: 'unchecked', message: `Fit could not be measured with ${box.font}.`,
  }];
  const result = fitPositionedText(box, metrics);
  const lines = box.lines ?? result.lines;
  // The HTML and PowerPoint paths can both receive explicit, already-fitted lines.
  // Measure their actual advances without rewrapping a line that will be locked in.
  const painted = box.lines ? fitText(lines.join('\n'), { ...box, w: Number.MAX_SAFE_INTEGER }, metrics) : result;
  const overflowX = box.lines ? Math.max(0, painted.width - box.w) : painted.overflowX;
  const findings: SlideFinding[] = [];
  if (overflowX > 0.01 || painted.overflowY > 0.01) {
    const excess = [overflowX > 0.01 ? `${overflowX.toFixed(1)} px across` : '',
      painted.overflowY > 0.01 ? `${painted.overflowY.toFixed(1)} px down` : ''].filter(Boolean).join(' and ');
    findings.push({ ...location, code: 'overset', level: 'review', message: `Text exceeds its box by ${excess}.` });
  }
  if (result.missingCodePoints.length) findings.push({
    ...location, code: 'missing-glyphs', level: 'review',
    message: `${box.font} is missing ${result.missingCodePoints.length === 1 ? 'one character' : `${result.missingCodePoints.length} characters`} in this text.`,
  });
  if (!box.placeholder) for (const ending of new Set(wrappedEndings(box, metrics, lines))) findings.push({
    ...location, code: 'lone-word', level: 'review', message: `“${ending}” sits alone on a wrapped line.`,
  });
  return findings;
}

export function checkSlides(
  pages: readonly SlideCheckPage[],
  metrics: ReadonlyMap<string, FontMetrics | undefined>,
  pictures: ReadonlyMap<string, PictureIdentity> = new Map(),
): SlideCheckReport {
  const slides = pages.filter(({ slide }) => slide).length;
  const report: SlideCheckReport = { pages: pages.length, slides, textBoxes: 0, numericFolios: 0,
    flatContrast: 0, sampledContrast: 0, findings: [] };
  const firstPicture = new Map<string, { page: number; layer: string }>();
  let exportNumber = 0;
  for (const { number: page, slide, held, intentionalPictureLayers } of pages) {
    const { findings } = report;
    if (held) findings.push({ page, code: 'held-copy', level: 'review',
      message: held === 1 ? 'One writing section still needs room.' : `${held} writing sections still need room.` });
    if (!slide) {
      if (!held) findings.push({ page, code: 'missing-layout', level: 'review', message: 'This page still needs a layout.' });
      continue;
    }
    exportNumber++;
    for (const [index, box] of slide.boxes.entries()) {
      const location = { page, layer: box.id };
      if (box.type === 'image') {
        if (!box.asset) {
          findings.push({ ...location, code: 'missing-picture', level: 'review', message: 'This picture frame still needs a still.' });
          continue;
        }
        const identity = pictures.get(box.asset.src);
        if (identity?.standIn) continue;
        const key = identity?.key ?? box.asset.src;
        const previous = firstPicture.get(key);
        if (!previous) firstPicture.set(key, location);
        else findings.push({
          ...location, code: 'picture-repeat', level: intentionalPictureLayers?.has(box.id) ? 'info' : 'review',
          message: previous.page === page ? 'This still also appears in another frame on this page.' : `This still also appears on page ${previous.page}.`,
        });
      }
      if (box.type !== 'text') continue;
      if (!box.text.trim()) continue;
      report.textBoxes++;
      if (isWritingPrompt(box)) findings.push({ ...location, code: 'writing-prompt', level: 'review',
        message: 'This field still contains a writing prompt.' });
      findings.push(...textFindings(page, box, metrics.get(box.fontFile)));
      const background = flatTextBackground(slide, index);
      if (background) {
        report.flatContrast++;
        const failure = contrastFinding(page, box, contrast(box.color, background));
        if (failure) findings.push(failure);
      }
      const folio = box.role === 'folio' && !box.placeholder ? numericFolio(box.text) : undefined;
      if (folio) {
        report.numericFolios++;
        if (folio.number !== exportNumber || folio.total !== undefined && folio.total !== slides) findings.push({
          ...location, code: 'folio', level: 'review',
          message: `This folio gives ${folio.number}${folio.total === undefined ? '' : ` of ${folio.total}`}. The export position is ${exportNumber} of ${slides}.`,
        });
      }
    }
  }
  return report;
}

export function checkPdfSize(bytes: number): { bytes: number; withinSmallTarget: boolean; withinEmailTarget: boolean } {
  if (!Number.isSafeInteger(bytes) || bytes < 0) throw new RangeError('Use the saved PDF’s size in bytes.');
  return { bytes, withinSmallTarget: bytes <= 5_000_000, withinEmailTarget: bytes < 20_000_000 };
}
