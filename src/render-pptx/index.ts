import { paperSizes } from '../engine/grid.ts';
import type { PositionedBox, Slide } from '../engine/types.ts';
import { picture, solidShape, textBox } from './drawing.ts';
import {
  appProperties, contentTypes, coreProperties, defaultTheme, notesMaster, notesSlide,
  presentation, slideLayout, slideMaster, theme,
} from './parts.ts';
import type { PptxTheme } from './parts.ts';
import { emu, escapeXml, masterColorMap, presentationPart, relationships, shapeTree, solidFill } from './xml.ts';
import type { Relationship } from './xml.ts';
import { storeZip } from './zip.ts';

export type { PptxTheme } from './parts.ts';

export interface PptxImage {
  mime: 'image/png' | 'image/jpeg';
  bytes: Uint8Array;
}

export interface PptxOptions {
  title?: string;
  theme?: PptxTheme;
  images?: ReadonlyMap<string, PptxImage>;
  resolveImage?: (src: string) => PptxImage | undefined | Promise<PptxImage | undefined>;
}

interface Media {
  path: string;
  bytes: Uint8Array;
}

const imageSignatures = {
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff],
} as const;

async function gatherMedia(slides: readonly Slide[], options: PptxOptions): Promise<Map<string, Media>> {
  const sources = new Set<string>();
  for (const slide of slides) {
    for (const box of slide.boxes) {
      if (box.type === 'image' && box.asset) sources.add(box.asset.src);
    }
  }
  const media = await Promise.all(Array.from(sources, async (source, index): Promise<[string, Media]> => {
    const image = options.images?.get(source) ?? await options.resolveImage?.(source);
    if (!image) throw new Error(`No PPTX image data for "${source}".`);
    const signature = imageSignatures[image.mime];
    if (!signature || !signature.every((byte, offset) => byte === image.bytes[offset])) {
      throw new TypeError(`PPTX image "${source}" must contain PNG or JPEG data matching its media type.`);
    }
    const extension = image.mime === 'image/png' ? 'png' : 'jpg';
    return [source, { path: `image-${index + 1}.${extension}`, bytes: image.bytes }];
  }));
  return new Map(media);
}

function physicalBox(box: PositionedBox, scale: number): PositionedBox {
  if (scale === 1) return box;
  const bounds = { x: box.x * scale, y: box.y * scale, w: box.w * scale, h: box.h * scale };
  return box.type === 'text' ? { ...box, ...bounds, size: box.size * scale } : { ...box, ...bounds };
}

function slideParts(slide: Slide, number: number, media: ReadonlyMap<string, Media>, scale: number): Map<string, string> {
  const links: Relationship[] = [
    ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
    ['rId2', 'notesSlide', `../notesSlides/notesSlide${number}.xml`],
  ];
  const imageLinks = new Map<string, string>();
  const shapes = slide.boxes.map((logical, index) => {
    const box = physicalBox(logical, scale);
    const id = index + 2;
    if (box.type === 'text') return textBox(box, id);
    if (box.type === 'shape') return solidShape(box, id);
    if (!box.asset) return picture(box, id);

    const source = box.asset.src;
    const link = imageLinks.get(source) ?? `rId${links.length + 1}`;
    if (!imageLinks.has(source)) {
      const item = media.get(source);
      if (!item) throw new Error(`No PPTX image data for "${source}".`);
      imageLinks.set(source, link);
      links.push([link, 'image', `../media/${item.path}`]);
    }
    return picture(box, id, link);
  }).join('');
  const background = `<p:bg><p:bgPr>${solidFill(slide.background)}<a:effectLst/></p:bgPr></p:bg>`;
  const xml = presentationPart('sld', `<p:cSld name="${escapeXml(slide.title)}">${background}${shapeTree(shapes)}</p:cSld>${masterColorMap}`);
  return new Map([
    [`ppt/slides/slide${number}.xml`, xml],
    [`ppt/slides/_rels/slide${number}.xml.rels`, relationships(links)],
    [`ppt/notesSlides/notesSlide${number}.xml`, notesSlide(slide)],
    [`ppt/notesSlides/_rels/notesSlide${number}.xml.rels`, relationships([
      ['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'],
      ['rId2', 'slide', `../slides/slide${number}.xml`],
    ])],
  ]);
}

/** Convert positioned slides into a native, editable PowerPoint file. */
export async function renderPptx(slides: readonly Slide[], options: PptxOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
  const first = slides[0];
  if (!first) throw new RangeError('A PPTX needs at least one slide.');
  if (slides.some((slide) => slide.paper !== first.paper || slide.width !== first.width || slide.height !== first.height)) {
    throw new RangeError('All slides in a PPTX must use the same canvas size.');
  }
  const scale = first.paper ? paperSizes[first.paper].printScale : 1;
  const width = emu(first.width * scale);
  const height = emu(first.height * scale);
  if (width < 914400 || height < 914400 || width > 51206400 || height > 51206400) {
    throw new RangeError('PPTX canvas sides must be between 96 and 5376 px.');
  }
  const media = await gatherMedia(slides, options);
  const presentationLinks: Relationship[] = [
    ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
    ['rId2', 'notesMaster', 'notesMasters/notesMaster1.xml'],
    ...slides.map((_, index): Relationship => [`rId${index + 3}`, 'slide', `slides/slide${index + 1}.xml`]),
  ];
  const entries = new Map<string, string | Uint8Array>([
    ['[Content_Types].xml', contentTypes(slides.length)],
    ['_rels/.rels', relationships([
      ['rId1', 'officeDocument', 'ppt/presentation.xml'],
      ['rId2', 'metadata/core-properties', 'docProps/core.xml'],
      ['rId3', 'extended-properties', 'docProps/app.xml'],
    ])],
    ['docProps/core.xml', coreProperties(options.title ?? first.title)],
    ['docProps/app.xml', appProperties(slides.length)],
    ['ppt/presentation.xml', presentation(slides.length, width, height)],
    ['ppt/_rels/presentation.xml.rels', relationships(presentationLinks)],
    ['ppt/slideMasters/slideMaster1.xml', slideMaster()],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', relationships([
      ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
      ['rId2', 'theme', '../theme/theme1.xml'],
    ])],
    ['ppt/slideLayouts/slideLayout1.xml', slideLayout()],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', relationships([
      ['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml'],
    ])],
    ['ppt/notesMasters/notesMaster1.xml', notesMaster(width / height)],
    ['ppt/notesMasters/_rels/notesMaster1.xml.rels', relationships([
      ['rId1', 'theme', '../theme/theme1.xml'],
    ])],
    ['ppt/theme/theme1.xml', theme(options.theme ?? defaultTheme(first))],
  ]);
  slides.forEach((slide, index) => {
    for (const [path, xml] of slideParts(slide, index + 1, media, scale)) entries.set(path, xml);
  });
  for (const item of media.values()) entries.set(`ppt/media/${item.path}`, item.bytes);
  return storeZip(entries);
}
