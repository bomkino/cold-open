import { placeImage } from '../engine/resolve.ts';
import type { PositionedImage, PositionedShape, PositionedText } from '../engine/types.ts';
import { escapeXml, presetGeometry, solidFill, transform } from './xml.ts';

const align = { left: 'l', center: 'ctr', right: 'r' } as const;
const anchor = { top: 't', center: 'ctr', bottom: 'b' } as const;
const noOutline = '<a:ln><a:noFill/></a:ln>';

function centipoints(pixels: number): number {
  return Math.round(pixels * 75);
}

function percentage(fraction: number): number {
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100000);
}

export function typeface(box: PositionedText): string {
  return box.canvaFont || box.font;
}

export function textBox(box: PositionedText, id: number): string {
  const font = escapeXml(typeface(box));
  const size = centipoints(box.size);
  const lineHeight = centipoints(box.size * box.lineHeight);
  const spacing = centipoints(box.size * box.letterSpacing);
  if (!Number.isInteger(size) || size < 100 || size > 400000 ||
      !Number.isInteger(lineHeight) || lineHeight <= 0 || lineHeight > 158400 ||
      !Number.isInteger(spacing) || Math.abs(spacing) > 400000) {
    throw new RangeError(`Invalid PPTX text metrics for "${box.id}".`);
  }

  const properties = `sz="${size}" b="${box.fontWeight >= 600 ? 1 : 0}" spc="${spacing}" kern="0">` +
    `${solidFill(box.color)}<a:latin typeface="${font}"/><a:ea typeface="${font}"/><a:cs typeface="${font}"/>`;
  const runProperties = `<a:rPr ${properties}</a:rPr>`;
  const line = (value: string) => `<a:r>${runProperties}<a:t>${escapeXml(value)}</a:t></a:r>`;
  const lines = box.lines?.length ? box.lines : box.text.split(/\r\n|[\r\n\u2028\u2029]/u);
  const runs = lines.map(line).join(`<a:br>${runProperties}</a:br>`);

  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(box.id)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr>${transform(box)}${presetGeometry('rect')}<a:noFill/>${noOutline}</p:spPr>` +
    `<p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" wrap="square" anchor="${anchor[box.anchor]}">` +
    '<a:noAutofit/></a:bodyPr><a:lstStyle/>' +
    `<a:p><a:pPr algn="${align[box.align]}"><a:lnSpc><a:spcPts val="${lineHeight}"/></a:lnSpc>` +
    '<a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/>' +
    `<a:defRPr ${properties}</a:defRPr></a:pPr>${runs}<a:endParaRPr ${properties}</a:endParaRPr></a:p></p:txBody></p:sp>`;
}

export function solidShape(box: PositionedShape, id: number, description?: string): string {
  if (!Number.isFinite(box.opacity) || box.opacity < 0 || box.opacity > 1) {
    throw new RangeError(`Invalid PPTX shape opacity for "${box.id}".`);
  }
  const alt = description ? ` descr="${escapeXml(description)}"` : '';
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(box.id)}"${alt}/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr>${transform(box)}${presetGeometry(box.shape)}${solidFill(box.color, box.opacity)}${noOutline}</p:spPr></p:sp>`;
}

export function picture(box: PositionedImage, id: number, relationship?: string): string {
  const { asset, focal } = box;
  if (!asset || !relationship) {
    return solidShape({ ...box, type: 'shape', shape: 'rect', color: '#283636', opacity: 1 }, id, box.artDirection);
  }
  if (!Number.isFinite(asset.width) || !Number.isFinite(asset.height) || asset.width <= 0 || asset.height <= 0 ||
      !focal.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) {
    throw new RangeError(`Invalid PPTX image size or focal point for "${box.id}".`);
  }

  const { target, source } = placeImage(asset, box, focal, box.fit);
  let crop = '';
  if (box.fit === 'cover') {
    const left = percentage(source.x / asset.width);
    const top = percentage(source.y / asset.height);
    const right = percentage(1 - (source.x + source.w) / asset.width);
    const bottom = percentage(1 - (source.y + source.h) / asset.height);
    crop = `<a:srcRect l="${left}" t="${top}" r="${right}" b="${bottom}"/>`;
  }

  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${escapeXml(box.id)}" descr="${escapeXml(asset.alt)}"/>` +
    '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' +
    `<p:blipFill><a:blip r:embed="${relationship}"/>${crop}<a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${transform(target)}${presetGeometry('rect')}${noOutline}</p:spPr></p:pic>`;
}
