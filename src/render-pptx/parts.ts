import type { ColorRole, Slide } from '../engine/types.ts';
import { typeface } from './drawing.ts';
import {
  colorMap, drawingPart, escapeXml, masterColorMap, presetGeometry, presentationPart, rgb, shapeTree, transform,
} from './xml.ts';

export interface PptxTheme {
  name?: string;
  colors: Readonly<Record<ColorRole, string>>;
  fonts: { display: string; body: string };
}

const contentTypesNs = 'http://schemas.openxmlformats.org/package/2006/content-types';
const presentationContentType = 'application/vnd.openxmlformats-officedocument.presentationml.';
const packageContentType = 'application/vnd.openxmlformats-package.';
const officeContentType = 'application/vnd.openxmlformats-officedocument.';
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export function contentTypes(slideCount: number): string {
  const types = [
    ['/docProps/core.xml', `${packageContentType}core-properties+xml`],
    ['/docProps/app.xml', `${officeContentType}extended-properties+xml`],
    ['/ppt/presentation.xml', `${presentationContentType}presentation.main+xml`],
    ['/ppt/slideMasters/slideMaster1.xml', `${presentationContentType}slideMaster+xml`],
    ['/ppt/slideLayouts/slideLayout1.xml', `${presentationContentType}slideLayout+xml`],
    ['/ppt/notesMasters/notesMaster1.xml', `${presentationContentType}notesMaster+xml`],
    ['/ppt/theme/theme1.xml', `${officeContentType}theme+xml`],
  ];
  for (let index = 1; index <= slideCount; index++) {
    types.push(
      [`/ppt/slides/slide${index}.xml`, `${presentationContentType}slide+xml`],
      [`/ppt/notesSlides/notesSlide${index}.xml`, `${presentationContentType}notesSlide+xml`],
    );
  }
  const overrides = types.map(([name, type]) => `<Override PartName="${name}" ContentType="${type}"/>`).join('');
  return `${xmlHeader}<Types xmlns="${contentTypesNs}">` +
    `<Default Extension="rels" ContentType="${packageContentType}relationships+xml"/>` +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>' +
    `${overrides}</Types>`;
}

export function coreProperties(title: string): string {
  return `${xmlHeader}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"` +
    ' xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    `<dc:title>${escapeXml(title)}</dc:title></cp:coreProperties>`;
}

export function appProperties(slideCount: number): string {
  return `${xmlHeader}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">` +
    `<Application>Cold Open</Application><Slides>${slideCount}</Slides><Notes>${slideCount}</Notes></Properties>`;
}

export function presentation(slideCount: number, width: number, height: number): string {
  const slides = Array.from({ length: slideCount }, (_, index) => `<p:sldId id="${256 + index}" r:id="rId${3 + index}"/>`).join('');
  return presentationPart('presentation',
    '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
    `<p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${slides}</p:sldIdLst>` +
    `<p:sldSz cx="${width}" cy="${height}"/><p:notesSz cx="6858000" cy="9144000"/>`);
}

export function slideMaster(): string {
  return presentationPart('sldMaster', `<p:cSld name="Cold Open">${shapeTree()}</p:cSld>${colorMap}` +
    '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
    '<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>');
}

export function slideLayout(): string {
  return presentationPart('sldLayout', `<p:cSld name="Blank">${shapeTree()}</p:cSld>${masterColorMap}`, ' type="blank" preserve="1"');
}

const notesImagePlaceholder = '<p:ph type="sldImg" idx="1"/>';
const notesBodyPlaceholder = '<p:ph type="body" idx="2"/>';

export function notesMaster(aspect: number): string {
  const imageWidth = Math.min(624, 360 * aspect);
  const imageHeight = imageWidth / aspect;
  const imageTransform = transform({ x: (720 - imageWidth) / 2, y: 48, w: imageWidth, h: imageHeight });
  const notesTop = 72 + imageHeight;
  const notesTransform = transform({ x: 48, y: notesTop, w: 624, h: 912 - notesTop });
  const slideImage = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image"/><p:cNvSpPr/>' +
    `<p:nvPr>${notesImagePlaceholder}</p:nvPr></p:nvSpPr><p:spPr>${imageTransform}${presetGeometry('rect')}</p:spPr></p:sp>`;
  const notes = '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr/>' +
    `<p:nvPr>${notesBodyPlaceholder}</p:nvPr></p:nvSpPr><p:spPr>${notesTransform}${presetGeometry('rect')}</p:spPr>` +
    '<p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0"/><a:lstStyle/><a:p/></p:txBody></p:sp>';
  return presentationPart('notesMaster', `<p:cSld>${shapeTree(slideImage + notes)}</p:cSld>${colorMap}` +
    '<p:notesStyle><a:lvl1pPr><a:defRPr sz="1100"><a:latin typeface="Arial"/></a:defRPr></a:lvl1pPr></p:notesStyle>');
}

export function notesSlide(slide: Slide): string {
  const instructions: string[] = [];
  for (const box of slide.boxes) {
    if (box.type !== 'text') continue;
    const { teaching } = box;
    if (instructions.length) instructions.push('');
    instructions.push(
      `${box.beat} (${box.id})`,
      teaching.minWords === teaching.maxWords ? `${teaching.minWords} words` : `${teaching.minWords}–${teaching.maxWords} words`,
      teaching.placeholder,
      'Example',
      teaching.example,
      teaching.caveat,
    );
  }
  const paragraphs = instructions.length ? instructions.map((value) => {
    return value ? `<a:p><a:r><a:t>${escapeXml(value)}</a:t></a:r></a:p>` : '<a:p/>';
  }).join('') : '<a:p/>';
  const slideImage = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image"/><p:cNvSpPr/>' +
    `<p:nvPr>${notesImagePlaceholder}</p:nvPr></p:nvSpPr><p:spPr/></p:sp>`;
  const notes = '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr/>' +
    `<p:nvPr>${notesBodyPlaceholder}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
  return presentationPart('notes', `<p:cSld>${shapeTree(slideImage + notes)}</p:cSld>${masterColorMap}`);
}

export function defaultTheme(slide: Slide): PptxTheme {
  const text = slide.boxes.filter((box) => box.type === 'text');
  const display = text.find((box) => box.role === 'display' || box.role === 'title') ?? text[0];
  const body = text.find((box) => box.role === 'body') ?? text[0];
  const firstShape = slide.boxes.find((box) => box.type === 'shape');
  return {
    colors: {
      paper: slide.background,
      ink: text[0]?.color ?? '#171717',
      'ink-muted': '#717171',
      accent: firstShape?.color ?? '#237572',
      'accent-ink': '#FFFFFF',
      'picture-scrim': '#283636',
      'ink-on-picture': '#FFFFFF',
      rule: '#A0A0A0',
    },
    fonts: { display: display ? typeface(display) : 'Arial', body: body ? typeface(body) : 'Arial' },
  };
}

export function theme({ name = 'Cold Open', colors, fonts }: PptxTheme): string {
  const scheme = [
    ['dk1', colors.ink], ['lt1', colors.paper], ['dk2', colors['ink-muted']], ['lt2', colors['picture-scrim']],
    ['accent1', colors.accent], ['accent2', colors['accent-ink']], ['accent3', colors['ink-on-picture']],
    ['accent4', colors.rule], ['accent5', colors.paper], ['accent6', colors.ink],
    ['hlink', colors.accent], ['folHlink', colors['ink-muted']],
  ];
  const colorElements = scheme.map(([slot, color]) => `<a:${slot}><a:srgbClr val="${rgb(color)}"/></a:${slot}>`).join('');
  const font = (slot: string, family: string) => {
    return `<a:${slot}><a:latin typeface="${escapeXml(family)}"/><a:ea typeface=""/><a:cs typeface=""/></a:${slot}>`;
  };
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const lines = [9525, 19050, 28575].map((width) => `<a:ln w="${width}">${fill}<a:prstDash val="solid"/></a:ln>`).join('');
  const effects = '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3);
  const label = escapeXml(name);
  return drawingPart('theme',
    `<a:themeElements><a:clrScheme name="${label}">${colorElements}</a:clrScheme>` +
    `<a:fontScheme name="${label}">${font('majorFont', fonts.display)}${font('minorFont', fonts.body)}</a:fontScheme>` +
    `<a:fmtScheme name="${label}"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${lines}</a:lnStyleLst>` +
    `<a:effectStyleLst>${effects}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements>`,
    ` name="${label}"`);
}
