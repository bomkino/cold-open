export function measureImage(image, maximum) {
    const scale = Math.min(1, maximum / Math.max(image.naturalWidth, image.naturalHeight));
    return { width: Math.max(1, Math.round(image.naturalWidth * scale)), height: Math.max(1, Math.round(image.naturalHeight * scale)) };
}
export function rasterize(image, maximum, quality = 'low') {
    const canvas = document.createElement('canvas');
    const { width, height } = measureImage(image, maximum);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = quality;
    context.drawImage(image, 0, 0, width, height);
    return context.getImageData(0, 0, width, height);
}
