import type { CanvasTokens, GridTokens, Layout, Paper, Rect } from './types.ts';

export const paperSizes = {
  a4: {
    name: 'A4',
    canvas: { width: 1260, height: 1782 },
    grid: { step: 6, margin: 60, gutter: 36, columns: 4, baseline: 6 },
    css: { width: '210mm', height: '297mm' },
    printScale: 96 / (25.4 * 6),
  },
  letter: {
    name: 'US Letter',
    canvas: { width: 1275, height: 1650 },
    grid: { step: 5, margin: 60, gutter: 25, columns: 4, baseline: 15 },
    css: { width: '8.5in', height: '11in' },
    printScale: 96 / 150,
  },
} satisfies Record<Paper, { name: string; canvas: CanvasTokens; grid: GridTokens;
  css: { width: string; height: string }; printScale: number }>;

export function layoutGeometry(layout: Pick<Layout, 'paper'>, canvas: CanvasTokens, grid: GridTokens) {
  return layout.paper ? paperSizes[layout.paper] : { canvas, grid };
}

export function layoutStage(layout: Pick<Layout, 'paper'>, canvas: CanvasTokens, grid: GridTokens): Rect {
  const geometry = layoutGeometry(layout, canvas, grid);
  return { x: 0, y: 0, w: geometry.canvas.width / geometry.grid.step, h: geometry.canvas.height / geometry.grid.step };
}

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
