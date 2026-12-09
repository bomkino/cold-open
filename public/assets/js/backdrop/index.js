import { encodePng } from '../scrim/png.js';
import { buildBackdrop, colorBackdrop } from './image.js';
import { paintWebGL } from './webgl.js';
export { backdropLooks } from './looks.js';
export function renderBackdrop(options) {
    return colorBackdrop(buildBackdrop(options));
}
export function exportBackdropPng(options) {
    return encodePng(renderBackdrop(options));
}
const drawingCanvases = new WeakMap();
function setSize(canvas, width, height) {
    if (canvas.width !== width)
        canvas.width = width;
    if (canvas.height !== height)
        canvas.height = height;
}
/** Paint to a dedicated WebGL2 context and return whether the frame was drawn. */
export function drawBackdropWebGL2(gl, options) {
    return paintWebGL(gl, buildBackdrop(options));
}
/** Draw to a display canvas. The `2d` option also works in browsers with WebGL2 disabled. */
export function drawBackdrop(canvas, options, backend = 'auto') {
    const image = buildBackdrop(options);
    setSize(canvas, image.width, image.height);
    const display = canvas.getContext('2d');
    if (!display)
        throw new Error('The display canvas needs a Canvas 2D context.');
    if (backend === 'auto') {
        let drawing = drawingCanvases.get(canvas);
        if (!drawing) {
            drawing = canvas.ownerDocument.createElement('canvas');
            drawingCanvases.set(canvas, drawing);
        }
        setSize(drawing, image.width, image.height);
        const gl = drawing.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
        if (gl && paintWebGL(gl, image)) {
            display.save();
            display.resetTransform();
            display.globalAlpha = 1;
            display.globalCompositeOperation = 'copy';
            display.drawImage(drawing, 0, 0);
            display.restore();
            return 'webgl2';
        }
    }
    const raster = colorBackdrop(image);
    const pixels = display.createImageData(raster.width, raster.height);
    pixels.data.set(raster.data);
    display.putImageData(pixels, 0, 0);
    return '2d';
}
