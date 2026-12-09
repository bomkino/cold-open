import type { Rect } from '../engine/types.ts';

const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const presentationNs = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const drawingNs = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const documentRelNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNs = 'http://schemas.openxmlformats.org/package/2006';

const entity: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;', '\t': '&#9;', '\n': '&#10;', '\r': '&#13;',
};

export function escapeXml(value: string): string {
  return value.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"'\t\n\r]/g, (match) => entity[match]);
}

export function presentationPart(tag: string, body: string, attributes = ''): string {
  return `${xmlHeader}<p:${tag} xmlns:p="${presentationNs}" xmlns:a="${drawingNs}" xmlns:r="${documentRelNs}"${attributes}>${body}</p:${tag}>`;
}

export function drawingPart(tag: string, body: string, attributes = ''): string {
  return `${xmlHeader}<a:${tag} xmlns:a="${drawingNs}"${attributes}>${body}</a:${tag}>`;
}

export type Relationship = readonly [id: string, type: string, target: string];

export function relationships(links: readonly Relationship[]): string {
  const entries = links.map(([id, type, target]) => {
    const namespace = type === 'metadata/core-properties' ? `${packageNs}/relationships` : documentRelNs;
    return `<Relationship Id="${id}" Type="${namespace}/${type}" Target="${target}"/>`;
  }).join('');
  return `${xmlHeader}<Relationships xmlns="${packageNs}/relationships">${entries}</Relationships>`;
}

export function rgb(color: string): string {
  const hex = color.replace(/^#/, '');
  if (/^[a-f\d]{6}$/i.test(hex)) return hex.toUpperCase();
  if (/^[a-f\d]{3}$/i.test(hex)) return hex.toUpperCase().replace(/./g, (digit) => digit + digit);
  throw new TypeError(`PPTX requires a hex sRGB color, got "${color}".`);
}

export function solidFill(color: string, opacity = 1): string {
  const alpha = opacity === 1 ? '' : `<a:alpha val="${Math.round(opacity * 100000)}"/>`;
  return `<a:solidFill><a:srgbClr val="${rgb(color)}">${alpha}</a:srgbClr></a:solidFill>`;
}

export function emu(pixels: number): number {
  const value = Math.round(pixels * 9525);
  if (!Number.isSafeInteger(value)) throw new RangeError(`Invalid PPTX pixel coordinate: ${pixels}.`);
  return value;
}

export function transform({ x, y, w, h }: Rect): string {
  if (emu(w) <= 0 || emu(h) <= 0) throw new RangeError('PPTX shapes must have a positive width and height.');
  return `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>`;
}

export function presetGeometry(preset: 'rect' | 'ellipse'): string {
  return `<a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>`;
}

export function shapeTree(shapes = ''): string {
  return '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/>' +
    `<a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree>`;
}

export const colorMap = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" ' +
  'accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';

export const masterColorMap = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
