import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { frameAperture } from '../src/engine/resolve.ts';
import type { ImageLayer, Layout, Rect, SlotLayer } from '../src/engine/types.ts';
import { applyVariant, hashDistance, proposeVariants, thumbnailHash } from '../src/variants/index.ts';

const stage = { x: 0, y: 0, w: 192, h: 108 };
const sample: Layout = JSON.parse(await readFile('library/examples/layout.json', 'utf8'));

test('a variant is repeatable, does not mutate a master, and mirrors the exact grid cell', () => {
  const original = structuredClone(sample);
  const choice = { id: `${sample.id}.m1`, values: { mirror: true } };
  const next = applyVariant(sample, choice, stage);
  assert.deepEqual(next, applyVariant(sample, choice, stage));
  assert.deepEqual(sample, original);
  assert.equal(next.layers[1].box.x, 28);
  assert.equal(next.layers[1].type === 'text' && next.layers[1].align, 'right');
  assert.equal(next.layers[1].box.w, sample.layers[1].box.w);
});

test('proposals remove duplicate geometry and keep stable IDs for distinct axes', () => {
  const first = proposeVariants(sample, stage);
  assert.deepEqual(first, proposeVariants(sample, stage));
  assert.ok(first.candidates.some((candidate) => candidate.choice.id === `${sample.id}.m1`));
  assert.ok(first.same.includes(`${sample.id}.m0`));
  assert.equal(new Set(first.candidates.map(({ layout }) => JSON.stringify(layout.layers))).size, first.candidates.length);
});

test('thumbnail luminance hashes distinguish a reversed A/B composition', () => {
  const left = Array.from({ length: 64 }, (_, index) => index % 8 < 4 ? 220 : 40);
  const right = left.map((value) => 260 - value);
  assert.equal(hashDistance(thumbnailHash(left), thumbnailHash(left)), 0);
  assert.equal(hashDistance(thumbnailHash(left), thumbnailHash(right)), 64);
  assert.throws(() => thumbnailHash([4, 2, 0]), /64 thumbnail/);
});


const pictureSample = sample.layers.find((layer): layer is ImageLayer => layer.type === 'image')!;
const textSample = sample.layers.find((layer): layer is SlotLayer => layer.type === 'text')!;
const picture = (id: string, box: Rect): ImageLayer => ({ ...pictureSample, id, box, aspect: 1.33 });
const textSlot = (id: string, box: Rect): SlotLayer => ({
  ...textSample, id, box, role: 'body', beat: 'synopsis',
  teaching: { ...textSample.teaching, maxWords: 40 },
});
const layerBox = (layout: Layout, id: string) => layout.layers.find((layer) => layer.id === id)!.box;

test('authored arrangements keep slots and reading order while generated axes use the new rectangles', () => {
  const composition: Layout = { ...sample, axes: { rule: 'Keep beats in order.', mirrors: [true], arrangements: [
    { id: 'split', name: 'Picture beside the story', why: 'Keep the still at eye level with the reading column.', layers: [
      { id: 'opening-place', box: { x: 8, y: 28, w: 82, h: 60 }, aspect: 1.33, focal: [0.7, 0.5] },
      { id: 'film-title', box: { x: 98, y: 29, w: 86, h: 45 }, align: 'right', anchor: 'center' },
    ] },
    { id: 'small-frame', name: 'Small frame above the title', why: 'Give the title a longer pause.', layers: [
      { id: 'opening-place', box: { x: 8, y: 8, w: 110, h: 62 } },
    ] },
  ] } };
  const original = structuredClone(composition);
  const choice = { id: `${sample.id}.o-split`, values: { arrangement: 'split' } };
  const split = applyVariant(composition, choice, stage);
  assert.equal(split.name, `${sample.name} (Picture beside the story)`);
  assert.equal(split.beat, sample.beat);
  assert.deepEqual(split.layers.map(({ id }) => id), sample.layers.map(({ id }) => id));
  const [frame, title] = split.layers;
  assert.equal(frame.type, 'image');
  assert.equal(title.type, 'text');
  assert.equal(frame.aspect, 1.33);
  assert.deepEqual(frame.focal, [0.7, 0.5]);
  assert.equal(title.beat, textSample.beat);
  assert.deepEqual(title.teaching, textSample.teaching);
  assert.deepEqual(title.box, { x: 98, y: 29, w: 86, h: 45 });
  assert.equal(title.anchor, 'center');
  const mirrored = applyVariant(composition, { ...choice, values: { ...choice.values, mirror: true } }, stage);
  assert.deepEqual(layerBox(mirrored, 'film-title'), { x: 8, y: 29, w: 86, h: 45 });
  assert.equal(mirrored.layers[1].type === 'text' && mirrored.layers[1].align, 'left');
  assert.deepEqual(composition, original);

  const generated = proposeVariants(composition, stage);
  assert.ok(generated.candidates.some((candidate) => candidate.choice.id === choice.id && candidate.choice.values.arrangement === 'split'));
  const reordered = { ...composition, axes: { ...composition.axes, arrangements: composition.axes.arrangements?.toReversed() } };
  const stableOutput = (proposals: ReturnType<typeof proposeVariants>) =>
    proposals.candidates.map(({ choice, layout }) => ({ choice, layers: layout.layers, name: layout.name }));
  assert.deepEqual(stableOutput(proposeVariants(reordered, stage)), stableOutput(generated));
  assert.ok(proposeVariants(sample, stage).candidates.every((candidate) => candidate.choice.values.arrangement === undefined));
});

test('authored arrangements reject unknown, duplicate, unchanged, and incompatible overrides', () => {
  const choice = { id: 'variant.o-alt', values: { arrangement: 'alt' } };
  assert.throws(() => applyVariant(sample, choice, stage), /Unknown arrangement "alt"/);
  const rule = { type: 'shape', id: 'rule', shape: 'rect', color: 'rule', box: { x: 8, y: 80, w: 70, h: 1 } } as const;
  const cases = [
    { layers: [{ id: 'ghost', anchor: 'bottom' }], diagnostic: /targets unknown layer "ghost"/ },
    { layers: [{ id: 'rule', align: 'right' }], diagnostic: /cannot align or anchor shape "rule"/ },
    { layers: [{ id: textSample.id, aspect: 2 }], diagnostic: /cannot crop "film-title"/ },
    { layers: [{ id: textSample.id, box: textSample.box }], diagnostic: /leaves "film-title" unchanged/ },
    { layers: [{ id: textSample.id, anchor: 'bottom' }, { id: textSample.id, align: 'right' }], diagnostic: /overrides "film-title" more than once/ },
  ] as const;
  for (const { layers, diagnostic } of cases) {
    const master: Layout = { ...sample, layers: [...sample.layers, rule], axes: { ...sample.axes, arrangements: [
      { id: 'alt', name: 'Alternate', why: 'Reposition the existing content.', layers: [...layers] },
    ] } };
    assert.throws(() => applyVariant(master, choice, stage), diagnostic);
  }
});

test('copy density changes the measure while holding the aligned edge and keeping room for the example', () => {
  const body = { ...textSlot('paragraph', { x: 40, y: 24, w: 100, h: 46 }), align: 'right', anchor: 'bottom' } as const;
  const wall = { type: 'shape', id: 'rule', shape: 'rect', color: 'rule', box: { x: 20, y: 8, w: 2, h: 92 } } as const;
  const composition = { ...sample, layers: [wall, body] };
  const lean = applyVariant(composition, { id: 'variant.d0', values: { density: 'lean' } }, stage).layers[1];
  const expansive = applyVariant(composition, { id: 'variant.d2', values: { density: 'expansive' } }, stage).layers[1];
  assert.equal(lean.type, 'text');
  assert.equal(expansive.type, 'text');
  assert.ok(lean.box.w < body.box.w && lean.box.h < body.box.h);
  assert.ok(expansive.box.w > body.box.w && expansive.box.h > body.box.h);
  for (const result of [lean, expansive]) {
    assert.equal(result.box.x + result.box.w, 140);
    assert.equal(result.box.y + result.box.h, 70);
    assert.equal(result.role, body.role);
    assert.equal(result.teaching.minWords, body.teaching.minWords);
    assert.equal(result.teaching.example, body.teaching.example);
  }
  assert.ok(expansive.box.x >= 24);
  assert.ok(lean.teaching.maxWords < body.teaching.maxWords);
  assert.ok(expansive.teaching.maxWords > body.teaching.maxWords);
});

test('picture emphasis moves a common divider and preserves the gutter between matched frames', () => {
  const composition = {
    ...sample,
    layers: [
      picture('a', { x: 8, y: 16, w: 44, h: 70 }),
      picture('b', { x: 56, y: 16, w: 44, h: 70 }),
      textSlot('reading', { x: 108, y: 17, w: 76, h: 68 }),
    ],
  };
  const typeset = applyVariant(composition, { id: 'variant.e0', values: { emphasis: 'type-led' } }, stage);
  const cinematic = applyVariant(composition, { id: 'variant.e1', values: { emphasis: 'picture-led' } }, stage);
  assert.ok(layerBox(typeset, 'reading').w > 76);
  assert.ok(layerBox(cinematic, 'reading').w < 76);
  for (const option of [typeset, cinematic]) {
    const a = layerBox(option, 'a');
    const b = layerBox(option, 'b');
    const reading = layerBox(option, 'reading');
    assert.equal(a.x, 8);
    assert.equal(reading.x + reading.w, 184);
    assert.equal(a.w, b.w);
    assert.equal(b.x - a.x - a.w, 4);
    assert.equal(reading.x - b.x - b.w, 8);
  }
});

test('vertical emphasis reallocates lines while preserving the title band and picture gutter', () => {
  const composition = { ...sample, layers: [
    picture('frame', { x: 40, y: 12, w: 100, h: 47 }),
    textSlot('reading', { x: 34, y: 65, w: 114, h: 35 }),
  ] };
  const typeset = applyVariant(composition, { id: 'variant.e0', values: { emphasis: 'type-led' } }, stage);
  const frame = layerBox(typeset, 'frame');
  const reading = layerBox(typeset, 'reading');
  assert.ok(reading.h > 35);
  assert.ok(frame.h < 47);
  assert.equal(frame.y, 12);
  assert.equal(reading.y + reading.h, 100);
  assert.equal(reading.y - frame.y - frame.h, 6);
});

test('a crop and vertical anchor work within the picture field while the reading keeps its attribution', () => {
  const main = textSlot('reading', { x: 8, y: 29, w: 86, h: 35 });
  const credit = { ...textSlot('speaker', { x: 8, y: 72, w: 85, h: 12 }), role: 'credits' } as const;
  const photo = picture('frame', { x: 105, y: 10, w: 79, h: 88 });
  const composition = { ...sample, layers: [main, credit, photo] };
  const next = applyVariant(composition, { id: 'variant.r0a1', values: { ratio: 1.85, anchor: 'bottom' } }, stage);
  const frame = next.layers.find((layer): layer is ImageLayer => layer.type === 'image')!;
  const aperture = frameAperture(frame.box, frame);
  assert.deepEqual(frame.box, photo.box);
  assert.equal(frame.anchor, 'bottom');
  assert.equal(aperture.w / aperture.h, 1.85);
  assert.equal(aperture.y + aperture.h, 98);
  const reading = layerBox(next, 'reading');
  const speaker = layerBox(next, 'speaker');
  assert.ok(reading.y > main.box.y);
  assert.equal(speaker.y - reading.y - reading.h, 8);
  assert.ok(speaker.y + speaker.h <= 100);
  assert.ok(reading.x + reading.w < aperture.x);
});

test('a smaller picture count reflows a declared regular field and retains picture order and gutters', () => {
  const ordered = [
    picture('beginning', { x: 8, y: 10, w: 56, h: 52 }),
    picture('middle', { x: 68, y: 10, w: 56, h: 52 }),
    picture('end', { x: 128, y: 10, w: 56, h: 52 }),
    textSlot('reading', { x: 8, y: 68, w: 176, h: 32 }),
  ];
  const composition = { ...sample, layers: ordered, axes: { ...sample.axes, pictureCounts: [2, 3] } };
  const choice = { id: 'variant.p0', values: { pictureCount: 2 } };
  const reduced = applyVariant(composition, choice, stage);
  assert.deepEqual(reduced.layers.map(({ id }) => id), ['beginning', 'middle', 'reading']);
  assert.deepEqual(layerBox(reduced, 'beginning'), { x: 8, y: 10, w: 86, h: 52 });
  assert.deepEqual(layerBox(reduced, 'middle'), { x: 98, y: 10, w: 86, h: 52 });
  assert.deepEqual(layerBox(reduced, 'reading'), ordered[3].box);
  assert.deepEqual(applyVariant({ ...composition, axes: sample.axes }, choice, stage).layers, ordered);
  const distinctAspects = [ordered[0], { ...ordered[1], aspect: 2.39 }, ...ordered.slice(2)] as Layout['layers'];
  assert.deepEqual(applyVariant({ ...composition, layers: distinctAspects }, choice, stage).layers, distinctAspects);
});

test('the background edge band provides an opaque picture scrim between a bleed and text', () => {
  const front = textSlot('endline', { x: 8, y: 82, w: 120, h: 18 });
  const bounded = picture('frame', { x: 8, y: 12, w: 176, h: 64 });
  const composition = { ...sample, layers: [bounded, front] };
  const choice = { id: 'variant.b0', values: { background: 'full-bleed' } } as const;
  const next = applyVariant(composition, choice, stage);
  const [bleed, scrim, placed] = next.layers;
  assert.equal(bleed.type, 'image');
  assert.deepEqual(bleed.box, stage);
  assert.equal(bleed.aspect, stage.w / stage.h);
  assert.equal(scrim.type, 'shape');
  assert.equal(scrim.color, 'picture-scrim');
  assert.equal(scrim.opacity ?? 1, 1);
  assert.deepEqual(scrim.box, { x: 0, y: 80, w: 192, h: 28 });
  assert.equal(placed.type, 'text');
  assert.equal(placed.color, 'ink-on-picture');
  assert.deepEqual(applyVariant(next, choice, stage).layers, next.layers);
});
