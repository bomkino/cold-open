const arrow = '<span aria-hidden="true">↗</span>';
const right = '<span aria-hidden="true">→</span>';

const links = [
  ['Layouts', '/layouts/'], ['Palettes', '/palettes/'], ['Type', '/type/'], ['Learn', '/learn/'],
];

export function page({ path, title, description, body, script }) {
  const item = (label, url) => `<a href="${url}"${path === url ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#f3efe4">
  <link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/site.css">
  <title>${title === 'Cold Open' ? 'Cold Open · Film and TV pitch decks' : `${title} · Cold Open`}</title>
  ${script ? `<script type="module" src="/assets/js/site/${script}.js"></script>` : ''}
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="masthead">
    <div class="wrap mast-inner">
      <a class="wordmark" href="/" aria-label="Cold Open home"><img src="/assets/mark.svg" width="29" height="29" alt=""> Cold Open</a>
      <nav aria-label="Main navigation">
        ${links.slice(0, 3).map(([label, url]) => item(label, url)).join('')}
        <details class="nav-tools"><summary>Tools</summary><div>${item('Scrim', '/scrim/')}${item('Backgrounds', '/backgrounds/')}</div></details>
        ${item('Learn', '/learn/')}
      </nav>
      <a class="nav-action" href="/build/"${path === '/build/' ? ' aria-current="page"' : ''}>Build a deck ${right}</a>
    </div>
  </header>
  <main id="main" class="${path === '/' ? 'home' : 'inner'}">${body}</main>
  <footer class="footer">
    <div class="wrap footer-inner">
      <a class="wordmark" href="/"><img src="/assets/mark.svg" width="26" height="26" alt=""> Cold Open</a>
      <p>Free tools for film and TV pitches.</p>
      <div><a href="/about/">About</a><a href="/about/#license">CC0 1.0</a></div>
    </div>
  </footer>
</body>
</html>\n`;
}

function intro(label, title, description) {
  return `<div class="wrap page-intro">${label ? `<p class="eyebrow">${label}</p>` : ''}<h1>${title}</h1><p class="intro-copy">${description}</p></div>`;
}

export function home({ hero, sampleMarkup, otherSamples = [] }) {
  const image = hero ? `<img class="hero-photo" src="${hero.src}" alt="${hero.alt}" width="${hero.width}" height="${hero.height}" fetchpriority="high">` : '';
  return page({ path: '/', title: 'Cold Open', description: 'Turn your treatment, notes, or script into an editable film or TV pitch deck.', script: 'home', body: `
  <section class="wrap hero" aria-labelledby="title">
    <div class="hero-text">
      <p class="eyebrow"><span class="amber-dot" aria-hidden="true"></span> FILM &amp; TV PITCH DECKS</p>
      <h1 id="title">From writing<br>to <em>pitch deck.</em></h1>
      <p class="hero-summary">Paste a treatment, a script or a page of notes. Get a deck you can make your own.</p>
      <form id="start-form" class="start-form" action="/build/">
        <label for="start-copy">Paste your writing</label>
        <textarea id="start-copy" rows="3" placeholder="A logline, a treatment, or whatever you have so far…" required></textarea>
        <div class="start-actions"><button class="button button-amber" type="submit">Build my deck ${right}</button><a href="/build/?sample=the-pool-at-six">Try the sample writing ${arrow}</a></div>
      </form>
      <p class="privacy-line"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M7.5 10V7a4.5 4.5 0 1 1 9 0v3M5 10.5h14v10H5z"/></svg> Your writing stays in this browser.</p>
    </div>
    <figure class="hero-film">
      <a class="hero-still" href="/build/?sample=the-pool-at-six&amp;view=deck" aria-label="Open The Pool at Six sample deck">${image}<span class="still-title" aria-hidden="true">The Pool<br><i>at Six</i></span></a>
      <figcaption><span>THE POOL AT SIX <span class="caption-middle">/ SHORT FILM</span></span><a href="#sample">See the sample pages ${arrow}</a></figcaption>
    </figure>
  </section>
  <section id="sample" class="sample-band" aria-labelledby="sample-title">
    <div class="wrap">
      <div class="sample-heading"><div><p class="eyebrow">SAMPLE DECK</p><h2 id="sample-title">The Pool at Six</h2></div><a href="/build/?sample=the-pool-at-six&amp;view=deck" class="button button-outline">Open the full deck ${right}</a></div>
      <p class="sample-summary">On the last morning of a public pool, a cleaner has twelve minutes to give her brother the swim she owes him.</p>
      <div class="sample-grid">${sampleMarkup}</div>
      ${otherSamples.length ? `<details class="sample-list"><summary>More sample decks</summary><ul>${otherSamples.map(({ title, format, href }) => `<li><a href="${href}"><span>${title}</span><small>${format}</small>${arrow}</a></li>`).join('')}</ul></details>` : ''}
    </div>
  </section>` });
}

const select = (id, label) => `<label class="field${id === 'pair' ? ' field-pair' : ''}" for="${id}">${label}<select id="${id}" name="${id}"></select></label>`;
const fieldSet = (caption, fields) => `<fieldset><legend>${caption}</legend><div class="field-grid">${fields.join('')}</div></fieldset>`;

export function editor() {
  return page({ path: '/build/', title: 'Build a deck', description: 'Paste your writing, review which pages it goes to and download an editable deck.', script: 'editor', body: `
  ${intro('', 'Build a deck', 'Start with the writing you have. You can change where it goes before you make the deck.')}
  <div class="wrap editor">
    <div id="editor-alert" class="global-alert" role="alert" hidden></div>
    <section id="writing" class="editor-step" aria-labelledby="writing-title">
      <div class="step-heading"><div><h2 id="writing-title">Your writing</h2><p>Paste plain text, Markdown or Fountain.</p></div></div>
      <form id="writing-form" class="editor-body">
        <label for="source-copy" class="visually-hidden">Paste your writing</label><textarea id="source-copy" rows="8" placeholder="Paste your writing…" required></textarea>
        <div class="form-actions"><button class="button button-amber" id="sort-writing" type="submit" disabled>Sort my writing ${right}</button><button class="button link-button" id="load-sample" type="button" disabled>Use sample writing</button></div>
        <p class="privacy-line">Your writing and pictures stay in this browser.</p>
      </form>
    </section>
    <section id="assignments" class="editor-step" aria-labelledby="assignments-title" hidden>
      <div class="step-heading"><div><h2 id="assignments-title" tabindex="-1">Where your writing goes</h2><p>Use the menu to move a section.</p></div><p id="assignment-count" class="step-status" role="status"></p></div>
      <div class="editor-body"><ol id="blocks" class="assignments"></ol><a class="button button-dark" href="#deck-settings">Choose deck settings ${right}</a></div>
    </section>
    <section id="deck-settings" class="editor-step" aria-labelledby="settings-title" hidden>
      <div class="step-heading"><div><h2 id="settings-title">Shape the deck</h2><p>Choose who will read it and how it should look.</p></div></div>
      <form id="settings-form" class="editor-body">
        ${fieldSet('Structure', [select('deck-type', 'Deck type'), '<label class="field" id="paper-field" for="paper" hidden>Paper size<select id="paper" name="paper"></select></label>', select('genre', 'Genre'), select('length', 'Length'), select('room', 'How will you share it?'), select('stills', 'Do you have stills?'), select('cast', 'Do you have cast attached?')])}
        ${fieldSet('Appearance', [select('palette', 'Palette'), select('pair', 'Font pair'), select('size', 'Type size'), select('mode', 'Light or dark')])}
        <details class="still-palette"><summary>Use colors from a still</summary><div>
          <label class="field" for="palette-still">Still for palette<input id="palette-still" type="file" accept="image/png,image/jpeg,image/webp"></label>
          <div id="still-palette-preview" class="still-palette-preview" aria-label="Day and night samples" hidden></div>
          <button id="apply-still-palette" class="button button-outline" type="button" hidden>Use these colors</button>
          <p id="still-palette-status" class="muted" role="status"></p>
        </div></details>
        <div id="pictures-field" class="local-pictures" hidden><label for="pictures">Add stills</label><p id="picture-help">Add PNG, JPEG or WebP stills in the order you want them to appear. The preview labels any placeholder pictures.</p><input id="pictures" type="file" accept="image/png,image/jpeg,image/webp" multiple aria-describedby="picture-help"><p id="picture-status" role="status"></p></div>
        <button class="button button-amber" type="submit">Preview my deck ${right}</button>
      </form>
    </section>
    <section id="preview" class="editor-step" aria-labelledby="preview-title" hidden>
      <div class="step-heading"><div><h2 id="preview-title" tabindex="-1">Deck preview</h2><p id="preview-instructions">Choose a layout on any page, then download the deck.</p></div><p id="preview-status" class="step-status" role="status"></p></div>
      <div class="editor-body">
        <p id="draft-status" class="draft-status" role="status" hidden></p>
        <div class="output-bar"><button id="pptx" class="button button-amber" type="button">Download PowerPoint <span aria-hidden="true">↓</span></button><button id="print" class="button button-dark" type="button">Print / save PDF</button><button id="check-deck" class="button link-button" type="button" aria-controls="slide-check" disabled>Check deck</button><button id="share" class="button link-button" type="button" hidden>Get a share code</button><span id="export-status" role="status"></span></div>
        <section id="slide-check" class="slide-check" aria-label="Deck check" hidden></section>
        <p id="share-palette-note" class="muted" hidden>Choose a library palette to share these page choices. Your still palette stays in this browser.</p>
        <details id="import-guide" class="guide"><summary>Import the PowerPoint into Canva</summary><ol><li>Download the PowerPoint file above.</li><li>From your Canva home page, choose <strong>Upload</strong> and select the file.</li><li>Open the imported presentation. Check line breaks and fonts before you send it.</li></ol><p>Canva import and free-plan font availability are unverified.</p></details>
        <div id="share-panel" class="share-panel" hidden><label class="field" for="share-code">Share code<input id="share-code" type="text" spellcheck="false" autocomplete="off"></label><button type="button" class="button button-dark" id="apply-code">Apply code</button><p>This code shares layouts and styling. Paste the original writing and add the pictures before applying it.</p><p id="share-status" role="status"></p></div>
        <div class="preview-view" role="group" aria-label="Deck view"><button id="layout-view" type="button" aria-controls="pages" aria-pressed="true">Layouts</button><button id="reading-view" type="button" aria-controls="reading-pages" aria-pressed="false">Read deck</button></div>
        <ol id="pages" class="deck-pages" aria-label="Deck pages"></ol>
        <ol id="reading-pages" class="deck-reading" aria-label="Deck reading view" role="list" hidden></ol>
      </div>
    </section>
    <noscript><p>Enable JavaScript to build a deck in your browser.</p></noscript>
  </div><div id="print-deck" aria-hidden="true"></div><style id="deck-fonts"></style>` });
}

export function catalog(kind) {
  const info = {
    layouts: ['Layouts', 'LAYOUT LIBRARY', 'Find a page for the next beat in your deck. Each layout comes with a word budget and notes on when to use it.'],
    palettes: ['Palettes', 'COLOR LIBRARY', 'See each palette on the same page in day and night. Choose the one that feels at home in your film.'],
    type: ['Type', 'TYPE LIBRARY', 'See what each pair does at title and reading sizes on a sample deck page.'],
  }[kind];
  return page({ path: `/${kind}/`, title: info[0], description: info[2], script: 'catalog', body: `${intro(info[1], info[0], info[2])}
  <section class="wrap catalog" data-catalog="${kind}" aria-label="${info[0]} library">
    ${kind === 'layouts' ? `<div class="catalog-filters">${select('family-filter', 'Family')}${select('deck-filter', 'Deck type')}<p id="catalog-count" role="status"></p></div>` : '<p id="catalog-count" class="visually-hidden" role="status"></p>'}
    <div id="catalog-list" class="catalog-grid"></div><style id="deck-fonts"></style><noscript><p>Enable JavaScript to browse the library.</p></noscript>
  </section>` });
}

export function tool(kind) {
  const scrim = kind === 'scrim';
  const title = scrim ? 'Scrim' : 'Backgrounds';
  const description = scrim ? 'Give text room over a still. Choose where the picture gets darker or lighter.' : 'Make a background from your deck’s palette. Save the page link to recreate it later.';
  return page({ path: `/${kind}/`, title, description, script: 'image-tools', body: `${intro('PICTURE TOOLS', title, description)}
  <section class="wrap image-tool" data-tool="${kind}" aria-label="${title} maker">
    <div id="tool-output" class="tool-output"><canvas id="tool-canvas" width="960" height="540" role="img" aria-label="${title} preview"></canvas></div>
    <form id="tool-form" class="tool-controls">
      ${scrim ? `<label class="field" for="image">Picture<input id="image" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="drop-help"></label><p id="drop-help" class="muted">Choose a file or drop it on the preview.</p>${select('style', 'Fade shape')}<label class="field" for="tint">Color<input id="tint" type="color" value="#16211e"></label><label class="field" for="strength"><span class="range-heading"><span id="strength-label">Strength</span><span id="strength-value" aria-hidden="true">70%</span></span><input id="strength" type="range" min="0" max="100" value="70" aria-labelledby="strength-label"></label><label class="check-field"><input id="grain" type="checkbox" checked> Fine grain</label>` : `${select('palette', 'Palette')}${select('mode', 'Light or dark')}${select('style', 'Look')}<label class="field" for="seed">Seed<input id="seed" type="number" min="0" max="4294967295" value="62" required></label>`}
      <div class="tool-actions"><button type="button" id="save-image" class="button button-amber">Download ${scrim ? 'picture' : 'background'} ↓</button>${scrim ? '<button type="button" id="save-overlay" class="button button-dark">Download overlay ↓</button>' : ''}</div>
      <p id="tool-status" class="muted" role="status"></p>
    </form>
  </section>` });
}

const lessons = [
  ['Open on a decision', '<p><strong>Cover.</strong> Use the title and, if you need it, a short line of context. Give a still enough space for the viewer to understand what they are looking at.</p><p><strong>Logline.</strong> In 20–35 words, name the person making a choice, what they want and what could stop them. Keep the ending for the synopsis.</p>'],
  ['Tell the whole story', '<p><strong>Synopsis.</strong> Give the setup, the turn and the ending. A few sentences can be enough for a short film.</p><p><strong>Story pages.</strong> Show the choice, its cost and what happens next.</p><p><strong>Characters.</strong> Show what each person wants from someone else. Use a detail you could put on screen.</p>'],
  ['Give the film a point of view', '<p><strong>Filmmaker’s note.</strong> Use one observation to explain a choice about the story, camera or performance.</p><p><strong>World, tone and sound.</strong> Give each page one thing a reader can picture or hear. Name what changes when that detail enters the film.</p><p><strong>References.</strong> Say what each work helps you decide about your own film.</p>'],
  ['Adapt the deck to the format', '<p><strong>Series.</strong> Explain what keeps generating episodes in 35–70 words. Give the pilot its own turn and consequence. Keep later episode summaries to about 35 words each.</p><p><strong>Documentary.</strong> Say who has given access, which scenes you can film and what you’ll do when consent changes. Make clear what access still needs to be secured.</p><p><strong>Animation.</strong> Show a style frame and a second image where the character moves. Use the caption to explain what changes in timing, line or color.</p>'],
  ['Make the pictures work together', '<p>Keep skin tones, shadows and highlights consistent from still to still. Put titles in open space and keep type away from faces.</p><p>Use a wide frame for place and a tighter frame for a decision. Pair them when the second view changes what the reader understands.</p>'],
  ['Make a scrim by hand in Canva', '<p>Add a transparent-to-solid gradient over the image, turn its dark side toward the text and choose a color from the picture’s shadows. Try 60–75% opacity at the dark edge. Keep the subject clear.</p><p>For an overlay with a softer fade, make one in <a href="/scrim/">Scrim</a>, download the transparent PNG and place it between the image and the text.</p>'],
  ['Make the next step clear', '<p><strong>Facts and team.</strong> Set out the format, runtime and current stage. Give each key person a role and one relevant credit. Label casting references and name the people who have agreed to take part.</p><p><strong>Ask and contact.</strong> Use 20–45 words to say what you need and what it would let you do next. Leave one working way to reach you.</p><p><strong>Festival or grant.</strong> State the premiere status and what the submitted version includes. For a grant, name the specific work it would fund and what you could deliver.</p>'],
  ['Make a one-sheet for paper', '<p>Choose One-sheet and select A4 or US Letter in the builder. Put the title and premise first, then add the facts that matter, one request and a way to reply. Choose the evidence print if a still helps the reader understand the film.</p><p>Extra writing carries onto continuation sheets at the same size. Open Print / save PDF and choose Save as PDF using the original scale.</p>'],
  ['Check the deck before you send it', '<p>Read it once at thumbnail size to see the rhythm. Read it again at laptop size to check the words. Open the exported file on the device or in the app the recipient will use.</p><p>Check the project details against the script and grant form. Use the <a href="/layouts/">layout library</a> for a word budget and example for a specific page.</p>'],
];

export function learn() {
  return page({ path: '/learn/', title: 'Learn', description: 'Practical notes on writing, designing and checking a film pitch deck.', body: `${intro('FIELD NOTES', 'Make a film deck', 'Short guides for getting the story, the pictures and the ask onto the page.')}
  <div class="wrap reading-list">${lessons.map(([title, contents], i) => `<section aria-labelledby="lesson-${i}"><h2 id="lesson-${i}">${title}</h2><div>${contents}</div></section>`).join('')}</div>` });
}

export function about(fontCredits, imageCredits) {
  return page({ path: '/about/', title: 'About', description: 'Cold Open is an open library and deck builder for film and TV.', body: `${intro('COLD OPEN', 'About the project', 'Cold Open is a free pitch-deck builder for film and TV, made by pitch.dog.')}
  <div class="wrap reading-list">
    <section id="license"><h2>License</h2><div><p>Cold Open’s original layouts, tools and sample material are dedicated to the public domain under CC0 1.0. You can use, adapt and share them.</p><p><a href="/licenses/CC0.txt">Read the CC0 1.0 dedication ${arrow}</a></p></div></section>
    <section><h2>Contribute a layout</h2><div><p>Start with a layout JSON file and validate it against the <a href="/data/layout.schema.json">layout schema</a>. Include why the composition works for the beat, when to use it, when to avoid it, and a word budget and example for every writing slot.</p><p><a href="/data/example-layout.json">Read an example layout ${arrow}</a></p></div></section>
    <section><h2>Font credits</h2><div><p>The font files come with their own SIL Open Font License 1.1.</p><ul>${fontCredits.map(({ name, url }) => `<li><a href="${url}">${name} license</a></li>`).join('')}</ul></div></section>
    <section><h2>Picture credits</h2><div>${imageCredits}</div></section>
  </div>` });
}
