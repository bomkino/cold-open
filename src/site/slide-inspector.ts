import type { Slide } from '../engine/index.ts';
import { make, slideFrame } from './shared.ts';

function createInspector() {
  const dialog = make('dialog', 'slide-inspector');
  const heading = make('h2');
  heading.id = 'slide-inspector-title';
  dialog.setAttribute('aria-labelledby', heading.id);

  const header = make('div', 'slide-inspector-header');
  const controls = make('div', 'slide-inspector-controls');
  const zoom = make('div', 'slide-inspector-zoom');
  zoom.setAttribute('role', 'group');
  zoom.setAttribute('aria-label', 'Zoom');
  const fit = make('button', 'button button-outline', 'Fit screen');
  const native = make('button', 'button button-outline', '100%');
  const close = make('button', 'button button-outline', 'Close');
  fit.type = native.type = close.type = 'button';
  const hint = make('p', undefined, 'Scroll or use the arrow keys to see the whole page.');
  const viewport = make('div', 'slide-inspector-viewport');
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', 'Slide preview');
  let opener: HTMLButtonElement | undefined;

  function setNative(fullSize: boolean): void {
    fit.setAttribute('aria-pressed', String(!fullSize));
    native.setAttribute('aria-pressed', String(fullSize));
    viewport.classList.toggle('slide-inspector-native', fullSize);
    viewport.tabIndex = fullSize ? 0 : -1;
    hint.hidden = !fullSize;
    viewport.scrollTo(0, 0);
    if (!fullSize) return;
    const reading = viewport.querySelector('.co-copy:is([data-role="display"],[data-role="title"],[data-role="quote"],[data-role="body"])');
    const start = reading?.firstElementChild?.firstChild;
    const first = /\S/u.exec(start?.textContent ?? '');
    if (start && first && start.nodeType === Node.TEXT_NODE) {
      const cue = document.createRange();
      cue.setStart(start, first.index);
      cue.setEnd(start, first.index + first[0].length);
      const ink = cue.getBoundingClientRect();
      const surface = viewport.getBoundingClientRect();
      viewport.scrollTo(Math.max(0, ink.x - surface.x - 16), Math.max(0, ink.y - surface.y - 16));
    }
  }

  fit.addEventListener('click', () => setNative(false));
  native.addEventListener('click', () => setNative(true));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    viewport.replaceChildren();
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });
  zoom.append(fit, native);
  controls.append(zoom, hint);
  header.append(heading, close, controls);
  dialog.append(header, viewport);
  document.body.append(dialog);

  return (slide: Slide, title: string, trigger: HTMLButtonElement): void => {
    opener = trigger;
    heading.textContent = title;
    viewport.style.setProperty('--slide-aspect', String(slide.width / slide.height));
    viewport.replaceChildren(slideFrame(slide));
    setNative(false);
    dialog.showModal();
    fit.focus();
  };
}

let openInspector: ReturnType<typeof createInspector> | undefined;

export function inspectSlide(slide: Slide, title: string, trigger: HTMLButtonElement): void {
  (openInspector ??= createInspector())(slide, title, trigger);
}

export function inspectPageButton(slide: Slide, title: string): HTMLButtonElement {
  const button = make('button', 'button button-outline slide-inspector-trigger', 'Inspect page');
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', `Inspect page · ${title}`);
  button.addEventListener('click', () => inspectSlide(slide, title, button));
  return button;
}
