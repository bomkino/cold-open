import { toHex } from '../color/index.js';
import { deriveGrid, inPixels, inside, layoutGeometry } from './grid.js';
export function frameAperture(cell, layer) {
    const w = Math.min(cell.w, cell.h * layer.aspect);
    const h = w / layer.aspect;
    const x = cell.x + (layer.align === 'right' ? cell.w - w : layer.align === 'center' ? (cell.w - w) / 2 : 0);
    const y = cell.y + (layer.anchor === 'bottom' ? cell.h - h : layer.anchor === 'center' ? (cell.h - h) / 2 : 0);
    return { x, y, w, h };
}
/** The source rectangle, in image pixels. Draw it over the whole aperture. */
export function focalCrop(asset, aperture, focal) {
    const ratio = aperture.w / aperture.h;
    const w = Math.min(asset.width, asset.height * ratio);
    const h = w / ratio;
    const x = Math.max(0, Math.min(asset.width - w, asset.width * focal[0] - w / 2));
    const y = Math.max(0, Math.min(asset.height - h, asset.height * focal[1] - h / 2));
    return { x, y, w, h };
}
/** Resolve the target rectangle and source pixels once for every exporter. */
export function placeImage(asset, aperture, focus, fit) {
    const { x, y, w, h } = aperture;
    if (fit === 'cover')
        return { target: { x, y, w, h }, source: focalCrop(asset, aperture, focus) };
    const scale = Math.min(w / asset.width, h / asset.height);
    const width = asset.width * scale;
    const height = asset.height * scale;
    return {
        target: { x: x + (w - width) * focus[0], y: y + (h - height) * focus[1], w: width, h: height },
        source: { x: 0, y: 0, w: asset.width, h: asset.height },
    };
}
function includes(outer, inner) {
    return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w &&
        inner.y + inner.h <= outer.y + outer.h;
}
export function resolve(options) {
    const { layout, typeRoles, palette, fontPair, scale, mode } = options;
    const { canvas, grid } = layoutGeometry(layout, options.canvas, options.grid);
    deriveGrid(canvas, grid);
    if (!layout.modes.includes(mode))
        throw new Error(`${layout.id} does not support ${mode}.`);
    const color = (role) => toHex(palette.colors[mode][role]);
    const background = color(layout.background);
    const lastSurfaces = [];
    const layers = layout.layers.filter((layer) => {
        if (layer.type !== 'text' || !layer.hideWhenEmpty)
            return true;
        const copy = options.copy?.[layer.id];
        return Boolean((typeof copy === 'string' ? copy : copy?.text)?.trim());
    });
    const boxes = layers.map((layer) => {
        const rect = inPixels(layer.box, grid.step);
        if (!inside(canvas, rect))
            throw new Error(`${layout.id} / ${layer.id} is outside the canvas.`);
        if (layer.type === 'shape') {
            const fill = color(layer.color);
            const opacity = layer.opacity ?? 1;
            if (opacity === 1 && layer.shape === 'rect')
                lastSurfaces.push({ ...rect, color: fill });
            return { ...rect, type: 'shape', id: layer.id, color: fill, opacity, shape: layer.shape };
        }
        if (layer.type === 'image') {
            const asset = options.pictures?.[layer.id] ?? (layer.plate ? options.plates?.[layer.plate] : options.plates?.default);
            return { ...frameAperture(rect, layer), type: 'image', id: layer.id, asset, focal: layer.focal, fit: layer.fit, artDirection: layer.artDirection };
        }
        const face = fontPair.faces[typeRoles[layer.role].font];
        const content = options.copy?.[layer.id];
        const copy = typeof content === 'string' ? { text: content } : content;
        const text = copy?.text || layer.teaching.placeholder;
        const surface = lastSurfaces.findLast((candidate) => includes(candidate, rect));
        return {
            ...rect, type: 'text', id: layer.id, beat: layer.beat, text, sourceIds: copy?.sourceIds ?? [], role: layer.role,
            font: face.previewFamily ?? face.google, canvaFont: face.canva, fontWeight: face.weight, fontFile: face.preview,
            ...scale.roles[layer.role], align: layer.align, anchor: layer.anchor, color: color(layer.color),
            background: surface?.color ?? (layer.color === 'ink-on-picture' ? color('picture-scrim') : background),
            teaching: layer.teaching, placeholder: !copy?.text,
        };
    });
    return { id: layout.id, ...(layout.paper ? { paper: layout.paper } : {}), title: options.title ?? layout.name, width: canvas.width, height: canvas.height, background, boxes };
}
