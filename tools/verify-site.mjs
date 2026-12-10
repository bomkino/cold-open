import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve, relative } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { toHex } from '../src/color/index.ts';
import { verifyPortraits } from './verify-portrait.mjs';

const exec = promisify(execFile);
const artifact = 'build/site-proof';
const root = resolve('public');
const designs = JSON.parse(await readFile('library/images/deck-art.json', 'utf8'));
const origin = 'http://cold-open-site.test';
const routes = ['/', '/build/', '/layouts/', '/palettes/', '/type/', '/scrim/', '/backgrounds/', '/learn/', '/about/'];
const sequenceLength = process.argv.includes('--sequence') ? 5 : 1;
const screenSizes = [{width:390,height:844},{width:768,height:1024},{width:1280,height:860},{width:1920,height:1080}];
const type = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json', '.woff2':'font/woff2', '.ttf':'font/ttf', '.png':'image/png', '.jpg':'image/jpeg',
  '.svg':'image/svg+xml', '.txt':'text/plain; charset=utf-8',
};
const failures = [];
const observations = [];
const keep = new Set(['/', '/build/', '/layouts/', '/type/', '/scrim/']);
await mkdir(artifact, { recursive: true });
const browser = await chromium.launch({headless:true});

async function newProof(context, name) {
  const page = await context.newPage();
  page.on('pageerror', (error) => failures.push(`${name}: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') failures.push(`${name}: ${message.text()}`); });
  page.on('response', (response) => { if (response.status() >= 400) failures.push(`${name}: ${response.status()} ${new URL(response.url()).pathname}`); });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      failures.push(`${name}: requested ${url.origin}`);
      await route.abort();
      return;
    }
    let file = resolve(root, decodeURIComponent(url.pathname).replace(/^\/+/, ''));
    const fromRoot = relative(root, file);
    if (fromRoot.startsWith('..')) {
      await route.fulfill({status:404});
      return;
    }
    if ((await stat(file).catch(()=>undefined))?.isDirectory()) file = join(file,'index.html');
    if (!(await stat(file).catch(()=>undefined))?.isFile()) await route.fulfill({status:404});
    else await route.fulfill({path:file,contentType:type[extname(file)]});
  });
  return page;
}

try {
  for (const viewport of screenSizes) {
    const context = await browser.newContext({viewport,reducedMotion:'reduce'});
    for (const path of routes) {
      const name = `${path === '/' ? 'home' : path.slice(1,-1)}-${viewport.width}`;
      const page = await newProof(context, name);
      const transfer = [];
      page.on('response', (response) => {
        if (path === '/' && response.request().resourceType() !== 'font') transfer.push(response.body().then((body) => body.byteLength));
      });
      try {
        await page.goto(origin+path, {waitUntil:'networkidle'});
        await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
        const inspection = await page.evaluate(() => ({
          title:document.title,
          noindex:document.querySelector('meta[name=robots]')?.content.includes('noindex'),
          headings:document.querySelectorAll('main h1').length,
          overflow:document.documentElement.scrollWidth > innerWidth + 1,
          reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
        }));
        assert.equal(inspection.noindex,true,`${name} must be noindex.`);
        assert.equal(inspection.headings,1,`${name} needs one main heading.`);
        assert.equal(inspection.overflow,false,`${name} overflows horizontally.`);
        assert.equal(inspection.reduced,true);
        const bytes = transfer.length ? (await Promise.all(transfer)).reduce((sum,value)=>sum+value,0) : undefined;
        if (bytes) assert.ok(bytes < 1_000_000,`${name} weighs ${bytes} bytes before fonts.`);
        observations.push({path,viewport,...inspection,bytesBeforeFonts:bytes});
        if (keep.has(path)) await page.screenshot({path:`${artifact}/${name}.jpg`,type:'jpeg',quality:85,animations:'disabled'});
        if (path === '/layouts/' && viewport.width === 390) {
          const gallery = page.locator('#catalog-list [data-layout]');
          await gallery.first().waitFor();
          assert.equal(await gallery.first().getAttribute('data-layout'), 'cover-the-cold-open');
          assert.equal(await gallery.nth(1).getAttribute('data-layout'), 'creator-first-underwater');
          const count = await gallery.count();
          await page.locator('#family-filter').selectOption('animation');
          assert.ok(await gallery.count() < count);
          assert.match(await gallery.first().getAttribute('data-layout'), /^animated-|^style-frame-/u);
          await page.locator('#family-filter').selectOption('all');
          assert.equal(await gallery.count(), count);
          assert.equal(await gallery.first().getAttribute('data-layout'), 'cover-the-cold-open');
        }
      } finally {
        await page.close();
      }
    }
    await context.close();
  }

  const context = await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,reducedMotion:'reduce'});
  const page = await newProof(context,'paste to PowerPoint');
  await page.goto(origin+'/',{waitUntil:'networkidle'});
  await page.keyboard.press('Tab');
  const skip = await page.evaluate(() => document.activeElement?.getAttribute('href'));
  assert.equal(skip,'#main','First keyboard focus must give a way past the navigation.');
  const writing = 'After the Last Ferry\n\nA driver must answer one last call before the route closes.\n\nWorld: At high water the landing shortens to one metal step. On dry days the passengers queue on the exposed boards.\nTone: The suspense rides on wet boots up the steps and the last bell before the ferry leaves.\nStory: She parks the bus and walks down the causeway.';
  await page.locator('#start-copy').fill(writing);
  await page.getByRole('button',{name:'Build my deck'}).press('Enter');
  await page.waitForURL((url) => url.pathname === '/build/' && url.searchParams.get('from') === 'home');
  await page.waitForFunction((expected) => document.querySelector('#source-copy')?.value === expected, writing, {timeout:10_000});
  assert.equal(await page.locator('#source-copy').inputValue(),writing);
  await page.getByRole('button', {name:'Replace with sample writing', exact:true}).waitFor({state:'visible'});
  await page.locator('#sort-writing').press('Enter');
  await page.locator('#assignments').waitFor({state:'visible'});
  assert.equal(await page.locator('#blocks > li').count(),5);
  assert.equal(await page.locator('#blocks select').first().inputValue(),'cover');
  assert.equal(await page.locator('#blocks .assignment-text').first().textContent(),'After the Last Ferry');
  await page.locator('#stills').selectOption('no');
  await page.getByRole('button',{name:/preview my deck/i}).press('Enter');
  await page.locator('#preview').waitFor({state:'visible'});
  const count = await page.locator('#pages .co-slide').count();
  assert.ok(count >= 4,`The preview only has ${count} pages.`);
  const draftPages = await page.locator('#pages .co-slide').evaluateAll((slides) => slides.filter((slide) =>
    slide.querySelector('.co-copy[data-empty-beat]:not([data-empty-beat="page-heading"]):not([data-role="folio"])')).length);
  assert.ok(draftPages > 0, 'This short paste needs writing prompts on several pages.');
  assert.match(await page.locator('#draft-status').textContent(), new RegExp(`^${draftPages} pages?\\b`));
  assert.match(await page.locator('#pptx').textContent(), /PowerPoint draft/);
  assert.match(await page.locator('#print').textContent(), /draft PDF/);
  const inspectorTrigger = page.getByRole('button', {name:/Inspect page.*Page 1 ·/});
  await inspectorTrigger.press('Enter');
  const inspector = page.getByRole('dialog', {name:/Page 1 ·/});
  await inspector.waitFor({state:'visible'});
  assert.ok((await inspector.locator('.co-slide').boundingBox()).width <= screenSizes[0].width);
  await inspector.getByRole('button', {name:'100%',exact:true}).press('Enter');
  const inspectSurface = inspector.getByRole('region', {name:'Slide preview'});
  assert.equal((await inspectSurface.locator('.co-slide').boundingBox()).width, 1920);
  const inspectStart = await inspectSurface.evaluate((surface) => surface.scrollLeft);
  await inspectSurface.press('ArrowRight');
  await page.waitForFunction((start) => document.querySelector('.slide-inspector-viewport').scrollLeft > start, inspectStart);
  await page.screenshot({path:`${artifact}/editor-mobile-native-inspector.jpg`,type:'jpeg',quality:86,animations:'disabled'});
  await page.keyboard.press('Escape');
  await inspector.waitFor({state:'hidden'});
  assert.equal(await inspectorTrigger.evaluate((button) => button === document.activeElement), true, 'Closing the inspector returns focus to its action.');
  const waiting = page.waitForEvent('download');
  await page.locator('#pptx').press('Enter');
  const deck = await waiting;
  await deck.saveAs(`${artifact}/paste-from-home.pptx`);
  await exec('unzip',['-tqq',`${artifact}/paste-from-home.pptx`]);
  const { stdout: coverXml } = await exec('unzip', ['-p', `${artifact}/paste-from-home.pptx`, 'ppt/slides/slide1.xml']);
  const coverCopy = [...coverXml.matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/gu)].map(([, text]) => text).join(' ');
  assert.match(coverCopy, /After the Last Ferry/u, 'The unlabeled title must reach the editable exported cover.');
  await page.screenshot({path:`${artifact}/editor-mobile-journey.jpg`,type:'jpeg',quality:86,animations:'disabled'});
  observations.push({journey:'Keyboard access, home paste, draft count, native slide inspection and PowerPoint download',slides:count,draftPages});
  await page.locator('#stills').selectOption('yes');
  await page.locator('#pictures').setInputFiles('library/images/the-tide-has-a-timetable/tide-overland-wait.jpg');
  await page.getByText('1 picture ready.', {exact:true}).waitFor({state:'visible'});
  await page.locator('#pages img[src^="blob:"]').first().waitFor({state:'visible'});
  const localPictures = await page.locator('#pages img[src^="blob:"]').count();
  assert.equal(localPictures,1,'A local picture should fill one frame in the deck.');
  const frames = await page.locator('#pages .co-slide').evaluateAll((slides) => slides.map((slide) => [...slide.querySelectorAll('.co-image')].map((frame) => frame.querySelector('img')?.src)));
  assert.equal(frames[0].length,1,'One supplied picture needs a single-image cover.');
  assert.match(frames[0][0],/^blob:/u);
  assert.ok(frames.slice(1).every((pictures) => pictures.length === 0),'The one-photo deck should continue on text-first pages, including tone and world.');
  const localDownload = page.waitForEvent('download');
  await page.locator('#pptx').press('Enter');
  const localDraft = await localDownload;
  const localPath = `${artifact}/one-local-picture.pptx`;
  await localDraft.saveAs(localPath);
  const localSlidePictures = await Promise.all(frames.map(async (_, index) => {
    const { stdout } = await exec('unzip', ['-p', localPath, `ppt/slides/slide${index + 1}.xml`]);
    return [...stdout.matchAll(/<p:pic(?:\s|>)/gu)].length;
  }));
  assert.deepEqual(localSlidePictures, frames.map(({ length }) => length), 'The sparse PowerPoint must use the same photo sequence as its preview.');
  await page.locator('#preview').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${artifact}/editor-local-sparse.jpg`,type:'jpeg',quality:86,animations:'disabled'});
  observations.push({journey:'A single local upload gets its own cover frame with a text-first opening',localPictures,localSlidePictures});
  const sparse = await newProof(context, 'full one-photo paste');
  const sparseSource = [
    'The Plate Between Us',
    "Logline: On their father's café's final night, two estranged cooks have one order left to finish before the landlord comes for the keys.",
    'Creator note: Watch hands do the things mouths cannot. At the steel pass, half a pear and a slice of toast are the only things both cooks are willing to put down.',
    "Synopsis: After the last customer has gone, Nina finds an order slip tucked inside the till. Rafael recognizes their father's handwriting. They make his pear toast together in silence and leave it on the pass for the morning cleaners. In the street, neither quite knows how to say goodbye.",
    'Story: Nina empties the till while Rafael wraps the knives. Finding the ticket sends her back to the toaster. When the breaker trips, he props the back door open and relights the gas. She cuts the pear. They recognize an old rhythm at the pass and carry it out onto the pavement.',
    "Character: Nina, 32, stayed through the café's decline and has already paid the landlord. Rafael, 35, left ten years ago and has packed his good knives for a night shift across town.",
    'Relationships: They know where the other stands in a kitchen and have forgotten how to stand next to one another outside it.',
    'Tone: Restrained family drama. Keep the early rhythm brisk enough that their second attempt at working together feels like the room catching its breath.',
    'Facts: 13-minute narrative short. One practical kitchen and the pavement outside it. Two principal speaking roles. Script complete and location search underway.',
    'World: A familiar rented café just after closing. The keys hang on a nail above the light switch. Outside, the illuminated bus stop outlasts the shop signs.',
    'Ask: A producing partner who can secure two consecutive nights in a working café.',
  ].join('\n\n');
  await sparse.goto(`${origin}/build/`, {waitUntil:'networkidle'});
  await sparse.locator('#source-copy').fill(sparseSource);
  await sparse.locator('#sort-writing').press('Enter');
  await sparse.locator('#assignments').waitFor({state:'visible'});
  await sparse.locator('#stills').selectOption('yes');
  await sparse.locator('#pictures').setInputFiles('library/images/the-second-first-course/commission-course-between-two-hands.jpg');
  await sparse.getByText('1 picture ready.', {exact:true}).waitFor({state:'visible'});
  await sparse.getByRole('button',{name:/preview my deck/i}).press('Enter');
  await sparse.locator('#pages img[src^="blob:"]').waitFor({state:'visible'});
  const sparsePages = sparse.locator('#pages .co-slide');
  assert.equal(await sparsePages.count(),11);
  assert.equal(await sparsePages.locator('.co-image').count(),1);
  assert.equal(await sparsePages.first().locator('.co-image').count(),1);
  assert.equal(await sparsePages.locator('.co-copy[data-empty-beat]:not([data-empty-beat="page-heading"]):not([data-role="folio"])').count(),0);
  const contents = await sparsePages.allTextContents();
  for (const [index, section] of sparseSource.split('\n\n').entries()) {
    const supplied = section.replace(/^[^:]+: /u, '');
    assert.ok(contents[index].replace(/\s+/gu, ' ').includes(supplied), `Slide ${index + 1} should preserve its full source passage.`);
  }
  const sparseDownload = sparse.waitForEvent('download');
  await sparse.locator('#pptx').press('Enter');
  const completeSparse = await sparseDownload;
  const completeSparsePath = `${artifact}/the-plate-between-us.pptx`;
  await completeSparse.saveAs(completeSparsePath);
  const completeSparseFrames = await Promise.all(contents.map(async (_, index) => {
    const { stdout } = await exec('unzip', ['-p', completeSparsePath, `ppt/slides/slide${index + 1}.xml`]);
    assert.doesNotMatch(stdout, /Add one exact line with the speaker/u);
    return [...stdout.matchAll(/<p:pic(?:\s|>)/gu)].length;
  }));
  assert.deepEqual(completeSparseFrames, [1, ...Array(10).fill(0)]);
  observations.push({journey:'The complete one-photo draft carries character and long tone copy without stand-ins or writing prompts',pages:contents.length,pictures:completeSparseFrames});
  await sparse.getByRole('button', {name:'Read deck',exact:true}).press('Enter');
  const reading = sparse.getByRole('list', { name:'Deck reading view' });
  await reading.waitFor({state:'visible'});
  assert.equal(await sparse.locator('#pages').isVisible(), false);
  const articles = reading.getByRole('article');
  assert.equal(await articles.count(),contents.length);
  for (const [index, section] of sparseSource.split('\n\n').entries()) {
    const text = section.replace(/^[^:]+: /u, '');
    assert.ok((await articles.nth(index).textContent()).replace(/\s+/gu,' ').includes(text));
  }
  assert.equal(await reading.locator('img').count(),1);
  const readingSizes = [];
  for (const width of [320,390,1280]) {
    await sparse.setViewportSize({ width,height:844 });
    const reflow = await reading.evaluate((list) => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 1 || list.scrollWidth > list.clientWidth + 1,
      body: Math.min(...[...list.querySelectorAll('[data-role="body"]')].map((element) => parseFloat(getComputedStyle(element).fontSize))),
      layoutControls: document.getElementById('layout-view').getAttribute('aria-pressed'),
    }));
    assert.equal(reflow.overflow,false,`The built deck overflows the reading view at ${width}px.`);
    assert.ok(reflow.body >= 18,`Reading text is only ${reflow.body}px at ${width}px.`);
    assert.equal(reflow.layoutControls,'false');
    readingSizes.push({width,body:reflow.body});
    if (width === 390) {
      await reading.locator('article').first().scrollIntoViewIfNeeded();
      await reading.locator('img').evaluate((image) => image.decode());
      await sparse.screenshot({path:`${artifact}/editor-reading-mobile.jpg`,type:'jpeg',quality:87,animations:'disabled'});
    }
  }
  const readingDownload = sparse.waitForEvent('download');
  await sparse.locator('#pptx').press('Enter');
  const readingPath = `${artifact}/the-plate-between-us-from-reading-view.pptx`;
  await (await readingDownload).saveAs(readingPath);
  assert.deepEqual(await readFile(readingPath),await readFile(completeSparsePath),'The reading view does not change the editable presentation.');
  await sparse.getByRole('button', {name:'Layouts', exact:true}).press('Enter');
  assert.equal(await reading.isVisible(),false);
  assert.equal(await sparsePages.count(),contents.length);
  observations.push({journey:'Reading view keeps all writing and the source crop, at phone reading size, with unchanged editable export',pages:contents.length,readingSizes});

  await sparse.setViewportSize({width:390,height:844});
  await sparse.getByText('Use colors from a still', {exact:true}).click();
  await sparse.locator('#palette-still').setInputFiles('library/images/the-second-first-course/commission-commercial-latch-wide.jpg');
  await sparse.getByText('Day and night colors are ready.', {exact:true}).waitFor({state:'visible'});
  const colorSamples = sparse.locator('#still-palette-preview .still-palette-sample');
  const papers = await colorSamples.evaluateAll((samples) => samples.map((sample) => sample.style.backgroundColor));
  assert.equal(papers.length,2);
  assert.notEqual(papers[0],papers[1]);
  await sparse.getByRole('button', {name:'Use these colors',exact:true}).press('Enter');
  assert.equal(await sparse.locator('#palette').inputValue(),'still-palette');
  await sparse.locator('#share-palette-note').waitFor({state:'visible'});
  assert.equal(await sparse.locator('#share').isEnabled(),false);
  assert.equal(await sparsePages.first().evaluate((slide) => slide.style.backgroundColor), papers[(await sparse.locator('#mode').inputValue()) === 'day' ? 0 : 1]);
  assert.deepEqual(await sparsePages.locator('img').evaluateAll((images) => images.map((image) => image.alt)), ['commission-course-between-two-hands.jpg']);
  await sparse.locator('#still-palette-preview').scrollIntoViewIfNeeded();
  await sparse.screenshot({path:`${artifact}/editor-still-palette-mobile.jpg`,type:'jpeg',quality:87,animations:'disabled'});
  await sparse.locator('#palette').selectOption('pool-light');
  await sparse.locator('#share-palette-note').waitFor({state:'hidden'});
  assert.equal(await sparse.locator('#share').isEnabled(),true);
  observations.push({journey:'Extract and apply a palette from a local still and return to the library palette',papers});
  await sparse.close();
  const scrim = await newProof(context, 'mobile scrim adjustment');
  await scrim.goto(`${origin}/scrim/`, {waitUntil:'networkidle'});
  const strength = scrim.getByRole('slider', {name:'Strength'});
  await strength.scrollIntoViewIfNeeded();
  const before = await scrim.locator('#tool-canvas').evaluate((canvas) => {
    const context = canvas.getContext('2d');
    return Array.from(context.getImageData(Math.round(canvas.width / 2), canvas.height - 4, 1, 1).data);
  });
  await strength.fill('0');
  await scrim.waitForFunction((expected) => {
    const canvas = document.querySelector('#tool-canvas');
    const pixel = canvas.getContext('2d').getImageData(Math.round(canvas.width / 2), canvas.height - 4, 1, 1).data;
    return pixel.some((channel, index) => channel !== expected[index]);
  }, before);
  assert.equal(await scrim.locator('#strength-value').textContent(), '0%');
  const toolBounds = await scrim.locator('#tool-canvas').boundingBox();
  const strengthBounds = await strength.boundingBox();
  assert.ok(toolBounds.y >= 0 && toolBounds.y + toolBounds.height <= strengthBounds.y, 'The live Scrim stays above the control while adjusting on a phone.');
  assert.ok(strengthBounds.y + strengthBounds.height < screenSizes[0].height, 'The strength control should be in the same viewport as the result.');
  await scrim.screenshot({path:`${artifact}/scrim-mobile-adjustment.jpg`,type:'jpeg',quality:86,animations:'disabled'});
  observations.push({journey:'Phone Scrim preview stays visible and responds to strength',toolBounds,strengthBounds});
  await scrim.setViewportSize({width:320,height:740});
  assert.equal(await scrim.evaluate(() => document.documentElement.scrollWidth), 320);
  await scrim.setViewportSize({width:390,height:844});
  await scrim.addStyleTag({content:'html {font-size:20px !important}'});
  assert.equal(await scrim.evaluate(() => document.documentElement.scrollWidth), 390);
  observations.push({journey:'Scrim and its file picker fit a 320 px phone and 125% text on a 390 px phone'});
  await scrim.close();
  await context.close();

  if (process.argv.includes('--paste-corpus')) {
    const corpus = await browser.newContext({viewport:screenSizes[0],acceptDownloads:true,reducedMotion:'reduce'});
    const pasted = [];
    for (const id of Object.keys(designs)) {
      const project = JSON.parse(await readFile(`library/samples/${id}.json`, 'utf8'));
      const editor = await newProof(corpus, `raw paste for ${id}`);
      await editor.goto(`${origin}/build/`, {waitUntil:'networkidle'});
      await editor.locator('#source-copy').fill(project.raw);
      await editor.locator('#sort-writing').press('Enter');
      await editor.locator('#assignments').waitFor({state:'visible'});
      const assignments = await editor.locator('#blocks > li').evaluateAll((rows) => rows.map((row) => ({
        text:row.querySelector('.assignment-text').textContent,
        beat:row.querySelector('select').value,
      })));
      assert.deepEqual(assignments, project.rawExpected.map(({beat,text}) => ({text,beat})), `${id} must retain every supplied section and destination.`);
      await editor.locator('#deck-type').selectOption(project.deckType);
      await editor.locator('#genre').selectOption(project.genre);
      await editor.locator('#stills').selectOption('no');
      await editor.getByRole('button',{name:/preview my deck/i}).press('Enter');
      await editor.locator('#preview').waitFor({state:'visible'});
      assert.equal(await editor.locator('#pptx').isEnabled(), true, `${id} has copy held back from export.`);
      const pages = await editor.locator('#pages .co-slide').count();
      const waiting = editor.waitForEvent('download');
      await editor.locator('#pptx').press('Enter');
      const deck = await waiting;
      const path = `${artifact}/raw-${id}.pptx`;
      await deck.saveAs(path);
      await exec('unzip', ['-tqq', path]);
      pasted.push({id,sections:assignments.length,pages});
      await editor.close();
    }
    observations.push({journey:'Unassisted raw paste to editable PowerPoint for the eight sample projects',pasted});
    const approach = await newProof(corpus, 'directorial method export');
    const observation = 'Hold the camera at bench height on each crossing. Let the road recording carry the next leg of the trip. Leave the interval where a passenger waits for a connection, then follow the walk to the shelter.';
    const condition = 'Say where the viewpoint moves if cabin access changes.';
    const method = [...Array(7).fill(observation), condition].join('\n\n');
    const readingText = (text) => text.replaceAll('\u200b', '').replace(/\s+/gu, ' ').trim();
    await approach.goto(`${origin}/build/`, {waitUntil:'networkidle'});
    await approach.locator('#source-copy').fill([
      'Title: At the Landing',
      'Synopsis: Passengers retrace the journey after a ferry crossing ends.',
      `Artistic Approach: ${method}`,
      'Visual references: Look for weather that makes the road marking visible.',
    ].join('\n\n'));
    await approach.locator('#sort-writing').press('Enter');
    await approach.locator('#assignments').waitFor({state:'visible'});
    await approach.locator('#deck-type').selectOption('documentary');
    await approach.locator('#stills').selectOption('no');
    await approach.getByRole('button',{name:/preview my deck/i}).press('Enter');
    await approach.locator('#preview').waitFor({state:'visible'});
    const approachPage = approach.locator('#pages [data-layout^="artistic-approach-what-the-film-can-see"]');
    const continuation = await approachPage.locator('[data-layer="main-copy"]').allTextContents();
    assert.ok(continuation.length > 1);
    assert.equal(readingText(continuation.join(' ')), readingText(method));
    const awaitingApproach = approach.waitForEvent('download');
    await approach.locator('#pptx').press('Enter');
    const approachFile = `${artifact}/documentary-artistic-approach.pptx`;
    await (await awaitingApproach).saveAs(approachFile);
    await exec('unzip', ['-tqq', approachFile]);
    const { stdout: methodXml } = await exec('unzip', ['-p', approachFile, 'ppt/slides/slide*.xml']);
    const editableMethod = readingText(methodXml.replace(/<[^>]+>/gu, ' '));
    assert.match(editableMethod, /Hold the camera at bench height/u);
    assert.match(editableMethod, /if cabin access changes/u);
    observations.push({journey:'Artistic Approach keeps the whole filmmaking method across editable continuation pages',pages:continuation.length,words:readingText(method).split(' ').length});
    await approach.close();

    const comparison = await newProof(corpus, 'captions and still order');
    const stillNames = ['tide-witness-from-the-bench.jpg', 'detail-tide-bench-low.jpg'];
    await comparison.goto(`${origin}/build/`, {waitUntil:'networkidle'});
    await comparison.locator('#source-copy').fill([
      'Title: At the Landing',
      'Visual approach: Compare what the two positions show.',
      'First still caption: From the shelter toward the road.',
      'Second still caption: From the landing toward the mud.',
      'Still comparison source: Illustrative studies from two viewpoints.',
    ].join('\n\n'));
    await comparison.locator('#sort-writing').press('Enter');
    await comparison.locator('#assignments').waitFor({state:'visible'});
    await comparison.locator('#deck-type').selectOption('lookbook');
    await comparison.locator('#stills').selectOption('yes');
    await comparison.locator('#pictures').setInputFiles(stillNames.map((name) => `library/images/the-tide-has-a-timetable/${name}`));
    await comparison.getByText('2 pictures ready.', {exact:true}).waitFor();
    await comparison.getByRole('button',{name:/preview my deck/i}).press('Enter');
    const stillPage = comparison.locator('#pages [data-layout^="look-contact-pair"]');
    await stillPage.waitFor();
    for (const [slot, index] of [['visual-a', 0], ['visual-b', 1]]) {
      assert.equal(await stillPage.locator(`[data-layer="${slot}"] img`).getAttribute('alt'), stillNames[index]);
    }
    assert.match(await stillPage.locator('[data-layer="visual-a-caption"]').textContent(), /shelter toward the road/u);
    assert.match(await stillPage.locator('[data-layer="visual-b-caption"]').textContent(), /landing toward the mud/u);
    const stillPageNumber = await stillPage.evaluate((slide) => [...document.querySelectorAll('#pages .co-slide')].indexOf(slide) + 1);
    const awaitingComparison = comparison.waitForEvent('download');
    await comparison.locator('#pptx').press('Enter');
    const comparisonFile = `${artifact}/captioned-visual-comparison.pptx`;
    await (await awaitingComparison).saveAs(comparisonFile);
    await exec('unzip', ['-tqq', comparisonFile]);
    const { stdout: comparisonXml } = await exec('unzip', ['-p', comparisonFile, `ppt/slides/slide${stillPageNumber}.xml`]);
    assert.ok(comparisonXml.includes(`name="visual-a" descr="${stillNames[0]}"`));
    assert.ok(comparisonXml.includes(`name="visual-b" descr="${stillNames[1]}"`));
    assert.match(comparisonXml, /shelter toward the road/u);
    assert.match(comparisonXml, /landing toward the mud/u);
    observations.push({journey:'A captioned visual comparison keeps the two differently shaped uploads in supplied order through PowerPoint export'});
    await comparison.close();

    const sourceFields = await newProof(corpus, 'quote source and season handoff');
    await sourceFields.goto(`${origin}/build/`, {waitUntil:'networkidle'});
    await sourceFields.locator('#source-copy').fill([
      'Title: At the Window',
      'Quote: It has to fit in a drawer.',
      'Attribution: Nell, scripted.',
      'Continuing responsibility: Keep one place open for overlooked requests.',
      'Future seasons: Open satellite counters in a public greenhouse.',
    ].join('\n\n'));
    await sourceFields.locator('#sort-writing').press('Enter');
    await sourceFields.locator('#assignments').waitFor({state:'visible'});
    await sourceFields.locator('#deck-type').selectOption('series');
    await sourceFields.locator('#stills').selectOption('no');
    await sourceFields.getByRole('button',{name:/preview my deck/i}).press('Enter');
    await sourceFields.locator('#preview').waitFor({state:'visible'});
    const attribution = sourceFields.locator('#pages [data-layer="voice-attribution"], #pages [data-layer="attribution"]');
    assert.equal(await attribution.textContent(), 'Nell, scripted.');
    const handoff = sourceFields.locator('#pages [data-layout^="series-future-season-handoff"]');
    assert.equal(readingText(await handoff.locator('[data-layer="point-of-origin"]').textContent()), 'Keep one place open for overlooked requests.');
    const awaitingFields = sourceFields.waitForEvent('download');
    await sourceFields.locator('#pptx').press('Enter');
    const sourceFieldsFile = `${artifact}/quote-and-future-season.pptx`;
    await (await awaitingFields).saveAs(sourceFieldsFile);
    await exec('unzip', ['-tqq', sourceFieldsFile]);
    const { stdout: sourceFieldsXml } = await exec('unzip', ['-p', sourceFieldsFile, 'ppt/slides/slide*.xml']);
    const exportedFields = readingText(sourceFieldsXml.replace(/<[^>]+>/gu, ' '));
    assert.match(exportedFields, /Nell, scripted\./u);
    assert.match(exportedFields, /Keep one place open for overlooked requests\./u);
    observations.push({journey:'Quote attribution and first-season responsibility reach their own editable fields'});
    await sourceFields.close();

    const treatment = await newProof(corpus, 'music treatment export');
    await treatment.goto(`${origin}/build/`, {waitUntil:'networkidle'});
    await treatment.locator('#source-copy').fill([
      'Title: Last Shift',
      'Logline: A porter takes the final crate out of a winter yard.',
      'Refrain track version: Last Shift, rehearsal arrangement',
      'First refrain: The porter draws an empty crate under the canopy.',
      'Repeated refrain: The porter leaves the crate at the doors and walks off.',
      'Refrain change: The crate stays while the coats behind the doors move.',
    ].join('\n\n'));
    await treatment.locator('#sort-writing').press('Enter');
    await treatment.locator('#assignments').waitFor({state:'visible'});
    await treatment.locator('#deck-type').selectOption('lookbook');
    await treatment.getByRole('button',{name:/preview my deck/i}).press('Enter');
    await treatment.locator('#preview').waitFor({state:'visible'});
    const treatmentPages = treatment.locator('#pages .co-slide');
    assert.equal(await treatmentPages.count(),3);
    assert.equal(await treatmentPages.nth(2).getAttribute('data-layout'), 'music-video-refrain-return');
    assert.equal(await treatment.locator('#draft-status').isVisible(), false);
    const awaitingTreatment = treatment.waitForEvent('download');
    await treatment.locator('#pptx').press('Enter');
    const treatmentFile = await awaitingTreatment;
    const treatmentPath = `${artifact}/last-shift-treatment.pptx`;
    await treatmentFile.saveAs(treatmentPath);
    const {stdout:treatmentXml} = await exec('unzip', ['-p',treatmentPath,'ppt/slides/slide3.xml']);
    assert.match(treatmentXml, /rehearsal arrangement/u);
    observations.push({journey:'Pasted music treatment exports three supplied pages with no writing prompts',pages:3});
    await treatment.close();

    const firstCourseArt = 'library/images/the-second-first-course/commission-commercial-latch';
    const treatments = [
      {
        name:'The Working Latch', format:'lookbook', file:'commercial-treatment', pictures:[`${firstCourseArt}-upright.jpg`,`${firstCourseArt}-wide.jpg`],
        pages:[
          ['commercial-claim-and-action', {'Claim wording':'claim-wording','Claim status':'claim-status','Demonstration condition':'demonstration-condition','Demonstration action':'demonstration-action','Evidence source':'evidence-source'}],
          ['commercial-placement-pair', {'Placement source':'placement-source','Horizontal action':'horizontal-action','Vertical action':'vertical-action','Readable super':'readable-super','Crop decision':'crop-decision'}],
          ['commercial-release-handoff', {'Draft line':'draft-line','Approval status':'approval-status','Approval requirement':'approval-requirement','Fallback line':'fallback-line','Delivery instruction':'delivery-instruction'}],
        ],
      },
      {
        name:'An Open Line', format:'proof-of-concept', file:'audio-drama',
        pages:[
          ['audio-drama-first-sound', {'Opening sound':'opening-sound','Audio script status':'script-status','Speaker and position':'speaker-position','First spoken line':'first-spoken-line','Consequential sound':'consequential-sound'}],
          ['audio-drama-cue-material', {'Target sound':'target-sound','Capture plan':'capture-plan','Built sound':'built-sound','Sound source status':'source-status','Listening check':'listening-check'}],
          ['audio-drama-episode-return', {'Recurring sound':'recurring-sound','Episode cue status':'cue-status','Episode variation':'episode-variation','Outgoing sound':'outgoing-sound'}],
        ],
      },
      {
        name:'The Second Bell', format:'lookbook', file:'game-treatment',
        pages:[
          ['game-narrative-first-verb', {'Player action':'player-action','Interaction status':'interaction-status','Immediate response':'immediate-response','Later consequence':'later-consequence'}],
          ['game-narrative-rejoin', {'Shared situation':'shared-situation','Branch status':'branch-status','Left choice':'left-choice','Right choice':'right-choice','Rejoin event':'rejoin-event','Persistent effect':'persistent-effect'}],
          ['game-narrative-world-state', {'Earlier world state':'earlier-state','Evidence status':'evidence-status','Later world state':'later-state','State trigger':'state-trigger','Persistence scope':'persistence-scope'}],
        ],
      },
    ];
    for (const {name, format, file, pictures, pages} of treatments) {
      const examples = JSON.parse(await readFile(`library/layout-examples/${file}.json`, 'utf8'));
      const supplied = pages.map(([id, fields]) => Object.entries(fields).map(([heading, slot]) => [heading, examples[id].copy[slot].text]));
      const work = await newProof(corpus, `${file} treatment export`);
      await work.goto(`${origin}/build/`, {waitUntil:'networkidle'});
      await work.locator('#source-copy').fill([
        `Title: ${name}`, 'Logline: A production moves forward when one small action goes as planned.',
        ...supplied.flatMap((fields) => fields.map(([heading, value]) => `${heading}: ${value}`)),
      ].join('\n\n'));
      await work.locator('#sort-writing').press('Enter');
      await work.locator('#assignments').waitFor({state:'visible'});
      await work.locator('#deck-type').selectOption(format);
      await work.locator('#stills').selectOption('no');
      await work.getByRole('button',{name:/preview my deck/i}).press('Enter');
      await work.locator('#preview').waitFor({state:'visible'});
      const slides = work.locator('#pages .co-slide');
      assert.equal(await slides.count(),5);
      const masters = async () => (await slides.evaluateAll((elements) => elements.map((slide) => slide.getAttribute('data-layout').split('.')[0]))).slice(2);
      assert.deepEqual(await masters(),pages.map(([id]) => id));
      if (pictures) {
        await work.locator('#stills').selectOption('yes');
        await work.locator('#pictures').setInputFiles(pictures);
        await work.getByText('2 pictures ready.', {exact:true}).waitFor({state:'visible'});
        await work.locator('#pages [data-layout^="commercial-placement-two-frames"] img').first().waitFor({state:'visible'});
        assert.deepEqual(await masters(),['commercial-claim-and-action','commercial-placement-two-frames','commercial-release-handoff']);
        assert.deepEqual(await slides.locator('img').evaluateAll((images) => images.map((image) => image.alt)), [
          'commission-commercial-latch-wide.jpg', 'commission-commercial-latch-upright.jpg',
        ]);
      }
      assert.equal(await work.locator('#draft-status').isVisible(),false);
      const pending = work.waitForEvent('download');
      await work.locator('#pptx').press('Enter');
      const artifactPath = `${artifact}/${file}-from-writing.pptx`;
      await (await pending).saveAs(artifactPath);
      const frameCounts = await Promise.all(supplied.map(async (fields,index) => {
        const {stdout:xml} = await exec('unzip',['-p',artifactPath,`ppt/slides/slide${index+3}.xml`]);
        const editable = [...xml.matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/gu)].map(([,part]) => part).join(' ').replace(/\s+/gu,' ');
        for (const [heading,value] of fields) {
          assert.ok(editable.includes(value.replace(/&/gu,'&amp;').replace(/'/gu,'&apos;').replace(/\s+/gu,' ')),`${file} must preserve ${heading} as editable text.`);
        }
        return [...xml.matchAll(/<p:pic(?:\s|>)/gu)].length;
      }));
      assert.deepEqual(frameCounts,pictures ? [0,2,0] : [0,0,0]);
      observations.push({journey:`${file} paste preserves the supplied treatment sequence and exports editable fields`,pages:5,frameCounts});
      await work.close();
    }
    const genreCases = [
      { genre:'essay-film', format:'documentary', palette:'margin-ink', pair:'source-source', writing:[
        'Title: Both Banks',
        'Logline: I return to a ferry ramp to find out what it means for a boat to wait.',
        'Connection and Point of View: I watched the gangway as a child. I can say where I stood and what I thought I was seeing.',
        'Film Summary: I cross the river and return to the waiting room on foot. The reason for the wait stays open.',
      ], opening:['Both Banks','what it means for a boat to wait','I watched the gangway as a child','I cross the river and return'] },
      { genre:'dance-film', format:'lookbook', palette:'far-row', pair:'barlow-work', writing:[
        'Title: On the Landing',
        'Logline: Two dancers share the work of carrying a chair down a single step.',
        'Visuals: Hold the camera level with the landing. Keep both heels and the front legs of the chair in view.',
        'Story: The first dancer drops a heel to the lower step. Then they lower the chair together.',
      ], opening:['On the Landing','Two dancers share','Hold the camera level','The first dancer drops a heel'] },
    ];
    for (const {genre, format, palette, pair, writing, opening} of genreCases) {
      const work = await newProof(corpus, `${genre} reading order`);
      await work.goto(`${origin}/build/`,{waitUntil:'networkidle'});
      await work.locator('#source-copy').fill(writing.join('\n\n'));
      await work.locator('#sort-writing').press('Enter');
      await work.locator('#assignments').waitFor({state:'visible'});
      await work.locator('#deck-type').selectOption(format);
      await work.locator('#genre').selectOption(genre);
      await work.getByRole('button',{name:/preview my deck/i}).press('Enter');
      await work.locator('#preview').waitFor({state:'visible'});
      assert.equal(await work.locator('#palette').inputValue(),palette);
      assert.equal(await work.locator('#pair').inputValue(),pair);
      const contents = await work.locator('#pages .co-slide').allTextContents();
      for (const [index, line] of opening.entries()) {
        assert.ok(contents[index].replace(/\s+/gu,' ').includes(line),`${genre} must keep its opening in the intended order.`);
      }
      assert.equal(await work.locator('#pptx').isEnabled(),true);
      observations.push({journey:`${genre} builds its own opening from the pasted source and uses its intended style`,palette,pair});
      await work.close();
    }
    await corpus.close();
  }

  const sampleContext = await browser.newContext({viewport:{width:1280,height:950},reducedMotion:'reduce'});
  const gallery = await newProof(sampleContext,'series gallery example');
  await gallery.goto(`${origin}/layouts/`,{waitUntil:'networkidle'});
  await gallery.locator('#family-filter').selectOption('series');
  const caseExample = gallery.locator('.co-slide[data-layout="series-episode-closed-case"]');
  await caseExample.waitFor({state:'visible'});
  assert.match(await caseExample.innerText(), /bus stop/i);
  assert.ok(await caseExample.locator('.co-copy[data-explicit-lines]').count(), 'The gallery should use measured lines from the deck engine.');
  assert.ok((await caseExample.locator('img').first().getAttribute('src'))?.includes('/the-window-for-exceptions/'));
  const office = JSON.parse(await readFile('library/palettes/office-day.json', 'utf8'));
  const caseStyle = await caseExample.evaluate((slide) => ({
    paper: slide.getAttribute('style'),
    titleFont: getComputedStyle(slide.querySelector('.co-copy[data-role="title"]')).fontFamily,
  }));
  assert.ok(caseStyle.paper.includes(`background:${toHex(office.colors.day.paper)}`), 'The gallery should use this sample’s day paper.');
  assert.match(caseStyle.titleFont, /Space Grotesk/u, 'The gallery should use this sample’s title face.');
  await gallery.getByRole('button', {name:'Inspect page · One episode, one closed case',exact:true}).press('Enter');
  const galleryInspector = gallery.getByRole('dialog', {name:'One episode, one closed case',exact:true});
  await galleryInspector.waitFor({state:'visible'});
  assert.match(await galleryInspector.locator('.co-slide').innerText(), /bus stop/i);
  await galleryInspector.getByRole('button', {name:'Close',exact:true}).press('Enter');
  await galleryInspector.waitFor({state:'hidden'});
  observations.push({journey:'The gallery displays episode copy, imagery and typographic direction from the same sample',caseStyle});
  await gallery.close();

  const sample = await newProof(sampleContext,'featured sample');
  await sample.goto(`${origin}/build/?sample=the-pool-at-six&view=deck`,{waitUntil:'networkidle'});
  await sample.locator('#preview').waitFor({state:'visible'});
  const opening = await sample.locator('#pages .co-slide').evaluateAll((slides) => slides.slice(0,5).map((slide) => ({
    layout:slide.getAttribute('data-layout'),
    pictures:[...slide.querySelectorAll('img')].map((image) => new URL(image.src).pathname),
    copy:[...slide.querySelectorAll('.co-copy')].map((element) => element.textContent),
  })));
  assert.deepEqual(opening.map(({layout})=>layout),[
    'cover-at-the-waterline', 'logline-page-turn', 'creator-first-underwater', 'synopsis-direct-sequence', 'tone-in-close-up',
  ]);
  assert.ok(opening[1].copy[0].includes('twelve\u00a0minutes'),'The logline must keep the time phrase together.');
  assert.ok(opening[3].copy.includes('Then Mara cuts the pool’s pump.'),'The last action must have its own text box.');
  const pictures = opening.flatMap((slide)=>slide.pictures);
  assert.equal(new Set(pictures).size,pictures.length,'Avoid repeating featured stills in the opening.');
  await sample.locator('#pages .co-slide').nth(3).screenshot({path:`${artifact}/sample-synopsis.jpg`,type:'jpeg',quality:88,animations:'disabled'});
  observations.push({journey:'Featured sample opens with the five composed pages',opening});
  if (process.argv.includes('--pdf')) {
    const printSlides = sample.locator('#print-deck .co-slide');
    const slides = await printSlides.count();
    assert.equal(slides,await sample.locator('#pages .co-slide').count());
    await sample.emulateMedia({media:'print'});
    await sample.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll('#print-deck img')].map((image) => image.decode()));
    });
    const path = `${artifact}/the-pool-print.pdf`;
    const bytes = await sample.pdf({path,preferCSSPageSize:true,printBackground:true});
    const {stdout:info} = await exec('pdfinfo',[path]);
    const {stdout:words} = await exec('pdftotext',[path,'-']);
    assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),slides,'The printed deck needs one PDF page per slide.');
    assert.match(info,/^Page size:\s+1440 x 810 pts/m);
    assert.match(words,/Then Mara cuts the pool[’']s pump\./);
    observations.push({journey:'Every featured slide prints as native-size PDF with selectable text',slides,bytes:bytes.length});
    await sample.emulateMedia({media:'screen'});
    await sample.setViewportSize({width:390,height:844});
    await sample.getByRole('button',{name:'Check deck',exact:true}).press('Enter');
    await sample.getByText(new RegExp(`^${slides} of ${slides} pages checked\\.`)).waitFor({state:'visible'});
    const pdfInput = sample.locator('#slide-check-pdf');
    await pdfInput.setInputFiles(path);
    const count = bytes.length.toLocaleString('en-US');
    await sample.waitForFunction((value) => document.getElementById('slide-check-pdf-size').textContent.includes(`${value} bytes`),count);
    assert.match(await sample.locator('#slide-check-pdf-size').textContent(),/Within the 5 MB small-file target.*Under the 20 MB email limit/u);
    const issues = await sample.locator('#slide-check-issues li').evaluateAll((rows) => rows.map(({dataset}) => ({code:dataset.code,page:dataset.page,level:dataset.level})));
    assert.equal(issues.filter(({code}) => code === 'writing-prompt').length,
      await sample.locator('#pages .co-copy[data-empty-beat]:not([data-empty-beat="page-heading"]):not([data-role="folio"])').count());
    const issueLink = sample.locator('.slide-check-inspect').first();
    if (await issueLink.count()) {
      await issueLink.press('Enter');
      const inspector = sample.getByRole('dialog', {name:/Page \d+ ·/});
      await inspector.waitFor({state:'visible'});
      await sample.keyboard.press('Escape');
      await inspector.waitFor({state:'hidden'});
      assert.equal(await issueLink.evaluate((button) => button === document.activeElement),true,'Closing the inspector returns to the issue it was opened from.');
    }
    await sample.locator('#slide-check-status').scrollIntoViewIfNeeded();
    await sample.screenshot({path:`${artifact}/editor-slide-check-mobile.jpg`,type:'jpeg',quality:88,animations:'disabled'});
    assert.equal(await sample.evaluate(() => document.documentElement.scrollWidth),390);
    observations.push({journey:'The editor checks the actual deck and reads the exact size of the saved PDF on a phone',slides,bytes:bytes.length,issues});
  }
  await sample.close();
  if (process.argv.includes('--pdf')) observations.push(await verifyPortraits(browser, newProof, origin, artifact));
  const inspectedSamples = [];
  for (const [id, design] of Object.entries(designs)) {
    const display = await newProof(sampleContext,id);
    try {
      await display.goto(`${origin}/build/?sample=${id}&view=deck`,{waitUntil:'networkidle'});
      await display.locator('#preview').waitFor({state:'visible'});
      assert.equal(await display.locator('#pages .co-image-missing').count(),0,`${id} must fill every picture frame.`);
      const picturesInDeck = await display.locator('#pages .co-image img').count();
      const abstractInDeck = await display.locator('#pages .co-image img[src^="/assets/plates/"]').count();
      const cover = display.locator('#pages .co-slide').first();
      assert.ok((await cover.getAttribute('data-layout'))?.split('.')[0] === design.pages.cover.layout,`${id} should open with its designed cover.`);
      const pictured = await cover.locator('img').evaluateAll((images) => images.map(({ src }) => new URL(src).pathname.split('/').at(-1)));
      assert.deepEqual(pictured, Object.values(design.pages.cover.pictures).map((asset) => `${asset}.jpg`), `${id} needs its own cover artwork.`);
      const pages = await display.locator('#pages .co-slide').evaluateAll((slides) => slides.slice(0,5).map((slide) => ({
        layout:slide.getAttribute('data-layout'),
        pictures:[...slide.querySelectorAll('img')].map(({src}) => new URL(src).pathname.split('/').at(-1)),
        copy:[...slide.querySelectorAll('.co-copy')].map((slot) => slot.textContent),
      })));
      for (const page of pages) {
        const designPage = Object.values(design.pages).find(({layout}) => layout === page.layout?.split('.')[0]);
        const cue = designPage?.cues?.find(({text}) => page.copy.some((value) => value?.includes(text)));
        const variant = cue?.variant ?? designPage?.variant;
        if (variant) assert.equal(page.layout, variant, `${id} should use the opening arrangement ${variant}.`);
      }
      const unfilled = await display.locator('#pages .co-slide').evaluateAll((slides) => slides.slice(0,5).flatMap((slide, index) =>
        [...slide.querySelectorAll('[data-empty-beat]')].filter((slot) => slot.dataset.emptyBeat !== 'page-heading' && slot.dataset.role !== 'folio')
          .map((slot) => ({ page:index+1, layout:slide.getAttribute('data-layout'), slot:slot.dataset.layer, text:slot.textContent }))));
      if (unfilled.length) failures.push(`${id} has unfilled opening copy: ${JSON.stringify(unfilled)}`);
      await display.setViewportSize({ width:1920, height:1080 });
      const native = await display.locator('#pages .slide-frame').evaluateAll((elements, length) => {
        const frames = elements.slice(0, length);
        for (const frame of frames) frame.style.inlineSize = '1920px';
        return { frames:frames.map((frame) => frame.outerHTML), fonts:document.getElementById('deck-fonts')?.outerHTML ?? '' };
      }, sequenceLength);
      await display.addStyleTag({content:'body{margin:0;padding:0;overflow:hidden}.slide-frame{margin:0;max-inline-size:none}'});
      const captures = [];
      for (const [index, frame] of native.frames.entries()) {
        await display.evaluate(async (html) => {
          const template = document.createElement('template');
          template.innerHTML = html;
          document.body.replaceChildren(template.content);
          window.scrollTo(0,0);
          await document.fonts.ready;
          await Promise.all([...document.images].map((image) => {
            image.loading = 'eager';
            image.decoding = 'sync';
            return image.decode();
          }));
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        }, frame + native.fonts);
        assert.deepEqual(await display.locator('body > .slide-frame').boundingBox(), {x:0,y:0,width:1920,height:1080});
        const name = index === 0 ? `sample-cover-${id}` : `sample-opening-${id}-${index + 1}`;
        captures.push(await display.screenshot({path:`${artifact}/${name}.jpg`,type:'jpeg',quality:85,animations:'disabled'}));
      }
      if (sequenceLength > 1) {
        await display.setViewportSize({width:1496,height:584});
        const tiles = captures.map((bytes) => `<img width="480" height="270" src="data:image/jpeg;base64,${bytes.toString('base64')}">`);
        await display.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(3,480px);gap:12px;padding:16px;background:#e9e4d7}</style>${tiles.join('')}`);
        await display.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
        await display.screenshot({path:`${artifact}/sample-sequence-${id}.jpg`,type:'jpeg',quality:85,animations:'disabled',fullPage:true});
      }
      inspectedSamples.push({id,picturesInDeck,abstractInDeck,pages:pages.map(({layout,pictures})=>({layout,pictures}))});
    } finally {
      await display.close();
    }
  }
observations.push({journey:'Every fictional sample has its own designed opening and artwork',samples:inspectedSamples});
  await sampleContext.close();
} finally {
  await browser.close();
  await writeFile(`${artifact}/report.json`,`${JSON.stringify({observations,failures},null,2)}\n`);
}
assert.deepEqual(failures,[]);
console.log(`${routes.length} routes × ${screenSizes.length} viewports, keyboard-to-PPTX, the featured opening and all eight sample covers verified.`);
