import { readdir } from 'node:fs/promises';

const directory = new URL('./asset-generators/', import.meta.url);
const entries = await readdir(directory).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const files = entries.filter((name) => name.endsWith('.mjs')).sort();
for (const file of files) {
  const { generate } = await import(new URL(file, directory).href);
  await generate();
}
console.log(`Ran ${files.length} asset generators.`);
