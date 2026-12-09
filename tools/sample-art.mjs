import { readJson } from './schema.mjs';

export async function sampleArtSources() {
  const [images, { prompts }] = await Promise.all([
    readJson('library/images/manifest.json'), readJson('library/images/prompts.json'),
  ]);
  const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]));
  return images.map((image) => {
    const prompt = byId.get(image.id) ?? byId.get(image.id.replace(/^(?:detail|next|third)-/u, ''));
    const metadata = prompt?.film === image.film ? { layout: prompt.layout, slot: prompt.slot } : {};
    return { ...image, ...metadata, src: image.file };
  });
}
