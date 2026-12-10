import { toHex } from '../color/index.js';
import { layoutExampleCopy } from '../engine/layout-example.js';
import { byId, colorRoles, demoSlide, gallerySlide, getCatalog, getLayouts, humanize, make, readData, selectOptions, setFonts, slideFrame } from './shared.js';
import { inspectPageButton } from './slide-inspector.js';
const root = document.querySelector('[data-catalog]');
const list = byId('catalog-list');
const count = byId('catalog-count');
function card(title, visual, purpose) {
    const article = make('article', 'catalog-card');
    article.append(visual, make('h2', undefined, title), make('p', undefined, purpose));
    return article;
}
function slotNotes(layout) {
    const details = make('details');
    details.append(make('summary', undefined, 'Word limits and notes'), make('p', undefined, layout.rationale.use_when), make('p', undefined, layout.rationale.avoid_when));
    const slots = layout.layers.filter((layer) => layer.type === 'text' && layer.teaching.maxWords > 0);
    if (slots.length) {
        const notes = make('ul');
        for (const slot of slots) {
            const { minWords, maxWords, placeholder, example, caveat } = slot.teaching;
            const item = make('li');
            const budget = maxWords === minWords ? `${maxWords} ${maxWords === 1 ? 'word' : 'words'}` : `${minWords}–${maxWords} words`;
            const exampleText = /^[“"]/u.test(example) ? example : `“${example}”`;
            item.append(make('strong', undefined, `${placeholder} · ${budget}. `), `For example, ${exampleText} ${caveat}`);
            notes.append(item);
        }
        details.append(notes);
    }
    for (const layer of layout.layers)
        if (layer.type === 'image')
            details.append(make('p', undefined, layer.artDirection));
    return details;
}
const familySamples = {
    animation: ['juniper-and-the-weather-wardrobe'],
    documentary: ['the-tide-has-a-timetable'],
    series: ['night-shift-at-the-spare-sky', 'carbon-season', 'the-window-for-exceptions'],
    people: ['the-second-first-course', 'carbon-season', 'the-window-for-exceptions', 'a-voice-below-the-toll'],
    sound: ['a-voice-below-the-toll', 'the-tide-has-a-timetable', 'the-second-first-course'],
    'world-look': ['juniper-and-the-weather-wardrobe', 'a-voice-below-the-toll', 'the-window-for-exceptions', 'carbon-season', 'the-pool-at-six'],
    proof: ['a-voice-below-the-toll', 'the-tide-has-a-timetable', 'night-shift-at-the-spare-sky'],
};
function exampleProject(catalog, layout, index, filter) {
    const configured = (familySamples[layout.family] ?? []).flatMap((id) => catalog.samples.filter((sample) => sample.id === id));
    const byFormat = catalog.samples.filter(({ deckType }) => filter === 'all' ? layout.deckTypes.includes(deckType) : deckType === filter);
    const matching = configured.filter(({ deckType }) => deckType === filter);
    const choices = matching.length ? matching : configured.length ? configured : byFormat.length ? byFormat : catalog.samples;
    return choices[index % choices.length];
}
function sourceLabel(slide, title, illustrative) {
    const photos = slide.boxes.filter((box) => box.type === 'image' && box.asset);
    const abstract = photos.filter((box) => box.type === 'image' && box.asset?.src.startsWith('/assets/plates/')).length;
    const copy = illustrative ? ' · Illustrative copy' : '';
    if (!photos.length)
        return illustrative ? `${title}${copy}` : '';
    if (abstract === photos.length)
        return `${title} · Abstract placeholder images${copy}`;
    return `${title} · Fictional ${photos.length - abstract === 1 ? 'still' : 'stills'}${abstract ? ' and abstract placeholder images' : ''}${copy}`;
}
const galleryOpening = [
    'cover-the-cold-open',
    'creator-first-underwater',
    'story-choice-transfer',
    'world-how-the-room-works',
    'cover-change-of-material',
    'witness-voice-in-frame',
    'voice-hear-how-it-works',
    'wild-unsent-reply',
];
function layoutCatalog(catalog, layouts, galleryLines) {
    const family = byId('family-filter');
    const deck = byId('deck-filter');
    const rank = new Map(galleryOpening.map((id, index) => [id, index]));
    const opening = layouts.toSorted((a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size));
    selectOptions(family, [{ id: 'all', name: 'All families' }, ...Array.from(new Set(layouts.map(({ family }) => family))).sort().map((id) => ({ id, name: humanize(id) }))]);
    selectOptions(deck, [{ id: 'all', name: 'All deck types' }, ...catalog.recipes]);
    const show = () => {
        const slides = [];
        const filtered = family.value === 'all' && deck.value === 'all' ? opening :
            layouts.filter((layout) => (family.value === 'all' || layout.family === family.value) &&
                (deck.value === 'all' || layout.deckTypes.some((id) => id === deck.value)));
        list.replaceChildren(...filtered.map((layout, index) => {
            const example = catalog.layoutExamples[layout.id];
            const featured = catalog.samples.find(({ id }) => id === example?.sample) ?? exampleProject(catalog, layout, index, deck.value);
            const { illustrative } = layoutExampleCopy(layout, featured, example);
            const slide = gallerySlide(catalog, layout, featured, index, example);
            const lines = galleryLines[layout.id];
            if (lines)
                for (const box of slide.boxes) {
                    if (box.type === 'text' && lines[box.id])
                        box.lines = lines[box.id];
                }
            slides.push(slide);
            const article = card(layout.name, slideFrame(slide, true), layout.purpose);
            const caption = sourceLabel(slide, featured.title, illustrative);
            if (caption)
                article.append(make('p', 'catalog-source', caption));
            article.append(inspectPageButton(slide, layout.name), slotNotes(layout));
            return article;
        }));
        setFonts(slides);
        count.textContent = `${filtered.length} ${filtered.length === 1 ? 'layout' : 'layouts'}`;
    };
    family.addEventListener('change', show);
    deck.addEventListener('change', show);
    show();
}
function styleCatalog(catalog, layouts) {
    const slides = [];
    const type = root.dataset.catalog === 'type';
    const sample = type ? 'one-sheet-letter' : 'cover-room-and-threshold';
    const layout = layouts.find(({ id }) => id === sample) ?? layouts[0];
    if (type) {
        list.replaceChildren(...catalog.pairs.map((pair) => {
            const slide = demoSlide(catalog, layout, 0, undefined, pair, 'day', 'the-pool-at-six', 'L');
            slides.push(slide);
            const article = card(pair.name, slideFrame(slide, true), pair.purpose);
            article.classList.add('type-card');
            const specimen = make('p', 'type-reading-sample', 'Short drama  /  12 minutes  /  Revised script');
            specimen.style.fontFamily = `"${pair.faces.body.google}", sans-serif`;
            specimen.style.fontWeight = String(pair.faces.body.weight);
            article.append(specimen);
            return article;
        }));
        count.textContent = `${catalog.pairs.length} font pairs`;
    }
    else {
        list.replaceChildren(...catalog.palettes.map((palette) => {
            const frames = make('div', 'palette-frames');
            for (const mode of ['day', 'night']) {
                const slide = demoSlide(catalog, layout, 0, palette, undefined, mode);
                slides.push(slide);
                const modeFigure = make('figure');
                modeFigure.append(slideFrame(slide, true), make('figcaption', undefined, humanize(mode)));
                frames.append(modeFigure);
            }
            const article = card(palette.name, frames, palette.purpose);
            const swatches = make('div', 'swatches');
            swatches.setAttribute('aria-hidden', 'true');
            for (const role of colorRoles) {
                const chip = make('span');
                chip.style.background = toHex(palette.colors.day[role]);
                chip.title = `${humanize(role)} ${toHex(palette.colors.day[role])}`;
                swatches.append(chip);
            }
            article.append(swatches);
            return article;
        }));
        count.textContent = `${catalog.palettes.length} palettes`;
    }
    setFonts(slides);
}
const galleryLines = root.dataset.catalog === 'layouts' ? readData('layout-lines') : undefined;
void Promise.all([getCatalog(), getLayouts(), galleryLines]).then(([catalog, layouts, lines]) => {
    if (lines)
        layoutCatalog(catalog, layouts, lines);
    else
        styleCatalog(catalog, layouts);
}).catch((error) => {
    count.className = 'global-alert';
    count.textContent = error instanceof Error ? error.message : 'Could not show the library.';
});
