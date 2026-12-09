import { resolve } from '../engine/index.js';
import { fontStyles, renderSlide } from '../render-html/index.js';
export function byId(id) {
    return document.getElementById(id);
}
export function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className)
        element.className = className;
    if (text !== undefined)
        element.textContent = text;
    return element;
}
export const humanize = (value) => value ? value[0].toUpperCase() + value.slice(1).replaceAll('-', ' ') : value;
export function selectOptions(select, options, value) {
    select.replaceChildren(...options.map((option) => new Option(option.name, option.id)));
    if (value && options.some((option) => option.id === value))
        select.value = value;
}
export async function readData(file) {
    const result = await fetch(`/data/${file}.json`);
    if (!result.ok)
        throw new Error('Could not load the Cold Open library. Reload this page to try again.');
    return result.json();
}
export const getCatalog = () => readData('catalog');
export const getLayouts = () => readData('layouts');
export const fontUrl = (path) => `/${path.replace(/^\//, '')}`;
export function setFonts(slides) {
    byId('deck-fonts').textContent = fontStyles(slides, { fontUrl });
}
export function slideFrame(slide, lazy = false) {
    const frame = make('div', 'slide-frame');
    frame.style.setProperty('--slide-width', `${slide.width}px`);
    frame.style.aspectRatio = `${slide.width}/${slide.height}`;
    frame.innerHTML = renderSlide(slide, { teaching: true });
    if (lazy)
        for (const image of frame.querySelectorAll('img'))
            image.loading = 'lazy';
    return frame;
}
export function sampleAssets(catalog, id = 'the-pool-at-six') {
    return catalog.images[id]?.length ? catalog.images[id] : catalog.plates[id] ?? [];
}
export function availablePlates(catalog, id) {
    const preferred = catalog.plates[id] ?? [];
    return [...preferred, ...Object.entries(catalog.plates).flatMap(([film, pictures]) => film === id ? [] : pictures)];
}
export function pictureAssignments(layout, pictures, preferred, matchBeat = false) {
    const available = [...new Map(pictures.map((picture) => [picture.src, picture])).values()];
    const frames = layout.layers.filter((layer) => layer.type === 'image');
    const assigned = {};
    for (const [index, frame] of frames.entries()) {
        const requested = index === 0 && preferred ? available.findIndex(({ src }) => src === preferred) : -1;
        const role = /character|portrait|close-face/.test(frame.id) ? 'character' : /style-frame|motion/.test(frame.id) ? 'style-frame' : layout.beat;
        const suitable = matchBeat ? available.findIndex(({ beat }) => beat === role) : -1;
        const availableIndex = requested >= 0 ? requested : Math.max(0, suitable);
        const [picture] = available.splice(availableIndex, 1);
        if (picture)
            assigned[frame.id] = picture;
    }
    return assigned;
}
export function demoSlide(catalog, layout, index = 0, palette, pair, requestedMode = 'night', sampleId = 'the-pool-at-six', size = 'M') {
    const mode = layout.modes.includes(requestedMode) ? requestedMode : layout.modes[0];
    const sample = catalog.samples.find((project) => project.id === sampleId);
    const assets = catalog.images[sampleId] ?? [];
    const copy = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text').map((layer) => {
        const beat = layer.beat === 'title' ? 'cover' : layer.beat;
        const value = sample?.blocks.find((block) => block.beat === beat && block.words <= layer.teaching.maxWords);
        return [layer.id, layer.teaching.maxWords ? value?.text ?? layer.teaching.example : layer.teaching.placeholder];
    }));
    const start = index % Math.max(assets.length, 1);
    const pictures = pictureAssignments(layout, [...assets.slice(start), ...assets.slice(0, start), ...availablePlates(catalog, sampleId)], undefined, true);
    return resolve({ layout, palette: palette ?? catalog.palettes.find(({ id }) => id === 'pool-light') ?? catalog.palettes[0],
        fontPair: pair ?? catalog.pairs.find(({ id }) => id === 'instrument-dm') ?? catalog.pairs[0],
        scale: catalog.scales.find(({ id }) => id === size) ?? catalog.scales[0], mode, canvas: catalog.canvas,
        grid: catalog.grid, typeRoles: catalog.typeRoles, copy, pictures });
}
export function download(bytes, filename, mime) {
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: mime }), filename);
}
export function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = make('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export const colorRoles = ['paper', 'ink', 'ink-muted', 'accent', 'accent-ink', 'picture-scrim', 'ink-on-picture', 'rule'];
