import { resolve } from '../engine/index.ts';
import type {
  CanvasTokens, DeckRecipe, FontPair, GridTokens, ImageAsset, Layout, Mode, Palette, RoleTokens,
  SampleProject, Scale, Slide, TypeRole,
} from '../engine/index.ts';
import { fontStyles, renderSlide } from '../render-html/index.ts';

export interface Option { id: string; name: string }
export interface SitePicture extends ImageAsset { beat?: string; standIn?: boolean }

export interface Catalog {
  palettes: Palette[];
  pairs: FontPair[];
  scales: Scale[];
  recipes: DeckRecipe[];
  samples: SampleProject[];
  genres: Array<Option & { palette: { ids: string[] }; pair: { ids: string[] } }>;
  canvas: CanvasTokens;
  grid: GridTokens;
  typeRoles: Record<TypeRole, RoleTokens>;
  images: Record<string, SitePicture[]>;
  plates: Record<string, SitePicture[]>;
  sampleProofs: Record<string, { layout: string; picture?: string }>;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export const humanize = (value: string) => value ? value[0].toUpperCase() + value.slice(1).replaceAll('-', ' ') : value;

export function selectOptions(select: HTMLSelectElement, options: readonly Option[], value?: string): void {
  select.replaceChildren(...options.map((option) => new Option(option.name, option.id)));
  if (value && options.some((option) => option.id === value)) select.value = value;
}

export async function readData<T>(file: string): Promise<T> {
  const result = await fetch(`/data/${file}.json`);
  if (!result.ok) throw new Error('Could not load the Cold Open library. Reload this page to try again.');
  return result.json() as Promise<T>;
}

export const getCatalog = () => readData<Catalog>('catalog');
export const getLayouts = () => readData<Layout[]>('layouts');
export const fontUrl = (path: string) => `/${path.replace(/^\//, '')}`;

export function setFonts(slides: readonly Slide[]): void {
  byId('deck-fonts').textContent = fontStyles(slides, { fontUrl });
}

export function slideFrame(slide: Slide, lazy = false): HTMLElement {
  const frame = make('div', 'slide-frame');
  frame.style.setProperty('--slide-width', `${slide.width}px`);
  frame.style.aspectRatio = `${slide.width}/${slide.height}`;
  frame.innerHTML = renderSlide(slide, { teaching: true });
  if (lazy) for (const image of frame.querySelectorAll('img')) image.loading = 'lazy';
  return frame;
}

export function sampleAssets(catalog: Catalog, id = 'the-pool-at-six'): SitePicture[] {
  return catalog.images[id]?.length ? catalog.images[id] : catalog.plates[id] ?? [];
}

export function availablePlates(catalog: Catalog, id: string): SitePicture[] {
  const preferred = catalog.plates[id] ?? [];
  return [...preferred, ...Object.entries(catalog.plates).flatMap(([film, pictures]) => film === id ? [] : pictures)];
}

export function pictureAssignments(layout: Layout, pictures: readonly SitePicture[], preferred?: string, matchBeat = false): Record<string, SitePicture> {
  const available = [...new Map(pictures.map((picture) => [picture.src, picture])).values()];
  const frames = layout.layers.filter((layer) => layer.type === 'image');
  const assigned: Record<string, SitePicture> = {};
  for (const [index, frame] of frames.entries()) {
    const requested = index === 0 && preferred ? available.findIndex(({ src }) => src === preferred) : -1;
    const role = /character|portrait|close-face/.test(frame.id) ? 'character' : /style-frame|motion/.test(frame.id) ? 'style-frame' : layout.beat;
    const suitable = matchBeat ? available.findIndex(({ beat }) => beat === role) : -1;
    const availableIndex = requested >= 0 ? requested : Math.max(0, suitable);
    const [picture] = available.splice(availableIndex, 1);
    if (picture) assigned[frame.id] = picture;
  }
  return assigned;
}

export function demoSlide(catalog: Catalog, layout: Layout, index = 0, palette?: Palette, pair?: FontPair, requestedMode: Mode = 'night', sampleId = 'the-pool-at-six', size: Scale['id'] = 'M'): Slide {
  const mode = layout.modes.includes(requestedMode) ? requestedMode : layout.modes[0];
  const sample = catalog.samples.find((project) => project.id === sampleId);
  const assets = catalog.images[sampleId] ?? [];
  const copy = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text').map((layer) => {
    const beat = layer.beat === 'title' ? 'cover' : layer.beat;
    const value = sample?.blocks.find((block) => block.beat === beat && block.words <= layer.teaching.maxWords);
    return [layer.id, layer.teaching.maxWords ? value?.text ?? layer.teaching.example : layer.teaching.placeholder];
  }));
  const start = index % Math.max(assets.length, 1);
  const pictures = pictureAssignments(layout, [...assets.slice(start), ...assets.slice(0, start), ...availablePlates(catalog, sampleId)], undefined, true);
  return resolve({ layout, palette: palette ?? catalog.palettes.find(({ id }) => id === 'pool-light') ?? catalog.palettes[0],
    fontPair: pair ?? catalog.pairs.find(({ id }) => id === 'instrument-dm') ?? catalog.pairs[0],
    scale: catalog.scales.find(({ id }) => id === size) ?? catalog.scales[0], mode, canvas: catalog.canvas,
    grid: catalog.grid, typeRoles: catalog.typeRoles, copy, pictures });
}

export function download(bytes: Uint8Array, filename: string, mime: string): void {
  downloadBlob(new Blob([new Uint8Array(bytes)], { type: mime }), filename);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = make('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const colorRoles = ['paper', 'ink', 'ink-muted', 'accent', 'accent-ink', 'picture-scrim', 'ink-on-picture', 'rule'] as const;
