# Contributing to Cold Open

Cold Open makes free, editable pitch decks. A good contribution helps a filmmaker say something specific, gives the reader a reason to turn the page, or makes the same source render more reliably.

Use Node.js 22 or later and run `npm ci` from the repository root. The public repo uses CC0 1.0. Work with original or cleared material, record its source and license, and keep client work, private links, and credentials out of files and commit messages. [Project rules](AGENTS.md) · [License](LICENSE)

## Layouts

Start by reading the beat in the source and choosing what the page needs to do. Give it one master, a useful writing example, and a reason for each alternate arrangement. The authoring guide walks through an existing documentary page and shows where its sample text and picture come from. [Author a master](docs/AUTHOR_A_MASTER.md) · [Find a layout by beat](docs/LAYOUT_GUIDE.md)

From the repository root, substitute the path to your file in this command. A draft outside the bank works too.

```sh
node tools/check-layout.mjs library/layouts/documentary/access-at-the-threshold.json
```

For native PNG proofs, run `npx playwright install chromium` once and add `--proof`. Read the proof at full size and compare it with the pages before and after it. For a picture-led page, check what the crop keeps visible and what the image actually supports.

## Before opening a pull request

Run `npm run check`. For a change to the site or deck export, open the affected page or file and try the changed behavior. For a layout change, share the beat, the sample used, and a proof showing the page at its intended size. Keep any known follow-up visible in the pull request. [Project verification](AGENTS.md#verify)

Run `npm run verify:goldens` when a change affects gallery rendering. Review each changed PNG before updating its approved image. [Golden snapshot catalogue](codex/reviews/goldens/README.md)
