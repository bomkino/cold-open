# The review loop and the detail pass

*Run after every phase and every layout batch (`CODEX_BRIEF.md`, Section 4). Copy the sheet below into `codex/reviews/<phase>/review.md` and fill it in from what you see in the images, not from what the code should produce.*

## The loop

1. **Render** every page or screen the phase touched, at full size, into `build/renders/` (ignored by git).
2. **Contact sheets:** one with everything, one of thumbnails at 480 px wide per slide. JPEG, under 500 KB each, into `codex/reviews/<phase>/`.
3. **`npm run check`** green.
4. **Eyes, in this order:** the contact sheet (flow and balance), each page at full size, then zoomed crops (corners, baselines, picture edges, the smallest type, dark gradients at 400 %). Open the image files and look.
5. **Fill in the sheet.** Score 1 to 5 per line; name the worst offender per line with its id.
6. **Critic:** a fresh `critic` spawn (Astra) gets only the contact sheet, the page images and Sections 1a and 5 of the brief, with this instruction: "Answer the executive test yes or no. Then find what's generic, broken, crowded, off-grid or soulless, most serious first, marking each serious or minor. Be specific: id, what, where, why. Don't praise." Answer each point: fixed, or why not.
7. **Fix, re-render, re-score: that's one round.** Repeat until the bar clears (the brief, Section 4, "The gauntlet"): check green, every line 4+, executive test yes, no serious points, filmmaker test passes, soul line per page. After 5 rounds with no gain, cut or redesign from a different idea. Never lower the bar.

## The sheet

```markdown
# Review: [phase or batch], round [n], [date -u]

Executive test (critic): [yes / no, and the three giveaways]   Filmmaker test: [pass / slots that fail]   Scores last round → this round: [..]

Contact sheet: [path]   Thumbnails: [path]   Check: [green / what failed]

| Line | Score 1-5 | Worst offender | Note |
|---|---|---|---|
| Edges: everything on the grid or off it on purpose; corners, baselines, picture edges true at zoom | | | |
| Rhythm: spacing from one scale; equal things equal; a pulse from dense to quiet | | | |
| Type: no lone words or bad breaks; real quotes and apostrophes; one size per role; nothing under the floor | | | |
| Finish: nothing half-done; no default, leftover, lorem or placeholder that doesn't teach | | | |
| Soul: each page has one choice only Cold Open would make (name it per page below) | | | |
| The whole: the set at once has flow, balance and no shared default | | | |

## Generic defaults checked against
- [the list from Section 5, plus any you added]

## Soul, per page
- [id]: [the one choice]

## Fixed this round
- [id]: [what changed]

## Critic said / answered
- [point] → [fixed in commit / not fixed because]

## I'd still improve
- [the weakest thing, and why]
```
