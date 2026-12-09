import type { addPage, PageMetadata } from '@canva/design';
import type { CanvaPagePayload } from './index.ts';

export interface CanvaQueueClock {
  now(): number;
  wait(milliseconds: number): Promise<void>;
}

export type CanvaPageProgress = {
  completed: number;
  total: number;
  pageIndex: number;
  attempt: number;
} & (
  { status: 'added'; page: PageMetadata } |
  { status: 'retrying'; delayMs: number }
);

export class CanvaPageQueueError extends Error {
  readonly pageIndex: number;
  readonly completed: readonly PageMetadata[];

  constructor(pageIndex: number, completed: readonly PageMetadata[], cause: unknown) {
    super(`Canva page batch stopped at page ${pageIndex + 1}.`, { cause });
    this.name = 'CanvaPageQueueError';
    this.pageIndex = pageIndex;
    this.completed = completed;
  }
}

const rateWindow = 10_000;
const rateLimit = 10;
const maxAttempts = 3;

const defaultClock: CanvaQueueClock = {
  now: () => performance.now(),
  wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
};

function isRateLimit(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'rate_limited';
}

/** Reuse one queue for a Canva editor session so attempts share the rolling rate limit. */
export function createCanvaPageQueue(add: typeof addPage, clock: CanvaQueueClock = defaultClock) {
  const attempts: number[] = [];
  let pending = Promise.resolve();

  async function waitForAttempt(): Promise<void> {
    while (true) {
      const now = clock.now();
      while (attempts.length && now - attempts[0] >= rateWindow) attempts.shift();
      if (attempts.length < rateLimit) return;
      await clock.wait(rateWindow - (now - attempts[0]));
    }
  }

  function enqueue(pages: readonly CanvaPagePayload[], onProgress?: (progress: CanvaPageProgress) => void): Promise<PageMetadata[]> {
    const batch = [...pages];
    const work = pending.then(async () => {
      const added: PageMetadata[] = [];
      for (const [pageIndex, payload] of batch.entries()) {
        try {
          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const progress = { pageIndex, total: batch.length, completed: added.length, attempt };
            await waitForAttempt();
            let page: PageMetadata;
            try {
              attempts.push(clock.now());
              page = await add(payload);
            } catch (error) {
              if (!isRateLimit(error) || attempt === maxAttempts) throw error;
              onProgress?.({ ...progress, status: 'retrying', delayMs: rateWindow });
              await clock.wait(rateWindow);
              continue;
            }
            added.push(page);
            onProgress?.({ ...progress, status: 'added', completed: added.length, page });
            break;
          }
        } catch (error) {
          throw new CanvaPageQueueError(pageIndex, added, error);
        }
      }
      return added;
    });
    pending = work.then(() => undefined, () => undefined);
    return work;
  }

  return enqueue;
}
