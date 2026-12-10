import { paperSizes } from '../engine/grid.ts';
import { placeImage } from '../engine/resolve.ts';
import type { PositionedBox, PositionedImage, PositionedText, Rect, Slide } from '../engine/types.ts';

export interface HtmlOptions {
  assetUrl?: (path: string) => string;
  fontUrl?: (path: string) => string;
  teaching?: boolean;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

function cssString(value: string): string {
  return `"${value.replace(/["\\<>\n\r\f]/g, (character) => `\\${character.codePointAt(0)!.toString(16)} `)}"`;
}

const cssNumber = (value: number) => Number(value.toFixed(5));
const px = (value: number) => `${cssNumber(value)}px`;
const geometry = ({ x, y, w, h }: Rect) => `left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)}`;
const textAnchor = { top: 'flex-start', center: 'center', bottom: 'flex-end' };

export const slideStyles = `
.co-slide{position:relative;isolation:isolate;overflow:hidden;flex:none;box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.co-layer{position:absolute;box-sizing:border-box;margin:0;max-width:none}
.co-copy{display:flex;flex-direction:column}
.co-copy>div{flex:none;white-space:pre-wrap;overflow-wrap:anywhere}
.co-copy[data-explicit-lines]>div{white-space:pre;overflow-wrap:normal}
.co-image{overflow:hidden}
.co-image>img{position:absolute;max-width:none;display:block}
.co-image-missing{background:#283636}
`;

// Print zoom scales the layout before the browser divides it into physical pages.
export const printPageStyles = `${Object.entries(paperSizes).map(([paper, { css, printScale }]) => `
@page cold-open-${paper}{size:${css.width} ${css.height};margin:0}
@media print {
  .co-print-page[data-paper="${paper}"]{page:cold-open-${paper};width:${css.width};height:${css.height}}
  .co-print-page[data-paper="${paper}"] .co-slide{position:absolute;inset:0 auto auto 0;zoom:${printScale}}
}`).join('')}
@media print {
  .co-print-page{position:relative;overflow:hidden;break-after:page}
  .co-print-page:not([data-paper]){page:cold-open-deck}
  .co-print-page:last-child{break-after:auto}
}
`;

export function fontStyles(slides: readonly Slide[], options: HtmlOptions = {}): string {
  const fonts = new Map<string, PositionedText>();
  for (const slide of slides) {
    for (const box of slide.boxes) {
      if (box.type === 'text' && box.fontFile) fonts.set(`${box.font}:${box.fontWeight}`, box);
    }
  }
  return [...fonts.values()].map((box) => {
    const url = options.fontUrl?.(box.fontFile) ?? box.fontFile;
    return `@font-face{font-family:${cssString(box.font)};src:url(${cssString(url)});font-weight:${box.fontWeight};font-display:swap}`;
  }).join('\n');
}

function imageMarkup(box: PositionedImage, options: HtmlOptions): string {
  const position = geometry(box);
  const { asset, focal } = box;
  if (!asset) {
    return `<div class="co-layer co-image co-image-missing" data-layer="${escapeHtml(box.id)}" style="${position}" role="img" aria-label="${escapeHtml(box.artDirection)}"></div>`;
  }
  const { target, source } = placeImage(asset, box, focal, box.fit);
  const scale = target.w / source.w;
  const inner = { x: target.x - box.x - source.x * scale, y: target.y - box.y - source.y * scale,
    w: asset.width * scale, h: asset.height * scale };
  const src = options.assetUrl?.(asset.src) ?? asset.src;
  return `<div class="co-layer co-image" data-layer="${escapeHtml(box.id)}" style="${position}"><img src="${escapeHtml(src)}" alt="${escapeHtml(asset.alt)}" style="${geometry(inner)}" decoding="async"></div>`;
}

function layerMarkup(box: PositionedBox, options: HtmlOptions): string {
  if (box.type === 'image') return imageMarkup(box, options);
  const tag = `class="co-layer${box.type === 'text' ? ' co-copy' : ''}" data-layer="${escapeHtml(box.id)}"`;
  if (box.type === 'shape') {
    const radius = box.shape === 'ellipse' ? ';border-radius:50%' : '';
    return `<div ${tag} style="${geometry(box)};background:${box.color};opacity:${box.opacity}${radius}" aria-hidden="true"></div>`;
  }
  const style = [
    geometry(box), `justify-content:${textAnchor[box.anchor]}`, `color:${box.color}`,
    `font-family:${cssString(box.font)},system-ui,sans-serif`, `font-size:${px(box.size)}`, `font-weight:${box.fontWeight}`,
    `letter-spacing:${box.letterSpacing}em`, `line-height:${box.lineHeight}`, `text-align:${box.align}`,
  ].join(';');
  const visible = box.lines ? box.lines.map((line) => escapeHtml(line || '\u200b')).join('\n') : escapeHtml(box.text);
  const title = options.teaching ? ` title="${escapeHtml(`${box.teaching.minWords}–${box.teaching.maxWords} words. Example: ${box.teaching.example}. ${box.teaching.caveat}`)}"` : '';
  const placeholder = box.placeholder ? ` data-empty-beat="${escapeHtml(box.beat)}"` : '';
  return `<div ${tag}${title}${placeholder}${box.lines ? ' data-explicit-lines' : ''} data-role="${box.role}" style="${escapeHtml(style)}"><div>${visible}</div></div>`;
}

export function renderSlide(slide: Slide, options: HtmlOptions = {}): string {
  const size = `width:${px(slide.width)};height:${px(slide.height)};background:${slide.background}`;
  return `<article class="co-slide" data-layout="${escapeHtml(slide.id)}" aria-label="${escapeHtml(slide.title)}" style="${size}">${slide.boxes.map((box) => layerMarkup(box, options)).join('')}</article>`;
}

export function renderPrintPages(slides: readonly Slide[], options: HtmlOptions = {}): string {
  return slides.map((slide) => {
    const edition = slide.paper ? ` data-paper="${slide.paper}"` : '';
    return `<div class="co-print-page"${edition}>${renderSlide(slide, options)}</div>`;
  }).join('\n');
}

export function renderDeck(slides: readonly Slide[], title: string, options: HtmlOptions = {}): string {
  const hasPaper = slides.some(({ paper }) => paper);
  const landscape = slides.find(({ paper }) => !paper);
  const width = landscape?.width ?? 1920;
  const height = landscape?.height ?? 1080;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>${fontStyles(slides, options)}
${slideStyles}
html,body{margin:0}body{display:grid;justify-content:start;gap:18px;background:#252522}
@page${hasPaper ? ' cold-open-deck' : ''}{size:${px(width)} ${px(height)};margin:0}
@media print{body{display:block;background:none}${hasPaper ? '' : '.co-slide{break-after:page}.co-slide:last-child{break-after:auto}'}}
${hasPaper ? printPageStyles : ''}
</style></head><body>${hasPaper ? renderPrintPages(slides, options) : slides.map((slide) => renderSlide(slide, options)).join('\n')}</body></html>`;
}
