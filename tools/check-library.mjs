import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { deriveGrid, inside, inPixels, layoutGeometry, paperSizes } from '../src/engine/grid.ts';
import { contrast, toHex } from '../src/color/index.ts';
import { paletteContrastPairs } from '../src/color/still-palette.ts';
import { readJson } from './schema.mjs';
import { loadFaces, loadLibrary } from './library.mjs';
import { imageSize } from './image-size.mjs';
import { compileLayoutExamples } from './layout-examples.mjs';

export const contrastPairs = paletteContrastPairs;

export function auditLayout(layout, fallbackCanvas, fallbackGrid) {
  const { canvas, grid } = layoutGeometry(layout, fallbackCanvas, fallbackGrid);
  const issues = [];
  if (layout.paper && (layout.deckTypes.some((type) => type !== 'one-sheet') ||
      !['one-sheet', 'other-notes'].includes(layout.beat))) {
    issues.push('A portrait layout needs a One-sheet or continuation beat.');
  }
  const ids = new Set();
  for (const layer of layout.layers) {
    if (ids.has(layer.id)) issues.push(`${layer.id} is duplicated.`);
    ids.add(layer.id);
    if (Object.values(layer.box).some((value) => !Number.isInteger(value)) &&
        !(layer.type === 'shape' && layer.intentionalGridBreak)) issues.push(`${layer.id} is off the fine grid.`);
    if (!inside(canvas, inPixels(layer.box, grid.step))) issues.push(`${layer.id} clips the stage.`);
    if (layer.type === 'text') {
      if (layer.teaching.minWords > layer.teaching.maxWords) issues.push(`${layer.id} has an inverted word budget.`);
      if (layer.hideWhenEmpty && layer.teaching.minWords > 0) issues.push(`${layer.id} hides a required text slot.`);
      if (!layer.teaching.example.trim() || !layer.teaching.caveat.trim()) issues.push(`${layer.id} must teach with an example and caveat.`);
    }
  }
  const text = layout.layers.filter((layer) => layer.type === 'text');
  for (const [index, first] of text.entries()) for (const second of text.slice(index + 1)) {
    if (first.box.x < second.box.x + second.box.w && second.box.x < first.box.x + first.box.w &&
        first.box.y < second.box.y + second.box.h && second.box.y < first.box.y + first.box.h) {
      issues.push(`${first.id} collides with ${second.id}.`);
    }
  }
  return issues;
}

export function auditPalettes(palettes) {
  const issues = [];
  let minimum = Infinity;
  for (const palette of palettes) for (const [mode, roles] of Object.entries(palette.colors)) {
    for (const [front, back, floor] of contrastPairs) {
      const ratio = contrast(toHex(roles[front]), toHex(roles[back]));
      minimum = Math.min(minimum, ratio);
      if (ratio < floor) issues.push(`${palette.id}/${mode} ${front} on ${back}: ${ratio.toFixed(2)} < ${floor}.`);
    }
  }
  return { issues, minimum };
}

export async function auditManifests({ images = true, fonts = true } = {}) {
  const manifestFiles = [images && 'library/images/manifest.json', images && 'library/plates/manifest.json', fonts && 'fonts/MANIFEST.json'].filter(Boolean);
  const issues = [];
  for (const file of manifestFiles) {
    const manifest = await readJson(file).catch((error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const records = Array.isArray(manifest) ? manifest : [...(manifest.overlays ?? []), ...(manifest.stills ?? [])]
      .map((entry) => ({ ...entry, file: `library/plates/${entry.file}` }));
    const names = new Set();
    const generated = file === 'library/images/manifest.json';
    const generatedIds = new Set();
    const generatedHashes = new Set();
    let generatedSize = 0;
    for (const entry of records) {
      if (names.has(entry.file)) issues.push(`${entry.file} has duplicate manifest rows.`);
      names.add(entry.file);
      const data = await readFile(entry.file).catch((error) => {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      });
      if (!entry.license || !entry.source || !entry.sha256 || !data ||
          createHash('sha256').update(data).digest('hex') !== entry.sha256) issues.push(`${entry.file} is missing matching license evidence or bytes.`);
      if (generated && data) {
        if (generatedIds.has(entry.id) || generatedHashes.has(entry.sha256)) issues.push(`${entry.file} repeats a generated image ID or digest.`);
        generatedIds.add(entry.id);
        generatedHashes.add(entry.sha256);
        generatedSize += data.length;
        if (entry.file !== `library/images/${entry.film}/${entry.id}.jpg` || entry.license !== 'CC0-1.0' ||
            entry.kind !== 'generated, fictional' || !entry.prompt || !entry.tool || !entry.alt || !/^\d{4}-\d{2}-\d{2}$/u.test(entry.date ?? '')) {
          issues.push(`${entry.file} has incomplete generated-still provenance.`);
        }
        try {
          const [width, height] = imageSize(data, '.jpg');
          if (entry.width !== width || entry.height !== height || Math.max(width, height) < 1600 || data.length >= 250_000) {
            issues.push(`${entry.file} misses its declared dimensions, long-edge floor, or 250 KB limit.`);
          }
        } catch {
          issues.push(`${entry.file} is not a readable JPEG.`);
        }
      }
      if (file.startsWith('fonts/') && !entry.file.endsWith('OFL.txt')) {
        if (!await stat(`${entry.file.slice(0, entry.file.lastIndexOf('/'))}/OFL.txt`).catch(() => false)) issues.push(`${entry.file} is missing an adjacent OFL license.`);
      }
    }
    if (generatedSize >= 80_000_000) issues.push('The generated-still library must stay under 80 MB.');
  }
  return issues;
}

export function auditTypeScales(scales, typeRoles) {
  const issues = [];
  for (const scale of scales) for (const [role, tokens] of Object.entries(typeRoles)) {
    const size = scale.roles[role]?.size;
    if (size === undefined || size < tokens.minimum) issues.push(`${scale.id}/${role} misses its type floor (${tokens.minimum}px).`);
  }
  return issues;
}

async function auditPicturePrompts(layouts) {
  const [{ prompts }, designs] = await Promise.all([
    readJson('library/images/prompts.json'), readJson('library/images/deck-art.json'),
  ]);
  const issues = [];
  const masters = new Map(prompts.filter(({ use }) => use === 'master').map((row) => [`${row.layout}/${row.slot}`, row]));
  const samples = new Set(prompts.filter(({ use, prompt }) => use === 'sample' && prompt?.trim()).map((row) => `${row.film}/${row.layout}/${row.slot}`));
  for (const layout of layouts) for (const layer of layout.layers) {
    if (layer.type !== 'image') continue;
    const key = `${layout.id}/${layer.id}`;
    const prompt = masters.get(key);
    if (!prompt?.prompt?.trim() || !Number.isFinite(prompt.ratio) || Math.abs(prompt.ratio - layer.aspect) > 0.005) {
      issues.push(`${key} needs a master picture brief at its intended ratio.`);
    }
  }
  for (const [sample, design] of Object.entries(designs)) for (const page of Object.values(design.pages)) {
    const slots = new Set([page.pictures ?? {}, ...(page.cues ?? []).map(({ pictures }) => pictures)].flatMap((pictures) => Object.keys(pictures)));
    for (const slot of slots) {
      const key = `${sample}/${page.layout}/${slot}`;
      if (!samples.has(key)) issues.push(`${key} needs a sample picture brief.`);
    }
  }
  return issues;
}

export async function checkLibrary() {
  const library = await loadLibrary();
  for (const { canvas, grid } of [library, ...Object.values(paperSizes)]) deriveGrid(canvas, grid);
  const issues = await auditManifests();
  const { minimum, issues: paletteIssues } = auditPalettes(library.palettes);
  issues.push(...paletteIssues);
  const ids = new Set();
  for (const layout of library.layouts) {
    if (ids.has(layout.id)) issues.push(`Duplicate master ${layout.id}.`);
    ids.add(layout.id);
    issues.push(...auditLayout(layout, library.canvas, library.grid).map((issue) => `${layout.id}: ${issue}`));
  }
  issues.push(...auditTypeScales(library.scales, library.typeRoles));
  issues.push(...await auditPicturePrompts(library.layouts));
  const metrics = await loadFaces(library.pairs);
  const faces = new Map(library.pairs.flatMap((pair) => Object.values(pair.faces).map((face) => [`${face.preview}/${face.weight}`, face])));
  for (const face of faces.values()) {
    const weight = metrics.get(face.preview)?.weightClass;
    if (weight !== face.weight) issues.push(`${face.preview} declares weight ${face.weight} but the font uses ${weight ?? 'an unknown weight'}.`);
  }
  try {
    const examples = await compileLayoutExamples(library.layouts, library.samples, await readJson('library/images/manifest.json'));
    for (const layout of library.layouts) for (const layer of layout.layers) {
      if (layer.type === 'image' && !examples[layout.id]?.pictures[layer.id]) {
        issues.push(`${layout.id}/${layer.id} needs a default image from its sample film.`);
      }
    }
  } catch (error) {
    issues.push(error.message);
  }
  if (issues.length) console.error(issues.join('\n'));
  console.log(`${library.layouts.length} masters, ${library.palettes.length} palettes, ${library.pairs.length} font pairs. Minimum palette contrast ${minimum.toFixed(2)}:1.`);
  return issues;
}

if (process.argv[1]?.endsWith('/check-library.mjs')) process.exitCode = (await checkLibrary()).length ? 1 : 0;
