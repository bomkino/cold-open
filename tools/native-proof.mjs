import { writeFile } from 'node:fs/promises';

async function photoProbes(page) {
  return page.locator('.co-image > img').evaluateAll((photos) => photos.flatMap((photo) => {
    const frame = photo.parentElement;
    const slide = frame.closest('.co-slide');
    const background = getComputedStyle(slide).backgroundColor.match(/\d+/gu).slice(0, 3).map(Number);
    const image = photo.getBoundingClientRect();
    const cell = frame.getBoundingClientRect();
    const left = Math.max(0, image.left, cell.left);
    const top = Math.max(0, image.top, cell.top);
    const right = Math.min(innerWidth, image.right, cell.right);
    const bottom = Math.min(innerHeight, image.bottom, cell.bottom);
    if (right - left < 8 || bottom - top < 8) return [];
    const fractions = [.16, .38, .62, .84];
    const points = fractions.flatMap((dy) => fractions.flatMap((dx) => {
      const x = Math.floor(left + (right - left) * dx);
      const y = Math.floor(top + (bottom - top) * dy);
      return document.elementFromPoint(x + .5, y + .5) === photo ? [[x, y]] : [];
    }));
    return points.length < 4 ? [] : [{ name: `${slide.dataset.layout}/${frame.dataset.layer}`, background, points }];
  }));
}

async function blankFrames(page, png, probes) {
  if (!probes.length) return [];
  return page.evaluate(async ({ png, probes }) => {
    const proof = new Image();
    proof.src = `data:image/png;base64,${png}`;
    await proof.decode();
    const canvas = document.createElement('canvas');
    canvas.width = proof.naturalWidth;
    canvas.height = proof.naturalHeight;
    const pixels = canvas.getContext('2d', { willReadFrequently: true });
    pixels.drawImage(proof, 0, 0);
    return probes.filter(({ points, background }) => points.every(([x, y]) => {
      const pixel = pixels.getImageData(x, y, 1, 1).data;
      return background.every((channel, index) => channel === pixel[index]);
    })).map(({ name }) => name);
  }, { png: png.toString('base64'), probes });
}

export async function captureProof(page, path) {
  const probes = await photoProbes(page);
  let png = await page.screenshot({ animations: 'disabled' });
  let missing = await blankFrames(page, png, probes);
  if (missing.length) {
    // Move images onto composited layers without changing their coordinates or crop.
    const repaint = await page.addStyleTag({ content: '.co-image{transform:translateZ(0)}' });
    try {
      png = await page.screenshot({ animations: 'disabled' });
      missing = await blankFrames(page, png, probes);
    } finally {
      await repaint.evaluate((style) => style.remove());
    }
  }
  if (missing.length) throw new Error(`Chromium left visible image areas unpainted in ${missing.join(', ')}.`);
  if (path) await writeFile(path, png);
  return png;
}
