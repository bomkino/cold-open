import { toHex } from '../color/index.js';
import { paletteFromStill } from '../color/still-palette.js';
import { rasterize } from './image-raster.js';
import { byId, make } from './shared.js';
export function bindStillPalette(apply) {
    const input = byId('palette-still');
    const preview = byId('still-palette-preview');
    const announce = byId('still-palette-status');
    const button = byId('apply-still-palette');
    let selection;
    let request = 0;
    input.addEventListener('change', async () => {
        const expected = ++request;
        selection = undefined;
        preview.replaceChildren();
        preview.hidden = button.hidden = true;
        const file = input.files?.[0];
        announce.textContent = file ? 'Reading colors…' : '';
        if (!file)
            return;
        const reference = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.src = reference;
            await image.decode();
            if (expected !== request)
                return;
            selection = paletteFromStill(rasterize(image, 128, 'high'));
            for (const [mode, colors] of Object.entries(selection.colors)) {
                const sample = make('div', 'still-palette-sample');
                sample.style.background = toHex(colors.paper);
                sample.style.color = toHex(colors.ink);
                sample.style.setProperty('--still-accent', toHex(colors.accent));
                sample.append(make('p', undefined, mode === 'day' ? 'Day' : 'Night'));
                preview.append(sample);
            }
            preview.hidden = button.hidden = false;
            announce.textContent = 'Day and night colors are ready.';
        }
        catch (error) {
            if (expected === request)
                announce.textContent = error instanceof RangeError ? error.message : 'This picture could not be read.';
        }
        finally {
            URL.revokeObjectURL(reference);
        }
    });
    button.addEventListener('click', () => {
        if (!selection)
            return;
        apply(selection);
        announce.textContent = 'Using colors from your still.';
    });
}
