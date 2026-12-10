import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { copyIn, copyInRuleCount, countWords } from '../src/copyin/index.ts';
import { createShareCodec } from '../src/code/index.ts';
import { paperSizes, resolve } from '../src/engine/index.ts';
import { preferredSampleVariant } from '../src/engine/sample-art.ts';
import { fitPositionedText } from '../src/engine/text-fit.ts';
import { readFontMetrics } from '../src/engine/text-metrics.ts';
import type { CanvasTokens, DeckRecipe, FontPair, GridTokens, Layout, Mode, Palette, RoleTokens, SampleProject, Scale, SlotLayer, TypeRole } from '../src/engine/types.ts';
import { answerRuleCount, genreRuleCount, genres, planDeck } from '../src/planner/index.ts';
import { renderSlide } from '../src/render-html/index.ts';
import type { DeckPlan, PlanBlock, PlannerAnswers } from '../src/planner/index.ts';

function read<T>(path: string): T {
  return JSON.parse(readFileSync(new URL(`../library/${path}`, import.meta.url), 'utf8')) as T;
}

function collection<T>(path: string): T[] {
  const directory = new URL(`../library/${path}/`, import.meta.url);
  return readdirSync(directory, { recursive: true })
    .map(file => file.toString()).filter(file => file.endsWith('.json')).sort()
    .map(file => read<T>(`${path}/${file}`));
}

const recipes = collection<DeckRecipe>('recipes');
const bank = collection<Layout>('layouts');
const scales = new Map(collection<Scale>('scales').map(scale => [scale.id, scale]));
const palettes = collection<Palette>('palettes');
const pairs = collection<FontPair>('fontpairs');
const paletteIds = palettes.map(palette => palette.id);
const pairIds = pairs.map(pair => pair.id);
const canvas = read<CanvasTokens>('tokens/canvas.json');
const grid = read<GridTokens>('tokens/grid.json');
const typeRoles = read<Record<TypeRole, RoleTokens>>('tokens/type-roles.json');
const starter = read<Layout>('examples/layout.json');

const defaults: PlannerAnswers = {
  deckType: 'short', genre: 'drama', hasStills: false, hasCast: false, length: 'lean', room: 'pitch-meeting',
};

const recipe = (id: DeckRecipe['id']) => {
  const output = recipes.find(recipe => recipe.id === id);
  assert.ok(output);
  return output;
};

const fixture = (id: string, maxWords: number, beat = 'story'): Layout => {
  const source = starter.layers.find((layer): layer is SlotLayer => layer.type === 'text');
  assert.ok(source);
  return {
    ...starter, id, beat, deckTypes: recipes.map(recipe => recipe.id),
    layers: [{ ...source, beat, teaching: { ...source.teaching, minWords: 1, maxWords } }],
  };
};

const storyRecipe: DeckRecipe = {
  id: 'short', name: 'Test story', pages: [{ beat: 'story', reason: 'Test page.' }], spares: [],
};

const textBlock = (id: string, text: string): PlanBlock => ({ id, beat: 'story', text, words: countWords(text) });

test('a sample cue can choose a kept variant without overriding copy fit', () => {
  const base = fixture('sample-story', 24);
  const variant = fixture('sample-story.o-across-the-room', 24);
  const design = { layout: base.id, cues: [{ text: 'second visit', variant: variant.id, pictures: {} }] };
  const options = {
    recipe: storyRecipe,
    variants: { [base.id]: [variant] },
    preferredMasters: { story: base.id },
    preferredVariant: (_beat: string, pieces: readonly { text: string }[]) => preferredSampleVariant(design, pieces),
  };
  const source = [textBlock('visit', 'On her second visit she keeps the door open.')];
  const planned = planDeck(defaults, source, [base], options);
  assert.equal(planned.pages[0].layout?.id, variant.id);
  checkCopy(planned, source);
  const fallback = planDeck(defaults, source, [base], { ...options, fits: (layout) => layout.id !== variant.id });
  assert.equal(fallback.pages[0].layout?.id, base.id);
  checkCopy(fallback, source);
});

test('an opening cue can place one documentary participant before access', () => {
  const sample = read<SampleProject>('samples/the-tide-has-a-timetable.json');
  const source = copyIn(sample.raw).blocks;
  const plan = planDeck({ ...defaults, deckType: sample.deckType, genre: sample.genre }, source, bank, {
    recipe: recipe(sample.deckType),
    opening: ['cover', 'logline', 'creator-note', { beat: 'character', cue: 'OTE' }, 'access'],
  });
  assert.deepEqual(plan.pages.slice(0, 5).map(({ beat }) => beat), ['cover', 'logline', 'creator-note', 'character', 'access']);
  assert.match(plan.pages[3].placements.map(({ text }) => text).join(' '), /carries both bags/);
  assert.ok(plan.pages.slice(5).some((page) => page.placements.some(({ text }) => text.includes('NEVIN'))));
  checkCopy(plan, source);
});

test('a commercial placement keeps a supplied pair together and has a text plan for fewer pictures', () => {
  const source = copyIn([
    'Title: The Working Latch',
    'Logline: One hand opens an unloaded case on a fixed bench.',
    'Placement source: Illustrative framing studies',
    'Horizontal action: Hold the thumb, latch and bench stop in the same plane.',
    'Vertical action: In the upright frame, leave room for the stop beside the thumb.',
    'Readable super: Demonstration case, unloaded.',
    'Crop decision: Shoot the upright insert separately if the stop leaves the crop.',
  ].join('\n\n')).blocks;
  for (const deckType of ['lookbook', 'proof-of-concept'] as const) {
    for (const pictureBudget of [0, 1, 2]) {
      const plan = planDeck({ ...defaults, deckType, hasStills: pictureBudget > 0 }, source, bank, {
        recipe: recipe(deckType), pictureBudget,
      });
      assert.deepEqual(plan.pages.map(({ beat }) => beat), ['cover', 'logline', 'commercial-placement']);
      const [cover, logline, placement] = plan.pages;
      assert.equal(placement.masterId, pictureBudget === 2 ? 'commercial-placement-two-frames' : 'commercial-placement-pair');
      if (pictureBudget === 2) {
        assert.ok([cover, logline].every(({ layout }) => layout?.layers.every(({ type }) => type !== 'image')));
      }
      checkCopy(plan, source);
    }
  }
});

test('pasted camera choices and picture credits reach their editable slots', () => {
  const source = copyIn([
    'Director bio: The director makes short dramas about shared spaces.',
    'Bio image source: A lighting rehearsal.',
    'Visual references: The rehearsal starts far enough back to hold the whole room.',
    'Camera change heading: At chair height',
    'Camera change: Lower the camera when the last chair is put away.',
    'Proof: The test follows the final two steps into the hall.',
    'Test scene name: Last two steps',
    'Proof image source: A rehearsal of the crossing.',
  ].join('\n\n')).blocks;
  const masters = ['person-maker-biography', 'look-reference-in-words', 'a-testable-scene'];
  const deckType = 'proof-of-concept';
  const plan = planDeck({ ...defaults, deckType, hasStills: true }, source,
    bank.filter(({ id }) => masters.includes(id)), { recipe: recipe(deckType) });
  const copies = Object.fromEntries(plan.pages.map(({ beat, copy }) => [beat, copy]));
  assert.equal(copies.team['prior-work-source'].text, 'A lighting rehearsal.');
  assert.equal(copies.visual['departure-heading'].text, 'At chair height');
  assert.equal(copies.visual.departure.text, 'Lower the camera when the last chair is put away.');
  assert.equal(copies.proof['test-scene-name'].text, 'Last two steps');
  assert.equal(copies.proof['proof-frame-source'].text, 'A rehearsal of the crossing.');
  checkCopy(plan, source);
});

test('a single supplied still gives the default cover one frame and keeps larger choices available', () => {
  const source = copyIn('Title: What the River Keeps\n\nLogline: A ferry operator makes one last crossing before the route shuts.\n\nStory: She takes the late boat around the old landing. Her brother waits on the shore.').blocks;
  const plan = planDeck({ ...defaults, hasStills: true }, source, bank, { recipe: recipe('short'), pictureBudget: 1 });
  const frames = (layout: Layout) => layout.layers.filter(({ type }) => type === 'image').length;
  const cover = plan.pages[0];
  assert.equal(cover.beat, 'cover');
  assert.ok(cover.layout);
  assert.equal(frames(cover.layout), 1);
  assert.ok(cover.options.some((option) => [option, ...option.variants].some(({ layout }) => frames(layout) > 1)));
  assert.ok(plan.pages.slice(1, 5).every(({ layout }) => layout && frames(layout) === 0));
  checkCopy(plan, source);
});

test('a character portrait only opens the script-led layout when it has a supplied line', () => {
  const characterRecipe = { ...storyRecipe, pages: [{ beat: 'character', reason: 'Introduce the person.' }] };
  const profile = 'Character: Ilven wants to hear what the next room has been hiding.';
  const line = 'Ilven: Can somebody turn the light down?';
  const answers = { ...defaults, hasStills: true };
  const options = { recipe: characterRecipe, pictureBudget: 0 };
  const portrait = copyIn(profile).blocks;
  const unspoken = planDeck(answers, portrait, bank, options);
  assert.equal(unspoken.pages[0].layout?.id, 'character-what-they-do');
  checkCopy(unspoken, portrait);
  const script = copyIn(`${profile}\n\nCharacter line: ${line}`).blocks;
  const spoken = planDeck(answers, script, bank, options);
  assert.equal(spoken.pages[0].layout?.id, 'person-in-their-own-words');
  assert.equal(spoken.pages[0].copy['character-line'].text, line);
  checkCopy(spoken, script);
});

test('numbered comparison titles keep their own reasons in a single editable page', () => {
  const titles = ['The Empty Changing Room', 'Morning Rota', 'The Fourth Towel', 'Second Assembly', 'Visitor at Noon', 'Return Ticket'];
  const reasons = [
    'Hold the frame after the room closes.',
    'Let the shift change begin in motion.',
    'Give the borrowed towel its own return.',
    'Show when a shared routine breaks.',
    'Let an interruption change the sound.',
    'Follow the route a second time.',
  ];
  const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  const compsRecipe = { ...storyRecipe, pages: [{ beat: 'comps', reason: 'Explain the filmmaker’s choices.' }] };
  const expected = new Map([[3, 'comparison-three-choices'], [4, 'comparison-four-uses'], [6, 'comparison-six-register']]);
  for (const [count, layout] of expected) {
    const order = ordinals.slice(0, count);
    const raw = order.map((ordinal, index) =>
      `${ordinal} comparison: ${titles[index]}\n\n${ordinal} comparison reason: ${reasons[index]}`,
    ).join('\n\n');
    const source = copyIn(raw).blocks;
    const plan = planDeck(defaults, source, bank, { recipe: compsRecipe });
    const pages = plan.pages.filter(({ beat }) => beat === 'comps');
    assert.equal(pages.length, 1);
    assert.equal(pages[0].layout?.id, layout);
    for (const [index, ordinal] of order.entries()) {
      assert.equal(pages[0].copy[`${ordinal}-reference`].text, titles[index]);
      assert.equal(pages[0].copy[`${ordinal}-reference-reason`].text, reasons[index]);
    }
    checkCopy(plan, source);
  }

  const continuous = copyIn('Comparisons: The Empty Changing Room and Morning Rota both hold on the building after a shift.').blocks;
  const plan = planDeck(defaults, continuous, bank, { recipe: compsRecipe });
  assert.ok(plan.pages.some(({ layout }) => layout && !Array.from(expected.values()).includes(layout.id)));
  checkCopy(plan, continuous);
});

test('a proof comparison opens when both lighting observations are supplied', () => {
  const fields = [
    'Proof: Match the two setups on the next test and watch the lifted edge.',
    'Lighting study A: The folded edge stays dark under the front light.',
    'Lighting study B: The light through the material traces the edge.',
    'Proof image source: Two illustrative studies from different setups.',
  ];
  const answers = { ...defaults, deckType: 'animation' } as const;
  const options = { recipe: { ...recipe('animation'), pages: [{ beat: 'proof', reason: 'Show the next test.' }] } };
  const source = copyIn(fields.join('\n\n')).blocks;
  const plan = planDeck(answers, source, bank, options);
  const comparison = plan.pages[0];
  assert.equal(comparison.layout?.id, 'proof-two-lighting-studies');
  assert.match(comparison.copy['lighting-study-a'].text, /front light\./u);
  assert.match(comparison.copy['lighting-study-b'].text, /traces the edge\./u);
  checkCopy(plan, source);
  const incomplete = copyIn(fields.filter((_, index) => index !== 2).join('\n\n')).blocks;
  const fallback = planDeck(answers, incomplete, bank, options);
  assert.ok(fallback.pages.every((page) => page.layout?.id !== 'proof-two-lighting-studies'));
  checkCopy(fallback, incomplete);
});

test('a dialogue cover keeps each voice beside its own source', () => {
  const source = copyIn([
    'Title: The Window for Exceptions',
    'Cover first line: It has to fit in a drawer.',
    'Cover first line source: Supplied line',
    'Cover reply: How deep is the drawer?',
    'Cover reply source: Imagined reply',
  ].join('\n\n')).blocks;
  const plan = planDeck(defaults, source, bank, { recipe: recipe('short') });
  const cover = plan.pages[0];
  assert.equal(cover.layout?.id, 'cover-two-people-speaking');
  assert.equal(cover.copy['first-voice'].text, 'It has to fit in a drawer.');
  assert.equal(cover.copy['first-source'].text, 'Supplied line');
  assert.equal(cover.copy['second-voice'].text, 'How deep is the drawer?');
  assert.equal(cover.copy['second-source'].text, 'Imagined reply');
  checkCopy(plan, source);
});

test('a shared sound stays with the two positions the writer supplied', () => {
  const source = copyIn([
    'Shared sound cue: A count carries through the handset.',
    'First listening position: At the handset',
    'First listening note: The inspector finally answers on the line.',
    'Second listening position: In the booth',
    'Second listening note: A second voice answers in the room.',
  ].join('\n\n')).blocks;
  const plan = planDeck(defaults, source, bank, { recipe: recipe('short') });
  const sound = plan.pages.find(({ beat }) => beat === 'sound')!;
  assert.equal(sound.layout?.id, 'sound-from-two-places');
  assert.equal(sound.copy['first-position'].text, 'At the handset');
  assert.equal(sound.copy['second-position'].text, 'In the booth');
  checkCopy(plan, source);
});

test('a work sample keeps an exact edit marker with the named version', () => {
  const marker = '00:03:12;08–00:03:29;03';
  const source = copyIn([
    'Previous work title: Pool edge camera study',
    'Previous work credit: Illustrative study for The Pool at Six',
    'Previous work version: Proposed rehearsal setup',
    `Previous work excerpt: ${marker}`,
    'Previous work: Watch when the wrist leaves the frame.',
  ].join('\n\n')).blocks;
  const plan = planDeck(defaults, source, bank, { recipe: recipe('short') });
  const work = plan.pages.find(({ beat }) => beat === 'previous-work')!;
  assert.equal(work.layout?.id, 'work-sample-where-to-start');
  assert.equal(work.copy['work-sample-entry'].text, marker);
  assert.equal(work.copy['work-sample-version'].text, 'Proposed rehearsal setup');
  checkCopy(plan, source);
});

test('a structured music treatment begins immediately after its supplied introduction', () => {
  const source = copyIn([
    'Title: Last Shift',
    'Logline: A porter takes the final crate out of a winter yard.',
    'Refrain track version: Last Shift, rehearsal arrangement',
    'First refrain: The porter draws an empty red crate under the canopy.',
    'Repeated refrain: The porter leaves the crate by the doors and walks off.',
    'Refrain change: The crate stays while the coats behind the glass move.',
    'Edit track version: Last Shift, rehearsal arrangement',
    'Sound before cut: The low organ drops out.',
    'Picture held: Stay in the booth as the last light clicks off.',
    'Release cue: The bell comes back by itself.',
    'Next picture: The porter waits on the other side of the glass.',
    'Playback track version: Last Shift, rehearsal arrangement',
    'Playback cue: The bare breath before the refrain.',
    'Performer action: Let go of the crate at the painted line.',
    'Camera condition: Keep the hand and the line in view together.',
    'Alternate take: Hold the crate until the first bell.',
  ].join('\n\n')).blocks;
  for (const deckType of ['lookbook', 'proof-of-concept'] as const) {
    const plan = planDeck({ ...defaults, deckType }, source, bank, { recipe: recipe(deckType) });
    assert.deepEqual(plan.pages.map(({ beat }) => beat), [
      'cover', 'logline', 'music-video-refrain-return', 'music-video-cut-and-hold', 'music-video-rehearsal-handoff',
    ]);
    assert.ok(plan.pages.every(({ layout, held, placements }) => layout && !held.length && placements.length));
    checkCopy(plan, source);
  }
});

test('Essay Film puts the maker’s position and any attributed records before the inquiry', () => {
  const essay = [
    'Title: Both Banks',
    'Logline: I return to a ferry ramp to find out what it means for a boat to wait.',
    'Filmmaker Statement: I used to think a slow crossing meant a delay. As a child I watched the gangway without asking who decided when it moved. I can travel when I like now, but the people bringing bread and medicine plan a day around the ramp. I want to notice who was allowed to wait indoors and who stayed outside, and to say where I was standing when I remember it.',
    'Film Summary: I cross the river and return to the waiting room on foot. The film ends at the door between the room and the ramp, with the reason for the wait still open.',
    'Story: A crossing takes me away from the waiting room. On the return, I ask who could see the ramp from inside.',
  ];
  const records = [
    'Departure under review: The final crossing',
    'First account source: Ramp attendant’s notebook, permission pending.',
    'First account: The attendant notes that the ferry waited for the bread cart.',
    'Second account source: Deckhand’s interview, transcript approved.',
    'Second account: The deckhand recalls waiting for the landing to clear.',
    'Unresolved interval: Neither account establishes whether the cart reached the gate.',
  ];
  const answers = { ...defaults, deckType: 'documentary' as const, genre: 'essay-film' };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const observation = copyIn(essay.join('\n\n')).blocks;
  const observed = planDeck(answers, observation, bank, options);
  assert.deepEqual(observed.pages.slice(0, 5).map(({ beat }) => beat), ['cover', 'logline', 'creator-note', 'synopsis', 'story']);
  assert.ok(observed.pages.every(({ beat }) => beat !== 'archive' && beat !== 'previous-work'));
  checkCopy(observed, observation);

  const source = copyIn([...essay, ...records].join('\n\n')).blocks;
  const documented = planDeck(answers, source, bank, options);
  assert.deepEqual(documented.pages.slice(0, 6).map(({ beat }) => beat), ['cover', 'logline', 'creator-note', 'archive', 'synopsis', 'story']);
  const archive = documented.pages[3];
  assert.equal(archive.masterId, 'archive-where-the-records-disagree');
  assert.equal(archive.copy['first-account-source'].text, 'Ramp attendant’s notebook, permission pending.');
  assert.equal(archive.copy['second-account-source'].text, 'Deckhand’s interview, transcript approved.');
  assert.equal(archive.copy['unresolved-interval'].text, 'Neither account establishes whether the cart reached the gate.');
  assert.deepEqual(documented.warnings, []);
  assert.ok(documented.pages.every(({ held }) => !held.length));
  checkCopy(documented, source);

  const experimental = planDeck({ ...answers, genre: 'experimental' }, source, bank, options).pages.map(({ beat }) => beat);
  assert.ok(experimental.indexOf('archive') > experimental.indexOf('synopsis'));
});

test('Dance Film opens on a camera rule and movement, adding sound and rehearsal only when supplied', () => {
  const movement = [
    'Title: On the Landing',
    'Logline: Two dancers share the work of carrying a chair down a single step.',
    'Visuals: Hold the camera level with the landing. Keep both heels and the front legs of the chair in view so the transfer of weight reads in the same frame.',
    'Camera change heading: As the chair lowers',
    'Camera change: Track the first dancer’s heel once the front legs pass the edge of the step.',
    'Story: The first dancer drops a heel to the lower step. The second takes the chair’s weight until both of the first dancer’s feet are flat. Together they lower the chair.',
    'Character: The dancer on the landing receives the weight before taking another step.',
  ];
  const rehearsal = [
    'Sound: Once the chair sits flat, the scrape cuts out. Keep the stairwell’s hollow room tone over the cut.',
    'Proof of concept: In a proposed rehearsal, check whether both heels and the moment the chair changes hands stay in frame.',
    'Test scene name: Transfer on the stair',
    'Proof image source: Proposed rehearsal. No footage recorded.',
  ];
  const answers = { ...defaults, deckType: 'lookbook' as const, genre: 'dance-film' };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const source = copyIn(movement.join('\n\n')).blocks;
  const untested = planDeck(answers, source, bank, options);
  assert.deepEqual(untested.pages.slice(0, 5).map(({ beat }) => beat), ['cover', 'logline', 'visual', 'story', 'character']);
  assert.ok(untested.pages.every(({ beat }) => beat !== 'sound' && beat !== 'proof' && !beat.startsWith('music-video')));
  assert.equal(untested.pages[2].masterId, 'look-reference-in-words');
  assert.ok(untested.pages.slice(0, 5).every(({ layout }) => layout?.layers.every(({ type }) => type !== 'image')));
  checkCopy(untested, source);

  const fullerSource = copyIn([...movement, ...rehearsal].join('\n\n')).blocks;
  const proposed = planDeck(answers, fullerSource, bank, options);
  assert.deepEqual(proposed.pages.slice(0, 7).map(({ beat }) => beat), ['cover', 'logline', 'visual', 'story', 'sound', 'proof', 'character']);
  assert.equal(proposed.pages[5].masterId, 'a-testable-scene');
  assert.equal(proposed.pages[5].copy['proof-frame-source'].text, 'Proposed rehearsal. No footage recorded.');
  assert.deepEqual(proposed.warnings, []);
  assert.ok(proposed.pages.every(({ held }) => !held.length));
  checkCopy(proposed, fullerSource);
});

test('a separate invitation and next action get their own reading positions when supplied', () => {
  const writing = [
    'Title: The Last Length',
    'Audience: For people who learned to swim in a public pool and the people who kept it open for them.',
    'Ask: We are looking for a short film producer and one pool with an uninterrupted morning of access.',
  ];
  const additions = [
    'First invitation: Local swimming clubs and public pool staff are the first groups we would invite.',
    'Next action: The next step is a timed rehearsal on the deck with the four performers.',
  ];
  const answers = { ...defaults, deckType: 'lookbook' as const };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const plain = copyIn(writing.join('\n\n')).blocks;
  const plainPlan = planDeck(answers, plain, bank, options);
  assert.ok(plainPlan.pages.every(({ masterId }) => masterId !== 'audience-first-invitation' && masterId !== 'ask-morning-and-rehearsal'));
  checkCopy(plainPlan, plain);
  const complete = copyIn([...writing,...additions].join('\n\n')).blocks;
  const plan = planDeck(answers, complete, bank, options);
  const audience = plan.pages.find(({ beat }) => beat === 'audience');
  const ask = plan.pages.find(({ beat }) => beat === 'ask');
  assert.equal(audience?.masterId,'audience-first-invitation');
  assert.equal(audience?.copy['first-invitation'].text,'Local swimming clubs and public pool staff are the first groups we would invite.');
  assert.equal(ask?.masterId,'ask-morning-and-rehearsal');
  assert.equal(ask?.copy['next-action'].text,'The next step is a timed rehearsal on the deck with the four performers.');
  checkCopy(plan, complete);
});

test('working notes can carry a separate supplied edit without requiring a prompt', () => {
  const writing = 'Title: Before the Doors Open\n\nOther notes: maybe begin with the lost and found laid out like evidence.';
  const answers = { ...defaults, deckType: 'lookbook' as const };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const original = copyIn(writing).blocks;
  const originalPlan = planDeck(answers, original, bank, options);
  assert.ok(originalPlan.pages.every(({ copy }) => !Object.hasOwn(copy, 'notes-action')));
  checkCopy(originalPlan, original);
  const complete = copyIn(`${writing}\n\nNext edit: Keep the sock in the opening.`).blocks;
  const plan = planDeck(answers, complete, bank, options);
  const note = plan.pages.find(({ beat }) => beat === 'other-notes');
  assert.equal(note?.masterId,'notes-for-the-maker');
  assert.equal(note?.copy['notes-action'].text,'Keep the sock in the opening.');
  checkCopy(plan, complete);
});

test('an impact comparison and a budget condition keep their own supplied fields', () => {
  const source = copyIn([
    'Title: At the Landing',
    'Impact: A screening near a landing could give passengers a place to compare',
    'First impact observation: how long they wait,',
    'Second impact observation: which parts of the route they have to walk,',
    'Third impact observation: and where they can find shelter.',
    'Working band: Test the microbudget estimate against an uninterrupted morning at the pool.',
    'Budget driver: Second session',
    'Budget: If a supervised rehearsal or water work needs a second session, revisit the working band before quoting it.',
  ].join('\n\n')).blocks;
  const answers = { ...defaults, deckType: 'documentary' as const };
  const plan = planDeck(answers, source, bank, { recipe: recipe(answers.deckType), pictureBudget: 0 });
  const impact = plan.pages.find(({ beat }) => beat === 'impact');
  const budget = plan.pages.find(({ beat }) => beat === 'budget');
  assert.equal(impact?.masterId, 'impact-the-screening-comparison');
  assert.deepEqual(['one','two','three'].map((order) => impact?.copy[`observation-${order}`].text), [
    'how long they wait,', 'which parts of the route they have to walk,', 'and where they can find shelter.',
  ]);
  assert.equal(budget?.masterId, 'budget-the-second-session');
  assert.equal(budget?.copy['budget-driver'].text, 'Second session');
  assert.match(budget?.copy['main-copy'].text ?? '', /revisit the working band/);
  checkCopy(plan, source);
});

test('plain impact and budget passages use continuous reading pages', () => {
  const blocks = copyIn([
    'Title: At the Landing',
    'Impact: Passengers should be able to compare how they get home.',
    'Budget: Allow for an uninterrupted morning of access.',
  ].join('\n\n')).blocks;
  const answers = { ...defaults, deckType: 'documentary' as const };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const plan = planDeck(answers, blocks, bank, options);
  assert.equal(plan.pages.find(({ beat }) => beat === 'impact')?.masterId, 'impact-next-person');
  assert.notEqual(plan.pages.find(({ beat }) => beat === 'budget')?.masterId, 'budget-the-second-session');
  checkCopy(plan, blocks);
});

test('artistic approach stays with the documentary method across continuation pages', () => {
  const approach = [
    'Hold the camera at bench height on each crossing. At every stop let the sound lead into the next picture.',
    'Record the last part of the journey from the road when the cabin remains unavailable. State where the viewpoint changes.',
    'Use the waiting time that the passengers actually experience to set the pace. Keep any gap where a connection is missed.',
  ].join(' ');
  const blocks = copyIn([
    'Title: At the Landing',
    'Synopsis: Passengers retrace the journey after a ferry crossing ends.',
    `## Artistic Approach\n\n${Array(4).fill(approach).join('\n\n')}`,
    'Visual references: Look for weather that makes the road marking visible.',
  ].join('\n\n')).blocks;
  assert.deepEqual(blocks.map(({ beat }) => beat), ['cover', 'synopsis', 'artistic-approach', 'visual']);

  const answers = { ...defaults, deckType: 'documentary' as const };
  const plan = planDeck(answers, blocks, bank, { recipe: recipe(answers.deckType), pictureBudget: 0 });
  const pages = plan.pages.filter(({ beat }) => beat === 'artistic-approach');
  assert.ok(pages.length > 1);
  assert.ok(pages.every(({ masterId, held }) => masterId === 'artistic-approach-what-the-film-can-see' && !held.length));
  assert.ok(plan.pages.findIndex(({ beat }) => beat === 'synopsis') < plan.pages.indexOf(pages[0]));
  assert.ok(plan.pages.findIndex(({ beat }) => beat === 'visual') > plan.pages.indexOf(pages.at(-1)!));
  checkCopy(plan, blocks);
});

test('a cut and a continuing sound get separate fields when both are supplied', () => {
  const answers = { ...defaults, deckType: 'lookbook' as const };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const quiet = 'Title: The shelter\n\nSound: Cut the pump when the valve shuts.';
  const plain = copyIn(quiet).blocks;
  const plainPlan = planDeck(answers, plain, bank, options);
  assert.ok(plainPlan.pages.every(({ masterId }) => masterId !== 'voice-what-stays-audible'));
  checkCopy(plainPlan, plain);

  const complete = copyIn(`${quiet}\n\nWhat stays audible: Water still taps the grate.`).blocks;
  const plan = planDeck(answers, complete, bank, options);
  const sound = plan.pages.find(({ beat }) => beat === 'sound');
  assert.equal(sound?.masterId, 'voice-what-stays-audible');
  assert.equal(sound?.copy['residual-cue'].text, 'Water still taps the grate.');
  checkCopy(plan, complete);
});

test('two supplied still captions travel with the visual comparison', () => {
  const blocks = copyIn([
    'Title: At the Landing',
    'Visual approach: Compare what the bench looks onto in different water.',
    'First still caption: Low water. Mud beside the post.',
    'Second still caption: High water. Water beyond the rail.',
    'Still comparison source: Illustrative studies from two viewpoints.',
  ].join('\n\n')).blocks;
  const answers = { ...defaults, deckType: 'lookbook' as const, hasStills: true };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 2 };
  const plan = planDeck(answers, blocks, bank, options);
  const visual = plan.pages.find(({ beat }) => beat === 'visual');
  assert.equal(visual?.masterId, 'look-contact-pair');
  assert.equal(visual?.copy['visual-a-caption'].text, 'Low water. Mud beside the post.');
  assert.equal(visual?.copy['visual-b-caption'].text, 'High water. Water beyond the rail.');
  assert.equal(visual?.copy['visual-qualifier'].text, 'Illustrative studies from two viewpoints.');
  checkCopy(plan, blocks);

  const ordinary = planDeck(answers, blocks.slice(0, 2), bank, options);
  assert.ok(ordinary.pages.find(({ beat }) => beat === 'cover')?.layout?.layers.some(({ type }) => type === 'image'));
});

test('opening format can carry the supplied runtime and stage as editable facts', () => {
  const blocks = copyIn([
    'Title: At the Landing',
    'Facts: Narrative feature',
    'Opening runtime: 104 min',
    'Opening production stage: Second draft',
    'Opening genre: Thriller',
    'Opening budget context: Independent',
    'Opening locations: Tunnel and toll booth.',
  ].join('\n\n')).blocks;
  const answers = { ...defaults, deckType: 'feature' as const };
  const plan = planDeck(answers, blocks, bank, { recipe: recipe(answers.deckType), pictureBudget: 0 });
  const facts = plan.pages.find(({ beat }) => beat === 'facts');
  assert.equal(facts?.masterId, 'opening-format-up-front');
  assert.equal(facts?.copy.runtime.text, '104 min');
  assert.equal(facts?.copy['production-stage'].text, 'Second draft');
  checkCopy(plan, blocks);
});

test('a supplied attribution travels with its exact quote', () => {
  const blocks = copyIn('Title: Last Morning\n\nQuote: I can wait.\n\nAttribution: Ludo.').blocks;
  assert.deepEqual(blocks.map(({ beat }) => beat), ['cover', 'quote', 'attribution']);
  const options = { recipe: recipe(defaults.deckType), pictureBudget: 0 };
  const plan = planDeck(defaults, blocks, bank, options);
  const quote = plan.pages.find(({ beat }) => beat === 'quote');
  assert.ok(quote);
  assert.deepEqual(Object.values(quote.copy).map(({ text }) => text).sort(), ['I can wait.', 'Ludo.']);
  checkCopy(plan, blocks);

  const inline = copyIn('Title: Last Morning\n\nQuote: “I can wait.” Ludo, in the rehearsal excerpt.').blocks;
  checkCopy(planDeck(defaults, inline, bank, options), inline);
});

test('a named continuing responsibility leads into the next season', () => {
  const writing = 'Title: The Window\n\nFuture seasons: Open satellite counters in a public greenhouse.';
  const answers = { ...defaults, deckType: 'series' as const };
  const options = { recipe: recipe(answers.deckType), pictureBudget: 0 };
  const plain = copyIn(writing).blocks;
  const single = planDeck(answers, plain, bank, options);
  assert.ok(single.pages.every(({ masterId }) => masterId !== 'series-future-season-handoff'));
  checkCopy(single, plain);

  const full = copyIn(`${writing}\n\nContinuing responsibility: Keep one place open for overlooked requests.`).blocks;
  const plan = planDeck(answers, full, bank, options);
  const page = plan.pages.find(({ beat }) => beat === 'future-seasons');
  assert.equal(page?.masterId, 'series-future-season-handoff');
  assert.equal(page?.copy['point-of-origin'].text, 'Keep one place open for overlooked requests.');
  assert.equal(page?.copy['future-progression'].text, 'Open satellite counters in a public greenhouse.');
  checkCopy(plan, full);
});

test('pose, threshold, and costume captions stay with their paired studies', () => {
  const cases = [
    {
      deckType: 'animation' as const, beat: 'turnaround', master: 'turnaround-state',
      primary: 'Turnaround: The sail changes as Juniper turns.',
      first: 'First pose study: The sail hangs.',
      second: 'Second pose study: The sail rises.',
    },
    {
      deckType: 'short' as const, beat: 'story', master: 'wild-one-object-returns',
      primary: 'Story: Two views of the same threshold in the film.',
      first: 'First sighting caption: Warm light on the steps.',
      second: 'Second sighting caption: A closed door at dawn.',
    },
    {
      deckType: 'lookbook' as const, beat: 'visual', master: 'look-costume-through-use',
      primary: 'Visual approach: Follow the repair as the sleeve bends.',
      first: 'Whole costume caption: The full coat silhouette.',
      second: 'Costume detail caption: The repair at the cuff.',
    },
  ];
  for (const { deckType, beat, master, primary, first, second } of cases) {
    const source = copyIn(['Title: The Next View', primary, first, second].join('\n\n')).blocks;
    const plan = planDeck({ ...defaults, deckType, hasStills: true }, source, bank, {
      recipe: recipe(deckType), pictureBudget: 2,
    });
    const page = plan.pages.find((candidate) => candidate.beat === beat);
    assert.equal(page?.masterId, master);
    assert.equal(Object.keys(page?.copy ?? {}).length, 3);
    checkCopy(plan, source);
  }
});

function checkCopy(plan: DeckPlan, blocks: readonly PlanBlock[]) {
  for (const block of blocks) {
    const labeled = block.label ? `${block.label}\n${block.text}` : block.text;
    const originals = block.contextualLabel ? [labeled] : [block.text, labeled];
    const parts = plan.pages.flatMap(page => [...page.placements, ...page.held]).filter(p => p.sourceId === block.id).sort((a, b) => a.start - b.start);
    let end = 0;
    const reconstructed: string[] = [];
    for (const part of parts) {
      assert.equal(part.start, end, `Missing or repeated copy in ${block.id}`);
      reconstructed.push(part.text);
      end += part.text.length;
    }
    assert.ok(originals.includes(reconstructed.join('')), `Changed copy in ${block.id}`);
  }
}

test('ten recipes and twenty genre profiles contain reasoned rules', () => {
  assert.equal(recipes.length, 10);
  assert.equal(genres.length, 20);
  assert.equal(new Set(recipes.map(recipe => recipe.id)).size, recipes.length);
  assert.equal(new Set(genres.map(genre => genre.id)).size, genres.length);
  for (const recipe of recipes) {
    assert.equal(new Set(recipe.pages.map(page => page.beat)).size, recipe.pages.length);
    for (const page of [...recipe.pages, ...recipe.spares]) assert.ok(page.reason.length > 10);
  }
  for (const genre of genres) {
    assert.ok(genre.add.length && genre.remove.length && genre.pacing.length);
    for (const rule of [...genre.add, ...genre.remove, ...genre.pacing, genre.families, genre.masters, genre.palette, genre.pair]) {
      assert.ok(rule.reason.length > 10);
    }
  }
  assert.ok(copyInRuleCount + genreRuleCount + answerRuleCount >= 120);
});

test('all answers plan, resolve, and round-trip against the layout library', () => {
  const codec = createShareCodec({
    libraryVersion: 1, deckTypes: recipes.map(recipe => recipe.id), genres: genres.map(genre => genre.id),
    palettes: paletteIds, pairs: pairIds, masters: bank.map(layout => ({ id: layout.id })),
  });
  const lengths = ['lean', 'expansive'] as const;
  const rooms = ['pitch-meeting', 'email', 'festival-portal'] as const;
  let checked = 0;
  for (const recipe of recipes) for (const genre of genres) for (const length of lengths)
    for (const hasStills of [true, false]) for (const hasCast of [true, false]) for (const room of rooms) {
      const answers = { deckType: recipe.id, genre: genre.id, length, hasStills, hasCast, room };
      const mode: Mode = checked % 2 === 0 ? 'day' : 'night';
      const plan = planDeck(answers, [], bank, { recipe, mode, paletteIds, pairIds });
      const description = JSON.stringify(answers);
      assert.deepEqual(plan.warnings, [], description);
      assert.ok(plan.pages.length);
      assert.equal(plan.pages[0].beat, recipe.id === 'one-sheet' ? 'one-sheet' : 'cover');
      const palette = palettes.find(palette => palette.id === plan.palette);
      const fontPair = pairs.find(pair => pair.id === plan.pair);
      const size = (['S', 'M', 'L'] as const)[Math.floor(checked / 2) % 3];
      const scale = scales.get(size);
      assert.ok(palette && fontPair && scale);
      const pages = plan.pages.map(page => {
        assert.ok(page.layout && page.masterId && page.reason && page.options.length, `${description}/${page.beat}`);
        assert.ok(page.options.length <= 3);
        const slide = resolve({ canvas, grid, typeRoles, scale, palette, fontPair, mode, layout: page.layout, copy: page.copy });
        assert.equal(slide.width, canvas.width);
        assert.ok(slide.boxes.length > 0);
        assert.ok(renderSlide(slide).includes(`data-layout="${page.layout.id}"`));
        return { masterId: page.masterId };
      });
      const share = { libraryVersion: 1, deckType: recipe.id, genre: genre.id, palette: palette.id, pair: fontPair.id, size, mode, pages };
      assert.deepEqual(codec.decode(codec.encode(share)), share);
      checked++;
    }
  assert.equal(checked, 4800);
});

test('each sample plans with the words and contextual labels intact', () => {
  for (const sample of collection<SampleProject>('samples')) {
    const blocks = copyIn(sample.raw).blocks;
    const plan = planDeck({ ...defaults, deckType: sample.deckType, genre: sample.genre }, blocks, bank, { recipe: recipe(sample.deckType) });
    assert.deepEqual(plan.warnings, [], sample.id);
    assert.ok(plan.pages.every(page => page.layout && page.held.length === 0), sample.id);
    checkCopy(plan, blocks);
    assert.ok(plan.pages.flatMap(page => page.placements).length >= blocks.length, sample.id);
  }
});

test('explicit episode turns follow the nearest preceding episode and remain available to plain layouts', () => {
  const source = ['Episode 1: Mara opens the room.', 'Episode 2: Penn switches off the hall lights.',
    'Episode turn: A second room has been waiting below the hall.'].join('\n\n');
  const blocks = copyIn(source).blocks;
  assert.deepEqual(blocks.map(({ beat }) => beat), ['episode', 'episode', 'episode-turn']);
  const plan = planDeck({ ...defaults, deckType: 'series' }, blocks, bank, { recipe: recipe('series') });
  const episodes = plan.pages.filter(({ beat }) => beat === 'episode');
  assert.equal(episodes.length, 2);
  assert.notEqual(episodes[0].masterId, 'episode-open-and-turn');
  assert.equal(episodes[1].masterId, 'episode-open-and-turn');
  assert.equal(episodes[1].copy['episode-turn'].text, blocks[2].text);
  assert.ok(episodes[1].options.some(({ master, copy }) => master.id !== 'episode-open-and-turn' &&
    Object.values(copy).some(({ text }) => text.includes(blocks[2].text))));
  checkCopy(plan, blocks);
});

test('an optional cover source is omitted until the filmmaker supplies it', () => {
  const layout = bank.find(({ id }) => id === 'cover-first-thing-the-audience-knows');
  assert.ok(layout);
  const options = {
    layout, canvas, grid, typeRoles, mode: 'day' as const, scale: scales.get('M')!,
    palette: palettes[0], fontPair: pairs[0],
  };
  assert.ok(!resolve(options).boxes.some(({ id }) => id === 'fact-source'));
  const credited = resolve({ ...options, copy: { 'fact-source': 'Supplied screenplay' } });
  const source = credited.boxes.find(({ id }) => id === 'fact-source');
  assert.ok(source?.type === 'text');
  assert.equal(source.text, 'Supplied screenplay');
});

test('all pasted samples still fit when the planner checks real fonts at every size', () => {
  const starters = ['barlow-work', 'instrument-dm'].map(id => read<FontPair>(`fontpairs/${id}.json`));
  const palette = read<Palette>('palettes/pool-light.json');
  const metrics = new Map(starters.flatMap(pair => Object.values(pair.faces).map(face => {
    const path = face.preview.replace(/\.woff2$/, '.ttf');
    const font = readFontMetrics(readFileSync(new URL(`../${path}`, import.meta.url)));
    return [face.preview, font] as const;
  })));
  for (const sample of collection<SampleProject>('samples')) for (const fontPair of starters) for (const scale of scales.values()) {
    const blocks = copyIn(sample.raw).blocks;
    const answers = { ...defaults, deckType: sample.deckType, genre: sample.genre };
    const mode = 'night';
    const fits: NonNullable<Parameters<typeof planDeck>[3]['fits']> = (layout, copy) =>
      resolve({ layout, copy, mode, canvas, grid, typeRoles, fontPair, palette, scale }).boxes.every(box => {
        if (box.type !== 'text' || box.placeholder) return true;
        const font = metrics.get(box.fontFile);
        assert.ok(font);
        return fitPositionedText(box, font).fits;
      });
    const output = planDeck(answers, blocks, bank, { recipe: recipe(sample.deckType), mode, fits });
    const context = `${sample.id}/${fontPair.id}/${scale.id}`;
    assert.deepEqual(output.warnings, [], context);
    for (const page of output.pages) {
      assert.ok(page.layout && page.held.length === 0, context);
      assert.ok(fits(page.layout, page.copy), context);
    }
    checkCopy(output, blocks);
  }
});

test('genre choices move the comic voice to page two and put documentary care before story', () => {
  const comedy = planDeck({ ...defaults, genre: 'comedy' }, [], bank, { recipe: recipe('short') });
  const documentary = planDeck({ ...defaults, genre: 'documentary', deckType: 'documentary' }, [], bank, { recipe: recipe('documentary') });
  assert.deepEqual(comedy.pages.slice(0, 3).map(page => page.beat), ['cover', 'tone', 'logline']);
  assert.deepEqual(documentary.pages.slice(0, 4).map(page => page.beat), ['cover', 'logline', 'access', 'ethics']);
});

test('length-aware options surface a larger variant and fit the same words across choices', () => {
  const base = fixture('bed', 5);
  const wide = fixture('bed.wide', 14);
  const other = ['other', 'reserve', 'later', 'spare'].map(id => fixture(id, 14));
  const blocks = [textBlock('story', 'Rain falls on the only road, and the women wait until it stops.')];
  const plan = planDeck(defaults, blocks, [base, ...other], { recipe: storyRecipe, variants: { [base.id]: [wide] } });
  const storyPages = plan.pages.filter(page => page.beat === 'story');
  assert.equal(storyPages.length, 1);
  const page = storyPages[0];
  assert.equal(page.options.length, 3);
  assert.equal(page.layout?.id, wide.id);
  assert.equal(page.options[0].master.id, base.id);
  assert.equal(page.options[0].base, undefined);
  assert.equal(page.options[0].variants[0].layout.id, wide.id);
  for (const option of page.options) assert.equal(Object.values(option.copy)[0].text, blocks[0].text);
  checkCopy(plan, blocks);
});

test('the planner favors a complete reading page over fields the writer has yet to fill', () => {
  const plain = fixture('plain-story', 25);
  const empty = fixture('extra-story-fields', 25);
  const first = empty.layers.find((layer): layer is SlotLayer => layer.type === 'text');
  assert.ok(first);
  empty.layers.push({ ...first, id: 'signed-billing', beat: 'public-billing' });
  const blocks = [textBlock('story', 'The clerk sets the key on the bench.')];
  const plan = planDeck(defaults, blocks, [plain, empty], { recipe: storyRecipe });
  assert.equal(plan.pages.find(({ beat }) => beat === 'story')?.masterId, plain.id);
  checkCopy(plan, blocks);
});

test('physical fitting splits copy at the same type size and holds a word that cannot fit', () => {
  const layout = fixture('same-size', 35);
  const text = 'One lamp stays on.\n\nAnother goes out before the street can see through both windows.';
  const blocks = [textBlock('story', text), textBlock('long', 'OneUnbreakablyLongWord'.repeat(8))];
  const maxLength = 33;
  const plan = planDeck(defaults, blocks, [layout], {
    recipe: storyRecipe, fits: (_layout, copy) => Object.values(copy).every(value => value.text.length <= maxLength),
  });
  assert.ok(plan.pages.length >= 3);
  assert.ok(plan.pages.some(page => page.reason.includes('same type size')));
  assert.ok(plan.pages.some(page => page.held.some(part => part.sourceId === 'long')));
  assert.ok(plan.pages.every(page => Object.values(page.copy).every(value => value.text.length <= maxLength)));
  checkCopy(plan, blocks);
});

test('one sheet uses matched slots and moves excess writing into an appendix page', () => {
  const text = 'Title: Tide Mark\nLogline: Two friends try to bring their last boat into the bay.\n\nStory: A current divides the embankment.';
  const blocks = copyIn(text).blocks;
  const plan = planDeck({ ...defaults, deckType: 'one-sheet' }, blocks, bank, { recipe: recipe('one-sheet') });
  assert.deepEqual(plan.pages.map(page => page.beat), ['one-sheet', 'other-notes']);
  assert.equal(plan.pages[0].placements.length, 2);
  assert.equal(plan.pages[1].placements.length, 1);
  assert.equal(plan.pages.flatMap(page => page.held).length, 0);
  assert.equal(plan.warnings.length, 1);
  for (const block of blocks) {
    const placed = plan.pages.flatMap(page => page.placements).filter(part => part.sourceId === block.id).map(part => part.text).join('');
    assert.ok(placed.endsWith(block.text), block.beat);
  }
});

test('portrait one-sheets fit the five supplied fields and continue exact source on the same paper', () => {
  const answers: PlannerAnswers = { ...defaults, deckType: 'one-sheet' };
  const setup = { mode: 'day' as const, canvas, grid, typeRoles, fontPair: pairs[0], palette: palettes[0] };
  const fonts = new Map(Object.values(setup.fontPair.faces).map(face =>
    [face.preview, readFontMetrics(readFileSync(new URL(`../${face.preview.replace(/\.woff2$/, '.ttf')}`, import.meta.url)))]));
  const lead = [
    'Title: The Pool at Six', 'Premise: A cleaner has one last morning to teach her brother to swim.',
    'Facts: Short drama, 12 minutes, revised script.', 'Ask: Pool access for a rehearsal.',
    'Contact: pool-at-six@example.com',
  ].join('\n');
  const long = `Story: ${'Mara leaves the towel beside the drain and listens for the pump. '.repeat(47)}`;
  const unfit = `Story: ${'UnbrokenText'.repeat(450)}`;
  for (const paper of ['a4', 'letter'] as const) for (const scale of scales.values()) {
    const fits: NonNullable<Parameters<typeof planDeck>[3]['fits']> = (layout, copy) =>
      resolve({ ...setup, scale, layout, copy }).boxes.every(box =>
        box.type !== 'text' || box.placeholder || fitPositionedText(box, fonts.get(box.fontFile)!).fits);
    const options = { recipe: recipe('one-sheet'), paper, fits, pictureBudget: 0 };
    const blocks = copyIn(lead).blocks;
    const compact = planDeck(answers, blocks, bank, options);
    assert.equal(compact.pages.length, 1);
    const sheet = compact.pages[0];
    assert.equal(sheet.layout?.id, `one-sheet-${paper}-decision`);
    assert.equal(sheet.placements.length, 5);
    const { width, height, boxes } = resolve({ ...setup, layout: sheet.layout!, scale, copy: sheet.copy });
    assert.deepEqual({ width, height }, paperSizes[paper].canvas);
    assert.equal(boxes.filter(box => box.type === 'text' && !box.placeholder).length, 5);
    assert.ok(boxes.every(box => box.type !== 'text' || box.sourceIds.length === 1));
    checkCopy(compact, blocks);
    const pictured = planDeck({ ...answers, hasStills: true }, blocks, bank, { ...options, pictureBudget: 1 });
    assert.equal(pictured.pages[0].layout?.id, `one-sheet-${paper}-evidence`);
    checkCopy(pictured, blocks);

    const sparse = copyIn(lead.split('\n').slice(0, 2).join('\n')).blocks;
    const sparsePage = planDeck(answers, sparse, bank, options).pages[0];
    const visibleCopy = resolve({ ...setup, layout: sparsePage.layout!, scale, copy: sparsePage.copy }).boxes
      .filter(box => box.type === 'text').map(box => box.id);
    assert.deepEqual(visibleCopy, ['film-title', 'premise']);

    const continued = copyIn(`${lead}\n\n${long}`).blocks;
    const draft = planDeck(answers, continued, bank, options);
    assert.ok(draft.pages.length >= 3);
    assert.ok(draft.pages.slice(1).every(page => page.beat === 'other-notes' && page.layout?.paper === paper));
    assert.ok(draft.pages.every(page => !page.held.length));
    checkCopy(draft, continued);

    const unable = copyIn(`${lead}\n\n${unfit}`).blocks;
    const held = planDeck(answers, unable, bank, options);
    assert.equal(held.pages.filter(page => page.held.length).length, 1);
    assert.ok(held.pages.flatMap(page => page.held).some(piece => piece.sourceId === unable.at(-1)?.id));
    checkCopy(held, unable);
  }
});
