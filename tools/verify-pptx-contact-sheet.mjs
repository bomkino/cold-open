import { readFile, readdir } from 'node:fs/promises';
import { dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const html = resolve(process.argv[2] ?? 'build/pptx-fixture/fixture.html');
const images = resolve(process.argv[3] ?? dirname(html));
const name = parse(html).name;
const files = (await readdir(images)).filter((file) => file.startsWith(`${name}-slide-`) && file.endsWith('.png')).sort();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const outside = (path) => isAbsolute(path) || path === '..' || path.startsWith(`..${sep}`);
  const root = outside(relative(process.cwd(), html)) ? dirname(html) : process.cwd();
  const origin = 'http://localhost';
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const file = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (url.origin !== origin || outside(relative(root, file))) return route.abort();
    try {
      await route.fulfill({ path: file });
    } catch {
      await route.fulfill({ status: 404, body: 'File unavailable.' });
    }
  });
  const path = relative(root, html).split(sep).map(encodeURIComponent).join('/');
  await page.goto(`${origin}/${path}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (image) => image.decode()));
  });
  const slides = page.locator('.co-slide');
  const count = await slides.count();
  if (!count || count !== files.length) throw new Error(`Expected equal HTML and LibreOffice slide counts for ${name}.`);

  const rows = [];
  for (let index = 0; index < count; index++) {
    const screenshot = await slides.nth(index).screenshot({ path: join(images, `${name}-html-${index + 1}.png`) });
    const rendered = await readFile(join(images, files[index]));
    rows.push({ html: screenshot.toString('base64'), pptx: rendered.toString('base64') });
  }
  const slideWidth = Math.ceil((await slides.first().boundingBox()).width);
  await page.setViewportSize({ width: 1512, height: 960 });
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">
<title>PowerPoint export comparison</title>
<style>
body{margin:24px;background:#262928;color:#f7f7f4;font:16px system-ui,sans-serif}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:auto}
h1{grid-column:1/-1;font-size:18px;margin:0}
h2{font-size:15px;margin:0}
img{display:block;width:100%;height:auto}
</style><main><h1>PowerPoint export comparison</h1>
<h2>HTML</h2><h2>LibreOffice</h2>
${rows.map((row, index) => `<img src="data:image/png;base64,${row.html}" alt="HTML slide ${index + 1}">
<img src="data:image/png;base64,${row.pptx}" alt="LibreOffice slide ${index + 1}">`).join('')}
</main></html>`);
  await page.screenshot({ path: join(images, `${name}-contact.png`), fullPage: true });
  if (process.argv.includes('--full-size')) {
    await page.setViewportSize({ width: slideWidth * 2 + 62, height: 960 });
    await page.screenshot({ path: join(images, `${name}-full-size.png`), fullPage: true });
  }
} finally {
  await browser.close();
}
