# Cold Open overnight run: state

*Codex's progress file. Read it first on every start, resume, restart or compaction (`CODEX_BRIEF.md`, Section 0). Update it after every task and commit it with the work. Tick a task only with one line of evidence. Times in UTC, from `date -u`.*

**Resume line (for Kay, if the task stopped early: reply in the same Codex task):**

```
continue: read CODEX_BRIEF.md and codex/STATE.md and carry on from the next unchecked task until 12 hours from RUN_START. Never ask, never stop early.
```

## Run

- RUN_START: (not started)
- Polish starts by: (RUN_START + 10h); QA by + 11h15m; report by + 11h40m
- Run ends: (RUN_START + 12h)
- Push target (only if pushing works): `codex/overnight-1`; never `main`
- Push works: (Phase 0)
- Subagents: (Phase 0: which route works, which model answered)
- Machine: (Phase 0)
- Network: (Phase 0: which hosts answer)

## Sessions

| Started (UTC) | Model and effort | Resumed at task | Note |
|---|---|---|---|

## Now

- (the one task in progress)

## Phases

- [ ] **0. Set up and look around** (Sol xhigh)
  - [ ] 0.1 Read and record RUN_START
  - [ ] 0.2 Setup report and machine
  - [ ] 0.3 Toolchain and scripts
  - [ ] 0.4 Browser proven
  - [ ] 0.5 Internet tested
  - [ ] 0.6 Git and push tested
  - [ ] 0.7 Subagents tested (which route works, which model answered)
- [ ] **1. Hunt references** (Sol xhigh)
  - [ ] film-decks (15) · [ ] title-design (12) · [ ] editorial-grids (8) · [ ] template-products (10) · [ ] open-tech (10) · [ ] color-and-gradients (10) · [ ] type-pairs (15) · [ ] placeholder-stills (10) · [ ] canva-apps (6)
  - [ ] links checked · [ ] SYNTHESIS.md
- [ ] **2. Foundations** (Sol xhigh)
  - [ ] 2.1 canvas · [ ] 2.2 grid · [ ] 2.3 type roles and scales · [ ] 2.4 color roles · [ ] 2.5 schemas · [ ] 2.6 decision records · [ ] 2.7 starter palettes and pairs · [ ] 2.8 schema critique answered
- [ ] **3. Sample projects** (Sol xhigh)
  - [ ] short · [ ] feature · [ ] series · [ ] documentary · [ ] limited series · [ ] animated · [ ] lean and expansive story pages
- [ ] **4. Tooling** (Sol xhigh)
  - [ ] 4.1 engine · [ ] 4.1b own text measurer · [ ] 4.2 HTML renderer · [ ] 4.3 preview fonts · [ ] 4.4 fit · [ ] 4.5 checks (schema, grid, min type, contrast, fit, lone words, privacy, license, determinism) · [ ] 4.6 contact sheet · [ ] failing fixtures
- [ ] **5. The layout bank** (Sol xhigh + designers)
  - [ ] 5.1 families and LAYOUT_GUIDE v1
  - [ ] 5.2 masters: covers _/20 · openers _/10 · story _/16 · people _/16 · world _/16 · sound _/4 · facts _/14 · documentary _/8 · festival _/8 · spares _/8 · wildcards _/10 (total _/120)
  - [ ] 5.3 variant generator · sameness hash · quality score · cull log · kept _/600
  - [ ] family gauntlets cleared (rounds per family: ...)
  - [ ] 5.4 whole-bank gauntlet · [ ] LAYOUT_GUIDE final
- [ ] **6. Palettes, pairs, sizes** (Sol xhigh)
  - [ ] 24 palettes · [ ] 20 pairs · [ ] fonts-to-verify.md · [ ] S/M/L tuned · [ ] specimen and palette sheets
- [ ] **7. Planner, recipes, share code** (Sol xhigh)
  - [ ] recipes (7 + one-sheet) · [ ] genre logic (_/12) · [ ] planner rules (_/60) · [ ] share code + round-trip tests
- [ ] **8. Scrim and backgrounds** (Sol xhigh)
  - [ ] Scrim engine · [ ] overlay pack · [ ] background maker (12 looks) · [ ] stand-in stills + manifest
- [ ] **9. PPTX writer** (Sol xhigh)
  - [ ] writer + zip · [ ] text, frames, shapes, notes · [ ] verification · [ ] docs/pptx.md
- [ ] **10. Canva adapter, code only** (Sol xhigh)
  - [ ] SDK types · [ ] payloads · [ ] Canva limits respected · [ ] typecheck + fixtures + docs
- [ ] **11. Site** (Sol xhigh)
  - [ ] home · [ ] picker · [ ] layouts · [ ] palettes and type · [ ] Scrim · [ ] backgrounds · [ ] learn · [ ] about and license · [ ] 4 widths reviewed · [ ] linkcheck
- [ ] **12. Polish** (Astra xhigh)
  - [ ] weakest 15 layouts · [ ] type · [ ] palettes and plates · [ ] copy · [ ] site · [ ] master contact sheet
- [ ] **13. QA and audit** (Astra xhigh)
  - [ ] clean clone · [ ] full matrix · [ ] privacy and license · [ ] accessibility · [ ] blind audit answered
- [ ] **14. Morning report** (Astra xhigh)
  - [ ] codex/MORNING.md · [ ] handover · [ ] PR description
- [ ] **Deep queue** (Section 8): next item = 1

## Tracks running

*Which subagent is building what, the folders it owns, when it started.*

## Evidence log

*One line per ticked task: time, task, evidence (path, test count, commit).*

## Blocked

*What, what you tried, what would unblock it.*

## Left over

*Work cut short by the time rules, to pick up later.*

## Decisions to show Kay

*The big calls only; the full list is in `notes/decisions.md`.*
