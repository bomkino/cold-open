import { placeImage } from '../engine/resolve.ts';
import type { PositionedImage, PositionedText, Slide } from '../engine/types.ts';
import { make } from './shared.ts';

interface ReadingColors {
  paper: string;
  ink: string;
  muted: string;
}

function applyCopyStyle(element: HTMLElement, box: PositionedText): void {
  element.dataset.layer = box.id;
  element.dataset.role = box.role;
  element.style.fontFamily = `${JSON.stringify(box.font)}, system-ui, sans-serif`;
  element.style.fontWeight = String(box.fontWeight);
  if (box.placeholder) element.dataset.draft = '';
}

function readingPicture(box: PositionedImage): HTMLElement | undefined {
  const { asset } = box;
  if (!asset) return undefined;
  const figure = make('figure', 'reading-picture');
  figure.dataset.layer = box.id;
  const frame = make('div', 'reading-image-frame');
  frame.style.aspectRatio = `${box.w} / ${box.h}`;
  const { target, source } = placeImage(asset, box, box.focal, box.fit);
  const scale = target.w / source.w;
  const image = make('img');
  image.src = asset.src;
  image.alt = asset.alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.style.left = `${(target.x - box.x - source.x * scale) / box.w * 100}%`;
  image.style.top = `${(target.y - box.y - source.y * scale) / box.h * 100}%`;
  image.style.width = `${asset.width * scale / box.w * 100}%`;
  image.style.height = `${asset.height * scale / box.h * 100}%`;
  frame.append(image);
  figure.append(frame);
  if (asset.src.startsWith('/assets/plates/')) figure.append(make('figcaption', undefined, 'Placeholder image'));
  return figure;
}

export function readingPages(slides: readonly Slide[], colors: ReadingColors): DocumentFragment {
  const pages = document.createDocumentFragment();
  for (const [index, slide] of slides.entries()) {
    const row = make('li');
    const page = make('article', 'reading-page');
    const titleId = `reading-title-${index + 1}`;
    page.setAttribute('aria-labelledby', titleId);
    page.dataset.layout = slide.id;
    page.style.setProperty('--reading-paper', colors.paper);
    page.style.setProperty('--reading-ink', colors.ink);
    page.style.setProperty('--reading-muted', colors.muted);
    const titleBox = slide.boxes.find((box): box is PositionedText =>
      box.type === 'text' && !box.placeholder && (box.role === 'title' || box.role === 'display' || box.beat === 'page-heading'));
    const header = make('header', 'reading-header');
    header.append(make('p', 'reading-folio', `${index + 1} / ${slides.length}`));
    const heading = make('h3', 'reading-title', titleBox?.text ?? slide.title);
    heading.id = titleId;
    if (titleBox) applyCopyStyle(heading, titleBox);
    header.append(heading);
    page.append(header);

    for (const box of slide.boxes) {
      if (box.type === 'image') {
        const picture = readingPicture(box);
        if (picture) page.append(picture);
      } else if (box.type === 'text' && box !== titleBox && box.role !== 'folio') {
        const tag = box.role === 'quote' ? 'blockquote'
          : ['title', 'subtitle', 'display'].includes(box.role) ? 'h4' : 'p';
        const paragraph = make(tag, 'reading-copy', box.text);
        applyCopyStyle(paragraph, box);
        page.append(paragraph);
      }
    }
    row.append(page);
    pages.append(row);
  }
  return pages;
}
