import { backdropLooks, drawBackdrop, exportBackdropPng } from '../backdrop/index.js';
import { toHex } from '../color/index.js';
import { exportScrimPng, renderScrim, scrimStyles } from '../scrim/index.js';
import { byId, download, getCatalog, humanize, make, sampleAssets, selectOptions } from './shared.js';
const form = byId('tool-form');
const canvas = byId('tool-canvas');
const notice = byId('tool-status');
const isScrim = form.closest('[data-tool]')?.dataset.tool === 'scrim';
const value = (id) => byId(id).value;
const button = byId('save-image');
let source;
let previewSource;
let pictureRequest = 0;
let library;
let raf = 0;
const modeChoices = [{ id: 'night', name: 'Night' }, { id: 'day', name: 'Day' }];
function measure(image, maximum) {
    const scale = Math.min(1, maximum / Math.max(image.naturalWidth, image.naturalHeight));
    return { width: Math.max(1, Math.round(image.naturalWidth * scale)), height: Math.max(1, Math.round(image.naturalHeight * scale)) };
}
function rasterize(image, maximum) {
    const output = make('canvas');
    const { width, height } = measure(image, maximum);
    output.width = width;
    output.height = height;
    const ctx = output.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height);
}
async function setPicture(path, objectUrl = false) {
    const request = ++pictureRequest;
    try {
        const image = new Image();
        image.src = path;
        await image.decode();
        if (request !== pictureRequest)
            return;
        source = image;
        previewSource = rasterize(image, 960);
        queuePreview();
    }
    finally {
        if (objectUrl)
            URL.revokeObjectURL(path);
    }
}
function scrimOptions(width, height) {
    return { width, height, style: value('style'), color: value('tint'),
        strength: Number(value('strength')) / 100, grain: byId('grain').checked ? 0.28 : 0, seed: 19 };
}
function backdropOptions(width, height) {
    const palette = library.palettes.find(({ id }) => id === value('palette')) ?? library.palettes[0];
    const mode = value('mode');
    const stops = palette.colors[mode];
    const colors = mode === 'night'
        ? [toHex(stops['picture-scrim']), toHex(stops.paper), toHex(stops.accent)]
        : [toHex(stops.ink), toHex(stops.paper), toHex(stops['accent-ink'])];
    return { width, height, look: value('style'), colors, seed: Number(value('seed')) };
}
function paint() {
    if (!isScrim) {
        if (!byId('seed').validity.valid)
            return;
        const options = backdropOptions(960, 540);
        drawBackdrop(canvas, options);
        const url = new URL(window.location.href);
        url.search = new URLSearchParams({ seed: value('seed'), look: value('style'), palette: value('palette'), mode: value('mode') }).toString();
        history.replaceState(null, '', url);
        return;
    }
    byId('strength-value').textContent = `${value('strength')}%`;
    const width = previewSource?.width ?? 960;
    const height = previewSource?.height ?? 540;
    const output = renderScrim(scrimOptions(width, height), previewSource);
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(output.data), width, height), 0, 0);
}
function queuePreview() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
        try {
            paint();
        }
        catch (error) {
            notice.textContent = error instanceof Error ? error.message : 'The preview could not be drawn.';
        }
    });
}
async function save(overlay = false) {
    if (!form.reportValidity())
        return;
    notice.textContent = 'Preparing PNG…';
    button.disabled = true;
    const secondary = byId('save-overlay');
    if (secondary)
        secondary.disabled = true;
    await new Promise((resolve) => window.setTimeout(resolve, 25));
    try {
        if (isScrim) {
            const dimensions = source ? measure(source, 1920) : { width: 1920, height: 1080 };
            const picture = source && !overlay ? rasterize(source, 1920) : undefined;
            const png = exportScrimPng(scrimOptions(dimensions.width, dimensions.height), picture);
            download(png, `cold-open-scrim${overlay ? '-overlay' : ''}.png`, 'image/png');
        }
        else {
            const options = backdropOptions(1920, 1080);
            download(exportBackdropPng(options), `${options.look}-${options.seed}.png`, 'image/png');
        }
        notice.textContent = 'PNG downloaded.';
    }
    catch (error) {
        notice.textContent = error instanceof Error ? error.message : 'The PNG could not be downloaded.';
    }
    finally {
        button.disabled = false;
        if (secondary)
            secondary.disabled = false;
    }
}
async function start() {
    library = await getCatalog();
    const styles = (isScrim ? scrimStyles : backdropLooks).map((id) => ({ id, name: humanize(id) }));
    if (isScrim) {
        selectOptions(byId('style'), styles, 'bottom');
        const input = byId('image');
        const defaultPicture = sampleAssets(library).find(({ src }) => src.includes('pool-empty')) ?? sampleAssets(library)[0];
        const output = byId('tool-output');
        const choose = async (file) => {
            if (!file)
                return;
            try {
                await setPicture(URL.createObjectURL(file), true);
                notice.textContent = 'Your picture stays in this browser.';
            }
            catch {
                notice.textContent = 'Could not open that picture. Choose a PNG, JPEG or WebP file.';
            }
        };
        input.addEventListener('change', () => { void choose(input.files?.[0]); });
        output.addEventListener('dragover', (event) => {
            if (!event.dataTransfer?.types.includes('Files'))
                return;
            event.preventDefault();
            output.dataset.dragging = '';
        });
        output.addEventListener('dragleave', () => { delete output.dataset.dragging; });
        output.addEventListener('drop', (event) => {
            if (!event.dataTransfer?.files.length)
                return;
            event.preventDefault();
            delete output.dataset.dragging;
            void choose(event.dataTransfer.files[0]);
        });
        if (defaultPicture)
            await setPicture(defaultPicture.src);
        byId('save-overlay').addEventListener('click', () => { void save(true); });
    }
    else {
        const params = new URL(window.location.href).searchParams;
        selectOptions(byId('style'), styles, params.get('look') ?? 'light-leak');
        selectOptions(byId('palette'), library.palettes, params.get('palette') ?? 'pool-light');
        selectOptions(byId('mode'), modeChoices, params.get('mode') ?? 'night');
        const seed = byId('seed');
        const supplied = params.get('seed');
        if (supplied !== null && /^\d{1,10}$/.test(supplied) && Number(supplied) <= 4294967295)
            seed.value = supplied;
    }
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', queuePreview);
    button.addEventListener('click', () => { void save(); });
    queuePreview();
}
void start().catch((error) => { notice.textContent = error instanceof Error ? error.message : 'The picture tool could not start.'; });
