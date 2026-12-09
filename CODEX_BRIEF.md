# Cold Open: the overnight brief

*For Codex, running unattended for about 12 hours. Written 9 Dec 2026 by Claudie Intern for Kay at pitch.dog. Everything you need is in this file and the support files it lists in Section 0. Read it all once before you touch anything.*

> **For Kay, before you hit run (Codex cloud):**
> 1. Environment for `bomkino/cold-open`: **Internet access On**, domain allowlist **All (unrestricted)**, HTTP methods **All** if offered.
> 2. Setup script: `bash codex/setup.sh` (installs the toolchain, Chromium and a font cache; takes a few minutes).
> 3. Model **GPT-6.2 Sol**, reasoning **Extra High**. Then paste:
>
> `Read CODEX_BRIEF.md and run it to the end. You're unattended for 12 hours: never ask, never stop early, resume from codex/STATE.md.`
>
> In the morning: if the task stopped early, reply `continue` in the same task. To land the work, press Create PR in Codex (a Claude thread can review and land it).

---

## 0. Start here, every time

You run in a Codex cloud container. The repo is already checked out. You will be started, compacted or resumed. Each time, before anything else:

1. Read `codex/STATE.md`. It is the run's memory. If it shows a phase in progress, **resume from the exact task it names**. Never restart a finished phase.
2. Read `AGENTS.md` (the project's standing rules; they bind you too), then `notes/handover.md`.
3. Read `/opt/cold-open/setup-report.txt` (what the setup script installed, and what it missed).
4. Run `date -u` and write the time into `codex/STATE.md` under "Sessions".
5. Carry on with the next unchecked task.

The run's support files:

| File | What it's for |
|---|---|
| `codex/STATE.md` | Your progress file. Update it after every task, commit it with the work |
| `codex/PRECEDENTS.md` | What pitch.dog has learned making film and TV decks. Methods and taste notes to weigh, not rules |
| `codex/REVIEW.md` | The review loop and the detail pass sheet you fill in after every phase |
| `codex/setup.sh` | The environment's setup script (already ran before you started) |
| `.codex/agents/` | Helpers: `ideas` and `critic` (Astra, xhigh); `designer` and `builder` (Sol, xhigh); `scout`, `prompter`, `imager` (Sol, high) |

### The container (what's true, and what to check)

- **Internet:** the agent phase may have internet or not, depending on Kay's settings. Phase 0 tests it. Every phase below says what to do without it.
- **Preinstalled by setup** (check the report): Node 22+, the dev dependencies in `package-lock.json` (TypeScript 7, Playwright 1.65, Canva SDK types, Node types) in `node_modules/`, Chromium at `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` (export it in every shell that runs Playwright), python-pptx, fontTools, Pillow, poppler-utils, LibreOffice Impress, and about 55 OFL font families in `/opt/fonts-cache/ofl/`.
- **Don't change the pinned versions** in `package.json`: Chromium was installed for this Playwright. Add a dev dependency only if the internet is on, and only if you truly need it.
- **Git:** commit locally after every task. Pushing may not work from here: try `git push origin HEAD:codex/overnight-1` once in Phase 0. If it works, push to that branch after every commit. If it fails, don't try again: your commits reach Kay as the task's diff, and Kay opens the PR. **Never push to `main`.**
- **Binary files:** the task's diff or PR may not carry binary files well. So every binary you make (fonts, plates, overlays, contact sheets) must also be reproducible from text: `npm run assets` rebuilds all of them from scripts, seeds and a manifest with source URLs and SHA-256 sums. Commit the binaries too; if they don't survive, one command brings them back.

---

## 1. The mission

**Cold Open is all a filmmaker needs to take their writing to Canva.** Paste a treatment, a logline, rough notes or a whole pitch document. Cold Open finds the beats in it, builds the deck around them with the best layout for each beat and the length of what you wrote, and hands it over ready for Canva. You add your pictures. You're done.

And at every page you have options, and sub-options: other masters for the same beat, variants of each (more pictures, fewer, a different film ratio, type-led or picture-led, mirrored), 32 palettes, 24 font pairs, three sizes, night and day. Every combination works, because every one was checked by rule before it shipped.

It's free, open source (CC0 1.0), with no account, no email gate and no tracking. A cold open is the scene before the titles that hooks you; a deck's first pages have the same job.

**Tonight you build everything except the hands-on Canva work:**

- **Writing in:** Copy In, which reads pasted writing and maps it to beats; the planner, deck recipes and genre logic; length-aware layout choice.
- **The bank:** families, masters with written reasons, rule-made variants, the cull.
- **The look:** palettes, font pairs, sizes, Scrim gradients, backgrounds, placeholder pictures.
- **Deck out:** one engine, three renderers (HTML; PPTX for Canva's PowerPoint import and every other app; Canva payloads for the app to come), the share code.
- **The site:** paste, choose, download. Plus the gallery, tools and guides.
- **Around it:** references with links and licenses, sample films with real copy, checks, QA, a gauntlet at every step, and a morning report.

**Not tonight:** logging in to Canva, running anything inside Canva, the Canva Developer Portal, uploading anything anywhere, submitting anything for review, or touching any account.

## 1a. The north star

> **Paste your writing. Get your deck. Add your pictures.** A first-time filmmaker with no designer, no budget and no Canva skills pastes their treatment, picks a genre, and in ten minutes holds a deck that a development executive would believe a serious design studio made for that film, and that they can edit for a week without breaking it.

**The outlook.** Kay, 9 Dec: "Be outrageous and ambitious. 100x this." And: "By 100x I meant our ambition. Our outlook. Our output. Our outrageousness." So aim at the best free tool for film pitches anywhere, not a good template pack. In every choice tonight, ask what the outrageous version would be, then build the version of it that works. Take the bold idea over the safe one whenever both can clear the bar. Make more, and make it braver, and hold every piece to the same brutal standard.

Four tests turn the north star into a bar you can measure. Every gauntlet (Section 4) is judged against them:

1. **The executive test.** Shown the deck as thumbnails and at full size, would a development executive who sees fifty decks a month believe a design studio made it for this film? The `critic` answers yes or no, with the three things that give it away if no.
2. **The paste test.** Paste each sample film's raw writing (messy, as a writer would have it, from Phase 3) into Copy In: does every beat land on the right page, in a layout that fits its length, with nothing lost and nothing invented? Counted, not felt.
3. **The filmmaker test.** Could someone who has never made a deck fill every empty slot from the teaching placeholders alone? Every slot says what, how many words, an example, and the honest caveat.
4. **The break test.** Every master, variant, palette, pair, size and mode with every sample film's copy, lean and expansive: nothing overflows, collides, or falls under the type floor. The checks answer this, not opinion.

**The output, in numbers.** Kay: "I want an overwhelming bank that is also fucking strong. I want both." Masters are designed by hand, variants are made by rule and culled hard, and every combination is valid by construction.

| | Floor | Stretch |
|---|---|---|
| Layout families | 12 | 14 |
| Master layouts, each with a full rationale | **150** | 200 |
| Kept variants after the cull | **1,200** | 2,000 |
| Cover masters | 24 | 32 |
| Palettes, each night and day | 32 | 40 |
| Font pairs | 24 | 30 |
| Genres with their own logic | 16 | 20 |
| Deck types | 9 | 10 |
| Planner and Copy In rules, each with its reason | 120 | 200 |
| Sample films with complete copy and raw writing | 8 | 10 |
| Placeholder pictures (if image generation works here) | 240 | 400 |

That's over a million valid decks before anyone types a word, and Copy In picks the right one for theirs.

**80/20: spend the night where the user feels it.** In this order:
1. **Copy In and fit:** writing in, the right beat on the right page, never broken. This is the product.
2. **Covers and the first five pages:** they decide whether anyone reads on.
3. **The PPTX:** it's how the deck reaches Canva tonight (Canva imports PowerPoint files), so it must land clean.
4. **The sample decks with pictures:** they sell the whole thing on the site.
5. Then breadth: more masters, variants, palettes, genres.
6. Last: tool extras (background looks, Scrim options), site garnish.

**Quality without overcooking.** Outrageous ambition, plain execution. Every element has a job, docs are short and plain, nothing congratulates itself. The critic flags overcooking (effects without a job, ornament, clever names, long docs, self-praise) as seriously as sloppiness. A count is never the point: a master that can't clear the gauntlet is cut, and the report says so.

## 2. Hard rules (these never bend)

1. **The repo is public.** Nothing private goes in, in files or commit messages: no names of people beyond Em, Jen and Kay; no clients or client material; no names of other studio projects; no private links (Canva share links, Drive, claude.ai); no machine paths (`/Users/...`, `/mnt/...`); no emails, keys, tokens, passwords, money or contracts. `tools/privacy-sweep` (you write it in Phase 4) must pass before every push from Phase 4 on.
2. **No secrets in git.** None exist for this run; you need none. If a tool asks for a key, skip that tool.
3. **Send nothing outside the studio.** No emails, posts, issues or comments on other people's repos, form submissions, uploads to third-party services, online converters or paste sites. Fetching public pages to read them is fine. Pushing to `bomkino/cold-open` is fine.
4. **Everything is CC0 1.0.** Generated placeholder pictures go in only if we made them tonight, the manifest records the prompt and the tool, and they show no real person, no real film or show, no brand or logo, no copyrighted character and no living artist's named style. Otherwise, put in only what we own outright, or what a license clearly allows, with that license file beside it (fonts under OFL, for instance). Never commit other people's images, decks or screenshots of their work: references are links and notes (see Phase 1).
5. **We build it ourselves.** Canva and its SDK are the only outside pieces of the product. **No runtime dependencies at all**: the renderers, PPTX writer, zip writer, color maths, noise, share code and site are our own code. Dev-only tools are fine: TypeScript, Playwright (for screenshots), and `@canva/design` / `@canva/asset` type definitions for type-checking the adapter. Node's own `node:test` is the test runner. No UI frameworks on the site: plain HTML, CSS and TypeScript compiled to JS.
6. **Deterministic.** Every tool in the product is a fixed rule: the same input gives the same output. No AI calls inside the product, no randomness without a seed. (Placeholder pictures are made tonight with an image tool, at build time, and ship as files. The product never calls a model.)
7. **Keep the site `noindex`.** Keep `<meta name="robots" content="noindex">` on every page and `X-Robots-Tag: noindex` in `public/_headers`. Going public is Kay's call.
8. **Never push to `main`, never merge.** Pushes to `main` deploy the live site. If pushing works at all, push only to `codex/overnight-1`. Kay opens the PR.
9. **Never ask, never wait, never stop early.** Kay is asleep, and in Codex cloud a question ends the task. When a choice comes up, make it, write it in `notes/decisions.md` as "(Codex, overnight)" with the reason, and carry on. When you're stuck, follow Section 3a. Only these Section 2 rules stop you.
10. **Don't touch these:** `LICENSE`, `notes/kay-words.md` (Kay's own words), anything under `.claude/`.
11. **Label what's unverified.** Anything that depends on Canva (a font existing in Canva's library, free-plan availability, SDK behaviour at run time) is marked `unverified` in data and docs until a person checks it in Canva.
12. **US spelling.** Studio voice for all words we write: plain, compact, warm, no hype, no exclamation marks, no em dashes.

---

## 3. How the run works

### Time

- Record `RUN_START` (UTC, from `date -u`) in `codex/STATE.md` when Phase 0 starts. It never changes after that.
- **The run lasts 12 hours from `RUN_START`.** Check `date -u` at every task. In Codex cloud the task ends the moment you stop working and write a final answer, so **don't write a final answer before 12 hours**: write progress into `STATE.md` and keep going. You are not done before 12 hours unless every phase and every item in the Deep queue (Section 8) is done and meets its done criteria. Finishing a phase is never a reason to stop: take the next task.
- **Polish and QA get their time.** At `RUN_START` + 10h, wherever you are, finish the task in hand, write the rest into "Left over" in `STATE.md`, and start Phase 12. Phase 13 starts by + 11h15m, Phase 14 by + 11h40m. Phases 12 to 14 always run.
- Time estimates per phase are guesses. When a phase overruns by half again, finish its core done criteria, move the extras to "Left over", and go on.

### The schedule: tracks at once

The work is far more than 12 hours in a row, so it runs as tracks. You, the main agent (Sol, xhigh), are the **editor**: you hold the plan, set the bar, integrate, and review everything. Helpers do the rest, each owning its folders.

| Hours from RUN_START | You (editor) | Helpers in parallel |
|---|---|---|
| 0 to 0.5 | Phase 0 | |
| 0.5 to 2 | Phase 2 (foundations) | `scout`s on Phase 1 topics; a `builder` on Phase 3 sample films; `ideas` on family concepts and genre logic |
| 2 to 3.5 | Phase 4 (engine, renderer, checks) | scouts finish and synthesize; `prompter` starts picture prompts from the sample films |
| 3.5 to 9 | Phase 5 (the bank) and Phase 6: you edit, `critic`s gauntlet every family | `designer`s on families; `builder`s on Phases 7 (Copy In, planner), 8 (Scrim, backgrounds), 9 (PPTX) and 10 (Canva adapter); `imager`s on the picture library |
| 8 to 10 | Whole-bank gauntlet; integration | a `builder` on Phase 11 (site) |
| 10 to 11.25 | Phase 12: `critic` sniper lists, `designer`s and `builder`s execute | |
| 11.25 to 12 | Phases 13 and 14 | `critic` blind audit |

Run at most 4 helpers at once, 6 if Phase 0 shows the machine has room. Give each helper its phase text, Sections 1a, 2 and 6, the engine's box format from Phase 4, the folders it owns, and "never ask; follow Section 3a; run `npm run check` before you hand back". Review every helper's diff before it counts. If helpers don't work here, do the tracks yourself in the order of the 80/20 list and let the time rules cut the tail.

### Models and helpers

Kay's split: **Astra thinks, Sol does, Astra judges.**

| Helper (`.codex/agents/`) | Model | Job |
|---|---|---|
| `ideas` | `gpt-6.2-astra`, xhigh | Generates the ideas: family concepts, the beats each family must answer, master concepts (three or more genuinely different answers per beat, as written briefs that sketch the page in words), wildcards, genre logic, palette and pairing concepts, cover ideas. Writes briefs; never builds |
| `critic` | `gpt-6.2-astra`, xhigh | Sniper critique: every gauntlet round, the polish lists, the blind audit. Read-only |
| `designer` | `gpt-6.2-sol`, xhigh | Builds masters and variant axes from `ideas` briefs, one family at a time; executes `critic` fixes |
| `builder` | `gpt-6.2-sol`, xhigh | Builds the engineering: Copy In, planner, Scrim, backgrounds, PPTX, Canva adapter, site, sample films |
| `scout` | `gpt-6.2-sol`, high | Searches: one reference topic at a time |
| `prompter` | `gpt-6.2-sol`, high | Writes the placeholder-picture prompts (Phase 8b) |
| `imager` | `gpt-6.2-sol`, high | Makes pictures from the prompts, one batch each, if image generation works here (Phase 8b) |

The flow for every family: `ideas` writes the family brief → you choose and sharpen → `designer` builds → `critic` snipes → `designer` fixes → `critic` again, until the bar clears.

How to call helpers, in order of preference:
1. Spawn the custom agent by name.
2. If custom agents aren't picked up, spawn a subagent, ask for the model and effort in the request ("model gpt-6.2-astra, reasoning effort xhigh"), and paste the agent's `developer_instructions` from its `.toml`.
3. If subagents can't choose their model here, spawn them on your model and write "ran on Sol" in `STATE.md`.
4. If subagents don't work at all, do the work yourself: write `ideas` briefs before building, and critique from the images only, as if you'd never seen the work.

Record in `STATE.md` (Phase 0, task 0.7) which route works and which model answered, so you test it once.

Rules: never let two helpers write the same file; only you write `codex/STATE.md` and `notes/`.

### Commits

- Commit after every task, and at least every 30 minutes, by path. Messages say what and why in plain words, e.g. `Layouts batch 2: twelve story and character pages, critiqued twice`. No links or private names in messages.
- If Phase 0 found that pushing works, push to `codex/overnight-1` after every commit (retry a network error 4 times with 10, 20, 40, 80 s waits). If not, local commits are enough.
- `codex/STATE.md` goes into every commit, so a resumed task picks up exactly where you were.

### The loop for every task

1. Mark the task in progress in `STATE.md`.
2. Do it.
3. Run `npm run check` (from Phase 4 on).
4. Render and look (Section 4), when it produces anything visual.
5. Tick it in `STATE.md`, with one line of evidence (a path, a test count, a contact sheet).
6. Commit and push.

## 3a. Never ask. Get unstuck.

You are a problem solver working alone. Nobody will answer a question tonight, so you never ask one: not in a message, not in a file, not as your final answer. When something blocks you:

1. **Name the block** in one line in `STATE.md` under "Blocked": what, where, the exact error.
2. **Try distinct approaches, not the same one again.** At least five, each genuinely different, and log each one (what you tried, what happened) before trying the next. Kinds of approach to draw from:
   - read the error properly: logs, `--verbose`, the source of the failing tool in `node_modules/`;
   - a different tool for the same job (Playwright → Chromium headless directly → LibreOffice → our own code);
   - a different route to the same data (the web → `/opt/fonts-cache` → what the setup report says is installed → writing it ourselves from the spec);
   - make the problem smaller: one file, one page, one font, then grow it back;
   - write it ourselves: most of this project is built from scratch on purpose, so a missing tool is often a small function;
   - change the approach to the goal, not the goal: if the browser can't measure text, measure it from the font's own metrics;
   - check your assumptions: versions, paths, environment variables (`PLAYWRIGHT_BROWSERS_PATH`), the working directory, the internet.
3. **Time-box it:** about 20 minutes, or 45 if the block stops everything after it.
4. **Then park it and move on.** Write what would unblock it, pick the next task that doesn't depend on it (the phases are ordered, but many tasks inside them aren't), and keep working. Return to parked blocks at the end of each phase with fresh eyes: one more round of new approaches.
5. **A block never ends the run.** If a whole phase is blocked, do every other phase, then the Deep queue, then come back.

Two things you never do to get unstuck: fake or mock a result to make a check pass, and disable, skip or weaken a test or check. An honest "not done, because" beats a green tick.

**Known risks, with their way round:**

| If | Then |
|---|---|
| No internet in the agent phase | References from what you know, each link marked `unchecked` in its row; fonts from `/opt/fonts-cache`; dependencies are already installed; everything else is our own code |
| No Chromium or Playwright fails | Our own text measurer from the fonts' metrics (Phase 4.1) carries copy fit; render with LibreOffice from PPTX for pictures; try `npx playwright install chromium` if the internet is on |
| No LibreOffice | Skip the PPTX side-by-side; python-pptx read-back still checks the file |
| Context is filling up | Update `STATE.md` and `notes/handover.md`, commit, and carry on: they hold everything you need after a compaction |
| The task stops before 12 hours | Nothing to do now: `STATE.md` lets Kay's `continue` pick up exactly where you were |

### Keeping the notes

At each phase end, update the project's notes (single writer: you):

- `notes/tasks.md`: what landed, with the commit;
- `notes/decisions.md`: every design call, with its reason;
- `notes/learnings.md`: what would save the next person five minutes;
- `notes/journey.md`: what we looked at, noticed and chose;
- `notes/handover.md`: replace stale lines so it's true when you stop.

---

## 4. The review loop (after every phase, and after every layout batch)

Full sheet: `codex/REVIEW.md`. In short:

1. **Render.** Every page or screen the phase touched, at full size (1920 × 1080 for slides), with Playwright and Chromium, into `build/renders/` (not committed).
2. **Contact sheet.** All of them at once on one sheet, plus a thumbnail sheet at 480 px wide per slide (the size a deck is judged at in a grid). Save JPEGs under 500 KB to `codex/reviews/<phase>/` (committed, so Kay can see the night in the morning).
3. **Automated checks.** `npm run check` green: schema, copy fit, grid snap, minimum type size, contrast, lone words, privacy.
4. **Eyes.** Open the contact sheet, then each page at full size, then zoomed crops of corners, baselines and picture edges. Look at the image files; don't reason about what they probably show.
5. **Detail pass.** Fill in the sheet in `codex/REVIEW.md` into `codex/reviews/<phase>/review.md`: edges, rhythm, type, finish, soul, the whole. Score each 1 to 5 and name the worst offender for each.
6. **The fresh eye.** Spawn the `critic` (Astra) with only the contact sheet, the page images, Section 1a and Section 5. Keep your reasoning out of its prompt, so it can't agree with you by default. It answers the executive test and lists what's wrong, most serious first.
7. **Fix, re-render, run it again.** That's one round of the gauntlet.

### The gauntlet: loop until it clears the bar

Every phase that makes something visible, and every layout batch, runs the loop above **again and again until it clears the bar**, not once:

- **The bar:** `npm run check` green; every line of the detail pass at 4 or more on every page; the critic says **yes** to the executive test; the critic's list has no point it marks serious; the filmmaker test passes on every slot; and every page names its soul line.
- **Each round must change something real.** Record the round number, scores before and after, and what changed, in `codex/reviews/<phase>/review.md`. Use a fresh critic spawn each round, never the same conversation.
- **When it won't clear:** after 5 rounds with no gain in the scores, the page or layout is cut or redesigned from a different idea, not polished again. A cut layout goes to "Left over" with the reason. Never lower the bar to pass.
- **Time:** a gauntlet that eats more than double its phase's estimate parks its stragglers in "Left over" and moves on; the polish phases bring them back.

---

## 5. Taste: what we're steering away from

Before you design anything, write down the generic defaults you're avoiding, and check the first render against them. Start with these, and add your own:

- **The Canva-template look:** a centered title in a translucent black box over a stock photo; Montserrat and Open Sans; rounded corners and drop shadows; three equal icon cards; "Thank you!" on the last page.
- **The startup deck:** purple-blue gradients, emoji bullets, everything centered, a logo wall.
- **Gray placeholder boxes.** Gray boxes read as PowerPoint. Frames carry stand-in stills, and empty slots teach.
- **Decoration without a job.** No ornaments, no "creative" angles that do nothing for the story.
- **Smaller type to make it fit.** Crowding is fixed with fewer words, a different layout or a split, never smaller type.

What we want instead: a film deck that feels like film. Some ideas to test, not rules:

- **Picture slots at real aspect ratios** (2.39:1, 1.85:1, 1.66:1, 1.33:1) inside the 16:9 page, so a still sits like a frame from the film, letterbox and all.
- **Title-card type:** the logline set the way a film sets its title; a credits block set like a real billing block, in a condensed face, tightly leaded.
- **Folios as timecode or reel and scene numbers**, where a deck type suits it.
- **One idea per page**, big type, generous quiet, and a pulse from dense pages to quiet ones.
- **Color with a job:** each palette names which color is the night, which is the warmth, which is the warning.
- **Teaching placeholders** written like a good producer's notes: what goes here, how many words, an example, and an honest caveat ("Casting references only: don't imply attachment").

**The soul check, per page:** name the one choice on it that only Cold Open would make. If there isn't one, rework the page.

Taste notes from the studio's past decks are in `codex/PRECEDENTS.md`. Read it before Phase 2. They're precedents, not rules: your taste leads.

---

## 6. The architecture (target shape)

```
cold-open/
  CODEX_BRIEF.md            this file
  codex/                    run state, precedents, review sheet, reviews/<phase>/
  references/               README.md table + one notes.md per topic (links only)
  library/                  THE OPEN LAYOUT LIBRARY (data, CC0)
    schema/                 JSON Schemas: layout, palette, fontpair, scale, deck-recipe, sample-copy
    tokens/                 canvas.json, grid.json, type-roles.json, color-roles.json
    layouts/                one JSON file per layout: <family>/<id>.json
    palettes/               one JSON per palette
    fontpairs/              one JSON per font pair
    scales/                 S.json, M.json, L.json
    recipes/                one JSON per deck type (structure planner input)
    samples/                sample projects: copy per deck type
    plates/                 our own stand-in stills and overlay PNGs (generated, CC0)
    images/                 placeholder pictures per sample film + prompts.json + manifest
  fonts/                    OFL preview copies of the Canva-library fonts we use, each with OFL.txt
  src/
    engine/                 pure TypeScript: resolve layout + palette + pair + scale + copy -> positioned boxes
    render-html/            boxes -> HTML/CSS (site previews, screenshots, print-to-PDF)
    render-pptx/            boxes -> PPTX (our own OOXML + our own zip writer)
    render-canva/           boxes -> Canva addPage payloads (pure data; type-checked; never run)
    code/                   share code: encode/decode, versioned, checksummed
    color/                 OKLab/OKLCH maths, contrast, palette from an image
    scrim/                  gradient engine: eased, OKLab-interpolated, dithered, grained
    backdrop/               background maker engine (WebGL2, with a Canvas 2D fallback)
    copyin/                 Copy In: pasted writing -> beats, with confidence and reasons; words in = words out
    variants/               rule-made variants of each master, the sameness hash, the quality score, the cull
    planner/                structure planner: deck type + answers -> page list with reasons
    site/                   site source (HTML templates, CSS, TS)
  tools/                    check scripts, contact sheets, privacy sweep, build-site
  test/                     node:test suites
  public/                   the built site, committed (Pages serves it as is, no build step)
```

Two principles carry all of it:

- **One engine, three renderers.** The engine turns a layout plus choices plus copy into positioned boxes in px on the canvas. Each renderer only draws boxes. So the HTML preview, the PPTX and the Canva page agree, and the engine has no imports from Canva, the DOM or Node.
- **Slots use roles, never raw values.** A layout says "title, type role `display`, color role `ink-on-picture`"; the palette and font pair fill the values. A layout never names a font or a hex color.

---

## 7. The phases

Each phase lists its model, rough time, tasks and **done criteria**. A phase is done only when every done criterion is met and its review is written. Tick tasks in `codex/STATE.md` as you go.

---

### Phase 0. Set up and look around · Sol xhigh · ~30 min

Tasks:
- 0.1 Read this brief, `codex/PRECEDENTS.md`, `codex/REVIEW.md`, `AGENTS.md`, `notes/`. Record `RUN_START`.
- 0.2 Read `/opt/cold-open/setup-report.txt`. Check the machine: `node -v` (22 or later), `nproc`, `free -g`, `df -h .`. Scale parallel work to what you find. Write it in `STATE.md`.
- 0.3 Set up the toolchain on what's installed: `package.json` exists with pinned dev dependencies (don't change their versions); add `tsconfig.json` (strict, ES2023, `noEmit` for checks, a separate build config that emits JS for the site), and grow the scripts: `npm run build`, `npm test`, `npm run check`, `npm run render`, `npm run site`, `npm run assets`. `.gitignore` already ignores `build/` and `references/_local/`.
- 0.4 Prove the browser: with `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`, render a trivial page to PNG and open the PNG. If it fails, Section 3a.
- 0.5 Test the internet: fetch `https://github.com`, `https://registry.npmjs.org`, `https://fonts.google.com`, `https://www.canva.dev/docs/apps/`, `https://commons.wikimedia.org`. Record which answer. Plan around the ones that don't.
- 0.6 Test git: commit, then try `git push origin HEAD:codex/overnight-1` once. Record whether it works.
- 0.7 Test helpers: spawn `critic` and `ideas` on a one-line task ("say which model you are") and record which route from Section 3 works and which model answered.
- 0.8 Test image generation: try to make one 1536 × 1024 test picture with whatever image tool this environment gives you (a built-in image generation tool; never an API key). Record whether it works, the tool's name and the time it took. If it doesn't, Phase 8b runs its fallback.

Done when: `npm run check` runs green on an empty test, a trivial page renders to PNG (or the block is logged with its five tries), and `STATE.md` shows the machine, the internet, git and subagent results, and `RUN_START`.

---

### Phase 1. Hunt references · Sol xhigh · ~90 min (subagents welcome, one per topic)

Find real precedents before designing. Look widely, open each one, and keep only what teaches something.

Topics (one folder each under `references/`):
1. `film-decks/`: published pitch decks and lookbooks for real films and series (show bibles, lookbooks shared by their makers, decks shown in interviews or on filmmaking sites). At least 15.
2. `title-design/`: title sequences and title cards, credits and billing blocks, film posters' type. At least 12.
3. `editorial-grids/`: grid systems and their canon (Müller-Brockmann, the Vignelli Canon, Swiss and editorial magazine grids, modern web grid writing). At least 8.
4. `template-products/`: deck template products and builders (Canva's own presentation templates, Google Slides and Keynote themes, Pitch, Gamma, Beautiful.ai, popular free template sites). What they get right, and the defaults we refuse. At least 10.
5. `open-tech/`: open-source slide and layout tools (Slidev, Marp, reveal.js, Quarto, Typst), the Office Open XML spec (ECMA-376) and PresentationML references, open PPTX writers, Canva Apps SDK docs and starter kit. Study only: we write our own. At least 10.
6. `color-and-gradients/`: OKLab and OKLCH (Björn Ottosson's write-ups), easing gradients, dithering (ordered, blue-noise), film grain, film color palettes, contrast (WCAG 2.2 and APCA). At least 10.
7. `type-pairs/`: free fonts on Google Fonts that are likely in Canva's font library, good pairings for film genres, specimens. At least 15 candidate faces.
8. `placeholder-stills/`: sources of truly free stills we could ship: public-domain film frames (US public domain only, with the reason it is public domain) and CC0 photo collections. At least 10 sources, license checked on the source page. (Unsplash and Pexels licenses are not CC0: list them as "not usable".)
9. `canva-apps/`: Canva apps that build layouts or decks, Canva's app review and design guidelines, what reviewers reject. At least 6.

For each reference, a row in `references/README.md` (Id, what it is, what to take from it, source link, date seen, use: "Study only" or "Cleared: [license]"), and a few lines in that topic's `notes.md`: what the set taught us, and which two or three you'd show Kay.

**Public repo rule:** commit links and notes only. Screenshots of others' work go to `references/_local/` (ignored by git), at most 1,600 px wide. Never commit them.

Done when: every topic meets its count with live links (check each link answers), every row says what to take from it in a specific sentence ("the logline sits alone at 120 px on black, and the quiet makes it land", not "nice layout"), each `notes.md` names its two or three best, and a top-level `references/SYNTHESIS.md` turns the hunt into 10 to 15 concrete design moves for Cold Open, each traced to its references.

---

### Phase 2. Foundations: canvas, grid, type, color, schema · Sol xhigh · ~75 min

Tasks:
- 2.1 **Canvas:** 1920 × 1080 px (16:9, Canva's presentation size and PowerPoint's default). All layout geometry is in px on this canvas. Write `library/tokens/canvas.json`.
- 2.2 **Grid:** one config that every number derives from. A starting point to test, not a lock: 12 columns, 80 px margins, 40 px gutters, 110 px columns (150 px pitch), a 10 px fine step (it divides the margin, gutter, column and pitch), and rows derived from the same step. Change it if your tests argue otherwise, and stop the build on a fractional column. Write `library/tokens/grid.json` and a rendered grid overlay page.
- 2.3 **Type roles:** display, title, subtitle, body, caption, label, stat, quote, folio, credits. Sizes per scale (S, M, L): body never below 24 px at 1920 wide (it's projected and read on phones); one size per role per scale; line heights and letter spacing per role, within Canva's limits (line height 0.5 to 2.5 em, letter spacing -0.2 to 0.8 em). Write `library/tokens/type-roles.json` and `library/scales/{S,M,L}.json`.
- 2.4 **Color roles:** paper, ink, ink-muted, accent, accent-ink, picture-scrim, rule, and the rest you need. Every role has a job written beside it. Contrast rules: ink on paper and body text at least WCAG AA (4.5:1); large display at least 3:1.
- 2.5 **The schemas**, as JSON Schema files in `library/schema/`, with an example for each:
  - `layout`: id, family, name, purpose (one line), **rationale** (below), deck types it suits, slots (each with role, color role, box in grid units, word budget min and max, placeholder text, teaching note, example), picture frames (aspect ratio, focal point, fit), layers in order, background (color role, plate or picture), variants (light and dark), tags.
  - `palette`, `fontpair` (each face with its Google Fonts name, its Canva library name, `canva_verified: false`, license, preview file, genre tags, why it works), `scale`, `deck-recipe` (deck type, page list with a reason per page, optional pages, the spares section), `sample-copy`.
  - The layout schema also carries **variant axes** (below, Phase 5): which axes a master allows, their ranges, and the rules that keep each variant true to the master's beat.
  - The layout **rationale** block is required and checked: `beat` (the story job this page does in a pitch: what the reader must feel or know after it), `why_this_composition` (why this grid, this hierarchy, this picture ratio serve that beat, in two or three sentences), `use_when` and `avoid_when` (concrete: "use when you have one great still; avoid when the still has faces where the title falls"), `pairs_with` (layouts that sit well before or after it), `teaches` (what the placeholder teaches a first-time filmmaker), and `precedent` (reference ids from Phase 1 it learns from, or "original").
- 2.6 **Decision record:** `docs/decisions/0001-canvas-and-grid.md`, `0002-type-roles.md`, `0003-color-roles.md`, `0004-layout-schema.md`. Each: the choice, the reason, what we looked at (link to references), what it costs if wrong.
- 2.7 **Starter set:** two palettes (one light-led, one dark-led) and two font pairs, so layouts can render from Phase 4 on; Phase 6 grows the full set.
- 2.8 **Schema critique:** spawn a fresh read-only subagent to attack the schema: can it express every page a film deck needs? Can each renderer (HTML, PPTX, Canva `addPage`) honour every field? What breaks at S vs L? Fix what it finds.

Done when: the schemas validate their examples, a specimen page renders each type role at S, M and L on the real grid, the decision records exist, and the schema critique is answered in writing.

---

### Phase 3. Sample projects with real copy · Sol xhigh · ~60 min

No layout is judged on lorem ipsum. Write eight fictional film projects with complete, original copy (ours, CC0), each in the studio's voice and written to the word budgets the layouts will carry:

1. A **short film** (drama, 12 minutes).
2. A **feature** (a genre film: thriller or horror).
3. A **series** (a half-hour comedy, with a series engine and future seasons).
4. A **documentary** (feature doc, with access and ethics pages).
5. A **limited series** (a period drama, six episodes).
6. An **animated** feature or short (family, with a style-frame page).
7. A **romantic comedy** feature.
8. A **sci-fi** series pilot.

For each, also write the **raw writing** a filmmaker would actually paste: a messy treatment or notes document, in the shapes real ones come in (some with headings, some without; a logline buried in paragraph two; character notes as a list; a Fountain-format scene excerpt in one; a pasted email in another). These feed the paste test.

Each gets: title, logline, creator's note, synopsis (short and long), facts row (format, runtime, genre, stage, budget band, locations), story or episode pages, one page per main character (4 to 6), relationships, tone, world, themes, sound, visual references described in words, why now, comps (invented titles, never real ones), the ask, team bios (invented people), contact (an obviously fake address like `hello@example.com`), and festival or grant fields for one of them.

Rules: invented names only, no real people, no real productions. US spelling. Write `library/samples/<project>.json` against the `sample-copy` schema, with each block's word count.

Also write a **lean** and an **expansive** version of the story pages for one project (about 65 and 100 words a page), to test both ends of every word budget.

Done when: all eight validate, each has its raw writing, every block has a word count, a read-through finds no lorem, no cliché loglines ("In a world where..."), and the copy would make you want to see the film.

---

### Phase 4. Tooling: the engine, the HTML renderer and the checks · Sol xhigh · ~90 min

Tasks:
- 4.1 `src/engine/`: resolve(layout, palette, fontpair, scale, copy) → boxes (x, y, w, h in px; role; resolved font, size, line height, letter spacing, color; text; frame and plate refs; layer order). Pure, deterministic, no DOM.
- 4.1b **Our own text measurer:** read each font's metrics (cmap, hmtx, kern or GPOS pair kerning where present) with our own small TrueType reader, and break lines the same way the renderers do. It gives copy fit without a browser, and it's what the PPTX and Canva paths need anyway, since they can't ask a browser. The browser fit (4.4) is the second opinion; where the two disagree by more than one line, find out why.
- 4.2 `src/render-html/`: boxes → a self-contained HTML page at 1920 × 1080 (fonts from `fonts/`, plates from `library/plates/`). A whole deck → one HTML file with a page per slide that prints to PDF at the right size.
- 4.3 **Fonts for previews:** copy the OFL fonts you choose from `/opt/fonts-cache/ofl/<family>/` (or download them from google/fonts) into `fonts/<family>/` with `OFL.txt` beside each. Most are variable fonts: cut the static weights you need with `fonttools varLib.instancer`, and make WOFF2 subsets for the site with `pyftsubset`. Record each file's source and SHA-256 in `fonts/MANIFEST.json`. Our previews never call a font CDN.
- 4.4 `tools/fit`: measure every text box in a real browser (Playwright) with real copy at every scale: overflow, line count, lone last words (a last line of one short word), and slack (lines left). Output a JSON report.
- 4.5 Checks, each a script under `tools/`, all run by `npm run check`:
  - schema validation of everything in `library/`;
  - grid snap: every box edge on the fine grid, or listed in the layout as an intentional break;
  - minimum type: nothing under the role floor, body never under 24 px;
  - contrast: every text role against its resolved background, including on picture scrims (sample the plate under the box);
  - copy fit: every layout × scale × sample project fits, or the failure says which box, by how many lines;
  - lone words and bad breaks in display and title roles;
  - privacy sweep (`tools/privacy-sweep`): no emails except `@example.com`, no `canva.link`, `canva.com/design`, `drive.google`, `docs.google`, `claude.ai` links, no `/Users/` or `/mnt/` paths, no strings shaped like keys or tokens, across files and the last 50 commit messages;
  - license check: every file under `fonts/` sits beside its license; every plate has a manifest row with source and license;
  - determinism: building twice gives identical bytes.
- 4.6 `tools/contact-sheet`: renders a set of pages to PNG and composes a contact sheet (HTML grid screenshotted by Playwright: no image libraries needed), with labels (layout id, scale, palette).

Done when: one hand-made test layout renders with each sample project at S, M and L; `npm run check` is green and catches a deliberately broken layout of each kind (write those as failing fixtures that the tests expect to fail); a contact sheet exists.

---

### Phase 5. The layout bank · Astra ideas, Sol designers, Astra critics · ~5.5 h (the heart of the night)

This is the heart of the night: an overwhelming bank that is also strong. It is built in three layers.

**5.1 Families and the guide (first, ~30 min).** `ideas` drafts the families and their beats; you edit. Write `docs/LAYOUT_GUIDE.md` version 1: at least 12 families, what job each does in a pitch, the beats inside each family, and the composition rules all families share (where the title lives, how pictures meet the grid, how quiet pages and dense pages alternate, how a deck breathes). Rewrite it after every batch as the system teaches you.

Families (beats to cover inside each; add more with reason):
- **Covers (24 masters):** full-bleed still; title card on color; letterbox frame at each film ratio; title-sequence style; type-only; split image; poster-led; cold-open page (one image and one line before the title, the product's own name acted out); and more.
- **Openers (10):** logline card; creator's note; epigraph; director's statement; "what this is" in one line; contents (optional).
- **Story (16):** synopsis short and long; three acts; timeline; episode list; episode spread; series engine; future seasons; pull quote; why now; themes; the turn; the ending (or why we won't spoil it).
- **People (16):** one character with portrait; character with dialogue; two in relation; ensembles of 3, 4, 6 and 8; relationships map from shapes; dream cast (with the caveat); creator or director bio; team of 3 to 6; key crew.
- **World and look (16):** world with one big still; mood boards at 3, 5, 7 and 9 frames at film ratios; tone in words; visual references in words; color story; light and lensing; production design; costume; locations.
- **Sound (4):** sound world; music references in words; a score note; silence.
- **Facts and the ask (14):** facts row; comps of 3, 4 and 6; budget band from shapes and text (no tables: Canva's `addPage` can't place them); schedule; financing; the ask; distribution and audience; festival strategy.
- **Documentary (8):** access; ethics and consent; the subject's voice; archive; impact; outreach.
- **Festival and grant (8):** the application fields set as pages; artist statement; previous work; support material.
- **Spares and dividers (8):** section divider; blank grids; single image; quote; the "start here" page that teaches how to use the deck, with the hand-edit gradient recipe; appendix; press and awards.
- **Wildcards (10):** the boldest ideas from the references synthesis, each one a risk worth taking.

**5.2 Masters (most of the time).** At least **150 masters**, built family by family from `ideas` briefs. Add families beyond this list where the ideas earn them (animation, limited series, short-form and vertical, the one-sheet as its own family). Each master:
- a JSON file against the schema, with its **rationale** filled in properly: a reader of the JSON alone understands why it exists and when to choose it;
- slots with word budgets measured on the real copy, with a line of slack, or flagged loudly as zero slack;
- teaching placeholders: what goes here, the word budget, an example, the honest caveat;
- light and dark; renders cleanly with all eight sample films at S, M and L, or declares which deck types it's for;
- a soul line: the one choice only this master makes;
- its **variant axes** (5.3).

Every family clears the gauntlet (Section 4) before it counts. Several `designer`s can build different families at once, each owning its family's folder, while you edit: you choose what stays, you run the critic, you hold the bar. A master that is the same idea as another in a different size is merged or cut.

**5.3 Variants, made by rule (`src/variants/`).** A deterministic generator turns each master into variants along the axes the master allows:
- picture count (for multi-image layouts), picture ratio (2.39, 1.85, 1.66, 1.33, 1:1, portrait) and focal crop;
- text density (lean, standard, expansive copy, refitting boxes, never shrinking type below the role's size);
- mirror (left and right), and top or bottom anchor;
- emphasis: picture-led or type-led;
- background: color, plate or full-bleed picture with a scrim.

Then the **cull**, all automatic, all logged:
- every variant passes `npm run check` (fit, grid, type floor, contrast, lone words) with every sample film it claims;
- **sameness:** render each variant small and compare (a perceptual hash we write ourselves); a variant too close to one already kept is dropped;
- **a quality score** from measurable things (slack, balance of visual weight across the grid, ratio of quiet to dense, how many grid lines the edges share); the bottom 20 % of each master's variants are dropped.

Kept variants get ids (`<master>.<axis-code>`), so the share code and Copy In can name them. Target: **1,200 kept variants or more**, at least 5 per master.

**Gauntlet for the bank:** after each family's masters and variants exist, the `critic` sees the family's contact sheet plus 24 variants drawn at random and the 12 with the lowest scores. If any of those fails the bar, the rule that made it is fixed (not only the one variant), the family re-generates, and the gauntlet runs again.

**5.4 Whole-bank gauntlet.** Every master on one sheet, by family, and a random 100 variants on another. Does each family offer real choice (different answers to the same beat, not the same answer five times)? Does every deck recipe have strong options for every page, in every genre? Fix the gaps, then rewrite `docs/LAYOUT_GUIDE.md` in full, with a rendered example per family and a "how to choose" page.

Done when: 150 or more masters and 1,200 or more kept variants pass `npm run check` and their family's gauntlet; every rationale is specific (the critic reads 15 at random and finds none generic); the cull log shows what was dropped and why; `docs/LAYOUT_GUIDE.md` explains the whole system.

---

### Phase 6. Palettes, font pairs and sizes · Sol xhigh · ~90 min

- 6.1 **32 palettes** or more, two or more per genre (drama, thriller, horror, comedy, romance, documentary, sci-fi, period, family, animation, crime, festival-arthouse, plus your own), each pair within a genre a genuinely different answer. OKLCH values; each role's job written beside it; contrast checked by the tool; a light and a dark version of each; a name that isn't a cliché.
- 6.2 **24 font pairs** or more, at least one strong pair for every genre, chosen and tested on the sample projects' real titles and body copy, not on pangrams. Only fonts free on Google Fonts under OFL that you have reason to believe are in Canva's library; each with `canva_verified: false` and a note on why you believe it's there. One job per face. Write `docs/fonts-to-verify.md`: the exact list a person checks in Canva, on a free account, in one sitting.
- 6.3 **Size scales S, M and L** tuned against the layouts: S for dense documents read on screens, M for presenting, L for big-room projection and phones.
- 6.4 A specimen page per pair (render, review), and a palette sheet with every palette on three layouts each.

Done when: every palette passes contrast in both versions, every pair has a specimen on real words, and both sheets are reviewed and committed.

---

### Phase 7. Writing in: Copy In, the planner, genre logic and the share code · Sol builders, Astra ideas · ~2.5 h

This is the product. Spend accordingly.

- 7.1 **Deck recipes** for nine deck types (short, feature, series, limited series, documentary, animation, lookbook, festival or grant application, proof-of-concept short) plus the one-sheet: the pages in order, a reason per page, optional pages, and the spares section.
- 7.2 **Genre logic** for 16 genres or more, concepts from `ideas`: how each genre changes the deck (a horror deck holds back its monster and leans on tone and sound; a comedy shows its voice on page two; a documentary earns trust with access and ethics before story). Each: pages added and removed, preferred families and masters, palette and pair defaults, pacing (where the quiet pages go), each with its reason.
- 7.3 **Copy In** (`src/copyin/`), deterministic, no AI:
  - reads pasted plain text, Markdown, rich text pasted from a doc, and Fountain;
  - finds the beats: labeled fields ("Logline:"), headings, known section names in many phrasings ("Synopsis", "The story", "What it's about"), character lists ("NAME (30s), ..."), numbered episodes, short single sentences near the top (logline candidates), and leaves the rest as story;
  - gives every match a confidence and its reason, and shows the user what went where, with one-click moves to fix it (the UI is Phase 11);
  - never drops a word: anything unplaced lands on a "Your other notes" page, and a check proves the words in equal the words out.
- 7.4 **Length-aware choice:** for each page, rank the masters and variants for that beat by how well the user's actual copy fits their word budget, then by the genre's preferences. If copy runs long, offer a variant that holds more, or split it across two pages; never shrink type. Show the top three as the page's options, and their variants as sub-options.
- 7.5 **The planner** (`src/planner/`): six questions (deck type, genre, lean or expansive, has stills or not, has cast attached or not, the room: pitch meeting, email, festival portal) plus whatever Copy In found → the page list, each page with its reason and its ranked options. At least 120 rules across planner and Copy In, each written as data with its reason. Test that every combination of answers gives a complete, renderable deck.
- 7.6 **The share code** (`src/code/`): encodes library version, deck type, genre, palette, pair, size, mode and the chosen master and variant per page. Short, versioned (`CO1-`), checksummed, case-insensitive, no confusable characters. Round-trip tests on thousands of seeded combinations; a bad code is explained in plain words.

Done when: the paste test passes on all eight raw writings (report beats found, misplaced and lost; lost must be zero); every deck type × genre plans a full deck that renders; every page carries its reason and its ranked options; the share code round-trips every planned deck.

### Phase 8. Scrim and the background maker · Sol xhigh · ~90 min

- 8.1 **Scrim engine** (`src/scrim/`): gradients that look made, not default: eased stops (not linear), interpolated in OKLab, dithered (blue noise or ordered) so dark fades don't band, with optional fine grain. Styles: bottom, side, corner, radial vignette, duotone. Color from the palette or picked from the picture. Output: the finished picture, or the overlay alone as a transparent PNG. Test it renders banding-free on a 10-bit-like ramp (check by histogram of the output, and by eye on zoomed crops).
- 8.2 **Overlay pack:** 40 or more eased, dithered PNG overlays generated by the engine at 1920 × 1080 in neutral black and white, so they recolour well; manifest with each one's settings. Ours, CC0. Keep the pack under 25 MB; if it can't be, commit a recipe file and the script that makes them, and only a sample.
- 8.3 **Background maker** (`src/backdrop/`): procedural backgrounds in the deck's palette, written from scratch: grain, paper, soft light leaks, gradient meshes, halftone, scanlines, film-base. WebGL2 with a Canvas 2D fallback; seeded, so a seed and settings recreate a background exactly. 12 looks or more.
- 8.4 **Stand-in stills:** the layouts need pictures that aren't gray boxes. Make a set of our own stand-in plates with the background maker (abstract, cinematic, graded per palette), and, if Phase 1 found clean sources, a small set of verified public-domain or CC0 stills (no identifiable private people; prefer places, objects, weather, crowds from behind), each resized to at most 1,920 px and 400 KB, with a manifest row: source page, author, license, the reason it's public domain. When unsure about a license, leave it out.

Done when: Scrim and the background maker render their looks deterministically from seeds, the overlay pack and stand-in plates exist with manifests, the license check is green, and the outputs are reviewed on a contact sheet and at 400 % crops for banding.

---

### Phase 8b. Placeholder pictures · Sol prompter and imagers · alongside Phase 5

Gray boxes make every deck look like PowerPoint. The sample decks need pictures that look like stills from those films, and every master needs a picture that shows what kind of picture goes there.

- 8b.1 **Prompts** (`prompter`): for each of the eight sample films, a look bible first (era, place, light, palette, lens, grain, the recurring cast described by role, clothes, age and build), then a prompt for every picture slot its deck uses, and a generic prompt per master slot ("a wide establishing shot, dusk, a lone figure small in frame"). All in `library/images/prompts.json`: id, film, beat, ratio, prompt, notes. Rules: fictional people only; no real people, films, shows, brands, logos or copyrighted characters; no "in the style of" a named artist; one cast and one look within each film; never a face where the layout puts type.
- 8b.2 **Pictures** (`imager`s, parallel batches, only if Phase 0.8 found an image tool): make the pictures at the slot's ratio, at least 1600 px on the long side. JPEG under 250 KB each in `library/images/<film>/`, with a manifest row each (prompt, tool, date, "generated, fictional"). Keep the library under 80 MB; past that, keep the best and leave the rest as prompts. Look at every picture: reject warped hands or faces, text artifacts, any likeness of a real person, or a look that breaks its film's bible.
- 8b.2b **One pass per picture, never two.** Kay, 9 Dec: "No double passes on a single image. No overcooking. It causes the images to get super ugly." Each picture is generated once, fresh, from one strong prompt. Never edit, inpaint, restyle, re-pass or model-upscale a generated picture; the only things done to it after are a plain resize and a JPEG save. If it fails its look, rewrite the prompt and generate a new picture from scratch, once; if that fails too, skip the slot and log it. The effort goes into the prompts, not into fixing pictures: write each prompt like a director of photography briefing a still photographer (subject, action, framing, lens, light, time of day, palette, texture), plain and specific, no keyword soup.
- 8b.3 **Fallback** (no image tool here): the prompts ship anyway, plus `codex/IMAGE_BATCH.md`, a ready-to-run brief so Kay can make the whole library in the Codex app later; the decks use Phase 8.4's own stand-in plates meanwhile.
- 8b.4 **Wire them in:** sample decks and the gallery use the pictures; every picture slot records which picture shows by default.

Done when: every slot has a prompt; either the library exists with its manifest and every picture has passed a look, or the fallback brief exists; the sample decks render with a picture in every frame.

---

### Phase 9. Our own PPTX writer · Sol xhigh · ~90 min

- 9.1 `src/render-pptx/`: boxes → a valid `.pptx`, written by us: the OOXML parts (presentation, slides, slide layouts and master, theme with the palette's colors and the pair's fonts, relationships, content types) and our own zip writer (store or deflate via Node's built-in `zlib`, CRC-32 ours).
- 9.2 Text boxes with the right font names, sizes, line spacing, letter spacing, color, alignment and autofit off; picture frames cropped to their aspect ratio around the focal point; shapes; plates as images; speaker notes carrying each slot's teaching note.
- 9.3 Verify: the zip passes `unzip -t`; every XML part is well formed; if `python-pptx` is available, it opens the file and reads back every text run; if LibreOffice (`soffice`) is available, render the PPTX to PNG and put it side by side with the HTML render on a contact sheet. Write down every difference and fix what's ours.
- 9.3b **Canva import first:** the PPTX is how decks reach Canva tonight, so build it for Canva's PowerPoint import: one text box per slot (never grouped text), no master-slide tricks Canva drops, pictures as plain picture shapes, fonts named exactly as Canva lists them. Write down what you rely on and what's unverified.
- 9.4 Fonts are referenced by name, never embedded. Write `docs/pptx.md`: what survives import into PowerPoint, Keynote, Google Slides and Canva, what's tested and what isn't.

Done when: all nine deck types export to PPTX from their sample films, pass every check you could run here, and the side-by-side sheet (if LibreOffice ran) shows no difference you can fix.

---

### Phase 10. The Canva adapter, as code only · Sol xhigh · ~45 min

Code only. Never run it inside Canva, never log in, never touch the Developer Portal.

- 10.1 `@canva/design` and `@canva/asset` are already pinned dev dependencies, for their types only.
- 10.2 `src/render-canva/`: boxes → the payloads Canva's `addPage` takes (background, title, elements with exact positions, text with per-paragraph font refs, sizes, line height and letter spacing, shapes, image elements from data URLs), plus the font-lookup step by name (`searchFonts` or `findFonts`) as a function that takes the lookup as a parameter, so the adapter stays testable without Canva.
- 10.3 Respect what Canva can't do: no tables, no gradient fills (plates are images), no locking, shapes have an 8 px minimum height (draw thin rules as an 8 px box holding a 2 px path), page additions are rate-limited (plan a queue with retry and a progress callback).
- 10.4 Type-check against the real SDK types; unit-test the payloads against fixtures; mark everything `unverified at run time` in `docs/canva-adapter.md`, with the list of things only a run inside Canva can prove.

For SDK patterns, you may read the public sibling repo `bomkino/canva-type-app` (CC0), especially its branch `claude/project-thread-4dbf28`. Read for patterns; don't copy its Canva starter-kit files (they're under Canva's own license).

Done when: `npx tsc --noEmit` is clean against the real SDK types, every deck type converts to payloads that pass the fixture tests, and the docs list what's unverified.

---

### Phase 11. The site · Sol xhigh · ~2 h

Build the Cold Open site into `public/`, from source in `src/site/`, with `npm run site`. Plain HTML, CSS and compiled TypeScript; no frameworks; no trackers; no third-party requests at all (fonts and everything else self-hosted). Keep `noindex` everywhere.

Pages:
- **Home:** one screen that does what the name says, in the studio's voice, with a real sample deck. Its main action is a big text box: "Paste your writing."
- **Build a deck:** paste your writing → Copy In shows what it found and where it went (fix with one click) → genre and the planner's questions → every page with its options and sub-options → palette, font pair, size, night or day → live previews of every page from the engine (rendered in the browser) → outputs: the share code, a PPTX download built in the browser by our own writer, with a short guide to importing it into Canva, a print-ready PDF via the browser's print, and a note that the Canva app is coming. Everything runs in the visitor's browser; nothing is uploaded.
- **Layouts:** the whole library as a filterable gallery (family, deck type), each with its purpose, word budgets and teaching notes.
- **Palettes** and **Type:** each palette and pair shown on real pages.
- **Scrim:** drop in a picture (it stays in the browser), choose a style, color and strength, export the picture or the overlay.
- **Backgrounds:** the background maker, live, in your palette, with a seed you can share.
- **Learn:** short guides, in the studio's voice: how to write each page of a film deck, word budgets, pictures (never cover faces; one grade per deck), the hand-edit gradient recipe for Canva, checking a deck before you send it.
- **About and license:** CC0, how to contribute a layout (JSON against the schema), credits for fonts (OFL) and any public-domain stills, and one quiet line about pitch.dog.

Quality bar: fast on a phone (measure page weight and keep the home under 1 MB before fonts), keyboard and screen-reader friendly, reduced-motion respected, every link works (`tools/linkcheck`), no console errors. Render every page at 390, 768, 1280 and 1920 px wide, light and dark if you have both, and put them through the full review loop with the critic.

Done when: every page renders with no console errors at all four widths, the picker makes a full deck and a PPTX that opens, links all work, `noindex` is everywhere, and the review and critic reports are answered.

---

### Phase 12. Polish · Astra critique, Sol execution · ~75 min (starts no later than RUN_START + 10h)

For each task below, a `critic` (Astra) writes the sniper list, a `designer` or `builder` (Sol) executes it, and the `critic` checks again. You review each diff. This is a taste pass, not a feature pass: make what exists better, add nothing new.

- 12.0 **The paste flow:** paste each raw writing as a stranger would. Fix every stumble.
- 12.1 **Layouts:** the weakest 30 masters by their review scores, one family at a time: rework them until each scores 4 or more on every line of the detail pass, then regenerate and re-cull their variants. Re-render every family's contact sheet.
- 12.2 **Type:** every display and title setting looked at on real words: breaks, rag, lone words, optical alignment of big type to the grid, real quotes and apostrophes, one size per role.
- 12.3 **Palettes and plates:** the whole set on one sheet: are any two palettes the same idea? Is every plate's grade one family?
- 12.4 **Copy:** every word we wrote (placeholders, teaching notes, site, guides, sample projects) read once, aloud in your head, in the studio's voice: plain, compact, warm, US spelling, no em dashes, no hype.
- 12.5 **Site:** the home's first screen, the picker's flow, motion (purposeful, short, reduced-motion respected), phone widths.
- 12.6 **The whole:** one contact sheet of the best 40 pages across deck types and genres. Look for flow and balance. Fix what breaks the set.

Done when: no line of the detail pass scores under 4 on any reviewed page, the master contact sheet is committed, and the critic's last report is answered.

---

### Phase 13. QA and audit · Sol, with an Astra blind audit · ~60 min

- 13.1 A clean clone in a fresh folder (`git clone . /tmp/clean`): `npm ci && npm run check && npm run site` green. Without internet, copy `node_modules/` across instead of `npm ci`.
- 13.2 Every deck type × 2 palettes × 3 scales renders, exports to PPTX and plans; the fit report is green.
- 13.3 Privacy sweep over every file and every commit message on the branch. License audit: every font, plate and still has its license and manifest row.
- 13.4 Accessibility: contrast report, keyboard path through the picker, headings and labels.
- 13.5 A blind audit by a fresh `critic`: give it the repo, Section 2 of this brief and the contact sheets, nothing else, and ask it to find what's broken, unclear, unsafe or ugly. Fix what it finds or say why not.

Done when: every check is green from a clean clone and the audit is answered.

---

### Phase 14. The morning report · Sol · ~20 min

Write `codex/MORNING.md`, for Kay, short, plain, led by the result. Bullets led by a bold word:

- **Done:** each phase, with its commit and its contact sheet path.
- **Best work:** the 5 pages you'd show Kay first, with paths.
- **Not done or blocked:** each, with why.
- **Not verified:** everything that only a person or a run inside Canva can prove (fonts in Canva's library on a free account, the adapter at run time, PPTX import into Canva, phones in hand).
- **Decisions made overnight:** the big ones, with a link to `notes/decisions.md`.
- **I'd still improve:** the three weakest things, honestly.
- **Numbers:** paste-test results, families, masters, kept and culled variants, pictures made, palettes, pairs, genres, planner rules, tests, site page weight, run start and end times (UTC and IST).

Update `notes/handover.md` so it's true. Commit (and push, if pushing works). Then go to the Deep queue if time remains. **Only when the 12 hours are up**, write your final answer in the task: the contents of `codex/MORNING.md`, so Kay reads it first.

---

## 8. The Deep queue (when the phases are done and time remains)

Take these in order. Each goes through the same loop and review. None is padding: each makes the library more useful to a real filmmaker. Stop adding at 12 hours.

1. **Grow the bank, family by family:** `ideas` proposes more answers for the beats the whole-bank gauntlet found thin; designers build them; each family is re-gauntleted. Toward the stretch numbers: 200 masters, 2,000 kept variants, 400 pictures.
2. **New families:** animation (style frames, character turnarounds), music video treatment, commercial director's treatment, podcast or audio drama, game narrative pitch. Each with its guide entry, masters, variants and gauntlet.
3. **One-sheet and poster formats:** A4 and US Letter portrait one-sheets, each with its own grid derived the same way; print-to-PDF editions; their own masters.
4. **Phone reading view** for a built deck (stacked, not shrunk), from the same engine.
5. **Palette from a still:** in the browser, pick a palette from the user's own film still, assigning roles by rule, contrast-checked.
6. **Slide check:** a tool that takes a built deck and reports copy fit, contrast, lone words, picture repeats, folio match and PDF size targets (small about 5 MB, email under 20 MB).
7. **More palettes and pairs,** toward 40 and 30, each earning its place by a genre or mood the set doesn't serve yet.
8. **More genres and Copy In phrasings,** toward 20 genres and 200 rules, each with its logic and reasons.
9. **Contributor kit:** `CONTRIBUTING.md`, a master authoring guide with a worked example, a check that runs on one layout file.
10. **Golden-image tests:** pixel snapshots of 40 key pages so a later change can't silently move anything.
11. **When the queue is empty:** take the 10 weakest masters by their last scores and run them through the gauntlet again, from a fresh idea where polishing has stalled, then regenerate their variants. Repeat until the 12 hours are up. There is always a weakest page.

---

## 9. What to read for context (optional, read only)

- The public sibling `bomkino/canva-type-app` (CC0): pitch.dog's open-source Canva typography app. Its engine is a good model for pure, testable code beside Canva.
- Canva's Apps SDK docs: https://www.canva.dev/docs/apps/ (if your network allows); otherwise the type definitions in `node_modules/@canva/*/index.d.ts`, which are the primary source.
- Canva's template links help page: https://www.canva.com/help/share-template-link/

---

## 10. If you remember nothing else

- Resume from `codex/STATE.md`. Update it after every task. Commit at least every 30 minutes (and push, if pushing works).
- Look at every render with your own eyes, then run the detail pass, then the critic.
- Public repo, CC0, no secrets, send nothing, keep `noindex`, never push to `main`.
- Never ask. Stuck? Five different approaches, then park it and do something else.
- Every visible thing runs the gauntlet until it clears the bar in Section 1a.
- Paste your writing, get your deck, add your pictures. Spend the night where the user feels it, and be outrageous about it.
- Work for the full 12 hours. When a phase ends, the next one starts.
