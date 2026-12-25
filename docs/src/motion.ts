const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--av-${name}`).trim();

/** A minifier may turn 600ms into .6s. */
const milliseconds = (time: string) => parseFloat(time) * (time.endsWith('ms') ? 1 : 1000);

/** The timing of a colour that grows, from the same tokens as the CSS. So it is zero as well for people who turned animation off. */
export const timing = (stretch = 1): KeyframeAnimationOptions => ({
  duration: milliseconds(token('dur-slow')) * stretch,
  easing: token('ease-grow'),
});

/** Plays an av-enter-group again from the start. */
export function replay(group: HTMLElement) {
  group.setAttribute('data-av-wait', '');
  void group.offsetWidth;
  group.removeAttribute('data-av-wait');
}

/** Puts a new layer over the old one, growing from a point on the screen. Outside the view, it starts at the nearest edge. */
export function growLayer(view: HTMLElement, layer: HTMLElement, { x, y }: { x: number; y: number }) {
  const { left, top, width, height } = view.getBoundingClientRect();
  const at = `${Math.min(Math.max(x - left, 0), width)}px ${Math.min(Math.max(y - top, 0), height)}px`;
  const covered = [...view.children];
  view.append(layer);
  layer.animate({ clipPath: [`circle(0 at ${at})`, `circle(142% at ${at})`] }, timing()).finished.then(() => covered.forEach(old => old.remove()));
}
