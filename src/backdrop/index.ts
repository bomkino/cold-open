import { encodePng } from '../scrim/png.ts';
import type { Raster } from '../scrim/raster.ts';
import { buildBackdrop, colorBackdrop } from './image.ts';
import type { BackdropOptions } from './image.ts';
import { paintWebGL } from './webgl.ts';

export { backdropLooks } from './looks.ts';
export type { BackdropLook } from './looks.ts';
export type { BackdropOptions } from './image.ts';

export function renderBackdrop(options: BackdropOptions): Raster {
  return colorBackdrop(buildBackdrop(options));
}

export function exportBackdropPng(options: BackdropOptions): Uint8Array<ArrayBuffer> {
  return encodePng(renderBackdrop(options));
}

const drawingCanvases = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function setSize(canvas: HTMLCanvasElement, width: number, height: number): void {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

/** Paint to a dedicated WebGL2 context and return whether the frame was drawn. */
export function drawBackdropWebGL2(gl: WebGL2RenderingContext, options: BackdropOptions): boolean {
  return paintWebGL(gl, buildBackdrop(options));
}

/** Draw to a display canvas. The `2d` option also works in browsers with WebGL2 disabled. */
export function drawBackdrop(canvas: HTMLCanvasElement, options: BackdropOptions, backend: 'auto' | '2d' = 'auto'): 'webgl2' | '2d' {
  const image = buildBackdrop(options);
  setSize(canvas, image.width, image.height);
  const display = canvas.getContext('2d');
  if (!display) throw new Error('The display canvas needs a Canvas 2D context.');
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
