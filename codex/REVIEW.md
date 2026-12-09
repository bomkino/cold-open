# The review loop and the detail pass

*Run after every phase and every layout batch (`CODEX_BRIEF.md`, Section 4). Copy the sheet below into `codex/reviews/<phase>/review.md` and fill it in from what you see in the images, not from what the code should produce.*

## The loop

1. **Render** every page or screen the phase touched, at full size, into `build/renders/` (ignored by git).
2. **Contact sheets:** one with everything, one of thumbnails at 480 px wide per slide. JPEG, under 500 KB each, into `codex/reviews/<phase>/`.
3. **`npm run check`** green.
4. **Eyes, in this order:** the contact sheet (flow and balance), each page at full size, then zoomed crops (corners, baselines, picture edges, the smallest type, dark gradients at 400 %). Open the image files and look.
5. **Fill in the sheet.** Score 1 to 5 per line; name the worst offender per line with its id.
6. **Fix everything under 4.** Re-render and re-score. At most 3 rounds, then log what's left under "I'd still improve".
7. **Critic** (layout batches, the site, polish): a fresh read-only subagent gets only the contact sheet, the page images and Section 5 of the brief, with this instruction: "Find what's generic, broken, crowded, off-grid or soulless. Be specific: id, what, where, why. Don't praise." Answer each point: fixed, or why not.

## The sheet

```markdown
# Review: [phase or batch], round [n], [date -u]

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
