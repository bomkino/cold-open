import type { ImageAsset, ImageLayer, Layout } from './types.ts';

export interface SamplePicture extends ImageAsset {
  beat?: string;
  layout?: string;
  slot?: string;
  standIn?: boolean;
}

export interface SamplePageArt {
  layout: string;
  variant?: string;
  pictures?: Record<string, string>;
  cues?: Array<{ text: string; variant?: string; pictures: Record<string, string> }>;
}

interface ArtOptions {
  preferred?: string;
  slots?: Readonly<Record<string, string>>;
  used?: ReadonlySet<string>;
}

function frameBeat(frame: ImageLayer, layout: Layout): string {
  if (/character|portrait|close-face/u.test(frame.id)) return 'character';
  if (/style-frame|motion/u.test(frame.id)) return 'style-frame';
  return layout.beat;
}

function matchingCue(design: SamplePageArt, copy: readonly { text: string }[]) {
  return design.cues?.find((cue) => copy.some((slot) => slot.text.includes(cue.text)));
}

export function preferredSampleVariant(design: SamplePageArt | undefined, copy: readonly { text: string }[]): string | undefined {
  if (!design) return undefined;
  return matchingCue(design, copy)?.variant ?? design.variant;
}

export function samplePictureSlots(layout: Layout, design: SamplePageArt | undefined,
  copy: Readonly<Record<string, { text: string }>>): Record<string, string> | undefined {
  if (design?.layout !== layout.id.split('.')[0]) return undefined;
  const cue = matchingCue(design, Object.values(copy));
  return cue ? { ...design.pictures, ...cue.pictures } : design.pictures;
}

/** Choose fictional sample art. Uploaded pictures keep the filmmaker's file order. */
export function assignSampleArt<T extends SamplePicture>(
  layout: Layout,
  pictures: readonly T[],
  { preferred, slots, used = new Set() }: ArtOptions = {},
): Record<string, T> {
  const bySource = new Map(pictures.map((picture) => [picture.src, picture]));
  const available = [...bySource.values()];
  const frames = layout.layers.filter((layer) => layer.type === 'image');
  const reserved = new Set(frames.flatMap(({ id }) => slots?.[id] ?? []));
  const master = layout.id.split('.')[0];
  const assigned: Record<string, T> = {};
  for (const [index, frame] of frames.entries()) {
    const fixed = bySource.get(slots?.[frame.id] ?? '');
    if (fixed) {
      assigned[frame.id] = fixed;
      const position = available.indexOf(fixed);
      if (position >= 0) available.splice(position, 1);
      continue;
    }
    const beat = frameBeat(frame, layout);
    const priority = (picture: T) => {
      if (index === 0 && picture.src === preferred) return 0;
      if (reserved.has(picture.src)) return 9;
      if (picture.standIn) return 8;
      const repeated = used.has(picture.src);
      if (picture.layout === master && picture.slot === frame.id) return repeated ? 4 : 1;
      if (picture.beat === beat) return repeated ? 4 : 2;
      if (picture.beat === 'cover') return repeated ? 7 : 6;
      return repeated ? 5 : 3;
    };
    const apertureDistance = (picture: T) => Math.abs(Math.log(picture.width / picture.height / frame.aspect));
    available.sort((a, b) => priority(a) - priority(b) || apertureDistance(a) - apertureDistance(b));
    const picture = available.shift();
    if (picture) assigned[frame.id] = picture;
  }
  return assigned;
}
