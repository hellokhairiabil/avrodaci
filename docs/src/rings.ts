// The pattern on every cover: the outline of the logo, spreading outwards like a ripple.
// A thick stroke with round corners is that outline, moved outwards. So a ripple is the logo with a thicker and thicker stroke.
import { mark } from './page';

const mix = (a: string, b: string, share: number) => `color-mix(in srgb, ${a} ${Math.round((1 - share) * 100)}%, ${b})`;
const shape = (width: number, colour: string, move = 0) => `<use href="#mark" style="color: ${colour}; stroke-width: ${width}"${move ? ` y="${move}"` : ''}/>`;
const ring = (...shapes: string[]) => `<svg viewBox="0 0 460 460" fill="currentColor" stroke="currentColor">${shapes.join('')}</svg>`;

const [a, b, c] = ['var(--a)', 'var(--b)', 'var(--c)'];
// Reaches the corners of the widest screen.
const FIELD = 5200;

/** Safari cuts a drop-shadow off at the edge of the svg, so this one is drawn: thin layers, one inside the other. */
const shade = (width: number) => Array.from({ length: 7 }, (_, i) => shape(width + 62 - i * 9, 'color-mix(in srgb, var(--av-text) 3.5%, transparent)', 12));

/** Light caught in the rim: from the edge colour to the face, in small steps. */
const glow = (width: number, face: string, edge: string, rim = 120, steps = 12) =>
  ring(...Array.from({ length: steps }, (_, i) => shape(width - (rim * i) / steps, mix(edge, face, (i / (steps - 1)) ** 0.6))));

const line = (width: number, weight: number, colour: string, field: string) => ring(shape(width, colour), shape(width - 2 * weight, field));

/** The same recipe as the Button: a darker edge, a bright line at the top, and a face with a little more light on every step. */
const raised = (width: number, i: number) => ring(...shade(width), shape(width + 7, 'var(--edge)'), shape(width, mix(a, c, 0.75)), shape(width - 6, mix(a, c, 0.05 + i * 0.09), 3));

const looks = {
  dew: [glow(1560, mix(a, b, 0.2), mix(a, c, 0.5)), glow(1100, mix(a, b, 0.5), mix(a, c, 0.75)), glow(720, mix(a, b, 0.78), mix(b, c, 0.6)), glow(380, b, c)],
  logo: [glow(1560, mix(a, b, 0.15), mix(a, b, 0.9)), glow(1080, mix(a, b, 0.25), mix(b, c, 0.2)), glow(680, mix(a, b, 0.35), mix(b, c, 0.45)), glow(340, a, mix(b, c, 0.7))],
  leaf: [1460, 1060, 700, 390].map((width, i) => ring(shape(width, [mix(a, b, 0.4), b, c, 'var(--d)'][i]))),
  type: [[1760, 3, 0.35], [1340, 6, 0.5], [960, 11, 0.7], [620, 19, 0.85], [320, 30, 1]].map(([width, weight, share]) => line(width, weight, mix(a, b, share), a)),
  paper: [1500, 1140, 820, 540, 300].map((width, i) => ring(...shade(width), shape(width, mix(a, b, (i + 1) / 5)))),
  // Equal steps in time, along the curve every movement uses: far apart at first, close together at the end.
  trail: Array.from({ length: 9 }, (_, i) => (1 - (1 - (9 - i) / 9) ** 3) * 1500).map((width, i) => line(width, 1.5 + i * 0.6, mix(a, b, 0.25 + i * 0.08), a)),
  button: [1420, 1020, 660, 320].map(raised),
  // Yes and no, side by side.
  rules: [1560, 1240, 940, 660, 400].map((width, i) => ring(shape(width, i % 2 ? a : b))),
  night: [glow(1560, a, mix(a, b, 0.25)), glow(1080, a, mix(a, b, 0.45)), glow(660, a, mix(a, b, 0.7)), glow(320, a, b)],
};

export type Look = keyof typeof looks;

export const rings = (look: Look, withMark = false) => `
  <div class="rings" aria-hidden="true">${[ring(shape(FIELD, a)), ...looks[look], withMark ? mark('class="mark"') : '']
    .map((svg, i) => svg.replace('<svg', `<svg style="--i: ${i}"`))
    .join('')}</div>`;
