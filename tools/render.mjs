import { mkdir, stat } from 'node:fs/promises';
import { basename, dirname, relative, resolve } from 'node:path';
import { chromium } from 'playwright';

const [input = 'public/index.html', output = 'build/renders/index.png'] = process.argv.slice(2);
const requested = resolve(input);
const publicRoot = resolve('public');
const insidePublic = !relative(publicRoot, requested).startsWith('..');
const root = insidePublic ? publicRoot : dirname(requested);
const origin = 'http://cold-open-render.local';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.route(`${origin}/**`, async (route) => {
    const raw = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/+/, '');
    let path = resolve(root, raw);
    if (relative(root, path).startsWith('..')) {
      await route.fulfill({ status: 404 });
      return;
    }
    const entry = await stat(path).catch(() => undefined);
    if (entry?.isDirectory()) path = resolve(path, 'index.html');
    if (!(await stat(path).catch(() => undefined))?.isFile()) await route.fulfill({ status: 404 });
    else await route.fulfill({ path });
  });
  await page.goto(`${origin}/${insidePublic ? relative(root, requested) : basename(requested)}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await mkdir(dirname(output), { recursive: true });
  await page.screenshot({ path: output, fullPage: !insidePublic });
} finally {
  await browser.close();
}
