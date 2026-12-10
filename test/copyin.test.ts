import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { copyIn, copyInRuleCount, reclassifyBlock } from '../src/copyin/index.ts';
import type { CopyInResult } from '../src/copyin/index.ts';
import type { SampleProject } from '../src/engine/types.ts';

function checkSource(result: CopyInResult) {
  let end = 0;
  const reconstruction: string[] = [];
  for (const segment of result.segments) {
    assert.equal(segment.range.start, end, 'Source segments must be contiguous');
    assert.ok(segment.range.end > segment.range.start);
    reconstruction.push(result.source.slice(segment.range.start, segment.range.end));
    end = segment.range.end;
  }
  assert.equal(end, result.source.length);
  assert.equal(reconstruction.join(''), result.source);
  for (const block of result.blocks) {
    assert.equal(result.source.slice(block.range.start, block.range.end), block.text);
    if (block.labelRange) assert.equal(result.source.slice(block.labelRange.start, block.labelRange.end), block.label);
    assert.ok(block.confidence > 0 && block.confidence <= 1);
    assert.ok(block.reason.length > 0);
  }
}

test('all eight messy scripts match their annotated paste fixtures exactly', async t => {
  const directory = new URL('../library/samples/', import.meta.url);
  const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort();
  assert.ok(files.length >= 8);
  for (const file of files) await t.test(file, () => {
    const sample = JSON.parse(readFileSync(new URL(file, directory), 'utf8')) as SampleProject;
    const result = copyIn(sample.raw);
    const expected = sample.rawExpected.map(({ beat, label, text, words }) => ({ beat, label, text, words }));
    assert.deepEqual(result.blocks.map(({ beat, label, text, words }) => ({ beat, label, text, words })), expected);
    checkSource(result);
  });
});

test('handles Markdown structure, document text, multibyte copy, and mixed line endings', () => {
  const source = '# Windows in Winter ##\r\n**Logline:** A tower keeper learns the frost can remember every face.\r\n\r\nStyle frames\r---\rBlue dawn   🪟 and condensation.\n\n# Unfamiliar header\nPrivate research goes here.\n\n### Ask\n';
  const result = copyIn(source);
  assert.deepEqual(result.blocks.map(({ beat, label, text }) => [beat, label, text]), [
    ['cover', null, 'Windows in Winter'],
    ['logline', 'Logline', 'A tower keeper learns the frost can remember every face.'],
    ['style-frame', 'Style frames', 'Blue dawn   🪟 and condensation.'],
    ['other-notes', 'Unfamiliar header', 'Private research goes here.'],
    ['other-notes', null, 'Ask'],
  ]);
  checkSource(result);
});

test('Sundance documentary proposal headings keep the writer’s labels, passages, and funding status', () => {
  const sections = [
    ['Film Summary', 'synopsis', 'The film follows one crossing. We still do not know why the crew waited.'],
    ['TOPIC SUMMARY', 'themes', 'The crossing connects the island clinic with the mainland.'],
    ['Filmmaker Statement(s)', 'creator-note', 'Director\nI remember waiting by the ramp.\n\nProducer\nI want to hear how the crew remembers it.'],
    ['Connection and Point of View', 'creator-note', 'I rode the boat as a child. I return as a listener.'],
    ['Accountability and Community Care', 'ethics', 'Permission pending. Participants can stop a recording when they wish.'],
    ['Audience Consideration', 'audience', 'Begin with a screening for people on both banks.'],
    ['Intended Impact', 'impact', 'We hope the film starts a conversation about the waiting room.'],
    ['Fundraising Strategy', 'financing', 'The producer will approach local arts groups.'],
    ['Funding Detail (USD)', 'financing', 'Town arts fund | to apply\nCo-op | applied\nCommunity foundation | confirmed'],
    ['Grant Impact', 'grant', 'A grant would pay for the first pass of interview transcripts.'],
    ['Director’s Previous Work', 'previous-work', 'An earlier short stays with the person left on shore.'],
    ['Current Sample', 'grant', 'The assembly contains the ramp sequence. Crew interviews are still pending.'],
  ];
  const result = copyIn(sections.map(([label, , text]) => `## ${label}\n\n${text}`).join('\n\n'));
  assert.deepEqual(result.blocks.map(({ label, beat, text }) => [label, beat, text]), sections);
  assert.notEqual(result.blocks[0].reason, result.blocks[1].reason);
  assert.notEqual(result.blocks[2].reason, result.blocks[3].reason);
  assert.notEqual(result.blocks[7].reason, result.blocks[8].reason);
  assert.notEqual(result.blocks[9].reason, result.blocks[11].reason);
  assert.ok(copyInRuleCount >= 200);
  checkSource(result);

  for (const label of ['Filmmaker Statement', 'Filmmaker Statements']) {
    const singularOrPlural = copyIn(`${label}: We work from the bank.`);
    assert.equal(singularOrPlural.blocks[0].beat, 'creator-note');
    assert.equal(singularOrPlural.blocks[0].label, label);
    checkSource(singularOrPlural);
  }
});

test('an isolated title-case first line above prose can supply the cover', () => {
  const title = 'A Pocket of Water';
  const prose = 'A diver has one shift to clear the dock before the tide changes. She brings her brother to help.';
  const result = copyIn(`\n  ${title}\n\n${prose}`);
  assert.deepEqual(result.blocks.map(({ beat, text }) => [beat, text]), [['cover', title], ['story', prose]]);
  checkSource(result);

  assert.equal(copyIn(title).blocks[0].beat, 'story');
  assert.equal(copyIn(`Working Notes\n\n${prose}`).blocks[0].beat, 'other-notes');
  assert.equal(copyIn(`A diver walks to the dock.\n\n${prose}`).blocks[0].beat, 'story');
});

test('a Fountain interior retains scene headings, cues, and dialogue together', () => {
  const story = 'INT. STAIRWELL - NIGHT\n\nA boot moves.\n\nTHE WATCHER\n(quiet)\nWait for me.\n\nEXT. ROOF - DAWN\n\nIt opens.';
  const result = copyIn(`Title: Spindrift\nAuthor: The Filmmaker\n\n${story}\n\nTone: Icy light.`);
  assert.deepEqual(result.blocks.map(block => block.beat), ['cover', 'team', 'story', 'tone']);
  assert.equal(result.blocks[2].text, story);
  checkSource(result);
});

test('moving a block leaves the input and source evidence intact', () => {
  const input = copyIn('Unknown header: an unclassifiable item\n\nLogline: A woman saves the lighthouse.');
  const moved = reclassifyBlock(input, input.blocks[0].id, 'world');
  assert.equal(input.blocks[0].beat, 'other-notes');
  assert.equal(moved.blocks[0].beat, 'world');
  assert.equal(moved.blocks[0].id, input.blocks[0].id);
  assert.equal(moved.blocks[0].confidence, 1);
  assert.equal(moved.blocks[0].text, input.blocks[0].text);
  assert.deepEqual(moved.segments, input.segments);
  checkSource(moved);
});

test('an empty or all-whitespace paste loses no characters', () => {
  for (const source of ['', '\r\n \t \n']) {
    const result = copyIn(source);
    assert.deepEqual(result.blocks, []);
    checkSource(result);
  }
});
