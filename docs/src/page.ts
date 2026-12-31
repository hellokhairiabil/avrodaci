// Small helpers for a page that is written as strings.
import markFile from '../../logo/mono-black.svg?raw';
import guides from '../../src/guides.json';

export const find = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Nggak ketemu: ${selector}`);
  return found;
};

export const each = <T>(items: readonly T[], draw: (item: T, index: number) => string) => items.map(draw).join('');

/** The shape of the logo, read from its own file. Drawn once per page, and used from there with <use href="#mark">. */
export const MARK = markFile.match(/ d="([^"]+)"/)![1];
export const markSymbol = `<svg class="unseen" aria-hidden="true"><defs><path id="mark" d="${MARK}" fill-rule="evenodd" stroke-linejoin="round" transform="translate(-348.5 -1047.5)"/></defs></svg>`;
export const mark = (attributes = '') => `<svg viewBox="0 0 460 460" fill="currentColor" ${attributes}><use href="#mark"/></svg>`;

const ICONS = {
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="2"/><path d="M10.5 5.5v-1a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1"/>',
  check: '<path d="m3.5 8.5 3 3 6-7"/>',
  cross: '<path d="m4 4 8 8m0-8-8 8"/>',
  menu: '<path d="M2.5 5.5h11m-11 5h11"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
  panel: '<rect x="2" y="3" width="12" height="10" rx="2"/><path d="M6.5 3v10"/>',
  replay: '<path d="M3 8a5 5 0 1 0 1.5-3.6L3 5.8M3 2.8v3h3"/>',
  swap: '<path d="M3 5.5h9.5m-2.5-3 2.5 3-2.5 3m3 2H3.5m2.5-3-2.5 3 2.5 3"/>',
  up: '<path d="M8 13V3.5M4 7.2l4-4 4 4"/>',
  down: '<path d="M8 2.5v7M4.8 6.6 8 9.8l3.2-3.2M2.8 13h10.4"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
};

export const icon = (name: keyof typeof ICONS) =>
  `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

/** `code` in the shared words becomes <code>. */
export const md = (text: string) => text.replace(/`([^`]+)`/g, '<code>$1</code>');

/** Every component says when to reach for it, when not to, and why. The words are in src/guides.json. */
export const guide = (name: keyof typeof guides.components) => {
  const { use, avoid, why } = guides.components[name];
  return `<dl class="guide">${each(Object.entries({ 'When to use': use, 'When not to use': avoid, Why: why }), ([title, text]) => `<div class="av-enter"><dt>${title}</dt><dd>${md(text)}</dd></div>`)}</dl>`;
};

type Choices = Record<string, string>;

/** Pick one. The first choice is on, unless another one is named. */
export const choice = (name: string, legend: string, choices: Choices, on = Object.keys(choices)[0]) => `
  <fieldset class="choice">
    <legend class="unseen">${legend}</legend>
    ${each(Object.entries(choices), ([value, label]) => `<label><input type="radio" name="${name}" value="${value}"${value === on ? ' checked' : ''} /><span>${label}</span></label>`)}
  </fieldset>`;

export const toggle = (name: string, label: string, on = false) =>
  `<label class="toggle"><input type="checkbox" name="${name}"${on ? ' checked' : ''} />${icon('check')}<span>${label}</span></label>`;

export const slider = (name: string, label: string, min: number, max: number, step: number, value: number) => `
  <label class="slider"><span>${label}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}" /><output></output></label>`;

/** On a phone: rows of the same length if that is possible, and never more than seven, so each one stays easy to hit. */
const perRow = (count: number) => [7, 6, 5, 4].find(columns => count % columns === 0) ?? 7;

export const swatches = (name: string, label: string, colours: Choices, on: string) => `
  <div class="swatches" role="radiogroup" aria-label="${label}" style="--columns: ${perRow(Object.keys(colours).length)}">
    <p>${label}<output>${on}</output></p>
    ${each(Object.entries(colours), ([label, hex]) => `<label style="--c: ${hex}"><input type="radio" name="${name}" value="${label}"${label === on ? ' checked' : ''} aria-label="${label}" /></label>`)}
  </div>`;

/** Runs whenever something in the form changes, and once right away. */
export function live(root: HTMLElement, draw: (value: (name: string) => string, has: (name: string) => boolean) => void) {
  const inputs = () => [...root.querySelectorAll<HTMLInputElement>('input')];
  const run = () =>
    draw(
      name => (inputs().find(input => input.name === name && (input.type !== 'radio' || input.checked)) as HTMLInputElement).value,
      name => (inputs().find(input => input.name === name) as HTMLInputElement).checked,
    );
  root.addEventListener('input', run);
  run();
}

export const middleOf = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

export const comma = (value: number, digits: number) => value.toFixed(digits).replace('.', ',');
