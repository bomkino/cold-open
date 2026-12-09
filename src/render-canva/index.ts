import type {
  addPage, ElementAtPoint, ImageElementAtPoint, RichtextElementAtPoint, RichtextFormatting,
  RichtextRange, ShapeElementAtPoint,
} from '@canva/design';
import { placeImage } from '../engine/resolve.ts';
import type { ImageAsset, PositionedImage, PositionedShape, PositionedText, Rect, Slide } from '../engine/types.ts';
import { canvaFontWeight } from './fonts.ts';
import type { CanvaFontRef } from './fonts.ts';

export { lookupCanvaFonts } from './fonts.ts';
export type { CanvaFontRef } from './fonts.ts';
export { CanvaPageQueueError, createCanvaPageQueue } from './queue.ts';
export type { CanvaPageProgress, CanvaQueueClock } from './queue.ts';

export type CanvaPagePayload = NonNullable<Parameters<typeof addPage>[0]> & { elements: ElementAtPoint[] };
export type CanvaImageDataUrl = (asset: Readonly<ImageAsset>, source: Readonly<Rect>) => string;

export interface CanvaPlanOptions {
  fontRef: CanvaFontRef;
  imageDataUrl?: CanvaImageDataUrl;
}

type CanvaRichtextPlan = Omit<RichtextElementAtPoint, 'range'> & {
  text: string;
  formatting: RichtextFormatting;
};

export type CanvaPagePlan = Omit<CanvaPagePayload, 'elements'> & {
  elements: Array<CanvaRichtextPlan | ShapeElementAtPoint | ImageElementAtPoint>;
};

export interface CanvaRenderOptions extends CanvaPlanOptions {
  createRichtextRange: () => RichtextRange;
}

const minimumShapeSize = 8;
const textAlignment = { left: 'start', center: 'center', right: 'end' } as const;

function inRange(value: number, minimum: number, maximum: number, label: string): void {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError(`${label} must be between ${minimum} and ${maximum}.`);
  }
}

function hexColor(value: string, label: string): string {
  if (value.length !== 7 || !/^#[\da-f]{6}$/i.test(value)) throw new TypeError(`${label} must be a six-digit hex color.`);
  return value;
}

function placement(rect: Rect, label: string) {
  inRange(rect.x, -32768, 32767, `${label} left`);
  inRange(rect.y, -32768, 32767, `${label} top`);
  inRange(rect.w, Number.MIN_VALUE, 32767, `${label} width`);
  inRange(rect.h, Number.MIN_VALUE, 32767, `${label} height`);
  return { left: rect.x, top: rect.y, width: rect.w, height: rect.h };
}

function textElement(box: PositionedText, fontRefFor: CanvaFontRef, label: string): CanvaRichtextPlan {
  inRange(box.size, 1, 1000, `${label} font size`);
  inRange(box.lineHeight, 0.5, 2.5, `${label} line height`);
  inRange(box.letterSpacing, -0.2, 0.8, `${label} letter spacing`);
  const fontWeight = canvaFontWeight(box.fontWeight);
  const fontRef = fontRefFor(box.canvaFont, fontWeight);
  if (!fontRef) throw new Error(`${label} has no Canva font reference for ${box.canvaFont} (${fontWeight}).`);

  const text = box.text.replace(/\r\n?/g, '\n');
  const lineCount = Math.max(text.split('\n').length, box.lines?.length ?? 0);
  const slack = Math.max(0, box.h - lineCount * box.size * box.lineHeight);
  const offset = box.anchor === 'bottom' ? slack : box.anchor === 'center' ? slack / 2 : 0;
  const { left, top, width } = placement({ ...box, y: box.y + offset }, label);
  return {
    type: 'richtext', text, left, top, width,
    formatting: {
      fontRef, fontWeight, fontSize: box.size, color: hexColor(box.color, `${label} text color`),
      lineHeightEm: box.lineHeight, letterSpacingEm: box.letterSpacing, textAlign: textAlignment[box.align],
    },
  };
}

function shapeFrame(rect: Rect, slide: Slide, label: string) {
  const width = Math.max(minimumShapeSize, rect.w);
  const height = Math.max(minimumShapeSize, rect.h);
  // Keep the padding on the page when the visible shape hugs the right or bottom edge.
  const x = rect.x >= 0 && rect.x + rect.w <= slide.width ? Math.min(rect.x, slide.width - width) : rect.x;
  const y = rect.y >= 0 && rect.y + rect.h <= slide.height ? Math.min(rect.y, slide.height - height) : rect.y;
  return placement({ x, y, w: width, h: height }, label);
}

function shapePath({ x, y, w, h }: Rect, shape: PositionedShape['shape']): string {
  const right = x + w;
  if (shape === 'rect') return `M ${x} ${y} H ${right} V ${y + h} H ${x} Z`;
  const midY = y + h / 2;
  const arc = `A ${w / 2} ${h / 2} 0 1 1`;
  return `M ${x} ${midY} ${arc} ${right} ${midY} ${arc} ${x} ${midY} Z`;
}

function shapeElement(
  rect: Rect, slide: Slide, label: string, shape: PositionedShape['shape'],
  color: string, opacity: number, dropTarget = false,
): ShapeElementAtPoint | ImageElementAtPoint {
  const frame = shapeFrame(rect, slide, label);
  const d = shapePath({ ...rect, x: rect.x - frame.left, y: rect.y - frame.top }, shape);
  if (opacity < 1) {
    const { width, height } = frame;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path d="${d}" fill="${color}" fill-opacity="${opacity}"/></svg>`;
    return { type: 'image', ...frame, dataUrl: `data:image/svg+xml;base64,${btoa(svg)}`, altText: undefined };
  }
  return {
    type: 'shape', ...frame, viewBox: { left: 0, top: 0, width: frame.width, height: frame.height },
    paths: [{ d, fill: dropTarget ? { color, dropTarget } : { color } }],
  };
}

function imageElement(
  box: PositionedImage, asset: ImageAsset, prepareImage: CanvaImageDataUrl | undefined, label: string,
): ImageElementAtPoint {
  inRange(asset.width, 1, Number.MAX_SAFE_INTEGER, `${label} image width`);
  inRange(asset.height, 1, Number.MAX_SAFE_INTEGER, `${label} image height`);
  inRange(box.focal[0], 0, 1, `${label} horizontal focal point`);
  inRange(box.focal[1], 0, 1, `${label} vertical focal point`);

  const { target, source } = placeImage(asset, box, box.focal, box.fit);
  const tolerance = Number.EPSILON * 4 * Math.max(asset.width, asset.height);
  const needsCrop = asset.width - source.w > tolerance || asset.height - source.h > tolerance;
  if (needsCrop && !prepareImage) throw new Error(`${label} needs an image data URL for its focal crop.`);
  const dataUrl = prepareImage ? prepareImage(asset, source) : asset.src;
  const comma = dataUrl.indexOf(',');
  if (dataUrl.trim() !== dataUrl || (dataUrl.length - comma - 1) % 4 !== 0 ||
    !/^data:image\/(?:jpeg|heic|png|svg\+xml|webp|tiff);base64,[a-z\d+/]+={0,2}$/i.test(dataUrl)) {
    throw new TypeError(`${label} needs a base64 image data URL.`);
  }
  return {
    type: 'image', ...placement(target, label), dataUrl,
    altText: asset.alt ? { text: asset.alt, decorative: false } : undefined,
  };
}

function placeholderColor(background: string): string {
  const color = Number.parseInt(background.slice(1), 16);
  const red = color >> 16;
  const green = (color >> 8) & 255;
  const blue = color & 255;
  const shift = 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128 ? 20 : -20;
  return '#' + [red, green, blue].map((channel) => Math.max(0, Math.min(255, channel + shift)).toString(16).padStart(2, '0')).join('');
}

/** Returns plain data. The supplied lookups should only read prepared references and image data. */
export function planCanvaPage(slide: Slide, options: CanvaPlanOptions): CanvaPagePlan {
  const { width, height, title } = slide;
  inRange(width, 40, 8000, `${slide.id} page width`);
  inRange(height, 40, 8000, `${slide.id} page height`);
  inRange(width * height, 1600, 25_000_000, `${slide.id} page area`);
  inRange(title.length, 0, 255, `${slide.id} title length`);
  const color = hexColor(slide.background, `${slide.id} background`);
  const elements: CanvaPagePlan['elements'] = [];
  for (const box of slide.boxes) {
    const label = `${slide.id}/${box.id}`;
    placement(box, label);
    switch (box.type) {
      case 'text':
        if (box.text) elements.push(textElement(box, options.fontRef, label));
        break;
      case 'image':
        elements.push(box.asset
          ? imageElement(box, box.asset, options.imageDataUrl, label)
          : shapeElement(box, slide, label, 'rect', placeholderColor(color), 1, true));
        break;
      case 'shape':
        inRange(box.opacity, 0, 1, `${label} opacity`);
        if (box.opacity > 0) {
          elements.push(shapeElement(box, slide, label, box.shape, hexColor(box.color, `${label} shape color`), box.opacity));
        }
        break;
    }
  }
  return { title, dimensions: { width, height }, background: { color }, elements };
}

/** Attach a fresh SDK range to each editable text element. */
export function materializeCanvaPage(plan: CanvaPagePlan, createRange: () => RichtextRange): CanvaPagePayload {
  const elements = plan.elements.map((element): ElementAtPoint => {
    if (element.type !== 'richtext') return element;
    const { text, formatting, ...positioned } = element;
    const range = createRange();
    const { bounds } = range.appendText(text);
    range.formatParagraph(bounds, formatting);
    return { ...positioned, range };
  });
  return { ...plan, elements };
}

export function buildCanvaPage(slide: Slide, options: CanvaRenderOptions): CanvaPagePayload {
  return materializeCanvaPage(planCanvaPage(slide, options), options.createRichtextRange);
}
