import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { backdropLooks, renderBackdrop } from '../../src/backdrop/index.ts';
import { encodePng, renderScrim } from '../../src/scrim/index.ts';

const repo = new URL('../../', import.meta.url);
const out = new URL('library/plates/', repo);
const review = new URL('build/reviews/picture-tools/', repo);
const license = 'CC0-1.0';
const author = 'pitch.dog';
const overlayBudget = 25_000_000;
const stillBudget = 400_000;
const png = (raster) => encodePng(raster, { compress: (data) => deflateSync(data, { level: 9 }) });
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const shapes = [
  { id: 'bottom-narrow', style: 'bottom', coverage: 0.36 },
  { id: 'bottom-deep', style: 'bottom', coverage: 0.67 },
  { id: 'left', style: 'side', edge: 'left', coverage: 0.51 },
  { id: 'right', style: 'side', edge: 'right', coverage: 0.51 },
  { id: 'top-left', style: 'corner', corner: 'top-left', coverage: 0.72 },
  { id: 'top-right', style: 'corner', corner: 'top-right', coverage: 0.72 },
  { id: 'bottom-left', style: 'corner', corner: 'bottom-left', coverage: 0.78 },
  { id: 'bottom-right', style: 'corner', corner: 'bottom-right', coverage: 0.78 },
  { id: 'vignette-edges', style: 'radial', coverage: 0.29 },
  { id: 'vignette-deep', style: 'radial', coverage: 0.58 },
];
const neutral = { black: '#000000', white: '#ffffff' };
const opacity = { soft: 0.46, strong: 0.86 };
const overlays = shapes.flatMap(({ id, ...geometry }) => Object.entries(neutral).flatMap(([tone, color]) =>
  Object.entries(opacity).map(([grade, strength]) => ({
    id: `${id}-${tone}-${grade}`,
    settings: { width: 1920, height: 1080, ...geometry, color, strength, grain: 0, dither: true, seed: 0 },
  })),
));

const stills = [
  { id: 'carbon-season', look: 'horizon', seed: 1977, colors: ['#191311', '#735547', '#e3b581'], description: 'Layered ridges under an amber sky.' },
  { id: 'the-tide-has-a-timetable', look: 'mist', seed: 94, colors: ['#14202a', '#4e697b', '#b2b5ad'], description: 'Gray winter air low over the inlet.' },
  { id: 'the-window-for-exceptions', look: 'paper', seed: 38, colors: ['#554336', '#a88b6e', '#ecdcc0'], description: 'Warm paper with a soft fold across the bottom.' },
  { id: 'the-pool-at-six', look: 'water', seed: 612, colors: ['#0f2226', '#31656b', '#b8d8c3'], description: 'Dim turquoise reflections across a closed pool.' },
  { id: 'night-shift-at-the-spare-sky', look: 'scanlines', seed: 204, colors: ['#10101b', '#303759', '#a3b2de'], description: 'Blue light pulsing across a monitor.' },
  { id: 'juniper-and-the-weather-wardrobe', look: 'gradient-mesh', seed: 31, colors: ['#433553', '#9886a8', '#f3d5aa'], description: 'Lavender and warm light through the folds of a sheet.' },
  { id: 'a-voice-below-the-toll', look: 'light-leak', seed: 428, colors: ['#130e13', '#633024', '#ef9d59'], description: 'A strip of amber light receding into a dark tunnel.' },
  { id: 'the-second-first-course', look: 'film-base', seed: 14, colors: ['#372c29', '#997463', '#f0c39d'], description: 'Warm light falling across the far wall of the kitchen.' },
];

function manifestEntry(id, folder, source, settings, bytes, description) {
  return {
    id, file: `${folder}/${id}.png`, source, author, license, seed: settings.seed,
    settings, bytes: bytes.length, sha256: sha256(bytes), ...(description ? { description } : {}),
  };
}

export async function generate() {
  await Promise.all(['overlays/', 'stills/'].map((folder) => mkdir(new URL(folder, out), { recursive: true })));
  const overlayEntries = [];
  const stillEntries = [];
  let overlayBytes = 0;
  for (const { id, description, ...look } of stills) {
    const settings = { width: 832, height: 468, ...look, grain: 0.17 };
    const bytes = png(renderBackdrop(settings));
    if (bytes.length > stillBudget) throw new Error(`Still ${id} exceeds 400 KB.`);
    const entry = manifestEntry(id, 'stills', 'src/backdrop/index.ts', settings, bytes, description);
    await writeFile(new URL(entry.file, out), bytes);
    stillEntries.push(entry);
  }
  for (const { id, settings } of overlays) {
    const bytes = png(renderScrim(settings));
    overlayBytes += bytes.length;
    if (overlayBytes > overlayBudget) throw new Error('Overlay pack exceeds 25 MB.');
    const entry = manifestEntry(id, 'overlays', 'src/scrim/index.ts', settings, bytes);
    await writeFile(new URL(entry.file, out), bytes);
    overlayEntries.push(entry);
  }
  const manifest = {
    version: 1,
    license,
    generator: 'tools/asset-generators/plates.mjs',
    notes: 'All overlays and stills are original procedural images, dedicated to the public domain under CC0 1.0.',
    overlayBytes,
    overlays: overlayEntries,
    stills: stillEntries,
  };
  await writeFile(new URL('manifest.json', out), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Picture tools generated ${overlayEntries.length} overlays (${overlayBytes} bytes) and ${stillEntries.length} stills.`);
  return manifest;
}

async function reviewFiles(manifest) {
  await mkdir(review, { recursive: true });
  const lookSettings = { width: 480, height: 270, seed: 9, colors: ['#151b25', '#635952', '#dbb27e'] };
  for (const look of backdropLooks) {
    await writeFile(new URL(`${look}.png`, review), png(renderBackdrop({ ...lookSettings, look })));
  }
  const width = 1024;
  const height = 136;
  const source = { width, height, data: new Uint8Array(width * height * 4) };
  for (let offset = 0; offset < source.data.length; offset += 4) {
    source.data.set([17, 17, 17, 255], offset);
  }
  for (const dither of [true, false]) {
    const filename = dither ? 'ramp-dithered.png' : 'ramp-rounded.png';
    const raster = renderScrim({ width, height, style: 'side', edge: 'right', coverage: 1, color: '#ffffff', strength: 0.07, dither }, source);
    await writeFile(new URL(filename, review), png(raster));
  }
  const tiles = (files) => files.map(({ file, id }) => `<figure><img src="${file}" alt="${id}" width="320" height="180"><figcaption>${id}</figcaption></figure>`).join('\n');
  const plates = (entries) => entries.map(({ file, id }) => ({ file: `../../../library/plates/${file}`, id }));
  const page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Cold Open picture tools</title>
<style>
body{padding:24px;margin:0;background:#e9e3d7;color:#221d17;font:15px system-ui}
section{display:grid;grid-template-columns:repeat(4,320px);gap:12px 16px}figure{margin:0}
figure img{display:block;background:#777}figcaption{padding:4px 0 12px}
.ramps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;width:1296px}.ramps span{display:block;overflow:hidden;width:100%;height:160px}
.ramps img{image-rendering:pixelated;width:4096px;height:544px;max-width:none;transform:translate(-1100px,-180px)}
</style>
<h1>Cold Open picture tools</h1>
<h2>Stand-in pictures</h2><section>${tiles(plates(manifest.stills))}</section>
<h2>Backdrop looks</h2><section>${tiles(backdropLooks.map((id) => ({ id, file: `${id}.png` })))}</section>
<h2>Overlays on mid-gray</h2><section>${tiles(plates(manifest.overlays))}</section>
<h2>Dark ramp at 400%</h2><div class="ramps">${['dithered', 'rounded'].map((stage) => `<figure><span><img alt="${stage} ramp" src="ramp-${stage}.png"></span><figcaption>${stage}</figcaption></figure>`).join('')}</div>
</html>`;
  await writeFile(new URL('index.html', review), page);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manifest = await generate();
  if (process.argv.includes('--review')) await reviewFiles(manifest);
}
