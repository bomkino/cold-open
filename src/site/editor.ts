import { createShareCodec } from '../code/index.ts';
import type { ShareChoices, ShareCodec } from '../code/index.ts';
import { toHex } from '../color/index.ts';
import { copyIn, namedBeats, reclassifyBlock } from '../copyin/index.ts';
import type { CopyInResult } from '../copyin/index.ts';
import { sectionRules } from '../copyin/rules.ts';
import { layoutStage, paperSizes, resolve } from '../engine/index.ts';
import type { DeckType, FontPair, ImageAsset, Layout, Mode, Palette, Paper, Scale, Size, Slide } from '../engine/index.ts';
import { isWritingPrompt } from '../engine/slide-check.ts';
import type { SlideCheckPage } from '../engine/slide-check.ts';
import { assignSampleArt, preferredSampleVariant, samplePictureSlots } from '../engine/sample-art.ts';
import { fitPositionedText } from '../engine/text-fit.ts';
import { readFontMetrics } from '../engine/text-metrics.ts';
import type { FontMetrics } from '../engine/text-metrics.ts';
import { planDeck } from '../planner/index.ts';
import type { DeckPlan, LayoutChoice, MasterChoice, PlannedPage, PlannerAnswers } from '../planner/index.ts';
import { renderPrintPages } from '../render-html/index.ts';
import type { PptxImage } from '../render-pptx/index.ts';
import { applyVariant } from '../variants/index.ts';
import type { VariantChoice } from '../variants/index.ts';
import { readingPages } from './deck-reading.ts';
import { takeDraft } from './draft.ts';
import { availablePlates, byId, colorRoles, download, getCatalog, getLayouts, humanize, make, pictureAssignments, readData, sampleAssets, selectOptions, setFonts, slideFrame } from './shared.ts';
import type { Catalog, Option, SitePicture } from './shared.ts';
import { inspectPageButton, inspectSlide } from './slide-inspector.ts';
import { setupSlideCheck } from './slide-check.ts';
import { bindStillPalette } from './still-palette.ts';

const source = byId<HTMLTextAreaElement>('source-copy');
const settings = byId<HTMLFormElement>('settings-form');
const buildButton = settings.querySelector<HTMLButtonElement>('button[type=submit]')!;
const picturesInput = byId<HTMLInputElement>('pictures');
const pptxButton = byId<HTMLButtonElement>('pptx');
const printButton = byId<HTMLButtonElement>('print');
const checkButton = byId<HTMLButtonElement>('check-deck');
const beats = [...new Set(['cover', 'logline', 'synopsis', ...namedBeats, 'other-notes'])];
const names = new Map([['cover', 'Title / cover'], ['logline', 'Logline'], ['other-notes', 'Your other notes'], ['why-now', 'Why now'], ['comps', 'Comparisons'], ['creator-note', 'Filmmaker’s note']]);
const headingNames = new Map<string, string>();
for (const { beat, names: labels } of sectionRules) {
  if (!headingNames.has(beat)) headingNames.set(beat, humanize(labels[0]));
}
const beatName = (id: string) => names.get(id) ?? headingNames.get(id) ?? humanize(id);
const val = (id: string) => byId<HTMLSelectElement>(id).value;
const set = (id: string, value: string) => { byId<HTMLSelectElement>(id).value = value; };
const expose = (id: string, visible: boolean) => { byId(id).hidden = !visible; };

type VariantBank = Record<string, readonly Layout[]>;
type VariantIndex = Record<string, readonly VariantChoice[]>;
type SelectedStyle = { palette: Palette; pair: FontPair; scale: Scale; mode: Mode };
type LocalPicture = { asset: ImageAsset; contents: PptxImage };
type Selection = { master: string; layout: string };
const choices = new Map<string, Selection>();
const metrics = new Map<string, Promise<FontMetrics | undefined>>();
let catalog: Catalog;
let layouts: Layout[];
let variants: VariantBank;
let codec: ShareCodec;
let result: CopyInResult | undefined;
let currentPlan: DeckPlan | undefined;
let displayedSlides: Slide[] = [];
let checkedPages: SlideCheckPage[] = [];
let invalidateCheck: (() => void) | undefined;
let reading = false;
let stillPalette: Palette | undefined;
let localPictures: LocalPicture[] = [];
let sampleId: string | undefined;
let planRequest = 0;
let imageRequest = 0;
let deckTitle = 'Cold Open deck';

function status(id: string, message: string): void { byId(id).textContent = message; }
function alert(message: string): void {
  status('editor-alert', message);
  expose('editor-alert', Boolean(message));
}

function select(id: string, options: readonly Option[], value?: string): void {
  selectOptions(byId<HTMLSelectElement>(id), options, value);
}

function updateDraftStatus(): void {
  const counts = displayedSlides.map(({ boxes }) => boxes.filter(isWritingPrompt).length);
  const pages = counts.filter(Boolean).length;
  const prompts = counts.reduce((total, count) => total + count, 0);
  const promptLabel = prompts === 1 ? 'a writing prompt' : 'writing prompts';
  const total = prompts > pages ? `${prompts} ` : '';
  status('draft-status', pages ? `${pages} ${pages === 1 ? 'page still contains' : 'pages still contain'} ${total}${promptLabel}.` : '');
  expose('draft-status', pages > 0);
  pptxButton.firstChild!.textContent = pages ? 'Download PowerPoint draft ' : 'Download PowerPoint ';
  printButton.textContent = pages ? 'Print / save draft PDF' : 'Print / save PDF';
}

function clearPreview(): void {
  planRequest++;
  currentPlan = undefined;
  displayedSlides = [];
  checkedPages = [];
  checkButton.disabled = true;
  invalidateCheck?.();
  choices.clear();
  expose('preview', false);
  expose('share-panel', false);
  updateDraftStatus();
  status('export-status', '');
  buildButton.disabled = false;
  buildButton.firstChild!.textContent = 'Preview my deck ';
  byId('pages').replaceChildren();
  showDeckView(false);
  byId('print-deck').replaceChildren();
}

function showDeckView(readingView: boolean): void {
  reading = readingView;
  byId('layout-view').setAttribute('aria-pressed', String(!reading));
  byId('reading-view').setAttribute('aria-pressed', String(reading));
  status('preview-instructions', reading ? 'Switch to Layouts to adjust a page.' : 'Choose a layout on any page, then download the deck.');
  expose('pages', !reading);
  expose('reading-pages', reading);
  const list = byId('reading-pages');
  if (reading) {
    const colors = activeStyle.palette.colors[activeStyle.mode];
    list.replaceChildren(readingPages(displayedSlides, { paper: toHex(colors.paper), ink: toHex(colors.ink), muted: toHex(colors['ink-muted']) }));
  } else list.replaceChildren();
}

function setSource(text: string, id?: string): void {
  source.value = text;
  source.setCustomValidity('');
  updateSampleWritingLabel();
  sampleId = id;
  clearPreview();
}

function updateSampleWritingLabel(): void {
  byId('load-sample').textContent = source.value.trim() ? 'Replace with sample writing' : 'Use sample writing';
}

function readWriting(focus = true): void {
  if (!source.value.trim()) {
    source.setCustomValidity('Paste a few words to start.');
    source.reportValidity();
    return;
  }
  alert('');
  clearPreview();
  result = copyIn(source.value);
  const options = beats.map((id) => ({ id, name: beatName(id) }));
  const rows = result.blocks.map((block, index) => {
    const row = make('li', 'assignment');
    const text = make('p', 'assignment-text', block.text);
    const target = make('div', 'assignment-target');
    const control = make('label', 'field', `Section ${index + 1} goes to`);
    const menu = make('select');
    selectOptions(menu, options, block.beat);
    const reason = make('p', undefined, block.reason);
    menu.addEventListener('change', () => {
      if (result) result = reclassifyBlock(result, block.id, menu.value);
      reason.textContent = 'Assigned by you.';
      clearPreview();
    });
    control.append(menu);
    target.append(control, reason);
    row.append(text, target);
    return row;
  });
  byId('blocks').replaceChildren(...rows);
  status('assignment-count', `${rows.length} ${rows.length === 1 ? 'section' : 'sections'}`);
  expose('assignments', true);
  expose('deck-settings', true);
  if (focus) byId('assignments-title').focus();
}

function applyGenreDefaults(): void {
  const hints = catalog.genres.find(({ id }) => id === val('genre'));
  const palette = hints?.palette?.ids.find((id) => catalog.palettes.some((choice) => choice.id === id));
  const pair = hints?.pair?.ids.find((id) => catalog.pairs.some((choice) => choice.id === id));
  if (palette) set('palette', palette);
  if (pair) set('pair', pair);
}

function useSample(id: string, focus: boolean): void {
  const sample = catalog.samples.find((project) => project.id === id);
  if (!sample) return;
  setSource(sample.raw, sample.id);
  set('deck-type', sample.deckType);
  syncPaperField();
  set('genre', sample.genre);
  set('stills', 'yes');
  syncPicturesField();
  applyGenreDefaults();
  const style = catalog.sampleDesigns[id]?.style;
  if (style) for (const [field, value] of Object.entries(style)) set(field, value);
  readWriting(focus);
}

function currentStyle(): SelectedStyle {
  const paletteId = val('palette');
  return {
    palette: stillPalette?.id === paletteId ? stillPalette : catalog.palettes.find(({ id }) => id === paletteId)!,
    pair: catalog.pairs.find(({ id }) => id === val('pair'))!,
    scale: catalog.scales.find(({ id }) => id === val('size'))!,
    mode: val('mode') as Mode,
  };
}

function applyStillPalette(palette: Palette): void {
  const menu = byId<HTMLSelectElement>('palette');
  if (!stillPalette) {
    const option = make('option', undefined, palette.name);
    option.value = palette.id;
    menu.append(option);
  }
  stillPalette = palette;
  menu.value = palette.id;
  if (currentPlan) void buildDeck(false);
}

function getAnswers(): PlannerAnswers {
  return { deckType: val('deck-type') as DeckType, genre: val('genre'), length: val('length') as PlannerAnswers['length'],
    hasStills: val('stills') === 'yes', hasCast: val('cast') === 'yes', room: val('room') as PlannerAnswers['room'] };
}

async function loadMetrics(style: SelectedStyle): Promise<Map<string, FontMetrics | undefined>> {
  const entries = await Promise.all(Object.values(style.pair.faces).map(async (face) => {
    const key = face.preview;
    const source = `/${key.replace(/\.woff2$/, '.ttf')}`;
    if (!metrics.has(source)) {
      metrics.set(source, fetch(source).then(async (response) => {
        if (!response.ok) return undefined;
        return readFontMetrics(new Uint8Array(await response.arrayBuffer()));
      }).catch(() => undefined));
    }
    return [key, await metrics.get(source)] as const;
  }));
  return new Map(entries);
}

let activeMetrics = new Map<string, FontMetrics | undefined>();
let activeStyle: SelectedStyle;

function getSlide(layout: Layout, copy: LayoutChoice['copy'], style: SelectedStyle, pictures?: Record<string, ImageAsset>, title?: string): Slide {
  return resolve({ layout, copy, pictures, title, palette: style.palette, fontPair: style.pair, scale: style.scale, mode: style.mode,
    canvas: catalog.canvas, grid: catalog.grid, typeRoles: catalog.typeRoles });
}

function choicesFor(master: MasterChoice): LayoutChoice[] {
  return [...(master.base ? [master.base] : []), ...master.variants];
}

function slideFor(page: PlannedPage, pictures: SitePicture[], plates: SitePicture[], next: { index: number; used: Set<string> },
  sampleArt: boolean, running: { title?: string; number: number; total: number }) {
  if (!page.layout) return undefined;
  const selected = choices.get(page.id);
  const master = page.options.find((option) => option.master.id === selected?.master);
  const option = master && choicesFor(master).find(({ layout }) => layout.id === selected?.layout);
  const layout = option?.layout ?? page.layout;
  const start = next.index % Math.max(pictures.length, 1);
  const ordered = sampleArt ? [...pictures.slice(start), ...pictures.slice(0, start)] : pictures.filter(({ src }) => !next.used.has(src));
  const standIns = sampleArt ? plates : [...plates.filter(({ src }) => !next.used.has(src)), ...plates.filter(({ src }) => next.used.has(src))];
  const available = [...ordered, ...standIns];
  const copy = option?.copy ?? page.copy;
  const proof = sampleId ? catalog.sampleDesigns[sampleId]?.pages[page.beat] : undefined;
  const slots = samplePictureSlots(layout, proof, copy);
  const matchApertures = sampleArt || layout.tags.includes('fit-picture-apertures');
  const attachments = matchApertures ? assignSampleArt(layout, available, { slots, used: next.used }) : pictureAssignments(layout, available);
  for (const picture of Object.values(attachments)) {
    if (!sampleArt || !picture.standIn) next.used.add(picture.src);
    if (picture.standIn) continue;
    next.index++;
  }
  const metadata: Record<string, { text: string }> = {};
  for (const layer of layout.layers) {
    if (layer.type !== 'text' || Object.hasOwn(copy, layer.id)) continue;
    if (layer.beat === 'deck-running-title' && running.title) metadata[layer.id] = { text: running.title };
    if (layer.beat === 'deck-folio') {
      const number = String(running.number).padStart(2, '0');
      const total = String(running.total).padStart(2, '0');
      metadata[layer.id] = { text: `${number} / ${total}` };
    }
  }
  const slide = getSlide(layout, { ...copy, ...metadata }, activeStyle, attachments, beatName(page.beat));
  slide.boxes = slide.boxes.filter((box) => {
    if (box.type !== 'text') return true;
    const derived = Object.hasOwn(metadata, box.id);
    const font = activeMetrics.get(box.fontFile);
    if (!font) return !derived;
    const result = fitPositionedText(box, font);
    if (derived && !result.fits) return false;
    if (!result.missingCodePoints.length) box.lines = result.lines;
    return true;
  });
  const fixed = Object.entries(slots ?? {});
  const intentionalPictureLayers = new Set(fixed.filter(([slot, src]) => attachments[slot]?.src === src &&
    fixed.some(([other, picture]) => other !== slot && picture === src && attachments[other]?.src === src)).map(([slot]) => slot));
  return { slide, intentionalPictureLayers };
}

function choiceField(label: string, page: number, options: readonly Option[], value: string, action: (value: string) => void): HTMLLabelElement {
  const field = make('label', 'field', label);
  const menu = make('select');
  menu.setAttribute('aria-label', `${label} for page ${page}`);
  field.append(menu);
  selectOptions(menu, options, value);
  menu.addEventListener('change', () => action(menu.value));
  return field;
}

function drawDeck(refocus?: { index: number; field: number }): void {
  if (!currentPlan) return;
  invalidateCheck?.();
  const film = catalog.samples.find(({ genre }) => genre === val('genre')) ?? catalog.samples.find(({ deckType }) => deckType === val('deck-type'));
  const plates = availablePlates(catalog, sampleId ?? film?.id ?? 'the-pool-at-six');
  const wantsStills = val('stills') === 'yes';
  const usingLocal = wantsStills && localPictures.length > 0;
  const pictures = usingLocal ? localPictures.map(({ asset }) => asset) : wantsStills && sampleId ? sampleAssets(catalog, sampleId) : [];
  const next = { index: 0, used: new Set<string>() };
  const running = { title: currentPlan.blocks.find(({ beat }) => beat === 'cover')?.text,
    number: 0, total: currentPlan.pages.filter(({ layout }) => layout).length };
  const slideRows = currentPlan.pages.map((page, index) => {
    if (page.layout) running.number++;
    const resolved = slideFor(page, pictures, plates, next, Boolean(sampleId) && wantsStills && !usingLocal, running);
    const slide = resolved?.slide;
    const row = make('li', 'deck-page');
    const ui = make('div', 'deck-page-details');
    const description = make('div');
    const title = beatName(page.beat);
    description.append(make('p', 'page-number', `PAGE ${String(index + 1).padStart(2, '0')}`), make('h3', undefined, title), make('p', 'page-reason', page.reason));
    ui.append(description);
    if (slide) {
      const figure = make('figure');
      figure.append(slideFrame(slide, true));
      if (slide.boxes.some((box) => box.type === 'image' && box.asset?.src.startsWith('/assets/plates/'))) {
        figure.append(make('figcaption', 'preview-note', 'Placeholder image. Replace it with a still when you have one.'));
      }
      description.append(inspectPageButton(slide, `Page ${index + 1} · ${title}`));
      row.append(figure);
    }
    if (page.held.length) {
      const warning = make('div', 'global-alert', 'This writing still needs a layout that fits.');
      warning.append(...page.held.map(({ text }) => make('p', 'assignment-text', text)));
      row.append(warning);
    }
    if (page.options.length) {
      const current = choices.get(page.id);
      const master = page.options.find((option) => option.master.id === current?.master) ?? page.options[0];
      const alternatives = choicesFor(master);
      const layoutField = choiceField('Layout', index + 1, page.options.map((option) => ({ id: option.master.id, name: option.master.name })), master.master.id, (id) => {
        const pick = page.options.find((option) => option.master.id === id)!;
        choices.set(page.id, { master: id, layout: pick.layout.id });
        drawDeck({ index, field: 0 });
      });
      ui.append(layoutField);
      if (alternatives.length > 1) {
        const variant = alternatives.map(({ layout }) => ({ id: layout.id, name: layout.id === master.master.id ? 'Original' : layout.name }));
        const preferred = current?.layout ?? master.layout.id;
        ui.append(choiceField('Arrangement', index + 1, variant, preferred, (id) => {
          choices.set(page.id, { master: master.master.id, layout: id });
          drawDeck({ index, field: 1 });
        }));
      }
      const selected = alternatives.find(({ layout }) => layout.id === (current?.layout ?? master.layout.id)) ?? master;
      ui.append(make('p', 'choice-reason', selected.reason));
    }
    row.append(ui);
    return { row, slide, intentionalPictureLayers: resolved?.intentionalPictureLayers, held: page.held.length };
  });
  checkedPages = slideRows.map(({ slide, intentionalPictureLayers, held }, index) => ({ number: index + 1, slide, intentionalPictureLayers, held }));
  displayedSlides = slideRows.flatMap(({ slide }) => slide ? [slide] : []);
  setFonts(displayedSlides);
  byId('pages').replaceChildren(...slideRows.map(({ row }) => row));
  showDeckView(reading);
  byId('print-deck').innerHTML = renderPrintPages(displayedSlides);
  const hasHeldCopy = currentPlan.pages.some((page) => page.held.length > 0);
  const missing = slideRows.length - displayedSlides.length;
  status('preview-status', `${sampleId ? 'Fictional sample deck · ' : ''}${displayedSlides.length} ${displayedSlides.length === 1 ? 'page' : 'pages'}${missing ? ` · ${missing} without a layout` : ''}`);
  updateDraftStatus();
  pptxButton.disabled = hasHeldCopy || !displayedSlides.length;
  printButton.disabled = pptxButton.disabled;
  checkButton.disabled = !checkedPages.length;
  const localPalette = activeStyle.palette.id === stillPalette?.id;
  byId<HTMLButtonElement>('share').disabled = !displayedSlides.length || localPalette;
  expose('share-palette-note', localPalette);
  if (localPalette) expose('share-panel', false);
  status('export-status', hasHeldCopy ? 'Some writing still needs room. Move the flagged sections or try another type size to download the deck.' : '');
  if (refocus) slideRows[refocus.index].row.querySelectorAll('select')[refocus.field]?.focus({ preventScroll: true });
}

async function buildDeck(focus = true, shared?: ShareChoices): Promise<void> {
  if (!result?.blocks.length) return;
  const request = ++planRequest;
  const style = currentStyle();
  const answers = getAnswers();
  const recipe = catalog.recipes.find(({ id }) => id === answers.deckType)!;
  buildButton.disabled = true;
  buildButton.firstChild!.textContent = 'Making the preview… ';
  if (currentPlan) {
    pptxButton.disabled = true;
    printButton.disabled = true;
    checkButton.disabled = true;
    invalidateCheck?.();
    status('export-status', 'Updating the preview…');
  }
  alert('');
  try {
    const fonts = await loadMetrics(style);
    if (request !== planRequest) return;
    const example = catalog.samples.find(({ id }) => id === sampleId);
    const design = example?.deckType === answers.deckType ? catalog.sampleDesigns[example.id] : undefined;
    const preferredMasters = design && answers.hasStills && !localPictures.length
      ? Object.fromEntries(Object.entries(design.pages).map(([beat, proof]) => [beat, proof.layout])) : undefined;
    const available = preferredMasters?.cover === 'cover-at-the-waterline' ? layouts : layouts.filter(({ id }) => id !== 'cover-at-the-waterline');
    const paper = selectedPaper();
    const sampleStills = paper && sampleId ? sampleAssets(catalog, sampleId).filter(({ standIn }) => !standIn).length : 0;
    const pictureBudget = preferredMasters ? undefined : answers.hasStills ? localPictures.length || sampleStills : 0;
    const plan = planDeck(answers, result.blocks, available, { recipe, mode: style.mode, paper, variants, preferredMasters,
      preferredVariant: preferredMasters ? (beat, pieces) => preferredSampleVariant(design?.pages[beat], pieces) : undefined,
      opening: design?.opening,
      pictureBudget,
      paletteIds: catalog.palettes.map(({ id }) => id), pairIds: catalog.pairs.map(({ id }) => id),
      fits: (layout, copy) => getSlide(layout, copy, style).boxes.every((box) => {
        if (box.type !== 'text' || box.placeholder) return true;
        const font = fonts.get(box.fontFile);
        return !font || !fitPositionedText(box, font, { balance: false }).overflow;
      }),
    });
    if (request !== planRequest) return;
    currentPlan = plan;
    activeStyle = style;
    activeMetrics = fonts;
    choices.clear();
    let applied = 0;
    if (shared) {
      for (const [index, page] of plan.pages.entries()) {
        const choice = shared.pages[index];
        const match = page.options.find(({ master }) => master.id === choice?.masterId);
        const layout = match && choicesFor(match).find(({ layout }) => layout.id === (choice.variantId ?? choice.masterId));
        if (layout) { choices.set(page.id, { master: choice.masterId, layout: layout.layout.id }); applied++; }
      }
    }
    deckTitle = result.blocks.find(({ beat }) => beat === 'cover')?.text ?? 'Cold Open deck';
    drawDeck();
    expose('preview', true);
    if (shared) status('share-status', `Applied ${applied} of ${shared.pages.length} page choices that fit this writing.`);
    if (focus) {
      byId('preview-title').focus({ preventScroll: true });
      byId('preview').scrollIntoView({ block: 'start' });
    }
  } catch (error) {
    expose('preview', false);
    alert(error instanceof Error ? error.message : 'The deck could not be planned.');
  } finally {
    if (request === planRequest) {
      buildButton.disabled = false;
      buildButton.firstChild!.textContent = 'Preview my deck ';
    }
  }
}

function selectedPaper(): Paper | undefined {
  const paper = val('paper');
  return val('deck-type') === 'one-sheet' && (paper === 'a4' || paper === 'letter') ? paper : undefined;
}

function syncPaperField(): void { expose('paper-field', val('deck-type') === 'one-sheet'); }

function syncPicturesField(): void { expose('pictures-field', val('stills') === 'yes'); }

async function localImage(file: File): Promise<LocalPicture> {
  const original = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = original;
    await image.decode();
    const ratio = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = make('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const mime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not read the picture.')), mime, 0.9));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { asset: { src: URL.createObjectURL(blob), width: canvas.width, height: canvas.height, alt: file.name }, contents: { mime, bytes } };
  } finally {
    URL.revokeObjectURL(original);
  }
}

async function choosePictures(): Promise<void> {
  const request = ++imageRequest;
  const files = [...picturesInput.files ?? []];
  if (files.length) status('picture-status', 'Reading pictures…');
  const loaded = await Promise.allSettled(files.map(localImage));
  const picked = loaded.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  if (request !== imageRequest) { picked.forEach(({ asset }) => URL.revokeObjectURL(asset.src)); return; }
  localPictures.forEach(({ asset }) => URL.revokeObjectURL(asset.src));
  localPictures = picked;
  status('picture-status', files.length ? `${picked.length} ${picked.length === 1 ? 'picture' : 'pictures'} ready${picked.length < files.length ? ` · ${files.length - picked.length} could not be opened` : ''}.` : '');
  if (currentPlan && (sampleId === 'the-pool-at-six' || !choices.size)) await buildDeck(false);
  else if (currentPlan) drawDeck();
}

async function resolveLibraryImage(src: string): Promise<PptxImage> {
  const url = new URL(src, window.location.origin);
  if (url.origin !== window.location.origin) throw new Error('Picture must come from this browser or the Cold Open library.');
  const response = await fetch(url);
  if (!response.ok) throw new Error('A picture from the library could not be loaded.');
  const blob = await response.blob();
  if (blob.type === 'image/png' || blob.type === 'image/jpeg') return { mime: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) };
  const encoded = await localImage(new File([blob], 'Cold Open picture', { type: blob.type }));
  URL.revokeObjectURL(encoded.asset.src);
  return encoded.contents;
}

async function exportPptx(): Promise<void> {
  if (!displayedSlides.length || pptxButton.disabled) return;
  pptxButton.disabled = true;
  status('export-status', 'Preparing PowerPoint…');
  const style = activeStyle;
  const slides = displayedSlides;
  const title = deckTitle;
  const generation = planRequest;
  const owned = new Map(localPictures.map(({ asset, contents }) => [asset.src, contents]));
  const file = title.normalize('NFKD').replace(/[^a-z\d\s-]/gi, '').toLowerCase().trim().replace(/\s+/g, '-').slice(0, 64) || 'cold-open-deck';
  try {
    const { renderPptx } = await import('../render-pptx/index.ts');
    const colors = Object.fromEntries(colorRoles.map((role) => [role, toHex(style.palette.colors[style.mode][role])])) as Record<typeof colorRoles[number], string>;
    const { display, body } = style.pair.faces;
    const bytes = await renderPptx(slides, { title, theme: { name: style.palette.name, colors, fonts: { display: display.canva, body: body.canva } }, resolveImage: (src) => owned.get(src) ?? resolveLibraryImage(src) });
    download(bytes, `${file}.pptx`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    status('export-status', 'PowerPoint download started.');
  } catch (error) {
    status('export-status', error instanceof Error ? error.message : 'The PowerPoint could not be downloaded.');
  } finally {
    if (displayedSlides === slides && generation === planRequest) pptxButton.disabled = false;
  }
}

function getShareCode(): void {
  if (!currentPlan) return;
  expose('share-panel', true);
  const input = byId<HTMLInputElement>('share-code');
  try {
    input.value = codec.encode({ libraryVersion: 1, deckType: val('deck-type') as DeckType,
      genre: val('genre'), palette: activeStyle.palette.id, pair: activeStyle.pair.id, size: activeStyle.scale.id, mode: activeStyle.mode,
      pages: currentPlan.pages.flatMap((page) => {
        const choice = choices.get(page.id) ?? (page.masterId && page.layout ? { master: page.masterId, layout: page.layout.id } : undefined);
        return choice ? [{ masterId: choice.master, variantId: choice.master === choice.layout ? undefined : choice.layout }] : [];
      }),
    });
    status('share-status', 'Select and copy the code to share these settings.');
    input.focus();
    input.select();
  } catch (error) {
    status('share-status', error instanceof Error ? error.message : 'Could not make a share code.');
  }
}

function applyShareCode(): void {
  try {
    const settings = codec.decode(byId<HTMLInputElement>('share-code').value);
    set('deck-type', settings.deckType);
    const first = layouts.find(({ id }) => id === settings.pages[0]?.masterId);
    set('paper', first?.paper ?? 'landscape');
    syncPaperField();
    set('genre', settings.genre);
    set('palette', settings.palette);
    set('pair', settings.pair);
    set('size', settings.size as Size);
    set('mode', settings.mode);
    void buildDeck(false, settings);
  } catch (error) {
    status('share-status', error instanceof Error ? error.message : 'Could not read the share code.');
  }
}

async function initialize(): Promise<void> {
  const [library, bank, index] = await Promise.all([getCatalog(), getLayouts(), readData<VariantIndex>('variants')]);
  catalog = library;
  layouts = bank;
  const { canvas, grid } = catalog;
  variants = Object.fromEntries(layouts.filter(({ id }) => index[id]?.length).map((master) => {
    const stage = layoutStage(master, canvas, grid);
    return [master.id, index[master.id].map((choice) => applyVariant(master, choice, stage))];
  }));
  codec = createShareCodec({ libraryVersion: 1, deckTypes: catalog.recipes.map(({ id }) => id), genres: catalog.genres.map(({ id }) => id),
    palettes: catalog.palettes.map(({ id }) => id), pairs: catalog.pairs.map(({ id }) => id),
    masters: layouts.map(({ id }) => ({ id, variants: variants[id]?.map(({ id }) => id) })),
  });
  select('deck-type', catalog.recipes, 'short');
  select('paper', [{ id: 'landscape', name: 'Landscape' }, ...Object.entries(paperSizes).map(([id, { name }]) => ({ id, name }))]);
  syncPaperField();
  select('genre', catalog.genres, 'drama');
  select('length', [{ id: 'lean', name: 'Shorter' }, { id: 'expansive', name: 'More detailed' }]);
  select('room', [{ id: 'pitch-meeting', name: 'Pitch meeting' }, { id: 'email', name: 'Email' }, { id: 'festival-portal', name: 'Festival portal' }]);
  const booleans = [{ id: 'no', name: 'No' }, { id: 'yes', name: 'Yes' }];
  select('stills', booleans);
  select('cast', booleans);
  select('palette', catalog.palettes, 'pool-light');
  select('pair', catalog.pairs, 'instrument-dm');
  select('size', catalog.scales.map(({ id }) => ({ id, name: { S: 'Small', M: 'Medium', L: 'Large' }[id] })), 'M');
  select('mode', [{ id: 'night', name: 'Night' }, { id: 'day', name: 'Day' }]);
  expose('share', true);
  byId<HTMLButtonElement>('sort-writing').disabled = false;
  byId<HTMLButtonElement>('load-sample').disabled = false;
  byId<HTMLFormElement>('writing-form').addEventListener('submit', (event) => { event.preventDefault(); readWriting(); });
  byId('load-sample').addEventListener('click', () => useSample('the-pool-at-six', true));
  source.addEventListener('input', () => {
    source.setCustomValidity('');
    updateSampleWritingLabel();
    sampleId = undefined;
    result = undefined;
    expose('assignments', false);
    expose('deck-settings', false);
    clearPreview();
  });
  settings.addEventListener('submit', (event) => { event.preventDefault(); void buildDeck(); });
  settings.addEventListener('change', (event) => {
    if (event.target === picturesInput || (event.target as HTMLElement).id === 'palette-still') return;
    if ((event.target as HTMLElement).id === 'deck-type') syncPaperField();
    if ((event.target as HTMLElement).id === 'stills') syncPicturesField();
    if ((event.target as HTMLElement).id === 'genre') applyGenreDefaults();
    if (currentPlan) void buildDeck(false);
  });
  bindStillPalette(applyStillPalette);
  invalidateCheck = setupSlideCheck({
    button: checkButton,
    output: byId('slide-check'),
    snapshot: () => ({ pages: checkedPages, metrics: activeMetrics,
      pictureBytes: new Map(localPictures.map(({ asset, contents }) => [asset.src, contents.bytes])) }),
    inspectPage: (number, trigger) => {
      const slide = checkedPages[number - 1]?.slide;
      if (slide) inspectSlide(slide, `Page ${number} · ${slide.title}`, trigger);
    },
  });
  picturesInput.addEventListener('change', () => { void choosePictures(); });
  byId('layout-view').addEventListener('click', () => showDeckView(false));
  byId('reading-view').addEventListener('click', () => showDeckView(true));
  pptxButton.addEventListener('click', () => { void exportPptx(); });
  printButton.addEventListener('click', async () => {
    await document.fonts.ready;
    await Promise.allSettled([...byId('print-deck').querySelectorAll('img')].map((image) => image.decode()));
    window.print();
  });
  byId('share').addEventListener('click', getShareCode);
  byId('apply-code').addEventListener('click', applyShareCode);
  const url = new URL(window.location.href);
  const example = url.searchParams.get('sample');
  if (example) {
    useSample(example, false);
    if (url.searchParams.get('view') === 'deck') await buildDeck(true);
  } else if (url.searchParams.get('from') === 'home') {
    const draft = takeDraft();
    if (draft) { setSource(draft); readWriting(); }
  }
}

void initialize().catch((error) => alert(error instanceof Error ? error.message : 'The deck builder could not start.'));
