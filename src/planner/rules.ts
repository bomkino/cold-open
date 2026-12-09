import type { RecipePage } from '../engine/types.ts';

export interface AnswerRule extends RecipePage {
  after?: string;
}

export const answersRules = {
  length: {
    lean: { density: 0.66, reason: 'Prefer more space around short copy.' },
    expansive: { density: 0.82, reason: 'Use the available reading area while respecting each slot budget.' },
  },
  stills: {
    yes: { reason: 'Favor a usable picture frame when there are stills to place.' },
    no: { reason: 'Favor a layout that can read on the strength of the writing.' },
  },
  cast: {
    yes: { beat: 'casting', after: 'character', reason: 'There is attached cast to identify, so give it its own place.' },
    no: { reason: 'Keep casting optional until the filmmaker has material to place there.' },
  },
  room: {
    'pitch-meeting': [{ beat: 'ask', after: 'facts', reason: 'Put the next decision within reach of the practical conversation.' }],
    email: [{ beat: 'contact', after: 'ask', reason: 'Put contact information immediately after the next step for a reader going through the deck alone.' }],
    'festival-portal': [
      { beat: 'facts', after: 'cover', reason: 'Put the application details near the front so a reviewer can check them quickly.' },
      { beat: 'festival', after: 'facts', reason: 'Keep premiere and programming details beside the format and runtime.' },
    ],
  },
} as const;

export const assignmentRules = {
  continuation: 'Continue the same section at the same type size so the full copy stays readable.',
  source: 'Keep this section because it was supplied with the writing.',
  notes: 'Keep the unplaced writing available in Your other notes.',
  oneSheet: 'Keep the rest of the writing available on continuation pages after the one-sheet.',
  other: 'Use an other-notes layout to keep this section visible while the intended layout is unavailable.',
} as const;

export const slotAliases: Readonly<Record<string, readonly string[]>> = {
  cover: ['title'],
  pilot: ['episode', 'story'],
  'other-notes': ['appendix'],
};

export const answerRuleCount = 2 + 2 + 2 + Object.values(answersRules.room).reduce((total, value) => total + value.length, 0) +
  Object.keys(assignmentRules).length;
