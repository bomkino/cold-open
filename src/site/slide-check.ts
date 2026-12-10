import { contrast } from '../color/index.ts';
import { placeImage } from '../engine/resolve.ts';
import { checkPdfSize, checkSlides, contrastFinding, flatTextBackground, overlaps, paintedBounds } from '../engine/slide-check.ts';
import type { PictureIdentity, SlideCheckPage, SlideCheckReport, SlideFinding } from '../engine/slide-check.ts';
import type { FontMetrics } from '../engine/text-metrics.ts';
import type { PositionedShape, PositionedText, Rect, Slide } from '../engine/types.ts';
import { renderSlide } from '../render-html/index.ts';
import { humanize, make } from './shared.ts';

export interface SlideCheckSnapshot {
  pages: readonly SlideCheckPage[];
  metrics: ReadonlyMap<string, FontMetrics | undefined>;
  pictureBytes?: ReadonlyMap<string, Uint8Array>;
}

interface SlideCheckControls {
  button: HTMLButtonElement;
  output: HTMLElement;
  snapshot(): SlideCheckSnapshot | undefined;
  inspectPage?(number: number, trigger: HTMLButtonElement): void;
}

type Point = readonly [number, number];
type Brush = (context: CanvasRenderingContext2D) => void;
interface PaintLayer {
  index: number;
  bounds: Rect;
  paint?: Brush;
}

const byteKey = new WeakMap<Uint8Array, Promise<string | undefined>>();

function contentKey(bytes: Uint8Array): Promise<string | undefined> {
  const previous = byteKey.get(bytes);
  if (previous) return previous;
  const pending = globalThis.crypto?.subtle
    ? globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes)).then((hash) => {
      const digest = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      return `sha256:${digest}`;
    }).catch(() => undefined)
    : Promise.resolve(undefined);
  byteKey.set(bytes, pending);
  return pending;
}

async function pictureIdentities(snapshot: SlideCheckSnapshot, signal?: AbortSignal): Promise<Map<string, PictureIdentity>> {
  const result = new Map<string, PictureIdentity>();
  for (const { slide } of snapshot.pages) for (const box of slide?.boxes ?? []) {
    signal?.throwIfAborted();
    if (box.type !== 'image' || !box.asset || result.has(box.asset.src)) continue;
    const { src } = box.asset;
    const standIn = /^(?:\/)?assets\/plates\//u.test(src);
    const bytes = snapshot.pictureBytes?.get(src);
    const key = bytes && !standIn ? await contentKey(bytes) : undefined;
    result.set(src, { key: key ?? src, standIn });
  }
  return result;
}

function localPicture(src: string): boolean {
  try {
    const url = new URL(src, window.location.href);
    if (url.protocol === 'data:') return /^data:image\/(?:png|jpeg|webp)[;,]/iu.test(src);
    return url.origin === window.location.origin && ['http:', 'https:', 'blob:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function paintShape(box: PositionedShape): Brush {
  return (context) => {
    const { x, y, w, h, opacity, color } = box;
    context.save();
    context.globalAlpha = opacity;
    context.fillStyle = color;
    if (box.shape === 'rect') context.fillRect(x, y, w, h);
    else {
      context.beginPath();
      context.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  };
}

async function preparePaint(slide: Slide, article: HTMLElement, page: number, report: SlideCheckReport): Promise<PaintLayer[]> {
  const elements = new Map([...article.querySelectorAll<HTMLElement>('[data-layer]')].map((element) => [element.dataset.layer, element]));
  const paints: PaintLayer[] = [];
  const ready = new Map<string, Promise<HTMLImageElement | undefined>>();
  for (const [index, box] of slide.boxes.entries()) {
    const bounds = paintedBounds(box);
    if (!bounds || box.type === 'text') continue;
    if (box.type === 'shape') {
      paints.push({ index, bounds, paint: paintShape(box) });
      continue;
    }
    const element = elements.get(box.id);
    const asset = box.asset;
    if (!asset) {
      const color = element ? getComputedStyle(element).backgroundColor : '';
      paints.push({ index, bounds, paint: color ? (context) => {
        context.fillStyle = color;
        context.fillRect(box.x, box.y, box.w, box.h);
      } : undefined });
      continue;
    }
    const image = element?.querySelector('img');
    if (image && localPicture(asset.src) && !ready.has(asset.src)) {
      ready.set(asset.src, image.decode().then(() => image.naturalWidth && image.naturalHeight ? image : undefined).catch(() => undefined));
    }
  }
  await Promise.all(ready.values());
  for (const [index, box] of slide.boxes.entries()) {
    if (box.type !== 'image' || !box.asset) continue;
    const { asset } = box;
    const { target, source } = placeImage(asset, box, box.focal, box.fit);
    const image = await ready.get(asset.src);
    if (!image) {
      report.findings.push({ code: 'missing-picture', level: 'unchecked', page, layer: box.id,
        message: 'The picture could not be opened for this check.' });
      paints.push({ index, bounds: target });
      continue;
    }
    const xScale = image.naturalWidth / asset.width;
    const yScale = image.naturalHeight / asset.height;
    paints.push({ index, bounds: target, paint: (context) => {
      context.drawImage(image, source.x * xScale, source.y * yScale, source.w * xScale, source.h * yScale,
        target.x, target.y, target.w, target.h);
    } });
  }
  return paints.sort((first, second) => first.index - second.index);
}

function linePoints(article: HTMLElement, content: HTMLElement, slide: Slide): Point[] {
  const origin = article.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(content);
  const points = new Map<number, Point>();
  for (const rect of range.getClientRects()) {
    if (rect.width < 2 || rect.height < 2) continue;
    for (const horizontal of [0.15, 0.32, 0.5, 0.68, 0.85]) for (const vertical of [0.26, 0.52, 0.76]) {
      const x = Math.floor(rect.left - origin.left + horizontal * rect.width);
      const y = Math.floor(rect.top - origin.top + vertical * rect.height);
      if (x >= 0 && x < slide.width && y >= 0 && y < slide.height) points.set(x + y * slide.width, [x, y]);
    }
  }
  return [...points.values()];
}

function hexAt(data: Uint8ClampedArray, offset: number): string {
  return `#${[data[offset], data[offset + 1], data[offset + 2]].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

const pointIn = ([x, y]: Point, box: Rect): boolean => x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;

function rasterContrast(
  context: CanvasRenderingContext2D,
  background: Uint8ClampedArray,
  points: readonly Point[],
  box: PositionedText,
  laterPaints: readonly PaintLayer[],
  slide: Slide,
): number {
  if (!laterPaints.length) return Math.min(...points.map(([x, y]) => contrast(box.color, hexAt(background, (y * slide.width + x) * 4))));
  // Fully painted foreground samples let later layers tint or cover the text in the same order as HTML.
  context.clearRect(0, 0, slide.width, slide.height);
  context.fillStyle = box.color;
  for (const [x, y] of points) context.fillRect(x, y, 1, 1);
  for (const layer of laterPaints) layer.paint?.(context);
  return Math.min(...points.map(([x, y]) => {
    const foreground = hexAt(context.getImageData(x, y, 1, 1).data, 0);
    return contrast(foreground, hexAt(background, (y * slide.width + x) * 4));
  }));
}

function nativeCopy(article: HTMLElement, slide: Slide, page: number, report: SlideCheckReport) {
  const elements = new Map([...article.querySelectorAll<HTMLElement>('.co-copy')].map((element) => [element.dataset.layer, element]));
  const existing = new Set(report.findings.filter((finding) => finding.page === page && finding.code === 'overset').map(({ layer }) => layer));
  const samples: Array<{ index: number; box: PositionedText; points: Point[] }> = [];
  for (const [index, box] of slide.boxes.entries()) {
    if (box.type !== 'text' || !box.text.trim()) continue;
    const element = elements.get(box.id);
    const content = element?.firstElementChild;
    if (!element || !(content instanceof HTMLElement)) continue;
    const dx = content.scrollWidth - element.clientWidth;
    const dy = content.getBoundingClientRect().height - element.getBoundingClientRect().height;
    if (Math.max(dx, dy) > 1 && !existing.has(box.id)) report.findings.push({ code: 'overset', level: 'review', page,
      layer: box.id, message: 'The fitted text extends past its box in this browser.' });
    if (!flatTextBackground(slide, index)) samples.push({ index, box, points: linePoints(article, content, slide) });
  }
  return samples;
}

async function samplePage(probe: HTMLElement, canvas: HTMLCanvasElement, entry: SlideCheckPage, report: SlideCheckReport,
  signal?: AbortSignal): Promise<void> {
  const { slide, number: page } = entry;
  if (!slide) return;
  probe.innerHTML = renderSlide(slide, { assetUrl: (src) => localPicture(src) ? src : 'data:,' });
  const article = probe.firstElementChild as HTMLElement;
  await document.fonts.ready;
  const layers = await preparePaint(slide, article, page, report);
  signal?.throwIfAborted();
  const samples = nativeCopy(article, slide, page, report);
  if (!samples.length) return;

  canvas.width = slide.width;
  canvas.height = slide.height;
  let context: CanvasRenderingContext2D | null = null;
  let data: Uint8ClampedArray | undefined;
  try {
    context = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
    if (context) {
      context.fillStyle = slide.background;
      context.fillRect(0, 0, slide.width, slide.height);
      for (const layer of layers) layer.paint?.(context);
      data = context.getImageData(0, 0, slide.width, slide.height).data;
    }
  } catch {
    // Browser canvas limits or an unavailable image can leave this check unmeasured.
  }

  for (const { index, box, points } of samples) {
    const later = layers.filter((layer) => layer.index > index && overlaps(layer.bounds, box));
    const unavailable = layers.some((layer) => !layer.paint && points.some((point) => pointIn(point, layer.bounds)));
    let ratio: number | undefined;
    if (context && data && points.length && !unavailable) {
      try { ratio = rasterContrast(context, data, points, box, later, slide); }
      catch { /* This browser could not read these points. */ }
    }
    if (ratio === undefined) {
      report.findings.push({ code: 'contrast-unchecked', level: 'unchecked', page, layer: box.id,
        message: 'Contrast could not be sampled here.' });
      continue;
    }
    report.sampledContrast++;
    const failure = contrastFinding(page, box, ratio, true);
    if (failure) report.findings.push(failure);
  }
}

export async function runSlideCheck(snapshot: SlideCheckSnapshot, signal?: AbortSignal): Promise<SlideCheckReport> {
  const pictures = await pictureIdentities(snapshot, signal);
  const report = checkSlides(snapshot.pages, snapshot.metrics, pictures);
  const probe = make('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.inert = true;
  Object.assign(probe.style, { position: 'fixed', left: '-100000px', top: '0', pointerEvents: 'none' });
  document.body.append(probe);
  const canvas = make('canvas');
  try {
    for (const entry of snapshot.pages) {
      signal?.throwIfAborted();
      await samplePage(probe, canvas, entry, report, signal);
    }
  } finally {
    probe.remove();
    canvas.width = canvas.height = 1;
  }
  report.findings.sort((first, second) => first.page - second.page);
  return report;
}

export async function checkSavedPdf(file: Pick<File, 'size' | 'slice'>): Promise<ReturnType<typeof checkPdfSize>> {
  const header = await file.slice(0, 1024).text();
  if (!/%PDF-\d\.\d/u.test(header)) throw new Error('Choose a saved PDF file.');
  return checkPdfSize(file.size);
}

function pdfControl(): HTMLElement {
  const section = make('section');
  const label = make('label', 'field', 'Check the size of a saved PDF');
  const input = make('input');
  input.id = 'slide-check-pdf';
  input.type = 'file';
  input.accept = '.pdf,application/pdf';
  label.append(input);
  const status = make('p', 'muted', 'Save a PDF first, then choose it here. The file stays in this browser.');
  status.id = 'slide-check-pdf-size';
  input.setAttribute('aria-describedby', status.id);
  status.setAttribute('role', 'status');
  let change = 0;
  input.addEventListener('change', async () => {
    const ticket = ++change;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const result = await checkSavedPdf(file);
      if (ticket !== change) return;
      const mb = (result.bytes / 1_000_000).toFixed(2);
      const small = result.withinSmallTarget ? 'Within the 5 MB small-file target.' : 'Above the 5 MB small-file target.';
      const email = result.withinEmailTarget ? 'Under the 20 MB email limit.' : 'At or above the 20 MB email limit.';
      status.textContent = `${mb} MB (${result.bytes.toLocaleString('en-US')} bytes). ${small} ${email}`;
    } catch (error) {
      if (ticket === change) status.textContent = error instanceof Error ? error.message : 'The PDF could not be read.';
    }
  });
  section.append(label, status);
  return section;
}

function findingRow(finding: SlideFinding, inspectPage?: SlideCheckControls['inspectPage']): HTMLLIElement {
  const row = make('li');
  row.dataset.code = finding.code;
  row.dataset.page = String(finding.page);
  row.dataset.level = finding.level;
  if (finding.layer) row.dataset.layer = finding.layer;
  const name = `Page ${finding.page}${finding.layer ? ` · ${humanize(finding.layer)}` : ''}`;
  row.append(make('strong', undefined, name), document.createTextNode(`. ${finding.message}`));
  if (inspectPage) {
    const link = make('button', 'button link-button slide-check-inspect', `Inspect page ${finding.page}`);
    link.type = 'button';
    link.addEventListener('click', () => inspectPage(finding.page, link));
    row.append(link);
  }
  return row;
}

function showReport(output: HTMLElement, report: SlideCheckReport, inspectable: ReadonlySet<number>,
  inspectPage?: SlideCheckControls['inspectPage']): void {
  const review = report.findings.filter(({ level }) => level === 'review').length;
  const unchecked = report.findings.filter(({ level }) => level === 'unchecked').length;
  const summary = make('p', undefined, `${report.slides} of ${report.pages} pages checked. ` +
    `${review ? `${review} ${review === 1 ? 'item' : 'items'} to review.` : 'No items to review in the completed checks.'}` +
    `${unchecked ? ` ${unchecked} ${unchecked === 1 ? 'check needs' : 'checks need'} more information.` : ''}`);
  summary.id = 'slide-check-status';
  summary.setAttribute('role', 'status');
  const detail = make('p', 'muted', `Contrast measured on ${report.flatContrast + report.sampledContrast} text boxes, ` +
    `including ${report.sampledContrast} sampled backgrounds. ${report.numericFolios ? `${report.numericFolios} numeric folios checked.` : 'No numeric folios found.'}`);
  const children: HTMLElement[] = [summary, detail];
  if (report.findings.length) {
    const list = make('ul');
    list.id = 'slide-check-issues';
    list.append(...report.findings.map((finding) => findingRow(finding, inspectable.has(finding.page) ? inspectPage : undefined)));
    children.push(list);
  }
  children.push(pdfControl());
  output.replaceChildren(...children);
}

export function setupSlideCheck({ button, output, snapshot, inspectPage }: SlideCheckControls): () => void {
  let active: AbortController | undefined;
  const invalidate = () => {
    active?.abort();
    active = undefined;
    button.removeAttribute('aria-busy');
    output.replaceChildren();
    output.hidden = true;
  };
  button.addEventListener('click', async () => {
    const current = snapshot();
    if (!current?.pages.length) return;
    invalidate();
    const run = active = new AbortController();
    button.setAttribute('aria-busy', 'true');
    output.hidden = false;
    const status = make('p', undefined, 'Checking the current deck…');
    status.id = 'slide-check-status';
    status.setAttribute('role', 'status');
    output.append(status);
    try {
      const report = await runSlideCheck(current, run.signal);
      if (active === run) showReport(output, report, new Set(current.pages.filter(({ slide }) => slide).map(({ number }) => number)), inspectPage);
    } catch (error) {
      if (active === run) status.textContent = error instanceof Error ? error.message : 'The deck could not be checked.';
    } finally {
      if (active === run) {
        active = undefined;
        button.removeAttribute('aria-busy');
      }
    }
  });
  return invalidate;
}
