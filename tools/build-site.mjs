import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve } from '../build/compiled/engine/index.js';
import { fitPositionedText } from '../build/compiled/engine/text-fit.js';
import { readFontMetrics } from '../build/compiled/engine/text-metrics.js';
import { escapeHtml, fontStyles, printPageStyles, renderSlide, slideStyles } from '../build/compiled/render-html/index.js';
import { genres } from '../build/compiled/planner/index.js';
import { gallerySlide } from '../build/compiled/site/shared.js';
import { about, catalog, editor, home, learn, tool } from '../src/site/pages.mjs';
import { sampleArtSources } from './sample-art.mjs';
import { imageSize } from './image-size.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';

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
const variants = await readJson('library/variant-index.json').catch((error) => {
  if (error.code !== 'ENOENT') throw error;
  return {};
});
const layoutExamples = await compileLayoutExamples(layouts, samples, await readJson('library/images/manifest.json'));

await Promise.all(['assets', 'data', 'fonts', 'licenses'].map((directory) => rm(join(output, directory), { recursive: true, force: true })));
const imageData = await collectAssets('library/images', 'assets/stills', samples);
const plates = await collectAssets('library/plates/stills', 'assets/plates', samples, 'library/plates/manifest.json');
const designSource = await readJson('library/images/deck-art.json');
const sampleDesigns = {};
for (const [id, design] of Object.entries(designSource)) {
  const film = samples.find((sample) => sample.id === id);
  if (!film) throw new Error(`Sample artwork refers to an unknown project ${id}.`);
  if (design.style && (!palettes.some(({ id }) => id === design.style.palette) || !pairs.some(({ id }) => id === design.style.pair) ||
      !scales.some(({ id }) => id === design.style.size) || !['day', 'night'].includes(design.style.mode))) {
    throw new Error(`Sample artwork ${id} has an unknown style.`);
  }
  const pages = {};
  for (const [beat, page] of Object.entries(design.pages)) {
    const layout = layouts.find((layout) => layout.id === page.layout && layout.beat === beat && layout.deckTypes.includes(film.deckType));
    if (!layout) throw new Error(`The sample ${id} cannot use ${page.layout} for ${beat}.`);
    const keptVariant = (variant) => {
      if (variant && !variants[layout.id]?.some(({ id }) => id === variant)) {
        throw new Error(`The sample ${id} uses a variant that was not kept: ${variant}.`);
      }
      return variant;
    };
    const mapPictures = (pictures = {}) => Object.fromEntries(Object.entries(pictures).map(([slot, assetId]) => {
      const picture = imageData[id]?.find(({ src }) => src.endsWith(`/${assetId}.jpg`));
      if (!picture || !layout.layers.some((layer) => layer.type === 'image' && layer.id === slot)) {
        throw new Error(`Sample artwork ${id}/${assetId} cannot fill ${page.layout}/${slot}.`);
      }
      return [slot, picture.src];
    }));
    const cues = page.cues?.map(({ text, pictures, variant }) => ({ text, pictures: mapPictures(pictures), variant: keptVariant(variant) }));
    pages[beat] = { layout: layout.id, pictures: mapPictures(page.pictures), cues, variant: keptVariant(page.variant) };
  }
  sampleDesigns[id] = { opening: design.opening, style: design.style, pages };
}

const poolPictures = imageData[project.id] ?? [];
const featured = sampleDesigns[project.id].pages;
const hero = poolPictures.find(({ src }) => src === featured.cover.pictures['opening-waterline']);
const proof = [ ['cover', 'Cover'], ['logline', 'Logline'], ['tone', 'Tone'] ];
const palette = palettes.find((entry) => entry.id === 'pool-light') ?? palettes[0];
const pair = pairs.find((entry) => entry.id === 'instrument-dm') ?? pairs[0];
const scale = scales.find((entry) => entry.id === 'L') ?? scales[0];
const sampleSlides = [];
const proofMetrics = new Map();
async function fitProofLines(slide) {
  for (const box of slide.boxes.filter(({ type }) => type === 'text')) {
    if (!proofMetrics.has(box.fontFile)) {
      const bytes = await readFile(fromRoot(box.fontFile.replace(/\.woff2$/, '.ttf')));
      proofMetrics.set(box.fontFile, readFontMetrics(bytes));
    }
    const measured = fitPositionedText(box, proofMetrics.get(box.fontFile));
    if (measured.fits) box.lines = measured.lines;
  }
}

for (const [beat, label] of proof) {
  const design = featured[beat];
  const layout = layouts.find((layout) => layout.id === design.layout);
  const copy = Object.fromEntries(layout.layers.filter((layer) => layer.type === 'text').map((layer) => {
    const key = layer.beat === 'title' ? 'cover' : layer.beat;
    const text = project.rawExpected.find((block) => block.beat === key && block.words <= layer.teaching.maxWords)?.text;
    return [layer.id, key === 'cover' ? project.title : text ?? layer.teaching.placeholder];
  }));
  const pictures = Object.fromEntries(Object.entries(design.pictures).map(([slot, src]) => [slot, poolPictures.find((picture) => picture.src === src)]));
  const slide = resolve({ layout, palette, fontPair: pair, scale, mode: 'night', canvas, grid, typeRoles, copy, pictures });
  await fitProofLines(slide);
  sampleSlides.push({ slide, label });
}
const siteCatalog = { palettes, pairs, scales, recipes, samples,
  genres: genres.map(({ id, name, palette, pair }) => ({ id, name, palette, pair })),
  canvas, grid, typeRoles, images: imageData, plates, sampleDesigns, layoutExamples };
const layoutLines = {};
for (const [index, layout] of layouts.entries()) {
  const example = layoutExamples[layout.id];
  if (!example) continue;
  const sample = samples.find(({ id }) => id === example.sample);
  const slide = gallerySlide(siteCatalog, layout, sample, index, example);
  await fitProofLines(slide);
  layoutLines[layout.id] = Object.fromEntries(slide.boxes.filter(({ type, lines }) => type === 'text' && lines)
    .map(({ id, lines }) => [id, lines]));
}
const fontUrl = (path) => `/${path}`;
const sampleMarkup = `<style>${fontStyles(sampleSlides.map(({ slide }) => slide), { fontUrl })}</style>` + sampleSlides.map(({ slide, label }) =>
  `<figure><div class="slide-frame">${renderSlide(slide)}</div><figcaption>${label}</figcaption></figure>`).join('');
const otherSamples = samples.filter(({ id }) => id !== project.id).map(({ id, title, deckType }) => ({
  title: escapeHtml(title), format: escapeHtml(recipes.find(({ id: format }) => format === deckType).name),
  href: `/build/?sample=${encodeURIComponent(id)}&amp;view=deck`,
}));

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
  ? '<p>Sample stills were generated for Cold Open and are shared under CC0 1.0. The abstract placeholder images are made with Cold Open’s background tool.</p>'
  : '<p>The sample decks use original stand-ins from Cold Open’s background tool, released under CC0 1.0.</p>';

const modules = ['engine', 'color', 'copyin', 'planner', 'code', 'variants', 'render-html', 'render-pptx', 'scrim', 'backdrop', 'site'];
const compiled = (await files('build/compiled')).filter((name) => name.endsWith('.js') && modules.includes(name.split('/')[2]));

await Promise.all([
  ...compiled.map((path) => copy(path, path.replace('build/compiled/', 'assets/js/'))),
  ...[...sources].map((path) => copy(path)),
  copy('src/site/mark.svg', 'assets/mark.svg'),
  copy('LICENSE', 'licenses/CC0.txt'),
  copy('library/schema/layout.schema.json', 'data/layout.schema.json'),
  copy('library/examples/layout.json', 'data/example-layout.json'),
  write('assets/site.css', `${await readFile(fromRoot('src/site/site.css'), 'utf8')}\n${slideStyles}\n${printPageStyles}`),
  writeJson('data/catalog.json', siteCatalog),
  writeJson('data/layout-lines.json', layoutLines),
  writeJson('data/layouts.json', layouts),
  writeJson('data/variants.json', variants),
  write('index.html', home({ hero, sampleMarkup, otherSamples })),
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
