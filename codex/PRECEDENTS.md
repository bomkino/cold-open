# Precedents: what pitch.dog has learned making film and TV decks

*Distilled for this run from the studio's own deck and website notes. These are precedents tied to past projects, offered as ideas, never rules: weigh them, and let your taste lead. Where one helps you decide something, say so in the decision record.*

## Structure and copy

- **A film deck's usual pages:** cover, creator's note, logline, summary with a facts row, story, one page per main character, relationships, dream cast, world, themes, tone, sound, why now, comps, the ask, team bios. A series adds its engine (what makes episode 30 possible) and future seasons. A contents page and a mood board are optional.
- **Word budgets:** about 100 words a page reads as expansive, about 65 as lean. On one past deck, story pages asked to hold 190 to 260 words overflowed on 19 of 28 pages. Every layout should ship with its limit.
- **Define each format as page jobs,** each with boxes and a word budget. Fit the real copy in the real fonts before freezing anything, and again after any change of scale.
- **Leave a line of slack** in frozen boxes, or flag zero slack loudly.
- **Keep copy apart from geometry:** one format-neutral copy file with a stable id per block; one layout map with every box's x, y, width, height, job and word target.
- **Fix crowding with words, layout or a split, never smaller type.** Make "keep every word" something the builder checks.
- **Teaching placeholders work** when they say what goes here, how many words, and give an example, with an honest caveat where it matters ("Casting references only").

## Canvas and grid

- **Lay slides out in px at the canvas size** and scale the whole stage by one transform for previews.
- **One config block** that every number derives from (canvas, margins, columns, gutters, fine step). Stop the build on a fractional column.
- **Choose a fine-grid step that divides the column pitch too.** Give the grid rows from the start, and derive rows and boxes together.
- **Place both x and y on the grid,** and break it on purpose, never by accident.
- **A text-heavy page may need wider margins** and a fixed text bottom than the grid gives.
- **Folios equal the PDF page number,** from an auto-width number, and still work past 99.
- **A portrait format gets its own grid,** derived from its page size, not squeezed from the landscape one.

## Type

- **Show a type specimen on the real words first,** before any fan-out of work.
- **One job per face.** At most one decorative line a page.
- **Fixed top and bottom text lines** across a deck make it feel built rather than assembled.
- **Body text never under 24 px at 1920 wide:** decks are projected, and read on phones.
- **Audition faces on the project's own words,** and write down why one won.

## Pictures

- **Use stand-in stills and real type from the first layout,** even in a layout test. Grey boxes make every layout look like PowerPoint.
- **Never cover faces** with type or graphics. Make room through composition, not by covering.
- **A soft scrim under text on pictures,** eased, never a flat translucent box.
- **One grade per deck.** Use each image once per deck, near-duplicates included.
- **Test the real copy on each crop.**
- **Log every image's source and licence.** A reference you looked at is not an asset you may use.

## Colour and backgrounds

- **Give the palette a job from the story,** and decide on purpose which colour means what.
- **A visible texture or none.** One grain per deck.
- **Never three same-colour pages in a row.**
- **Hand-made gradients look flat** because the fade is linear, colours blend in RGB through a muddy middle, and dark fades band without dither or grain. Eased stops, OKLab and dither fix all three.

## Look and taste

- **Write down what the story evokes,** in feelings and verbs, before the first layout, and have each page name its line.
- **Find one idea in how the subject works,** and ask whether the page can act it out. One gesture a page reads better than many.
- **Make each direction a different answer to the idea,** and judge it as a rendered thumbnail.
- **Look at every page as a picture after every change.** Look at the whole batch for shared defaults, not only each page.
- **Score each page for taste before any proof check:** a scored critique at full size and as a thumbnail (about 500 px wide).
- **A deck that passes every check can still be rejected.** Checks prove the words arrived; only eyes prove it's good.

## Checks before anything leaves

- **Contrast on small text** to AA.
- **A thumbnail test** at about 500 px wide.
- **Folios match PDF pages.**
- **PDF size targets:** a small edition about 5 MB, an email edition under 20 MB. Inspect each PDF's page size, fonts and image resolution.
- **Links survive export.**
- **Sweep for leftovers:** working-version tags, job codes, editor's notes, process words, account handles in file names and metadata.
- **A fresh, read-only reviewer** with no stake in the work, before anything is shown.

## Websites

- **Measure the machine before planning renders.** Batch checks into one browser run.
- **Cache-version assets** so phones don't show stale files after a deploy.
- **Clip horizontal overflow** and test real phone widths (390 px), not only a desktop resized.
- **Respect reduced motion.** Motion has a job or it goes.
- **Keep `noindex` on** until the studio says go.

## Working with the studio

- **Lead with the result.** Plain, compact, honest about what's not verified.
- **Say "done", "pushed" or "live" only once it's true.**
- **Keep approved work exactly as approved.**
