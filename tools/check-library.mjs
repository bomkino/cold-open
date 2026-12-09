import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { deriveGrid, inside, inPixels } from '../src/engine/grid.ts';
import { contrast, toHex } from '../src/color/index.ts';
import { readJson } from './schema.mjs';
import { loadLibrary } from './library.mjs';

export const contrastPairs = [
  ['ink', 'paper', 4.5], ['ink-muted', 'paper', 4.5], ['accent', 'paper', 3],
  ['accent-ink', 'accent', 4.5], ['ink-on-picture', 'picture-scrim', 4.5],
];

export function auditLayout(layout, canvas, grid) {
  const issues = [];
  const ids = new Set();
  for (const layer of layout.layers) {
    if (ids.has(layer.id)) issues.push(`${layer.id} is duplicated.`);
    ids.add(layer.id);
    if (Object.values(layer.box).some((value) => !Number.isInteger(value)) &&
        !(layer.type === 'shape' && layer.intentionalGridBreak)) issues.push(`${layer.id} is off the fine grid.`);
    if (!inside(canvas, inPixels(layer.box, grid.step))) issues.push(`${layer.id} clips the stage.`);
    if (layer.type === 'text') {
      if (layer.teaching.minWords > layer.teaching.maxWords) issues.push(`${layer.id} has an inverted word budget.`);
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
    for (const entry of records) {
      if (names.has(entry.file)) issues.push(`${entry.file} has duplicate manifest rows.`);
      names.add(entry.file);
      const data = await readFile(entry.file).catch((error) => {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      });
      if (!entry.license || !entry.source || !entry.sha256 || !data ||
          createHash('sha256').update(data).digest('hex') !== entry.sha256) issues.push(`${entry.file} is missing matching license evidence or bytes.`);
      if (file.startsWith('fonts/') && !entry.file.endsWith('OFL.txt')) {
        if (!await stat(`${entry.file.slice(0, entry.file.lastIndexOf('/'))}/OFL.txt`).catch(() => false)) issues.push(`${entry.file} is missing an adjacent OFL license.`);
      }
    }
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

export async function checkLibrary() {
  const library = await loadLibrary();
  deriveGrid(library.canvas, library.grid);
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
  if (issues.length) console.error(issues.join('\n'));
  console.log(`${library.layouts.length} masters, ${library.palettes.length} palettes, ${library.pairs.length} font pairs. Minimum palette contrast ${minimum.toFixed(2)}:1.`);
  return issues;
}

if (process.argv[1]?.endsWith('/check-library.mjs')) process.exitCode = (await checkLibrary()).length ? 1 : 0;
