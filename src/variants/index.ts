import type { Arrangement, ImageLayer, Layer, Layout, Rect, SlotLayer, VariantAxes } from '../engine/types.ts';

interface AxisChoice {
  ratio?: number;
  focal?: readonly [number, number];
  density?: 'lean' | 'standard' | 'expansive';
  mirror?: boolean;
  anchor?: 'top' | 'bottom';
  emphasis?: 'type-led' | 'picture-led';
  background?: 'color' | 'plate' | 'full-bleed';
  pictureCount?: number;
  arrangement?: string;
}

interface Axis {
  key: keyof AxisChoice;
  code: string;
  values: readonly AxisChoice[keyof AxisChoice][];
}

export interface VariantChoice {
  id: string;
  values: AxisChoice;
}

export interface VariantCandidate {
  choice: VariantChoice;
  layout: Layout;
  score: number;
}

const label: Record<string, string> = {
  lean: 'Less copy', standard: 'Standard copy', expansive: 'More copy', true: 'Mirrored',
  top: 'Upper anchor', bottom: 'Lower anchor', 'type-led': 'More room for words', 'picture-led': 'More room for the picture',
  color: 'Color field', plate: 'Picture background', 'full-bleed': 'Full bleed',
};

const axes = (allowed: VariantAxes): Axis[] => [
  { key: 'ratio', code: 'r', values: allowed.ratios ?? [] },
  { key: 'focal', code: 'f', values: allowed.focals ?? [] },
  { key: 'density', code: 'd', values: allowed.densities ?? [] },
  { key: 'mirror', code: 'm', values: allowed.mirrors ?? [] },
  { key: 'anchor', code: 'a', values: allowed.anchors ?? [] },
  { key: 'emphasis', code: 'e', values: allowed.emphasis ?? [] },
  { key: 'background', code: 'b', values: allowed.backgrounds ?? [] },
  { key: 'pictureCount', code: 'p', values: allowed.pictureCounts ?? [] },
  { key: 'arrangement', code: 'o', values: allowed.arrangements?.map(({ id }) => id) ?? [] },
];

function intersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

const right = (box: Rect) => box.x + box.w;
const bottom = (box: Rect) => box.y + box.h;
const area = (box: Rect) => box.w * box.h;
const mainRole = (slot: SlotLayer) => slot.beat !== 'page-heading' && slot.role !== 'folio' && slot.role !== 'label';
const isImage = (layer: Layer): layer is ImageLayer => layer.type === 'image';
const isText = (layer: Layer): layer is SlotLayer => layer.type === 'text';

function contains(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && right(inner) <= right(outer) && bottom(inner) <= bottom(outer);
}

function envelope(boxes: Rect[]): Rect {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map(right)) - x, h: Math.max(...boxes.map(bottom)) - y };
}

function insetBounds(stage: Rect, original: Rect): Rect {
  const margin = Math.round(stage.w / 24);
  return envelope([{ x: stage.x + margin, y: stage.y + margin, w: stage.w - 2 * margin, h: stage.h - 2 * margin }, original]);
}

function preservesSeparation(a: Rect, b: Rect, nextA: Rect, nextB: Rect, gutter = 2): boolean {
  if (intersect(a, b)) {
    if (contains(a, b) || contains(b, a)) return contains(nextA, nextB) || contains(nextB, nextA);
    const overlap = (first: Rect, second: Rect) => Math.max(0, Math.min(right(first), right(second)) - Math.max(first.x, second.x)) *
      Math.max(0, Math.min(bottom(first), bottom(second)) - Math.max(first.y, second.y));
    return overlap(nextA, nextB) <= overlap(a, b);
  }
  const gap = (left: Rect, rightBox: Rect) => Math.max(rightBox.x - right(left), left.x - right(rightBox),
    rightBox.y - bottom(left), left.y - bottom(rightBox));
  return gap(nextA, nextB) >= Math.min(gap(a, b), gutter);
}

function reflow(layers: Layer[], boxes: ReadonlyMap<string, Rect>, bounds: Rect): Layer[] | undefined {
  const changed = layers.map((layer) => ({ ...layer, box: boxes.get(layer.id) ?? layer.box }));
  for (const [i, layer] of layers.entries()) {
    if (!boxes.has(layer.id)) continue;
    const next = changed[i].box;
    if (next.w <= 0 || next.h <= 0 || !contains(bounds, next)) return;
    for (const [j, other] of layers.entries()) {
      if (i === j) continue;
      const nextOther = changed[j].box;
      if (!preservesSeparation(layer.box, other.box, next, nextOther)) return;
      if (contains(other.box, layer.box) && (other.type === 'shape' || other.type === 'image') &&
          !contains(nextOther, next)) return;
    }
  }
  return changed;
}

function measureBox(slot: SlotLayer, w: number, h: number): Rect {
  const { box, align, anchor } = slot;
  const offset = (difference: number, alignment: 'front' | 'center' | 'end') =>
    alignment === 'end' ? difference : alignment === 'center' ? Math.round(difference / 2) : 0;
  return {
    x: box.x + offset(box.w - w, align === 'right' ? 'end' : align === 'left' ? 'front' : 'center'),
    y: box.y + offset(box.h - h, anchor === 'bottom' ? 'end' : anchor === 'top' ? 'front' : 'center'),
    w,
    h,
  };
}

function refitDensity(layers: Layer[], density: NonNullable<AxisChoice['density']>, stage: Rect): Layer[] {
  if (density === 'standard') return layers;
  const prose = layers.filter(isText).filter(mainRole).some((slot) =>
    slot.role === 'body' || slot.role === 'subtitle' || slot.role === 'quote');
  let current = layers;
  for (const slot of layers.filter(isText).filter(mainRole)) {
    const { box, role, teaching } = slot;
    const heading = role === 'display' || role === 'title' || role === 'stat';
    if (heading && prose) continue;
    const wide = Math.min(box.w, Math.round(stage.w * (heading ? 0.46 : 0.36)));
    const tall = Math.min(box.h, Math.round(stage.h * (heading ? 0.24 : 0.13)));
    const lean = density === 'lean';
    const width = lean ? Math.max(wide, Math.round(box.w * (heading ? 0.90 : 0.82))) : Math.round(box.w * 1.2);
    const height = lean ? Math.max(tall, Math.round(box.h * (heading ? 1 : 0.85))) : Math.round(box.h * 1.24);
    const bounds = insetBounds(stage, box);
    let planned = current;
    // Give prose a longer measure first, then add lines up to the next occupied row.
    let w = box.w;
    let h = box.h;
    const trySize = (nextW: number, nextH: number) => {
      const proposal = reflow(current, new Map([[slot.id, measureBox(slot, nextW, nextH)]]), bounds);
      if (!proposal) return false;
      planned = proposal;
      w = nextW;
      h = nextH;
      return true;
    };
    if (lean) trySize(width, height);
    else {
      for (let candidate = width; candidate > box.w; candidate--) if (trySize(candidate, h)) break;
      for (let candidate = height; candidate > box.h; candidate--) if (trySize(w, candidate)) break;
    }
    if (w === box.w && h === box.h) continue;
    const exampleWords = teaching.example.trim().split(/\s+/u).length;
    const floor = Math.max(teaching.minWords, Math.min(teaching.maxWords, exampleWords));
    const maxWords = Math.max(floor, Math.floor(teaching.maxWords * w * h / area(box)));
    current = planned.map((layer) => layer.type === 'text' && layer.id === slot.id ?
      { ...layer, teaching: { ...teaching, maxWords } } : layer);
  }
  return current;
}

function resizeField(group: Layer[], start: (box: Rect) => number, end: (box: Rect) => number, delta: number, shift: number) {
  const ranges: Array<{ start: number; end: number }> = [];
  for (const layer of [...group].sort((a, b) => start(a.box) - start(b.box))) {
    const last = ranges.at(-1);
    const next = { start: start(layer.box), end: end(layer.box) };
    if (last && next.start <= last.end) last.end = Math.max(last.end, next.end);
    else ranges.push(next);
  }
  const occupied = (point: number) => ranges.reduce((total, range) =>
    total + Math.max(0, Math.min(point, range.end) - range.start), 0);
  const measure = occupied(Infinity);
  return (point: number) => point + shift + Math.round(delta * occupied(point) / measure);
}

function moveDivider(layers: Layer[], emphasis: NonNullable<AxisChoice['emphasis']>, stage: Rect): Layer[] {
  const slots = layers.filter(isText).filter(mainRole);
  const pictures = layers.filter(isImage);
  if (!slots.length || !pictures.length) return layers;
  const content = [...slots, ...pictures];
  const field = envelope(content.map(({ box }) => box));
  const divides = (['x', 'y'] as const).flatMap((axis) => {
    const start = (box: Rect) => box[axis];
    const end = axis === 'x' ? right : bottom;
    return content.flatMap(({ box }) => {
      const low = content.filter((layer) => end(layer.box) <= end(box));
      const high = content.filter((layer) => start(layer.box) >= end(box));
      if (!low.length || !high.length || low.length + high.length !== content.length) return [];
      const pictureBefore = low.every(isImage);
      if (!pictureBefore && !high.every(isImage)) return [];
      const imageSide = pictureBefore ? low : high;
      const readingSide = (pictureBefore ? high : low).filter(isText);
      if (!readingSide.length) return [];
      const pictureArea = imageSide.reduce((sum, layer) => sum + area(layer.box), 0);
      const otherPictureArea = pictures.reduce((sum, layer) => sum + area(layer.box), 0) - pictureArea;
      // Resolve a mixed field around a clear hero image and keep subordinate pictures where they are.
      if (pictureArea <= otherPictureArea * 1.25) return [];
      return [{ axis, start, end, pictureBefore, imageSide, readingSide, pictureArea }];
    });
  }).sort((a, b) => b.pictureArea - a.pictureArea);

  for (const { axis, start, end, pictureBefore, imageSide, readingSide } of divides) {
    const extent = axis === 'x' ? 'w' : 'h';
    const first = pictureBefore ? imageSide : readingSide;
    const second = pictureBefore ? readingSide : imageSide;
    const firstInner = Math.max(...first.map(({ box }) => end(box)));
    const secondInner = Math.min(...second.map(({ box }) => start(box)));
    const firstSize = firstInner - start(field);
    const secondSize = end(field) - secondInner;
    const direction = (emphasis === 'picture-led') === pictureBefore ? 1 : -1;
    const target = Math.round(Math.min(firstSize, secondSize) * 0.26);
    // Map both sides around the same moving divider, holding their two outside edges and its gutter.
    for (let increment = target; increment >= 4; increment--) {
      const delta = direction * increment;
      const boxes = new Map<string, Rect>();
      for (const [group, change, shift] of [[first, delta, 0], [second, -delta, delta]] as const) {
        const map = resizeField(group, start, end, change, shift);
        for (const layer of group) {
          const at = map(start(layer.box));
          boxes.set(layer.id, { ...layer.box, [axis]: at, [extent]: map(end(layer.box)) - at });
        }
      }
      const resized = content.every((layer) => {
        const next = boxes.get(layer.id);
        if (!next) return true;
        if (next[extent] < layer.box[extent] * 0.72) return false;
        return layer.type !== 'image' || imageSide.every((peer) =>
          peer.box.w !== layer.box.w || peer.box.h !== layer.box.h || boxes.get(peer.id)?.[extent] === next[extent]);
      });
      const proposal = resized && reflow(layers, boxes, stage);
      if (proposal) return proposal;
    }
  }
  return layers;
}

function anchorReading(layers: Layer[], anchor: NonNullable<AxisChoice['anchor']>, stage: Rect): Layer[] {
  const reading = layers.filter(isText).filter((slot) => mainRole(slot) && slot.role !== 'caption' && slot.role !== 'credits');
  if (!reading.length) return layers;
  const credits = layers.filter(isText).filter((slot) => slot.role === 'credits' && reading.some(({ box }) =>
    slot.box.x === box.x && slot.box.y >= bottom(box) && slot.box.y - bottom(box) <= stage.h / 10));
  const block = [...reading, ...credits];
  const field = envelope(block.map(({ box }) => box));
  const bounds = insetBounds(stage, field);
  const direction = anchor === 'top' ? -1 : 1;
  const travel = Math.min(Math.round(stage.h * 0.20), anchor === 'top' ? field.y - bounds.y : bottom(bounds) - bottom(field));
  let shifted = layers;
  for (let distance = 1; distance <= travel; distance++) {
    const boxes = new Map(block.map(({ id, box }) => [id, { ...box, y: box.y + direction * distance }]));
    const proposal = reflow(layers, boxes, bounds);
    if (!proposal) break;
    shifted = proposal;
  }
  const primary = new Set(reading.map(({ id }) => id));
  return shifted.map((layer) => layer.type === 'text' && primary.has(layer.id) ? { ...layer, anchor } : layer);
}

function pitch(positions: number[], size: number): number | undefined {
  if (positions.length < 2) return 0;
  const gap = positions[1] - positions[0] - size;
  return gap >= 0 && positions.every((position, index) => position === positions[0] + index * (size + gap)) ? gap : undefined;
}

function pictureCount(layers: Layer[], count: number): Layer[] {
  const images = layers.filter(isImage);
  if (count < 1 || !Number.isInteger(count) || count >= images.length) return layers;
  const first = images[0];
  const xs = [...new Set(images.map(({ box }) => box.x))].sort((a, b) => a - b);
  const ys = [...new Set(images.map(({ box }) => box.y))].sort((a, b) => a - b);
  const gapX = pitch(xs, first.box.w);
  const gapY = pitch(ys, first.box.h);
  // Only reflow interchangeable frames in a complete, ordered field.
  if (gapX === undefined || gapY === undefined || images.length !== xs.length * ys.length || images.some((image, i) =>
    image.box.x !== xs[i % xs.length] || image.box.y !== ys[Math.floor(i / xs.length)] ||
    image.box.w !== first.box.w || image.box.h !== first.box.h || image.aspect !== first.aspect || image.fit !== first.fit)) return layers;
  const field = envelope(images.map(({ box }) => box));
  if (layers.some((layer) => layer.type !== 'image' && intersect(layer.box, field) && !contains(layer.box, field))) return layers;

  const columns = Math.min(xs.length, count);
  const rows = Math.ceil(count / columns);
  const w = Math.floor((field.w - (columns - 1) * gapX) / columns);
  const h = Math.floor((field.h - (rows - 1) * gapY) / rows);
  const retained = images.slice(0, count);
  const replacements = new Map(retained.map((image, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(count - row * columns, columns);
    const rowWidth = inRow * w + (inRow - 1) * gapX;
    const box = { x: field.x + Math.floor((field.w - rowWidth) / 2) + i % columns * (w + gapX),
      y: field.y + row * (h + gapY), w, h };
    return [image.id, { ...image, box, align: 'center', anchor: 'center' } as ImageLayer];
  }));
  return layers.flatMap((layer): Layer[] => {
    if (layer.type !== 'image') return [layer];
    const replacement = replacements.get(layer.id);
    return replacement ? [replacement] : [];
  });
}

function fullBleed(layers: Layer[], stage: Rect): Layer[] {
  const pictures = layers.filter(isImage);
  if (pictures.length !== 1) return layers;
  const picture = pictures[0];
  const safeSurface = (slot: SlotLayer) => layers.slice(0, layers.indexOf(slot)).findLast((layer) =>
    layer !== picture && layer.type === 'shape' && layer.shape === 'rect' &&
    (layer.opacity ?? 1) === 1 && contains(layer.box, slot.box));
  const needsScrim = layers.filter(isText).filter((slot) => !safeSurface(slot));
  const fullFrame = contains(picture.box, stage) && picture.aspect === stage.w / stage.h && picture.fit === 'cover';
  if (fullFrame && needsScrim.every((slot) => slot.color === 'ink-on-picture' &&
      layers.slice(layers.indexOf(picture) + 1, layers.indexOf(slot)).some((layer) =>
        layer.type === 'shape' && layer.shape === 'rect' && layer.color === 'picture-scrim' && contains(layer.box, slot.box)))) return layers;
  const behind = { ...picture, box: { ...stage }, aspect: stage.w / stage.h, align: 'center', anchor: 'center', fit: 'cover' } as const;
  if (!needsScrim.length) return [behind, ...layers.filter((layer) => layer !== picture)];

  const field = envelope(needsScrim.map(({ box }) => box));
  const pad = Math.max(1, Math.round(stage.w / 96));
  const bands: Rect[] = [
    { ...stage, h: bottom(field) - stage.y + pad },
    { ...stage, y: field.y - pad, h: bottom(stage) - field.y + pad },
    { ...stage, w: right(field) - stage.x + pad },
    { ...stage, x: field.x - pad, w: right(stage) - field.x + pad },
  ];
  const band = bands.sort((a, b) => area(a) - area(b)).find((candidate) => contains(stage, candidate) &&
    area(candidate) <= area(stage) * 0.48 && layers.filter(isText).every((slot) =>
      needsScrim.includes(slot) || !intersect(candidate, slot.box)));
  if (!band) return layers;
  const afterBand = layers.slice(layers.indexOf(needsScrim[0]) + 1);
  if (afterBand.some((layer) => layer.type === 'shape' && (layer.opacity ?? 1) > 0 &&
      needsScrim.some((slot) => intersect(layer.box, slot.box)))) return layers;
  let id = `${picture.id}-scrim`;
  while (layers.some((layer) => layer.id === id)) id += '-band';
  const scrim: Layer = { type: 'shape', id, shape: 'rect', color: 'picture-scrim', box: band };
  return [behind, ...layers.filter((layer) => layer !== picture).flatMap((layer): Layer[] => {
    if (layer.type !== 'text' || !needsScrim.includes(layer)) return [layer];
    const onPicture = { ...layer, color: 'ink-on-picture' } as const;
    return layer === needsScrim[0] ? [scrim, onPicture] : [onPicture];
  })];
}

function applyArrangement(layers: Layer[], arrangement: Arrangement, masterId: string): Layer[] {
  const context = `${masterId} arrangement "${arrangement.id}"`;
  if (!arrangement.layers.length) throw new Error(`${context} has no layer overrides.`);
  const changed = new Map<string, Layer>();
  for (const { id, box, align, anchor, aspect, focal } of arrangement.layers) {
    const layer = layers.find((current) => current.id === id);
    if (!layer) throw new Error(`${context} targets unknown layer "${id}".`);
    if (changed.has(id)) throw new Error(`${context} overrides "${id}" more than once.`);
    if (layer.type === 'shape' && (align !== undefined || anchor !== undefined)) {
      throw new Error(`${context} cannot align or anchor shape "${id}".`);
    }
    if (layer.type !== 'image' && (aspect !== undefined || focal !== undefined)) {
      throw new Error(`${context} cannot crop "${id}", which is not an image.`);
    }
    const result = { ...layer, box: box ? { x: box.x, y: box.y, w: box.w, h: box.h } : layer.box };
    if (result.type !== 'shape') {
      result.align = align ?? result.align;
      result.anchor = anchor ?? result.anchor;
    }
    if (result.type === 'image') {
      result.aspect = aspect ?? result.aspect;
      result.focal = focal ? [...focal] : result.focal;
    }
    const unchangedBox = !box || (box.x === layer.box.x && box.y === layer.box.y && box.w === layer.box.w && box.h === layer.box.h);
    const unchangedPlacement = layer.type === 'shape' || ((align ?? layer.align) === layer.align && (anchor ?? layer.anchor) === layer.anchor);
    const unchangedCrop = layer.type !== 'image' || ((aspect ?? layer.aspect) === layer.aspect &&
      (!focal || (focal[0] === layer.focal[0] && focal[1] === layer.focal[1])));
    if (unchangedBox && unchangedPlacement && unchangedCrop) {
      throw new Error(`${context} leaves "${id}" unchanged.`);
    }
    changed.set(id, result);
  }
  return layers.map((layer) => changed.get(layer.id) ?? layer);
}

export function applyVariant(master: Layout, choice: VariantChoice, stage: Rect): Layout {
  const values = choice.values;
  let layers: Layout['layers'] = master.layers.map((layer) => ({ ...layer, box: { ...layer.box } }));
  let arrangement: Arrangement | undefined;
  if (values.arrangement !== undefined) {
    const matches = master.axes.arrangements?.filter(({ id }) => id === values.arrangement) ?? [];
    if (matches.length !== 1) {
      const reason = matches.length ? 'Ambiguous' : 'Unknown';
      throw new Error(`${master.id}: ${reason} arrangement "${values.arrangement}".`);
    }
    [arrangement] = matches;
    layers = applyArrangement(layers, arrangement, master.id);
  }
  if (values.pictureCount && master.axes.pictureCounts?.includes(values.pictureCount)) {
    layers = pictureCount(layers, values.pictureCount);
  }
  if (values.emphasis) layers = moveDivider(layers, values.emphasis, stage);
  if (values.density) layers = refitDensity(layers, values.density, stage);
  if (values.anchor) layers = anchorReading(layers, values.anchor, stage);
  const firstImage = layers.find(isImage);
  layers = layers.map((layer) => {
    if (layer.type !== 'image') return layer;
    const result = { ...layer, aspect: values.ratio ?? layer.aspect,
      focal: values.focal ?? layer.focal, anchor: values.anchor ?? layer.anchor };
    if (firstImage?.id !== layer.id) return result;
    if (values.background === 'plate') return { ...result, plate: result.plate ?? 'variant-plate' };
    if (values.background === 'color' && contains(layer.box, stage)) {
      return { type: 'shape', id: layer.id, shape: 'rect', color: master.background, box: { ...layer.box } };
    }
    return result;
  });
  if (values.background === 'full-bleed') layers = fullBleed(layers, stage);
  if (values.mirror) {
    layers = layers.map((layer) => {
      const box = { ...layer.box, x: stage.x + stage.w - (layer.box.x - stage.x + layer.box.w) };
      return layer.type === 'shape' ? { ...layer, box } : {
        ...layer, box, align: layer.align === 'left' ? 'right' : layer.align === 'right' ? 'left' : 'center',
      };
    });
  }
  const description = Object.entries(values)
    .filter(([key, value]) => key !== 'arrangement' && value !== false && value !== 'standard')
    .map(([key, value]) => key === 'ratio' ? `${value}:1 crop` : key === 'focal' ? 'Different focus' :
      key === 'pictureCount' ? `${value} pictures` : label[String(value)]).filter(Boolean);
  if (arrangement) description.unshift(arrangement.name);
  return { ...master, id: choice.id, name: description.length ? `${master.name} (${description.join(', ')})` : master.name, layers };
}

function score(layout: Layout, stage: Rect): number {
  const area = stage.w * stage.h;
  const weight = layout.layers.filter((layer) => layer.type !== 'shape').map(({ box, type }) => ({
    box, value: box.w * box.h / area * (type === 'text' ? 0.43 : 1),
  }));
  const coverage = weight.reduce((sum, item) => sum + item.value, 0);
  const spread = Math.abs(weight.reduce((sum, { box, value }) => sum + (box.x + box.w / 2 - stage.w / 2) * value, 0));
  const imbalance = spread / (stage.w * Math.max(coverage, 0.01));
  const aligned = layout.layers.reduce((sum, layer) => sum + [layer.box.x, layer.box.y, layer.box.w, layer.box.h].filter(Number.isInteger).length, 0);
  const alignment = aligned / Math.max(1, layout.layers.length * 4);
  return Math.round((1 - Math.abs(coverage - 0.48) * 0.7 - imbalance * 0.3 + alignment * 0.2) * 10000) / 100;
}

export function proposeVariants(master: Layout, stage: Rect): { candidates: VariantCandidate[]; same: string[] } {
  const available = axes(master.axes).filter(({ values }) => values.length);
  const choices: Array<{ code: string; values: AxisChoice }> = [{ code: '', values: {} }];
  for (const axis of available) {
    const prior = [...choices];
    for (const entry of prior) {
      for (const [index, value] of axis.values.entries()) {
        // The authored ID is the final suffix and survives reordering the arrangements.
        const suffix = axis.key === 'arrangement' ? `-${value}` : index.toString(36);
        choices.push({ code: `${entry.code}${axis.code}${suffix}`, values: { ...entry.values, [axis.key]: value } });
      }
    }
  }
  const candidates: VariantCandidate[] = [];
  const same: string[] = [];
  const seen = new Set([JSON.stringify(master.layers)]);
  // One- and two-axis changes are the clearest options if multiple choices produce identical boxes.
  choices.sort((a, b) => Object.keys(a.values).length - Object.keys(b.values).length || a.code.localeCompare(b.code, 'en'));
  for (const { code, values } of choices) {
    if (!code) continue;
    const choice = { id: `${master.id}.${code}`, values };
    const layout = applyVariant(master, choice, stage);
    const key = JSON.stringify(layout.layers);
    if (seen.has(key)) same.push(choice.id);
    else {
      seen.add(key);
      candidates.push({ choice, layout, score: score(layout, stage) });
    }
  }
  return { candidates, same };
}

/** A 64-bit average hash. Samples are ordered row-major from an 8 × 8 thumbnail. */
export function thumbnailHash(luma: readonly number[]): bigint {
  if (luma.length !== 64 || luma.some((value) => !Number.isFinite(value))) throw new Error('Expected 64 thumbnail luminance values.');
  const mean = luma.reduce((sum, value) => sum + value, 0) / luma.length;
  return luma.reduce((hash, value) => (hash << 1n) | BigInt(value >= mean), 0n);
}

export function hashDistance(left: bigint, right: bigint): number {
  let xor = left ^ right;
  let bits = 0;
  while (xor) {
    xor &= xor - 1n;
    bits++;
  }
  return bits;
}
