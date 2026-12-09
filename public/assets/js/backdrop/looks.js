import { clamp, pixelNoise, smoothstep } from '../scrim/raster.js';
export const backdropLooks = [
    'grain', 'paper', 'light-leak', 'gradient-mesh', 'halftone', 'scanlines',
    'film-base', 'horizon', 'mist', 'water', 'prism', 'contact-print',
];
const tau = 2 * Math.PI;
function valueNoise(x, y, seed) {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const fx = smoothstep(x - col);
    const fy = smoothstep(y - row);
    const nw = pixelNoise(col, row, seed);
    const sw = pixelNoise(col, row + 1, seed);
    const north = nw + (pixelNoise(col + 1, row, seed) - nw) * fx;
    const south = sw + (pixelNoise(col + 1, row + 1, seed) - sw) * fx;
    return north + (south - north) * fy;
}
function cloud(x, y, seed) {
    return 0.55 * valueNoise(x, y, seed)
        + 0.28 * valueNoise(x * 2.1, y * 2.1, seed + 389)
        + 0.12 * valueNoise(x * 4.3, y * 4.3, seed + 977)
        + 0.05 * valueNoise(x * 8.7, y * 8.7, seed + 521);
}
function glow(x, y, cx, cy, rx, ry) {
    return 1 / (1 + ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
}
function seam(y, at, width) {
    return smoothstep(1 - Math.abs(y - at) / width);
}
export function lookFor(look, seed, width, height) {
    const phase = pixelNoise(11, 2, seed);
    const shift = (pixelNoise(3, 14, seed) - 0.5) * 0.3;
    const detail = Math.min(width, height);
    switch (look) {
        case 'grain':
            return ({ x, y, radial }) => 0.39 + 0.36 * glow(x, y, 0.59 + shift, 0.32, 0.42, 0.67)
                - 0.17 * radial + 0.045 * (valueNoise(x * 5, y * 7, seed) - 0.5);
        case 'paper':
            return ({ x, y, radial }) => {
                const pulp = valueNoise(x * 4.3, y * 7.8, seed) * 0.68 + valueNoise(x * 77, y * 104, seed + 19) * 0.32;
                const fibers = valueNoise(x * 145 + y * 25, y * 56, seed + 311);
                const fold = seam(y + (x - 0.5) * 0.08, 0.67 + shift, 0.045) * 0.036;
                return 0.72 + 0.17 * pulp - 0.13 * radial - 0.05 * (1 - fibers) ** 3 - fold;
            };
        case 'light-leak':
            return ({ x, y, radial }) => {
                const u = phase < 0.5 ? x : 1 - x;
                const bleed = glow(u, y, -0.025, 0.36 + shift, 0.20, 0.64);
                const flare = glow(u, y, 0.10 + 0.045 * y, 0.56 + shift, 0.10, 0.32);
                const edge = smoothstep(1 - u / 0.035) * glow(0, y, 0, 0.40, 1, 0.38);
                return 0.13 + 0.44 * bleed + 0.49 * flare + 0.22 * edge - 0.09 * radial;
            };
        case 'gradient-mesh':
            return ({ x, y, radial }) => 0.39 + 0.57 * glow(x, y, 0.23, 0.78 + shift, 0.31, 0.61)
                + 0.44 * glow(x, y, 0.84, 0.23 + shift, 0.27, 0.62)
                - 0.47 * glow(x, y, 0.35 + phase * 0.27, 0.32, 0.30, 0.54) - 0.11 * radial;
        case 'halftone': {
            const pitch = Math.max(3, detail / 128);
            const angle = 0.37 + phase * 0.3;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            return ({ x, y }) => {
                const u = (x * width * cos - y * height * sin) / pitch;
                const v = (x * width * sin + y * height * cos) / pitch;
                const dot = Math.hypot(u - Math.round(u), v - Math.round(v));
                const field = glow(x, y, 0.34 + shift, 0.44, 0.43, 0.56);
                const mask = smoothstep((0.11 + 0.42 * field - dot) * pitch * 1.5);
                return 0.29 + 0.50 * field - 0.34 * mask;
            };
        }
        case 'scanlines': {
            const pitch = Math.max(3, detail / 158);
            return ({ x, y, radial }) => {
                const interference = seam(y, 0.41 + shift, 0.072);
                const scan = (1 + Math.cos(tau * y * height / pitch)) * 0.5;
                const beam = glow(x, y, 0.63 + shift, 0.34, 0.46, 0.47);
                return 0.18 + 0.50 * beam - 0.15 * radial + 0.15 * interference - scan * (0.08 + 0.12 * interference);
            };
        }
        case 'film-base':
            return ({ x, y, radial }) => {
                const wash = valueNoise(x * 3.5, y * 6, seed);
                const emulsion = valueNoise(x * 34, y * 25, seed + 121);
                const scratchWidth = 1.3 / width;
                const scratch = seam(x + 0.001 * y, 0.77 + shift, scratchWidth) * valueNoise(0, y * 7, seed + 10);
                const gate = smoothstep(1 - Math.min(x, 1 - x) / 0.057);
                return 0.48 + 0.30 * wash + 0.052 * emulsion - 0.28 * radial - 0.25 * gate + 0.19 * scratch;
            };
        case 'horizon':
            return ({ x, y }) => {
                const ridgeA = 0.57 + shift + 0.16 * valueNoise(x * 8, 0, seed);
                const ridgeB = 0.65 + shift + 0.12 * valueNoise(x * 6 + 2, 3, seed + 2);
                const ridgeC = 0.77 + shift + 0.11 * valueNoise(x * 10 + 3, 5, seed + 7);
                const air = cloud(x * 4.1, y * 7.8, seed + 64);
                const light = glow(x, y, 0.48 + shift * 2, 0.59 + shift, 0.31, 0.21);
                const thickness = Math.max(0.0015, 0.8 / height);
                return 0.26 + 0.55 * light + 0.19 * air
                    - smoothstep((y - ridgeA) / thickness) * 0.15
                    - smoothstep((y - ridgeB) / thickness) * 0.13
                    - smoothstep((y - ridgeC) / thickness) * 0.19;
            };
        case 'mist':
            return ({ x, y, radial }) => {
                const wind = x * 5.6 + y * 1.6;
                const mass = cloud(wind, y * 5.9 + 1, seed);
                const vapor = cloud(wind * 1.63 + 3, y * 12.3, seed + 37);
                return 0.18 + 0.39 * mass + 0.20 * vapor - 0.16 * radial
                    + 0.37 * glow(x, y, 0.5 + shift * 2, 0.54, 0.47, 0.23);
            };
        case 'water':
            return ({ x, y, radial }) => {
                const distance = 0.20 + 0.80 * y;
                const current = cloud(4 * x + y * 2, 7 * y, seed);
                const peaks = valueNoise(x * (14 - y * 9), 19 * Math.log(distance) + current * 1.9, seed + 42);
                const ripples = Math.sin(31 * Math.log(distance) + 4.3 * current + 2.3 * x);
                const streak = glow(x, y, 0.49 + shift, 0.63, 0.22 + 0.22 * y, 0.54);
                return 0.13 + 0.20 * current + 0.16 * peaks + 0.23 * streak - 0.10 * radial
                    + (0.09 + 0.23 * streak) * clamp(ripples + 0.11 * peaks) ** 4;
            };
        case 'prism':
            return ({ x, y, radial }) => {
                const axis = x * (0.80 + phase * 0.30) + y * 0.46 - 0.30 + shift;
                const ray = seam(axis, 0.44, 0.24);
                const edge = seam(axis, 0.48, 0.021);
                const echo = seam(axis, 0.71, 0.078);
                const falloff = glow(x, y, 0.55, 0.45, 0.55, 0.73);
                return 0.14 + 0.59 * ray * falloff + 0.22 * edge + 0.18 * echo + 0.12 * falloff - 0.08 * radial;
            };
        case 'contact-print':
            return ({ x, y, radial }) => {
                const fiber = valueNoise(x * 81, y * 79, seed);
                const inside = Math.min(x * 1.7, (1 - x) * 1.7, y, 1 - y);
                const edge = 0.083 + 0.009 * valueNoise(x * 73, y * 68, seed + 7);
                const frame = smoothstep((inside - edge) * 114);
                const exposure = 0.27 + 0.42 * glow(x, y, 0.49 + shift, 0.61, 0.38, 0.26)
                    + 0.10 * cloud(x * 2, y * 4, seed + 24) - 0.09 * radial;
                return exposure * frame + (0.73 + 0.09 * fiber) * (1 - frame);
            };
    }
}
