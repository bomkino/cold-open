import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { readJson } from '../schema.mjs';

const committedSource = 'https://raw.githubusercontent.com/bomkino/cold-open/refs/heads/codex/overnight-1/';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function generate() {
  const manifest = await readJson('library/images/manifest.json');
  for (const image of manifest) {
    if (!/^library\/images\/[a-z\d-]+\/[a-z\d-]+\.jpg$/u.test(image.file) ||
        image.source !== committedSource + image.file) {
      throw new Error(`Invalid committed image reference: ${image.id}`);
    }
    const existing = await readFile(image.file).catch((error) => {
      if (error.code === 'ENOENT') return undefined;
      throw error;
    });
    if (existing && sha256(existing) === image.sha256) continue;
    const response = await fetch(image.source, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Cannot restore ${image.id}: HTTP ${response.status}.`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (sha256(bytes) !== image.sha256) throw new Error(`Restored image hash differs for ${image.id}.`);
    await mkdir(dirname(image.file), { recursive: true });
    await writeFile(image.file, bytes);
  }
}
