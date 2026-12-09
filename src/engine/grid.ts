import type { CanvasTokens, GridTokens, Rect } from './types.ts';

export function deriveGrid(canvas: CanvasTokens, grid: GridTokens) {
  const values = [canvas.width, canvas.height, grid.step, grid.margin, grid.gutter, grid.columns, grid.baseline];
  if (values.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
    throw new Error('Canvas and grid dimensions must be positive integers.');
  }
  const column = (canvas.width - 2 * grid.margin - (grid.columns - 1) * grid.gutter) / grid.columns;
  const pitch = column + grid.gutter;
  const horizontal = [canvas.width, canvas.height, grid.margin, grid.gutter, column, pitch, grid.baseline];
  if (column <= 0 || grid.margin * 2 >= canvas.height || horizontal.some((value) => value % grid.step !== 0)) {
    throw new Error('Canvas, margins, gutters, columns, pitch and baselines must use whole fine-grid steps.');
  }
  return { ...grid, column, pitch, rows: (canvas.height - 2 * grid.margin) / grid.baseline };
}

export function inPixels(box: Rect, step: number): Rect {
  return { x: box.x * step, y: box.y * step, w: box.w * step, h: box.h * step };
}

export function inside(canvas: CanvasTokens, rect: Rect): boolean {
  const { x, y, w, h } = rect;
  return [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 &&
    x + w <= canvas.width && y + h <= canvas.height;
}
