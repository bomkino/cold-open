# Placeholder picture batch

Use [prompts.json](../library/images/prompts.json) and [the eight film looks](../library/images/LOOKS.md) as the brief for a Codex app session with an image tool. All frames depict invented people, objects and places. Caption the documentary concept stills and the record mock-ups as fictional.

## Pick the queue

1. Use `sample` rows to build sample decks. Start with the covers marked in `notes`, then the first reading pages and the paired look frames. Match `film`, `layout` and `slot`. If a page repeats, match its source `block` as well. `ratio` is exact width divided by height. The sample rows cover the selected base layouts for both lengths and modes, the three reading rooms and both stills settings. There are also explicitly composed sample alternates.
2. Use `master` rows for the layout gallery. These are independent fictional examples, one per base image slot. Use the base picture only while a variant preserves its crop and text clearance.
3. Use `existing` rows to find the original JPEG and its generation prompt. A row that names a layout records a possible fitted stand-in. Sample rows name the linked JPEG in `fallbackAsset` where one is available. The manifest is the source of truth for the prompt, pixel dimensions and hash of the existing bytes. A fresh request using the same prompt creates a new image.

Print the sample cover batch by ID, exact aspect and prompt with this command.

```sh
jq -r '.prompts[] | select(.use == "sample" and .beat == "cover") | [.id, (.ratio | tostring), .prompt] | @tsv' library/images/prompts.json
```

## Generate and review

- Send a single prompt for each picture at its native ratio. Produce one fresh image with a long edge of at least 1600 pixels. Ask for one edge-to-edge frame. Keep subject, wardrobe, grade and camera height consistent across contiguous frames. The sample notes call out the details that must repeat.
- Inspect at thumbnail and full size. Check faces, hands, text artifacts, visual likenesses, shadow detail, continuity and the clarity of the film beat. Reject recognizable real people, logos, named styles and visual elements copied from an existing work. Preview any type overlay over its actual image slot. Keep faces, key action and bright details clear of type. Inspect before/after pairs and sequences side by side.
- If the first result fails, revise the prompt and generate a different picture once from scratch. Then keep the approved stand-in and record the shortfall if the replacement fails. The only processing after a generation is a plain resize and a JPEG save. If the tool cannot supply the required native ratio, use a compatible fitted stand-in in the renderer and leave the native prompt queued.

## Save and wire

- Save each approved JPEG under `library/images/<film>/<id>.jpg`, with `generic` as the film directory for master frames. Keep each JPEG under 250 KB and the library under 80 MB. Work through the cover and sample queue first when space is limited.
- Add `id`, `film`, `beat`, `file`, `width`, `height`, `sha256`, `alt`, `date`, `prompt`, `tool`, `license` (`CC0-1.0`) and `kind` (`generated, fictional`) to [the manifest](../library/images/manifest.json). Preserve the exact prompt used for those pixels. Put the default picture ID on the matching frame in the render data. Keep renderer-provided stand-in plates in slots awaiting a checked JPEG.
- Run `npm run check`. Render a contact sheet and check the covers and repeated character and look pages at presentation size. Record missing images and any type or crop issues seen in the actual render.
