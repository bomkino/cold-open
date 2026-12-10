import type { Raster } from '../scrim/raster.ts';

export function measureImage(image: HTMLImageElement, maximum: number): { width: number; height: number } {
  const scale = Math.min(1, maximum / Math.max(image.naturalWidth, image.naturalHeight));
  return { width: Math.max(1, Math.round(image.naturalWidth * scale)), height: Math.max(1, Math.round(image.naturalHeight * scale)) };
}

export function rasterize(image: HTMLImageElement, maximum: number, quality: ImageSmoothingQuality = 'low'): Raster {
  const canvas = document.createElement('canvas');
  const { width, height } = measureImage(image, maximum);
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = quality;
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}
