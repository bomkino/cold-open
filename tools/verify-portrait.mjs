import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const printFormats = [
  { paper: 'a4', points: [210 * 72 / 25.4, 297 * 72 / 25.4], emu: [7560000, 10692000], tolerance: 0.5,
    viewport: { width: 390, height: 844 } },
  { paper: 'letter', points: [612, 792], emu: [7772400, 10058400], tolerance: 0.01,
    viewport: { width: 1280, height: 860 } },
];
const fields = {
  'film-title': 'The Pool at Six',
  premise: 'A cleaner has one last morning to teach her brother to swim.',
  facts: 'Short drama, 12 minutes, revised script.',
  ask: 'Pool access for a rehearsal.',
  contact: 'pool-at-six@example.com',
};
const lead = Object.values(fields).map((value, index) => `${['Title', 'Premise', 'Facts', 'Ask', 'Contact'][index]}: ${value}`).join('\n');
const story = 'Mara leaves the towel beside the drain and listens for the pump. ';
const source = `${lead}\n\nStory: ${story.repeat(44)}Mara takes the last bus home.`;
const normalize = (text) => text.normalize('NFKC').replace(/\s+/gu, ' ').trim();

export async function verifyPortraits(browser, newProof, origin, artifact) {
  const proofs = [];
  for (const { paper, points, emu, tolerance, viewport } of printFormats) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    try {
      const page = await newProof(context, `${paper} one-sheet`);
      await page.goto(`${origin}/build/`);
      await page.locator('#source-copy').fill(source);
      await page.locator('#sort-writing').click();
      assert.equal(await page.locator('#paper-field').isVisible(), false);
      await page.locator('#deck-type').selectOption('one-sheet');
      assert.equal(await page.getByLabel('Paper size').isVisible(), true);
      await page.locator('#paper').selectOption(paper);
      await page.locator('#mode').selectOption('day');
      await page.locator('#settings-form button[type=submit]').click();
      const preview = page.locator('#pages .co-slide');
      const leadSlide = page.locator(`#pages .co-slide[data-layout^="one-sheet-${paper}-decision"]`);
      await leadSlide.waitFor();
      for (const [slot, text] of Object.entries(fields)) {
        assert.equal(normalize(await leadSlide.locator(`[data-layer="${slot}"]`).textContent()), text);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width, `No ${paper} preview viewport overflow`);
      const inspect = page.locator('#pages li').first().getByRole('button', { name: /Inspect page/ });
      await inspect.click();
      const inspector = page.getByRole('dialog');
      await inspector.getByRole('button', { name: '100%' }).click();
      assert.ok(await inspector.locator('.slide-inspector-native').count());
      await inspector.getByRole('button', { name: 'Close' }).click();
      assert.equal(await inspect.evaluate((button) => document.activeElement === button), true);
      await page.locator('#share').click();
      const code = await page.locator('#share-code').inputValue();
      await page.locator('#paper').selectOption('landscape');
      await page.waitForFunction(() => Boolean(document.querySelector('#print-deck .co-print-page:not([data-paper])')));
      await page.locator('#share-code').fill(code);
      await page.locator('#apply-code').click();
      await leadSlide.waitFor();
      assert.equal(await page.locator('#paper').inputValue(), paper);
      const printPages = page.locator('#print-deck .co-print-page');
      const slotsByPage = await printPages.evaluateAll((pages) => pages.map((printPage) => ({
        paper: printPage.dataset.paper,
        slots: [...printPage.querySelectorAll('.co-copy')].map((slot) => slot.textContent),
        runningHead: printPage.querySelector('[data-layer="running-head"]')?.textContent,
        folio: printPage.querySelector('[data-layer="print-folio"]')?.textContent,
      })));
      assert.equal(slotsByPage.length, await preview.count());
      assert.ok(slotsByPage.length > 2);
      assert.ok(slotsByPage.every(page => page.paper === paper));
      const before = slotsByPage[0].slots;
      assert.ok(Object.values(fields).every(text => before.some(slot => normalize(slot) === text)));
      assert.ok(slotsByPage.at(-1).slots.some(slot => normalize(slot).endsWith('Mara takes the last bus home.')));
      assert.equal(slotsByPage[0].folio,undefined);
      for (const [index, printed] of slotsByPage.slice(1).entries()) {
        assert.equal(normalize(printed.runningHead),fields['film-title']);
        assert.equal(normalize(printed.folio),`${String(index + 2).padStart(2,'0')} / ${String(slotsByPage.length).padStart(2,'0')}`);
      }
      await preview.nth(1).screenshot({path:`${artifact}/one-sheet-${paper}-continuation.jpg`,type:'jpeg',quality:87,animations:'disabled'});

      await leadSlide.screenshot({path:`${artifact}/one-sheet-${paper}-preview.jpg`,type:'jpeg',quality:87,animations:'disabled'});
      const download = page.waitForEvent('download');
      await page.locator('#pptx').click();
      const pptx = `${artifact}/one-sheet-${paper}.pptx`;
      await (await download).saveAs(pptx);
      await exec('unzip', ['-tqq', pptx]);
      const { stdout: presentation } = await exec('unzip', ['-p', pptx, 'ppt/presentation.xml']);
      assert.ok(presentation.includes(`<p:sldSz cx="${emu[0]}" cy="${emu[1]}"/>`));
      for (let index = 0; index < slotsByPage.length; index++) {
        const { stdout: xml } = await exec('unzip', ['-p', pptx, `ppt/slides/slide${index + 1}.xml`]);
        assert.equal(xml.match(/txBox="1"/g)?.length, slotsByPage[index].slots.length);
        if (index > 0) {
          assert.ok(xml.includes(`>${slotsByPage[index].runningHead}<`), `${paper} running title on page ${index + 1}`);
          assert.ok(xml.includes(`>${slotsByPage[index].folio}<`), `${paper} folio on page ${index + 1}`);
        }
      }

      await page.emulateMedia({ media: 'print' });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const pdf = `${artifact}/one-sheet-${paper}.pdf`;
      const bytes = await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
      const { stdout: info } = await exec('pdfinfo', ['-f', '1', '-l', String(slotsByPage.length), pdf]);
      assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]), slotsByPage.length);
      const sizes = [...info.matchAll(/^Page\s+\d+ size:\s+([\d.]+) x ([\d.]+) pts/gm)];
      assert.equal(sizes.length, slotsByPage.length);
      for (const [, width, height] of sizes) {
        assert.ok(Math.abs(Number(width) - points[0]) <= tolerance, `${paper} PDF width ${width}`);
        assert.ok(Math.abs(Number(height) - points[1]) <= tolerance, `${paper} PDF height ${height}`);
      }
      for (const [index, { slots }] of slotsByPage.entries()) {
        const range = String(index + 1);
        const { stdout: content } = await exec('pdftotext', ['-layout', '-f', range, '-l', range, pdf, '-']);
        const selected = normalize(content);
        for (const slot of slots) assert.ok(selected.includes(normalize(slot)), `${paper} selectable PDF copy on page ${range}: ${normalize(slot).slice(0, 80)}`);
        assert.doesNotMatch(selected, /Preview my deck|Paste your writing|Download PowerPoint/);
      }
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('button',{name:'Check deck',exact:true}).press('Enter');
      const count = slotsByPage.length - 1;
      await page.getByText(new RegExp(`${count} numeric folios checked\\.`)).waitFor({state:'visible'});
      assert.equal(await page.locator('#slide-check-issues [data-code="folio"]').count(),0);
      await page.locator('#source-copy').fill(`${lead}\n\nStory: ${'UnbrokenText'.repeat(450)}`);
      await page.locator('#sort-writing').click();
      await page.locator('#settings-form button[type=submit]').click();
      await page.locator('#pages .assignment-text').waitFor();
      assert.ok(await page.locator('#print').isDisabled());
      assert.ok(await page.locator('#pptx').isDisabled());
      proofs.push({ paper, pages: slotsByPage.length, points: sizes[0].slice(1).map(Number), pdfBytes: bytes.length });
    } finally {
      await context.close();
    }
  }
  return { journey: 'Portrait paper stays native through preview, editable PowerPoint, selectable PDF and continuation', proofs };
}
