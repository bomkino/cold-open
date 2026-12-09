import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve } from '../build/compiled/engine/index.js';
import { fitPositionedText } from '../build/compiled/engine/text-fit.js';
import { readFontMetrics } from '../build/compiled/engine/text-metrics.js';
import { escapeHtml, fontStyles, renderSlide, slideStyles } from '../build/compiled/render-html/index.js';
import { genres } from '../build/compiled/planner/index.js';
import { about, catalog, editor, home, learn, tool } from '../src/site/pages.mjs';
import { sampleArtSources } from './sample-art.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'public');
const fromRoot = (...parts) => join(root, ...parts);
const readJson = async (path) => JSON.parse(await readFile(fromRoot(path), 'utf8'));
async function files(path) {
  try {
    const directory = await readdir(fromRoot(path), { recursive: true, withFileTypes: true });
    return directory.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(root.length)).sort();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return [];
  }
}

const jsons = async (path) => Promise.all((await files(path)).filter((name) => name.endsWith('.json')).map(readJson));
async function copy(path, destination = path) {
  const target = join(output, destination);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(fromRoot(path), target);
}
async function write(path, content) {
  const target = join(output, path);
  await mkdir(dirname(target), { recursive: true });
  const clean = path.endsWith('.html') ? content.replace(/^[ \t]+$/gm, '') : content;
  await writeFile(target, clean);
}
const writeJson = (path, value) => write(path, `${JSON.stringify(value)}\n`);

function imageSize(data, extension) {
  if (extension === '.png') return [data.readUInt32BE(16), data.readUInt32BE(20)];
  if (extension === '.webp') {
    switch (data.toString('ascii', 12, 16)) {
      case 'VP8X': return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
      case 'VP8L': {
        const packed = data.readUInt32LE(21);
        return [1 + (packed & 16383), 1 + ((packed >>> 14) & 16383)];
      }
      case 'VP8 ': return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
      default: throw new Error('Unsupported WebP image.');
    }
  }
  let cursor = 2;
  while (cursor + 9 < data.length) {
    const marker = data[cursor + 1];
    const length = data.readUInt16BE(cursor + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [data.readUInt16BE(cursor + 7), data.readUInt16BE(cursor + 5)];
    }
    if (length < 2) break;
    cursor += 2 + length;
  }
  throw new Error('Could not determine JPEG size.');
}

async function collectAssets(directory, destination, projects, manifestPath) {
  const paths = (await files(directory)).filter((path) => /\.(png|jpe?g|webp)$/i.test(path));
  const described = new Map();
  const manifests = paths.length ? [manifestPath ?? `${directory}/manifest.json`] : [];
  for (const name of manifests) {
    const metadata = name === 'library/images/manifest.json' ? await sampleArtSources() : await readJson(name);
    const entries = Array.isArray(metadata) ? metadata : [metadata.images, metadata.plates, metadata.stills, metadata.assets, metadata.entries].filter(Array.isArray).flat();
    for (const entry of entries) {
      const path = entry.file ?? entry.filename ?? entry.path ?? entry.src;
      if (path) described.set(basename(path), entry);
    }
  }
  const results = {};
  for (const path of paths) {
    const entry = described.get(basename(path));
    if (!entry) continue;
    const project = projects.find((sample) => path.includes(sample.id) || path.includes(sample.id.replace(/^the-/, '')));
    if (!project) continue;
    const target = `${destination}/${path.slice(directory.length + 1)}`;
    const bytes = await readFile(fromRoot(path));
    const [width, height] = imageSize(bytes, extname(path).toLowerCase());
    const standIn = directory === 'library/plates/stills';
    const description = entry?.alt ?? entry?.description;
    const asset = {
      src: `/${target}`, width, height,
      alt: standIn ? `Abstract stand-in${description ? `. ${description}` : ` for ${project.title}`}` : description ?? `Fictional still for ${project.title}`,
      beat: entry.beat, layout: entry.layout, slot: entry.slot, standIn,
    };
    await copy(path, target);
    (results[project.id] ??= []).push(asset);
  }
  return results;
}

const [layouts, palettes, pairs, scales, recipes, samples, canvas, grid, typeRoles, rawFontManifest] = await Promise.all([
  jsons('library/layouts'), jsons('library/palettes'), jsons('library/fontpairs'), jsons('library/scales'),
  jsons('library/recipes'), jsons('library/samples'), readJson('library/tokens/canvas.json'),
  readJson('library/tokens/grid.json'), readJson('library/tokens/type-roles.json'), readJson('fonts/MANIFEST.json'),
]);
const project = samples.find((entry) => entry.id === 'the-pool-at-six');
if (!project || !layouts.length || !palettes.length || !pairs.length || !scales.length) throw new Error('The site needs its sample and layout library.');

await Promise.all(['assets', 'data', 'fonts', 'licenses'].map((directory) => rm(join(output, directory), { recursive: true, force: true })));
const imageData = await collectAssets('library/images', 'assets/stills', samples);
const plates = await collectAssets('library/plates/stills', 'assets/plates', samples, 'library/plates/manifest.json');
const poolPictures = imageData[project.id] ?? plates[project.id] ?? [];
const hero = poolPictures.find(({ src }) => src.endsWith('/pool-empty.jpg')) ?? poolPictures[0];
const poolStill = (id) => poolPictures.find(({ src }) => src.endsWith(`/${id}.jpg`));
const tonePicture = poolStill('detail-pool-sock-and-block') ?? poolStill('pool-ladder');
const proof = [
  { beat: 'cover', label: 'Cover', candidates: ['cover-at-the-waterline', 'cover-room-and-threshold'], picture: hero },
  { beat: 'logline', label: 'Logline', candidates: ['logline-page-turn', 'logline-quiet'] },
  { beat: 'creator-note', candidates: ['creator-first-underwater', 'creator-open-letter'], picture: poolStill('next-pool-last-length-underwater') ?? poolStill('pool-last-length') },
  { beat: 'synopsis', candidates: ['synopsis-direct-sequence', 'synopsis-continuous'] },
  { beat: 'tone', label: 'Tone', candidates: ['tone-in-close-up', 'tone-beside-the-still'], picture: tonePicture },
];
const sampleProofs = {};
const palette = palettes.find((entry) => entry.id === 'pool-light') ?? palettes[0];
const pair = pairs.find((entry) => entry.id === 'instrument-dm') ?? pairs[0];
const scale = scales.find((entry) => entry.id === 'L') ?? scales[0];
const sampleSlides = [];
const proofMetrics = new Map();
for (const { beat, label, candidates, picture } of proof) {
  const layout = candidates.map((id) => layouts.find((entry) => entry.id === id)).find(Boolean);
  if (!layout) continue;
  sampleProofs[beat] = { layout: layout.id, picture: picture?.src };
  if (!label) continue;
  const copy = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text').map((layer) => {
    const key = layer.beat === 'title' ? 'cover' : layer.beat;
    const text = project.rawExpected.find((block) => block.beat === key && block.words <= layer.teaching.maxWords)?.text;
    return [layer.id, key === 'cover' ? project.title : text ?? layer.teaching.placeholder];
  }));
  const pictures = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'image').map((layer) => [layer.id, picture]));
  const slide = resolve({ layout, palette, fontPair: pair, scale, mode: 'night', canvas, grid, typeRoles, copy, pictures });
  for (const box of slide.boxes.filter(({ type }) => type === 'text')) {
    if (!proofMetrics.has(box.fontFile)) {
      const bytes = await readFile(fromRoot(box.fontFile.replace(/\.woff2$/, '.ttf')));
      proofMetrics.set(box.fontFile, readFontMetrics(bytes));
    }
    const measured = fitPositionedText(box, proofMetrics.get(box.fontFile));
    if (measured.fits) box.lines = measured.lines;
  }
  sampleSlides.push({ slide, label });
}
const fontUrl = (path) => `/${path}`;
const sampleMarkup = `<style>${fontStyles(sampleSlides.map(({ slide }) => slide), { fontUrl })}</style>` + sampleSlides.map(({ slide, label }) =>
  `<figure><div class="slide-frame">${renderSlide(slide)}</div><figcaption>${label}</figcaption></figure>`).join('');

const manifest = Array.isArray(rawFontManifest) ? rawFontManifest : rawFontManifest.entries;
const sources = new Set(manifest.filter((entry) => /(?:\.woff2|\/OFL\.txt)$/.test(entry.file)).map((entry) => entry.file));
const availableFonts = new Set(manifest.map((entry) => entry.file));
for (const pair of pairs) for (const face of Object.values(pair.faces)) {
  sources.add(face.preview);
  const metricSource = face.preview.replace(/\.woff2$/, '.ttf');
  if (availableFonts.has(metricSource)) sources.add(metricSource);
}
const names = new Map(pairs.flatMap((pair) => Object.values(pair.faces).map((face) => [dirname(face.preview), face.google])));
const fontCredits = [...sources].filter((path) => path.endsWith('/OFL.txt')).map((path) => ({
  name: escapeHtml(names.get(dirname(path)) ?? basename(dirname(path)).replaceAll('-', ' ')), url: `/${path}`,
})).sort((a, b) => a.name.localeCompare(b.name));
const imageCredits = Object.keys(imageData).length
  ? '<p>Sample stills were generated for Cold Open and are shared under CC0 1.0. The procedural stand-ins are made with Cold Open’s background tool.</p>'
  : '<p>The sample decks use original stand-ins from Cold Open’s background tool, released under CC0 1.0.</p>';

const modules = ['engine', 'color', 'copyin', 'planner', 'code', 'variants', 'render-html', 'render-pptx', 'scrim', 'backdrop', 'site'];
const compiled = (await files('build/compiled')).filter((name) => name.endsWith('.js') && modules.includes(name.split('/')[2]));
let variants = {};
try {
  variants = await readJson('library/variant-index.json');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}


await Promise.all([
  ...compiled.map((path) => copy(path, path.replace('build/compiled/', 'assets/js/'))),
  ...[...sources].map((path) => copy(path)),
  copy('src/site/mark.svg', 'assets/mark.svg'),
  copy('LICENSE', 'licenses/CC0.txt'),
  copy('library/schema/layout.schema.json', 'data/layout.schema.json'),
  copy('library/examples/layout.json', 'data/example-layout.json'),
  write('assets/site.css', `${await readFile(fromRoot('src/site/site.css'), 'utf8')}\n${slideStyles}`),
  writeJson('data/catalog.json', { palettes, pairs, scales, recipes, samples, genres: genres.map(({ id, name, palette, pair }) => ({ id, name, palette, pair })), canvas, grid, typeRoles, images: imageData, plates, sampleProofs }),
  writeJson('data/layouts.json', layouts),
  writeJson('data/variants.json', variants),
  write('index.html', home({ hero, sampleMarkup })),
  write('build/index.html', editor()),
  ...['layouts', 'palettes', 'type'].map((name) => write(`${name}/index.html`, catalog(name))),
  ...['scrim', 'backgrounds'].map((name) => write(`${name}/index.html`, tool(name))),
  write('learn/index.html', learn()),
  write('about/index.html', about(fontCredits, imageCredits)),
]);

for (const path of (await files('public')).filter((name) => name.endsWith('.html'))) {
  if (!/<meta\s+name="robots"\s+content="noindex"\s*\/?\s*>/i.test(await readFile(fromRoot(path), 'utf8'))) {
    throw new Error(`Missing noindex in ${path}`);
  }
}
if (!/^\s*X-Robots-Tag: noindex\s*$/im.test(await readFile(join(output, '_headers'), 'utf8'))) {
  throw new Error('Missing X-Robots-Tag in public/_headers');
}
