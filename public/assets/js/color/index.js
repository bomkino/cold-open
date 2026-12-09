export function toLab([l, chroma, hue]) {
    const angle = hue * Math.PI / 180;
    return [l, chroma * Math.cos(angle), chroma * Math.sin(angle)];
}
const srgb = (value) => value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
const linear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const clamp = (value) => Math.max(0, Math.min(1, value));
function toLinearSrgb([l, a, b]) {
    const ll = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const mm = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const ss = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [
        4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss,
        -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss,
        -0.0041960863 * ll - 0.7034186147 * mm + 1.7076147010 * ss,
    ];
}
export function srgbToLab([red, green, blue]) {
    const r = linear(red);
    const g = linear(green);
    const b = linear(blue);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    ];
}
const inGamut = (rgb) => rgb.every((value) => value >= -1e-7 && value <= 1 + 1e-7);
export function labToSrgb(input) {
    const [l, a, b] = input;
    let lo = 0;
    let hi = 1;
    let rgb = toLinearSrgb(input);
    if (!inGamut(rgb)) {
        for (let iteration = 0; iteration < 24; iteration++) {
            const share = (lo + hi) / 2;
            if (inGamut(toLinearSrgb([l, a * share, b * share])))
                lo = share;
            else
                hi = share;
        }
        rgb = toLinearSrgb([l, a * lo, b * lo]);
    }
    return [srgb(clamp(rgb[0])), srgb(clamp(rgb[1])), srgb(clamp(rgb[2]))];
}
export function toHex(color) {
    const bytes = labToSrgb(toLab(color)).map((value) => Math.round(value * 255).toString(16).padStart(2, '0'));
    return `#${bytes.join('')}`;
}
export function hexToRgb(color) {
    if (!/^#[\da-f]{6}$/i.test(color))
        throw new Error('Use a six-digit hex color.');
    return [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255);
}
export function contrast(foreground, background) {
    const luminance = (hex) => {
        const [r, g, b] = hexToRgb(hex).map(linear);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const a = luminance(foreground);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
