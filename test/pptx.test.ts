import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { paperSizes } from '../src/engine/grid.ts';
import type { Slide } from '../src/engine/types.ts';
import { renderPptx } from '../src/render-pptx/index.ts';
import { options, slides } from '../tools/verify-pptx-fixture.ts';

function zipContents(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const utf8 = new TextDecoder();
  const files = new Map<string, Uint8Array>();
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    assert.equal(view.getUint16(offset + 8, true), 0);
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    const path = utf8.decode(bytes.slice(offset + 30, offset + 30 + nameLength));
    assert.equal(files.has(path), false);
    files.set(path, bytes.slice(start, start + size));
    offset = start + size;
  }
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  assert.equal(view.getUint32(bytes.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(bytes.length - 12, true), files.size);
  return files;
}

test('PPTX writes deterministic native shapes, positioned text, focal crops, and editable notes', async () => {
  const first = await renderPptx(slides, options);
  assert.deepEqual(await renderPptx(slides, options), first);
  const files = zipContents(first);
  const xml = (file: string) => new TextDecoder().decode(files.get(file));

  const presentation = xml('ppt/presentation.xml');
  assert.match(presentation, /<p:sldSz cx="18288000" cy="10287000"\/>/);
  assert.match(xml('docProps/core.xml'), /A &quot;Cold &amp; Open&quot; test/);

  const slide1 = xml('ppt/slides/slide1.xml');
  assert.match(slide1, /<p:cSld name="Open &amp; close">/);
  assert.equal(slide1.match(/txBox="1"/g)?.length, 1);
  assert.equal(slide1.match(/<p:pic>/g)?.length, 2);
  assert.match(slide1, /name="heading &amp; setting"/);
  assert.match(slide1, /<a:xfrm><a:off x="762000" y="1333500"\/><a:ext cx="4762500" cy="2476500"\/>/);
  assert.match(slide1, /<a:bodyPr [^>]+anchor="ctr"><a:noAutofit\/>/);
  assert.match(slide1, /algn="l"><a:lnSpc><a:spcPts val="4500"\/>/);
  assert.match(slide1, /<a:rPr sz="3600" b="1" spc="-90"/);
  assert.match(slide1, /<a:latin typeface="Liberation Sans"\/>/);
  assert.match(slide1, /Cold &amp; Open &lt;Test&gt;<\/a:t><\/a:r><a:br>/);
  assert.match(slide1, /<a:srcRect l="47000" t="0" r="3000" b="0"\/>/);
  assert.equal(slide1.match(/<a:srcRect/g)?.length, 1);
  assert.match(slide1, /<a:off x="11563350" y="1143000"\/><a:ext cx="3048000" cy="4572000"\/>/);
  assert.match(slide1, /descr="Four bands, warm &amp; cool"/);
  assert.match(slide1, /<a:prstGeom prst="ellipse">/);
  assert.match(slide1, /<a:srgbClr val="FF0000"><a:alpha val="40000"\/>/);
  assert.deepEqual(files.get('ppt/media/image-1.png'), options.images?.get('bands.png')?.bytes);
  assert.ok(files.has('ppt/media/image-2.jpg'));
  assert.equal([...files.keys()].filter((path) => path.startsWith('ppt/media/')).length, 2);

  const slide2 = xml('ppt/slides/slide2.xml');
  assert.match(slide2, /<a:bodyPr [^>]+anchor="b">/);
  assert.match(slide2, /algn="r"><a:lnSpc><a:spcPts val="3600"\/>/);
  assert.match(slide2, /<a:rPr sz="3000" b="0" spc="150"/);
  assert.match(slide2, /<a:t>Right&#9; and “back” ☀<\/a:t>/);
  assert.match(slide2, /<a:srcRect l="50000" t="0" r="0" b="0"\/>/);

  const note = xml('ppt/notesSlides/notesSlide1.xml');
  assert.match(note, /<p:ph type="body" idx="2"\/>/);
  assert.match(note, /2–5 words/);
  assert.match(note, /Use &lt; 6 words &amp; keep the title legible./);
  const theme = xml('ppt/theme/theme1.xml');
  assert.match(theme, /name="Fixture &amp; friends"/);
  assert.match(theme, /<a:accent1><a:srgbClr val="378AA5"\/><\/a:accent1>/);
  assert.match(theme, /<a:minorFont><a:latin typeface="Liberation Serif"\/>/);
});

test('PPTX resolves each source once even when different slides use it', async () => {
  const called: string[] = [];
  await renderPptx(slides, {
    resolveImage: async (src) => {
      called.push(src);
      return options.images?.get(src) ?? await options.resolveImage?.(src);
    },
  });
  assert.deepEqual(called, ['bands.png', 'bands.jpg']);
});

test('PPTX rejects missing images, wrong image types, and mixed slide sizes', async () => {
  await assert.rejects(renderPptx(slides), /No PPTX image data for "bands.png"/);
  await assert.rejects(renderPptx(slides, {
    ...options,
    resolveImage: () => ({ mime: 'image/jpeg', bytes: Uint8Array.of(0x89, 0x50, 0x4e) }),
  }), /PPTX image "bands.jpg" must contain PNG or JPEG/);
  await assert.rejects(renderPptx([slides[0], { ...slides[1], width: 640 }]), /same canvas size/);
  await assert.rejects(renderPptx([]), /needs at least one slide/);
});

test('portrait PPTX preserves paper dimensions and scales native editable shapes', async () => {
  const text = slides[0].boxes.find(box => box.type === 'text');
  assert.ok(text?.type === 'text');
  const editions = [
    { paper: 'a4', size: [7560000, 10692000], x: 360000, font: 1701, step: 6 },
    { paper: 'letter', size: [7772400, 10058400], x: 304800, font: 1728, step: 5 },
  ] as const;
  for (const { paper, size, x, font, step } of editions) {
    const slide: Slide = { ...slides[0], ...paperSizes[paper].canvas, paper, boxes: [{ ...text, size: 36, x: step * 10 }] };
    const bytes = await renderPptx([slide, slide]);
    assert.deepEqual(await renderPptx([slide, slide]), bytes);
    const files = zipContents(bytes);
    const xml = (file: string) => new TextDecoder().decode(files.get(file));
    assert.ok(xml('ppt/presentation.xml').includes(`<p:sldSz cx="${size[0]}" cy="${size[1]}"/>`));
    for (const index of [1, 2]) {
      const content = xml(`ppt/slides/slide${index}.xml`);
      assert.ok(content.includes(`<a:off x="${x}"`));
      assert.ok(content.includes(`<a:rPr sz="${font}"`));
      assert.match(content, /txBox="1"/);
    }
    await assert.rejects(renderPptx([slide, { ...slide, paper: undefined }]), /same canvas size/);
  }
});
