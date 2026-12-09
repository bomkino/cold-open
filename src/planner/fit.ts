import { countWords } from '../copyin/index.ts';
import { supplementalPages } from '../copyin/rules.ts';
import type { CopyValue, Layout, SlotLayer } from '../engine/types.ts';
import { slotAliases } from './rules.ts';

export interface TextPiece {
  sourceId: string;
  beat: string;
  /** Offset in the block's display copy, including a contextual heading when present. */
  start: number;
  text: string;
}

export interface CopyPlacement {
  sourceId: string;
  slotId: string;
  start: number;
  end: number;
  text: string;
}

export type LayoutCopy = Record<string, CopyValue>;
export type FitCheck = (layout: Layout, copy: Readonly<LayoutCopy>) => boolean;

export interface Allocation {
  copy: LayoutCopy;
  placements: CopyPlacement[];
  rest: TextPiece[];
  words: number;
  distance: number;
  valid: boolean;
}

const fallbackSlots = new Set(['body', 'copy', 'text']);

export function slotsFor(layout: Layout): SlotLayer[] {
  return layout.layers.filter((layer): layer is SlotLayer => layer.type === 'text' && layer.teaching.maxWords >= 1);
}

function canUse(slot: SlotLayer, piece: TextPiece, goalBeat: string, layoutBeat: string, supplemental: boolean): boolean {
  // A page marked as a story can also serve an explicit pilot summary.
  if (piece.beat === slot.beat || slotAliases[piece.beat]?.includes(slot.beat)) return true;
  if (goalBeat === 'one-sheet') return false;
  if (piece.beat !== goalBeat && !supplemental) return false;
  return slot.beat === layoutBeat || fallbackSlots.has(slot.beat);
}

function nextCut(text: string, capacity: number): { end: number; natural: number } {
  let end = text.length;
  let paragraphBreak = 0;
  let sentenceBreak = 0;
  let previous = 0;
  let index = 0;
  const threshold = Math.ceil(capacity * 0.65);
  for (const match of text.matchAll(/\S+/gu)) {
    if (index >= threshold && previous) {
      const gap = text.slice(previous, match.index);
      const sentence = /[.!?][)'”"’\]]?$/u.test(text.slice(Math.max(0, previous - 3), previous));
      if (/(?:\r\n|[\r\n\u2028\u2029])[ \t]*(?:\r\n|[\r\n\u2028\u2029])/u.test(gap)) paragraphBreak = match.index;
      else if (sentence) sentenceBreak = match.index;
    }
    if (index === capacity) {
      end = match.index;
      break;
    }
    index++;
    previous = match.index + match[0].length;
  }
  return { end, natural: paragraphBreak || sentenceBreak };
}

function slotLimit(
  text: string,
  wordCapacity: number,
  accepts: (prefix: string) => boolean,
): number {
  if (wordCapacity <= 0) return 0;
  const largest = nextCut(text, wordCapacity);
  if (accepts(text.slice(0, largest.end))) {
    if (largest.end === text.length || !largest.natural) return largest.end;
    if (accepts(text.slice(0, largest.natural))) return largest.natural;
    return largest.end;
  }
  let low = 1;
  let high = Math.min(wordCapacity, countWords(text));
  let best = 0;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const cut = nextCut(text, middle);
    if (accepts(text.slice(0, cut.end))) {
      best = cut.natural && accepts(text.slice(0, cut.natural)) ? cut.natural : cut.end;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return best;
}

/** Place as much copy as this layout can carry without changing typography. */
export function allocate(
  layout: Layout,
  input: readonly TextPiece[],
  beat: string,
  density: number,
  fits?: FitCheck,
): Allocation {
  const copy: LayoutCopy = {};
  const placements: CopyPlacement[] = [];
  let rest = [...input];
  let words = 0;
  let distance = 0;
  let filledSlots = 0;
  const slots = slotsFor(layout);
  const dedicatedBeats = new Set(slots.map(({ beat }) => beat));

  for (const slot of slots) {
    let occupied = 0;
    let slotText = '';
    let sourceIds: string[] = [];

    // If there is a dedicated slot for a beat, leave that copy for its own slot.
    const exact = rest.some(piece => piece.beat === slot.beat || slotAliases[piece.beat]?.includes(slot.beat));
    for (const piece of rest) {
      const supplemental = supplementalPages.get(piece.beat) === beat && !dedicatedBeats.has(piece.beat);
      if (!canUse(slot, piece, beat, layout.beat, supplemental)) continue;
      if (exact && !supplemental && piece.beat !== slot.beat && !slotAliases[piece.beat]?.includes(slot.beat)) continue;
      const separator = slotText ? '\n\n' : '';
      const nextIds = sourceIds.includes(piece.sourceId) ? sourceIds : [...sourceIds, piece.sourceId];
      const accepts = (prefix: string) => !fits || fits(layout, {
        ...copy,
        [slot.id]: { text: slotText + separator + prefix.trimEnd(), sourceIds: nextIds },
      });
      const cut = slotLimit(piece.text, slot.teaching.maxWords - occupied, accepts);
      if (!cut) break;
      const text = piece.text.slice(0, cut);
      const used = countWords(text);
      slotText += separator + text.trimEnd();
      occupied += used;
      sourceIds = nextIds;
      placements.push({ sourceId: piece.sourceId, slotId: slot.id, start: piece.start, end: piece.start + cut, text });
      rest = cut === piece.text.length ? rest.filter(remaining => remaining !== piece) : rest.map(remaining => remaining === piece
        ? { ...remaining, start: remaining.start + cut, text: remaining.text.slice(cut) }
        : remaining);
      if (cut < piece.text.length || occupied >= slot.teaching.maxWords) break;
    }

    if (!slotText) continue;
    copy[slot.id] = { text: slotText, sourceIds };
    words += occupied;
    const underMinimum = Math.max(0, slot.teaching.minWords - occupied) / slot.teaching.maxWords;
    distance += Math.abs(occupied / slot.teaching.maxWords - density) + underMinimum;
    filledSlots++;
  }

  return { copy, placements, rest, words, distance: filledSlots ? distance / filledSlots : 0, valid: !fits || fits(layout, copy) };
}

/** Aggregate the exact prefixes chosen for this page before offering substitute layouts. */
export function pagePieces(input: readonly TextPiece[], placements: readonly CopyPlacement[]): TextPiece[] {
  const ends = new Map<string, number>();
  for (const part of placements) ends.set(part.sourceId, Math.max(ends.get(part.sourceId) ?? 0, part.end));
  return input.flatMap(piece => {
    const end = ends.get(piece.sourceId);
    if (end === undefined) return [];
    return [{ ...piece, text: piece.text.slice(0, end - piece.start) }];
  });
}
