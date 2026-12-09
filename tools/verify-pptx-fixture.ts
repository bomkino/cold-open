import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PositionedText, Slide } from '../src/engine/types.ts';
import { renderDeck } from '../src/render-html/index.ts';
import { renderPptx } from '../src/render-pptx/index.ts';
import type { PptxImage, PptxOptions } from '../src/render-pptx/index.ts';

// Solid color bands, made for this fixture.
const png = 'iVBORw0KGgoAAAANSUhEUgAAAQAAAACACAIAAABr1yBdAAABKElEQVR42u3TMRWAIBRAUfRoIDezsDkyU4M4BLAEfajBP9yb4C3v+J83RVbzHbr/GiV0f/9a6P4zwcYMgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAATAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABYDUTdGIF3mfwZwIAAAAASUVORK5CYII=';
const jpeg = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAA8ACgDASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAQFBv/EABcQAQADAAAAAAAAAAAAAAAAAAAUY6H/xAAZAQEBAAMBAAAAAAAAAAAAAAAABgIEBwj/xAAgEQEAAAMJAAAAAAAAAAAAAAAAARaiAgUSFFNhY9Li/9oADAMBAAIRAxEAPwDhwE67kAAAApi2YRbMUjDFF58ni/demx1TRbMItmKQxRJ4v3XpsdU0WzBSGKJPF+69NjqDLFnJ/NT6TuW3agywk/mp9GW3agywk/mp9GW3AFq2QAAAH//Z';

const text: PositionedText = {
  type: 'text', id: 'heading & setting', role: 'display', beat: 'Title',
  text: 'Cold & Open <Test>\nA road at dawn.',
  lines: ['Cold & Open <Test>', 'A road at dawn.'],
  font: 'Liberation Sans', canvaFont: 'Liberation Sans', fontWeight: 700, fontFile: '', sourceIds: [],
  size: 48, lineHeight: 1.25, letterSpacing: -0.025, align: 'left', anchor: 'center',
  color: '#171717', background: '#efeee8', x: 80, y: 140, w: 500, h: 260, placeholder: false,
  teaching: {
    minWords: 2, maxWords: 5, placeholder: 'Name the film.', example: 'Cold & Open',
    caveat: 'Use < 6 words & keep the title legible.',
  },
};

const canvas = { width: 1920, height: 1080, background: '#efeee8' };
const coverAsset = { src: 'bands.png', width: 256, height: 128, alt: 'Four bands, warm & cool' };
const cover = {
  id: 'cropped picture', type: 'image', x: 640, y: 120, w: 480, h: 480,
  asset: coverAsset, artDirection: 'Keep the source focal point.', focal: [0.72, 0.5], fit: 'cover',
} as const;

export const slides: Slide[] = [
  {
    ...canvas, id: 'first', title: 'Open & close', boxes: [
      text,
      cover,
      {
        id: 'contained picture', type: 'image', x: 1180, y: 120, w: 360, h: 480,
        asset: { src: 'bands.jpg', width: 40, height: 60, alt: 'Three bands' },
        artDirection: 'Protect the entire source.', focal: [0.85, 0.5], fit: 'contain',
      },
      { id: 'ellipse', type: 'shape', shape: 'ellipse', x: 860, y: 390, w: 300, h: 300, color: '#ff0000', opacity: 0.4 },
      { id: 'available frame', type: 'image', x: 1580, y: 120, w: 240, h: 480, focal: [0.5, 0.5], fit: 'cover', artDirection: 'Add a still.' },
    ],
  },
  {
    ...canvas, id: 'second', title: 'City', boxes: [
      { ...cover, x: 80, y: 80, focal: [1, 1] },
      {
        ...text, id: 'body', beat: 'Logline', role: 'body', fontWeight: 400, size: 40, lineHeight: 1.2,
        letterSpacing: 0.05, align: 'right', anchor: 'bottom', x: 800, y: 80, w: 800, h: 500,
        lines: undefined, text: 'Left\r\n\u0000Right\t and “back” ☀',
      },
    ],
  },
];

export const options: PptxOptions = {
  title: 'A "Cold & Open" test',
  images: new Map<string, PptxImage>([
    ['bands.png', { mime: 'image/png', bytes: new Uint8Array(Buffer.from(png, 'base64')) }],
  ]),
  async resolveImage(source) {
    return source === 'bands.jpg' ? { mime: 'image/jpeg', bytes: new Uint8Array(Buffer.from(jpeg, 'base64')) } : undefined;
  },
  theme: {
    name: 'Fixture & friends',
    colors: {
      paper: '#efeee8', ink: '#171717', 'ink-muted': '#636363', accent: '#378aa5',
      'accent-ink': '#ffffff', 'picture-scrim': '#12232a', 'ink-on-picture': '#eeeeee', rule: '#aacccc',
    },
    fonts: { display: 'Liberation Sans', body: 'Liberation Serif' },
  },
};

if (import.meta.main) {
  const path = process.argv[2] ?? 'build/pptx-fixture';
  await mkdir(path, { recursive: true });
  await writeFile(join(path, 'fixture.pptx'), await renderPptx(slides, options));
  const urls: Record<string, string> = {
    'bands.png': `data:image/png;base64,${png}`,
    'bands.jpg': `data:image/jpeg;base64,${jpeg}`,
  };
  await writeFile(join(path, 'fixture.html'), renderDeck(slides, options.title ?? 'PPTX fixture', {
    assetUrl: (source) => urls[source] ?? source,
  }));
  await writeFile(join(path, 'expected.json'), JSON.stringify([
    [['Cold & Open <Test>', 'A road at dawn.']],
    [['Left', 'Right\t and “back” ☀']],
  ]));
}
