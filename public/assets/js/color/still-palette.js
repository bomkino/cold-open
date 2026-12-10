import { checkRaster } from '../scrim/raster.js';
import { contrast, srgbToLab, toHex } from './index.js';
export const paletteContrastPairs = [
    ['ink', 'paper', 4.5], ['ink-muted', 'paper', 4.5], ['accent', 'paper', 3],
    ['accent-ink', 'accent', 4.5], ['ink-on-picture', 'picture-scrim', 4.5],
];
const hueCount = 24;
const degrees = (a, b) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
const constrain = (value, low, high) => Math.max(low, Math.min(high, value));
const neutralGroup = () => ({ area: 0, light: 0, a: 0, b: 0, chroma: 0, tiles: new Set() });
function frameColors({ width, height, data }) {
    const hueGroups = Array.from({ length: hueCount }, neutralGroup);
    let area = 0;
    let averageLight = 0;
    let averageA = 0;
    let averageB = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const start = (y * width + x) * 4;
            const alpha = data[start + 3] / 255;
            if (alpha < .15)
                continue;
            const [light, a, b] = srgbToLab([data[start] / 255, data[start + 1] / 255, data[start + 2] / 255]);
            area += alpha;
            averageLight += light * alpha;
            averageA += a * alpha;
            averageB += b * alpha;
            const chroma = Math.hypot(a, b);
            if (chroma < .027)
                continue;
            const group = hueGroups[Math.floor(degrees(a, b) / (360 / hueCount))];
            group.area += alpha;
            group.light += light * alpha;
            group.a += a * alpha;
            group.b += b * alpha;
            group.chroma += chroma * alpha;
            group.tiles.add(Math.floor(y * 8 / height) * 8 + Math.floor(x * 8 / width));
        }
    }
    if (!area)
        throw new RangeError('Choose a still with visible pixels.');
    const nearby = hueGroups.map((_, index) => {
        const tone = neutralGroup();
        for (const offset of [-1, 0, 1]) {
            const group = hueGroups[(index + offset + hueCount) % hueCount];
            tone.area += group.area;
            tone.light += group.light;
            tone.a += group.a;
            tone.b += group.b;
            tone.chroma += group.chroma;
            for (const tile of group.tiles)
                tone.tiles.add(tile);
        }
        return tone;
    });
    const score = (tone) => tone.area * (.45 + tone.tiles.size / 64);
    const supported = nearby.filter((tone) => tone.area / area >= .035)
        .sort((a, b) => score(b) - score(a))[0];
    const accent = supported && [supported.light / supported.area, supported.chroma / supported.area, degrees(supported.a, supported.b)];
    const undertone = [averageLight / area, Math.hypot(averageA, averageB) / area, degrees(averageA, averageB)];
    return { accent, undertone };
}
function rolesFor(mode, { accent, undertone }) {
    const day = mode === 'day';
    const [light, chroma, hue] = accent ?? undertone;
    const cast = Math.min(.012, (accent?.[1] ?? undertone[1]) * .15);
    const neutral = (value, amount = 1) => [value, cast * amount, hue];
    const mark = [day ? constrain(light, .40, .52) : constrain(light, .73, .81), accent ? Math.min(chroma, .13) : 0, hue];
    const lightInk = neutral(.98, .4);
    const white = [1, 0, 0];
    const black = [0, 0, 0];
    const fill = toHex(mark);
    const accentInk = contrast(toHex(white), fill) > contrast(toHex(black), fill) ? white : black;
    return {
        paper: neutral(day ? .955 + undertone[0] * .02 : .15 + undertone[0] * .045),
        ink: neutral(day ? .17 : .95, .65),
        'ink-muted': neutral(day ? .42 : .71),
        accent: mark,
        'accent-ink': accentInk,
        'picture-scrim': neutral(.17, .85),
        'ink-on-picture': lightInk,
        rule: neutral(day ? .80 : .37, .75),
    };
}
export function paletteFromStill(raster) {
    checkRaster(raster);
    const colors = frameColors(raster);
    const palette = {
        id: 'still-palette', name: 'From this still', purpose: 'Colors drawn from a film still.', genres: [],
        colors: { day: rolesFor('day', colors), night: rolesFor('night', colors) },
    };
    for (const roles of Object.values(palette.colors)) {
        for (const [front, back, floor] of paletteContrastPairs) {
            if (contrast(toHex(roles[front]), toHex(roles[back])) < floor) {
                throw new Error('These colors could not produce a readable palette.');
            }
        }
    }
    return palette;
}
