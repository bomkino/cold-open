import { resolve } from '../engine/index.ts';
import { assignSampleArt } from '../engine/sample-art.ts';
import type { SamplePageArt, SamplePicture } from '../engine/sample-art.ts';
import { layoutExampleCopy } from '../engine/layout-example.ts';
import type { LayoutExample } from '../engine/layout-example.ts';
import type { OpeningBeat } from '../planner/index.ts';
import type {
  CanvasTokens, DeckRecipe, FontPair, GridTokens, Layout, Mode, Palette, RoleTokens,
  SampleProject, Scale, Slide, TypeRole,
} from '../engine/index.ts';
import { fontStyles, renderSlide } from '../render-html/index.ts';

export interface Option { id: string; name: string }
export type SitePicture = SamplePicture;

export interface SampleDesign {
  opening?: OpeningBeat[];
  style?: { palette: string; pair: string; size: Scale['id']; mode: Mode };
  pages: Record<string, SamplePageArt>;
}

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
  sampleDesigns: Record<string, SampleDesign>;
  layoutExamples: Record<string, LayoutExample>;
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

export function pictureAssignments(layout: Layout, pictures: readonly SitePicture[]): Record<string, SitePicture> {
  const available = [...new Map(pictures.map((picture) => [picture.src, picture])).values()];
  const frames = layout.layers.filter((layer) => layer.type === 'image');
  return Object.fromEntries(frames.slice(0, available.length).map((frame, index) => [frame.id, available[index]]));
}

export function demoSlide(catalog: Catalog, layout: Layout, index = 0, palette?: Palette, pair?: FontPair, requestedMode: Mode = 'night', sampleId = 'the-pool-at-six', size: Scale['id'] = 'M', example?: LayoutExample): Slide {
  const mode = layout.modes.includes(requestedMode) ? requestedMode : layout.modes[0];
  const sample = catalog.samples.find((project) => project.id === sampleId);
  const assets = catalog.images[sampleId] ?? [];
  const { copy } = layoutExampleCopy(layout, sample, example);
  const start = index % Math.max(assets.length, 1);
  const slots = Object.fromEntries(Object.entries(example?.pictures ?? {}).flatMap(([slot, id]) => {
    const picture = assets.find(({ src }) => src.endsWith(`/${id}.jpg`));
    return picture ? [[slot, picture.src]] : [];
  }));
  const pictures = assignSampleArt(layout, [...assets.slice(start), ...assets.slice(0, start), ...availablePlates(catalog, sampleId)], { slots });
  return resolve({ layout, palette: palette ?? catalog.palettes.find(({ id }) => id === 'pool-light') ?? catalog.palettes[0],
    fontPair: pair ?? catalog.pairs.find(({ id }) => id === 'instrument-dm') ?? catalog.pairs[0],
    scale: catalog.scales.find(({ id }) => id === size) ?? catalog.scales[0], mode, canvas: catalog.canvas,
    grid: catalog.grid, typeRoles: catalog.typeRoles, copy, pictures });
}

export function gallerySlide(catalog: Catalog, layout: Layout, sample: SampleProject, index: number, example?: LayoutExample): Slide {
  const style = catalog.sampleDesigns[sample.id]?.style;
  const genre = catalog.genres.find(({ id }) => id === sample.genre);
  const palette = catalog.palettes.find(({ id }) => id === (style?.palette ?? genre?.palette.ids[0]));
  const pair = catalog.pairs.find(({ id }) => id === (style?.pair ?? genre?.pair.ids[0]));
  return demoSlide(catalog, layout, index, palette, pair, style?.mode ?? 'night', sample.id, 'M', example);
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
