# Cold Open

Paste your writing. Get your deck. Add your pictures.

Cold Open is a free, open-source pitch deck builder for filmmakers. Bring a logline, treatment, script excerpt, or notes. Check which pages the writing went to, pick a deck and a look, then download an editable PowerPoint or print to PDF. The browser keeps the writing and pictures on your device.

Start with the built site in `public/` or run the project locally. The PowerPoint file is designed for Canva’s PowerPoint import. The Canva app adapter has only been tested as local code. [PowerPoint notes](docs/pptx.md) · [Canva adapter](docs/canva-adapter.md)

## Build locally

```sh
npm ci
npm run check
npm run site
python3 -m http.server 4173 --directory public
```

Any local static file server can serve `public/`. The built site uses route directories and local fonts. To regenerate the assets, use `npm run assets` with the toolchain in [setup](codex/setup.sh). With Chromium installed, `npm run contacts` renders the current master bank for review.

## The library

Layouts, palettes, fonts, type scales and templates for different decks live in `library/`. Layout JSON links geometry to editable copy and pictures. The HTML, PowerPoint and Canva renderers share that structure. [Layout guide](docs/LAYOUT_GUIDE.md) · [Writing in](docs/WRITING_IN.md) · [References](references/README.md) · [Contributing](CONTRIBUTING.md)

Cold Open’s original code, layouts and images are dedicated to the public domain under CC0 1.0. The bundled fonts come from pinned SIL Open Font License releases. Each font folder includes its license and the sources are recorded in a manifest. [CC0 1.0](LICENSE) · [Font manifest](fonts/MANIFEST.json)
