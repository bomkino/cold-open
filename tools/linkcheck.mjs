import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const origin = 'https://cold-open.invalid';
const html = new Map();
for (const path of (await readdir(root, { recursive: true })).filter((entry) => entry.endsWith('.html'))) {
  html.set(path, await readFile(join(root, path), 'utf8'));
}

let checked = 0;
const problems = [];
for (const [path, source] of html) {
  const route = path.replace(/index\.html$/, '');
  const references = Array.from(source.matchAll(/\b(?:href|src)="([^"]+)"/g), (match) => match[1]);
  for (const value of references) {
    if (value.startsWith('data:')) continue;
    const url = new URL(value.replaceAll('&amp;', '&'), `${origin}/${route}`);
    if (url.origin !== origin) {
      problems.push(`${path}: ${value} leaves the site`);
      continue;
    }
    const pathname = decodeURIComponent(url.pathname);
    const target = join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    if (!existsSync(target)) {
      problems.push(`${path}: ${value} does not exist`);
      continue;
    }
    if (url.hash) {
      const destination = html.get(relative(root, target));
      const id = decodeURIComponent(url.hash.slice(1));
      if (!destination?.includes(`id="${id}"`)) problems.push(`${path}: ${value} has no matching ID`);
    }
    checked++;
  }
}

const stylesheet = 'assets/site.css';
const contents = await readFile(join(root, stylesheet), 'utf8');
for (const match of contents.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
  const value = match[1];
  if (value.startsWith('data:')) continue;
  const url = new URL(value, `${origin}/${dirname(stylesheet)}/`);
  if (url.origin !== origin || !existsSync(join(root, decodeURIComponent(url.pathname)))) problems.push(`${stylesheet}: ${value} is unavailable`);
  checked++;
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`${checked} local links and assets checked across ${html.size} pages.`);
}
