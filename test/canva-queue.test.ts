import assert from 'node:assert/strict';
import test from 'node:test';
import type { addPage, PageMetadata } from '@canva/design';
import { CanvaPageQueueError, createCanvaPageQueue } from '../src/render-canva/index.ts';
import type { CanvaPagePayload, CanvaPageProgress, CanvaQueueClock } from '../src/render-canva/index.ts';

function clockFixture() {
  let now = 0;
  const waits: number[] = [];
  const clock: CanvaQueueClock = {
    now: () => now,
    async wait(duration) {
      waits.push(duration);
      now += duration;
    },
  };
  return { clock, waits };
}

const page = (index: number): CanvaPagePayload => ({ title: `Page ${index}`, elements: [] });
const titleFor = (metadata: PageMetadata): string | undefined => metadata.type === 'absolute' ? metadata.title : undefined;

test('serializes concurrent batches and carries the ten-attempt rolling window across them', async () => {
  const { clock, waits } = clockFixture();
  const calls: Array<[string | undefined, number]> = [];
  let inFlight = 0;
  const add: typeof addPage = async (payload) => {
    assert.equal(inFlight++, 0);
    calls.push([payload?.title, clock.now()]);
    await Promise.resolve();
    inFlight--;
    return { type: 'absolute', title: payload?.title };
  };
  const queue = createCanvaPageQueue(add, clock);
  const pages = Array.from({ length: 13 }, (_, index) => page(index));
  const progress: CanvaPageProgress[] = [];
  const [first, second] = await Promise.all([
    queue(pages.slice(0, 6), (event) => progress.push(event)),
    queue(pages.slice(6), (event) => progress.push(event)),
  ]);
  assert.deepEqual(calls, pages.map((payload, index) => [payload.title, index < 10 ? 0 : 10_000]));
  assert.deepEqual(waits, [10_000]);
  assert.deepEqual([...first, ...second].map(titleFor), pages.map((payload) => payload.title));
  assert.deepEqual(progress.map(({ status, completed, total }) => [status, completed, total]), [
    ...Array.from({ length: 6 }, (_, index) => ['added', index + 1, 6]),
    ...Array.from({ length: 7 }, (_, index) => ['added', index + 1, 7]),
  ]);
});

test('reports a rate-limit retry before another attempt at the same page', async () => {
  const { clock, waits } = clockFixture();
  const calls: Array<[string | undefined, number]> = [];
  const progress: CanvaPageProgress[] = [];
  const add: typeof addPage = async (payload) => {
    calls.push([payload?.title, clock.now()]);
    if (calls.length === 2) throw Object.assign(new Error('Rate limited.'), { code: 'rate_limited' });
    return { type: 'absolute', title: payload?.title };
  };
  const queue = createCanvaPageQueue(add, clock);
  const result = await queue([page(1), page(2), page(3)], (event) => progress.push(event));
  assert.deepEqual(calls, [['Page 1', 0], ['Page 2', 0], ['Page 2', 10_000], ['Page 3', 10_000]]);
  assert.deepEqual(waits, [10_000]);
  assert.deepEqual(progress[1], { status: 'retrying', completed: 1, total: 3, pageIndex: 1, attempt: 1, delayMs: 10_000 });
  assert.equal(progress[2].attempt, 2);
  assert.deepEqual(result.map(titleFor), ['Page 1', 'Page 2', 'Page 3']);
});

test('stops after three rate-limited attempts and returns the original error', async () => {
  const { clock, waits } = clockFixture();
  const error = Object.assign(new Error('Rate limited.'), { code: 'rate_limited' });
  let calls = 0;
  const queue = createCanvaPageQueue(async () => {
    calls++;
    throw error;
  }, clock);
  await assert.rejects(queue([page(1), page(2)]), (failure) => {
    assert.ok(failure instanceof CanvaPageQueueError);
    assert.equal(failure.pageIndex, 0);
    assert.deepEqual(failure.completed, []);
    assert.equal(failure.cause, error);
    return true;
  });
  assert.equal(calls, 3);
  assert.deepEqual(waits, [10_000, 10_000]);
});

test('exposes partial progress on ambiguous failures and lets a separate batch continue', async () => {
  const { clock, waits } = clockFixture();
  const error = Object.assign(new Error('Timed out.'), { code: 'timeout' });
  const calls: Array<string | undefined> = [];
  const add: typeof addPage = async (payload) => {
    calls.push(payload?.title);
    if (payload?.title === 'Page 2') throw error;
    return { type: 'absolute', title: payload?.title };
  };
  const queue = createCanvaPageQueue(add, clock);
  const first = queue([page(1), page(2), page(3)]);
  const next = queue([page(4)]);
  await assert.rejects(first, (failure) => {
    assert.ok(failure instanceof CanvaPageQueueError);
    assert.equal(failure.pageIndex, 1);
    assert.deepEqual(failure.completed, [{ type: 'absolute', title: 'Page 1' }]);
    assert.equal(failure.cause, error);
    return true;
  });
  assert.deepEqual(await next, [{ type: 'absolute', title: 'Page 4' }]);
  assert.deepEqual(calls, ['Page 1', 'Page 2', 'Page 4']);
  assert.deepEqual(waits, []);
  assert.deepEqual(await queue([]), []);
});
