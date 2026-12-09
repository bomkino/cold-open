import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const [input = 'public/index.html', output = 'build/renders/index.png'] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(pathToFileURL(resolve(input)).href);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await mkdir(dirname(output), { recursive: true });
  await page.screenshot({ path: output });
} finally {
  await browser.close();
}
