import { fallbackRules, patternRules, sectionRules } from './rules.ts';
export { copyInRuleCount, namedBeats } from './rules.ts';

export interface SourceRange {
  start: number;
  end: number;
}

export interface CopyBlock {
  id: string;
  beat: string;
  text: string;
  words: number;
  label: string | null;
  confidence: number;
  reason: string;
  range: SourceRange;
  labelRange?: SourceRange;
  headingRange?: SourceRange;
  /** Distinguishes details like an episode number from a generic heading like "Logline". */
  contextualLabel: boolean;
}

export interface CopySegment {
  kind: 'copy' | 'label' | 'syntax' | 'spacing';
  range: SourceRange;
  blockId?: string;
}

export interface CopyInResult {
  source: string;
  blocks: CopyBlock[];
  segments: CopySegment[];
}

interface Line extends SourceRange {
  text: string;
  next: number;
}

interface Match {
  beat: string;
  reason: string;
  confidence: number;
  start: number;
  fixedEnd?: number;
  multiline?: boolean;
  scene?: boolean;
  labelRange?: SourceRange;
  headingRange?: SourceRange;
  contextualLabel?: boolean;
}

const sections = new Map(sectionRules.flatMap(rule => rule.names.map(name => [name, rule] as const)));
const normalizeLabel = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').replace(/[?:]+$/, '').trim();

export function countWords(text: string): number {
  return text.match(/\S+/gu)?.length ?? 0;
}

function linesOf(source: string): Line[] {
  const lines: Line[] = [];
  for (const match of source.matchAll(/([^\r\n\u2028\u2029]*)(\r\n|[\r\n\u2028\u2029]|$)/g)) {
    if (match[0].length === 0) break;
    const start = match.index;
    lines.push({ start, end: start + match[1].length, next: start + match[0].length, text: match[1] });
  }
  return lines;
}

function trimRange(source: string, start: number, end: number): SourceRange {
  const raw = source.slice(start, end);
  const text = raw.trim();
  if (!text) return { start: end, end };
  const trimmedStart = start + raw.length - raw.trimStart().length;
  return { start: trimmedStart, end: trimmedStart + text.length };
}

function section(label: string) {
  const named = sections.get(normalizeLabel(label));
  if (named) {
    const contextualLabel = /^(?:opening|the beginning|ending|the ending|finale|the turn|runtime|duration|running time|genre|stage|status|subject|subject line|email subject)$/i.test(label);
    return { beat: named.beat, reason: named.reason, confidence: 0.98, multiline: named.multiline, contextualLabel };
  }
  for (const rule of [patternRules.episode, patternRules.act, patternRules.characterLabel]) {
    if (rule.pattern.test(label)) return { beat: rule.beat, reason: rule.reason, confidence: 0.96, multiline: true, contextualLabel: true };
  }
}

function labelMatch(
  source: string,
  line: Line,
  nextLine: Line | undefined,
  atParagraph: boolean,
  firstContentLine: boolean,
  scene: boolean,
): Match | undefined {
  const heading = /^(?:\s*)(#{1,6})[ \t]+/.exec(line.text);
  const underline = atParagraph && nextLine !== undefined && /^\s*(?:={3,}|-{3,})\s*$/.test(nextLine.text);
  const marker = /^\s*(?:[•●▪‣]\s*|[-+*]\s+)?/.exec(line.text)?.[0] ?? '';
  const labelStart = line.start + (heading?.[0].length ?? marker.length);
  const lineEnd = heading ? line.start + line.text.replace(/[ \t]+#+[ \t]*$/, '').length : line.end;
  const candidate = source.slice(labelStart, lineEnd);
  const inline = /^([\s\S]{1,105}?)([:：])[ \t\u00a0]*(.*)$/u.exec(candidate);
  const boldField = /^(\*{1,3}|_{1,3})([^*_:：]+)[:：]\1[ \t\u00a0]*(.*)$/u.exec(candidate);

  const labelDetails = (raw: string) => {
    const range = trimRange(source, labelStart, labelStart + raw.length);
    const wrapper = /^(\*{1,3}|_{1,3})(.*)\1$/.exec(source.slice(range.start, range.end));
    if (wrapper) return trimRange(source, range.start + wrapper[1].length, range.end - wrapper[1].length);
    return range;
  };

  if (boldField) {
    const start = lineEnd - boldField[3].length;
    const range = trimRange(source, labelStart + boldField[1].length, labelStart + boldField[1].length + boldField[2].length);
    const field = section(source.slice(range.start, range.end));
    if (field) return {
      ...field, start, labelRange: range,
      headingRange: { start: line.start, end: boldField[3] ? start : line.next },
    };
  }

  if (inline) {
    const range = labelDetails(inline[1]);
    const field = section(source.slice(range.start, range.end));
    if (field && !(heading && /^character$/i.test(source.slice(range.start, range.end)))) {
      const start = lineEnd - inline[3].length;
      return { ...field, start, labelRange: range, headingRange: { start: line.start, end: inline[3] ? start : line.next } };
    }
    const label = source.slice(range.start, range.end);
    if (atParagraph && !scene && !heading && /^[\p{Lu}][\p{L}\p{N} &()’'./-]{1,40}$/u.test(label) && countWords(label) <= 5 && inline[3]) {
      const start = lineEnd - inline[3].length;
      return { ...fallbackRules.heading, confidence: 0.5, start, labelRange: range, contextualLabel: true, headingRange: { start: line.start, end: start } };
    }
  }

  if (!heading && !atParagraph) return;
  const range = labelDetails(candidate.replace(/[:：][ \t]*$/, ''));
  const label = source.slice(range.start, range.end);
  const recognized = section(label);
  const field = recognized ?? (heading || underline
    ? firstContentLine && heading?.[1] === '#' && countWords(label) <= 14 && label
      ? { ...patternRules.cover, confidence: 0.75 }
      : { ...fallbackRules.heading, confidence: 0.5, contextualLabel: true, multiline: true }
    : undefined);
  if (!field) return;
  if (field.beat === 'cover' && !recognized && heading && !underline) {
    return { ...field, start: range.start, fixedEnd: range.end };
  }
  const end = underline ? nextLine.next : line.next;
  return { ...field, start: end, labelRange: range, headingRange: { start: line.start, end } };
}

function paragraph(source: string, lines: Line[], index: number): string {
  let end = lines[index].end;
  for (let next = index + 1; next < lines.length && lines[next].text.trim(); next++) end = lines[next].end;
  return source.slice(lines[index].start, end).trim();
}

function hasProseBelowTitle(source: string, lines: Line[], index: number): boolean {
  const following = lines.findIndex((line, position) => position > index && Boolean(line.text.trim()));
  if (following < 0) return false;
  const prose = paragraph(source, lines, following);
  return countWords(prose) >= 8 && /[.!?][”"’']?$/u.test(prose);
}

function unlabelled(text: string, start: number, isOpeningLine: boolean, isEarlyParagraph: boolean): Match {
  const words = countWords(text);
  if (isOpeningLine && words <= 14 && patternRules.cover.pattern.test(text) && !/[.!?]$/.test(text)) {
    return { ...patternRules.cover, confidence: 0.71, start };
  }
  if (patternRules.note.pattern.test(text)) return { ...patternRules.note, confidence: 0.87, start };
  if (isEarlyParagraph && words >= 8 && words <= 44 && !/[.!?][”"’']?\s+\p{Lu}/u.test(text) && patternRules.logline.pattern.test(text)) {
    return { ...patternRules.logline, confidence: 0.68, start };
  }
  return { ...(words >= 4 ? fallbackRules.story : fallbackRules.notes), confidence: 0.42, start };
}

function sourceSegments(source: string, blocks: CopyBlock[]): CopySegment[] {
  const segments: CopySegment[] = [];
  let position = 0;
  const append = (kind: CopySegment['kind'], start: number, end: number, blockId?: string) => {
    if (end <= start) return;
    segments.push({ kind, range: { start, end }, ...(blockId ? { blockId } : {}) });
  };
  function gap(end: number) {
    const kind = source.slice(position, end).trim() ? 'syntax' : 'spacing';
    append(kind, position, end);
  }
  for (const block of blocks) {
    if (block.labelRange && block.headingRange) {
      gap(block.headingRange.start);
      append('syntax', block.headingRange.start, block.labelRange.start, block.id);
      append('label', block.labelRange.start, block.labelRange.end, block.id);
      append('syntax', block.labelRange.end, block.headingRange.end, block.id);
      position = block.headingRange.end;
    }
    gap(block.range.start);
    append('copy', block.range.start, block.range.end, block.id);
    position = block.range.end;
  }
  gap(source.length);
  return segments;
}

/** Parses the plain text flavor of a paste, preserving the original UTF-16 offsets. */
export function copyIn(source: string): CopyInResult {
  const lines = linesOf(source);
  const blocks: CopyBlock[] = [];
  let active: Match | undefined;
  let nonempty = 0;
  let paragraphs = 0;
  const hasExplicitLogline = lines.some((line, index) => labelMatch(
    source, line, lines[index + 1], index === 0 || !lines[index - 1].text.trim(), false, false,
  )?.beat === 'logline');
  let hasLogline = hasExplicitLogline;

  function finish(end: number) {
    if (!active) return;
    const copyEnd = Math.min(active.fixedEnd ?? end, end);
    let range = trimRange(source, Math.min(active.start, copyEnd), copyEnd);
    let { beat, reason, confidence, labelRange, headingRange, contextualLabel } = active;
    if (range.start === range.end && labelRange) {
      ({ beat, reason } = fallbackRules.emptyHeading);
      confidence = 0.5;
      range = labelRange;
      labelRange = undefined;
      headingRange = undefined;
    }
    if (range.start >= range.end) return;
    const text = source.slice(range.start, range.end);
    blocks.push({
      id: `copy-${(headingRange?.start ?? range.start).toString(36)}`,
      beat, reason, confidence, text, words: countWords(text), range,
      label: labelRange ? source.slice(labelRange.start, labelRange.end) : null,
      labelRange, headingRange, contextualLabel: contextualLabel ?? false,
    });
  }

  for (const [index, line] of lines.entries()) {
    const lineText = line.text.trim();
    if (!lineText) continue;
    if (active?.headingRange && line.start < active.headingRange.end) continue;
    const atParagraph = index === 0 || !lines[index - 1].text.trim();
    if (atParagraph) paragraphs++;
    const found = labelMatch(source, line, lines[index + 1], atParagraph, nonempty === 0, active?.scene ?? false);
    const scene = patternRules.scene.pattern.test(lineText);
    const card = patternRules.characterCard.pattern.test(lineText);
    let next: Match | undefined;
    if (found) {
      next = found;
    } else if (scene && !active?.scene) {
      next = { ...patternRules.scene, confidence: 0.97, start: line.start, scene: true };
    } else if (card && atParagraph && !active?.scene) {
      next = { ...patternRules.characterCard, confidence: 0.91, start: line.start };
    } else if ((!active || atParagraph || active.fixedEnd !== undefined) && !active?.scene) {
      const text = paragraph(source, lines, index);
      const note = patternRules.note.pattern.test(text);
      if (!active || note || !active.multiline) {
        const opening = nonempty === 0 && text === lineText;
        const early = !hasLogline && paragraphs <= 5 && line.start < 800;
        const title = opening && !note && text.length <= 82 && patternRules.titleCaseCover.pattern.test(text) &&
          !patternRules.cover.pattern.test(text) && hasProseBelowTitle(source, lines, index);
        next = title
          ? { ...patternRules.titleCaseCover, confidence: 0.76, start: line.start }
          : unlabelled(text, line.start, opening, early);
      }
    }
    if (next) {
      finish(line.start);
      active = next;
      if (next.beat === 'logline') hasLogline = true;
    }
    nonempty++;
  }
  finish(source.length);
  return { source, blocks, segments: sourceSegments(source, blocks) };
}

export function reclassifyBlock(result: CopyInResult, id: string, beat: string): CopyInResult {
  if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(beat)) throw new Error('Choose a valid section for this block.');
  return {
    ...result,
    blocks: result.blocks.map(block => block.id === id ? {
      ...block, beat, confidence: 1, reason: fallbackRules.manual.reason,
    } : block),
  };
}
