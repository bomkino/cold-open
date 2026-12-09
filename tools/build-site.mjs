import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const directory = new URL('../public/', import.meta.url);
const files = await readdir(directory, { recursive: true });
for (const file of files.filter((name) => name.endsWith('.html'))) {
  const html = await readFile(join(directory.pathname, file), 'utf8');
  if (!/<meta\s+name="robots"\s+content="noindex"\s*\/?\s*>/i.test(html)) {
    throw new Error(`Missing noindex in public/${file}`);
  }
}
const headers = await readFile(new URL('_headers', directory), 'utf8');
if (!/^\s*X-Robots-Tag: noindex\s*$/im.test(headers)) {
  throw new Error('Missing X-Robots-Tag in public/_headers');
}
