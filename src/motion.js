// How far up the screen something has to be before it enters, in percent. At 0 it moves where nobody is looking yet, and at 25
// people are left waiting for it.
const LINE = 12;

// The eighth one starts 420ms late. Anything after it starts at the same time, or a full screen would take too long.
const LAST = 7;

/**
 * Makes every .av-enter wait until its top is a little way up the screen, and then enter. Once.
 *
 *   import { enter } from './motion.js';
 *   enter();
 *
 * Call it when the content is on the page. For content that comes later, call it again with what holds it: enter(list).
 * It gives back a function that stops it all, and shows whatever is still waiting.
 *
 * @param {ParentNode} [root]
 */
export function enter(root = document) {
  /** @type {NodeListOf<HTMLElement>} */
  const all = root.querySelectorAll('.av-enter-group, .av-enter:not(.av-enter-group .av-enter)');
  /** Waiting, but already somewhere on the screen. @type {Set<Element>} */
  const below = new Set();

  /** @param {Element[]} targets  what starts together, from the first to the last */
  const show = targets => {
    let order = 0;
    for (const target of targets) {
      const parts = target.matches('.av-enter-group') ? target.querySelectorAll('.av-enter') : [target];
      for (const part of /** @type {Iterable<HTMLElement>} */ (parts)) {
        if (!part.style.getPropertyValue('--av-order')) part.style.setProperty('--av-order', `${Math.min(order, LAST)}`);
        order += 1;
      }
      target.removeAttribute('data-av-wait');
      below.delete(target);
      line.unobserve(target);
      screen.unobserve(target);
    }
  };

  const line = new IntersectionObserver(
    entries => show(entries.filter(entry => entry.isIntersecting).map(entry => entry.target)),
    { rootMargin: `0px 0px -${LINE}% 0px` },
  );

  // The end of a page never gets up to the line. When there is nothing left to scroll, what can be seen comes in anyway.
  const leftovers = () => {
    if (below.size && document.documentElement.scrollHeight - scrollY - innerHeight < innerHeight / 10) show([...below]);
  };

  const screen = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (target.hasAttribute('data-av-wait')) {
        if (isIntersecting) below.add(target);
        else below.delete(target);
      } else if (isIntersecting) {
        // The first look. What is on screen by now started by itself, and may even be done.
        screen.unobserve(target);
      } else {
        target.setAttribute('data-av-wait', '');
        line.observe(target);
      }
    }
    leftovers();
  });

  // The keyboard can get to something before the line does. What has the focus has to be seen, so that one comes in right away.
  /** @param {Event} event */
  const reached = ({ target }) => show([...all].filter(el => el.hasAttribute('data-av-wait') && el.contains(/** @type {Node} */ (target))));

  all.forEach(element => screen.observe(element));
  addEventListener('scroll', leftovers, { passive: true });
  root.addEventListener('focusin', reached);

  return () => {
    line.disconnect();
    screen.disconnect();
    removeEventListener('scroll', leftovers);
    root.removeEventListener('focusin', reached);
    all.forEach(element => element.removeAttribute('data-av-wait'));
  };
}

/** @type {ViewTransition | undefined} */
let latest;

/**
 * Runs change(), and shows the result as a circle that grows out of the spot that was pressed. Needs motion.css.
 *
 *   button.addEventListener('click', event =>
 *     grow(() => document.documentElement.setAttribute('data-av-theme', 'tactile'), event),
 *   );
 *
 * For people who turned animation off, and in browsers that cannot do this, it just runs change().
 *
 * @param {() => void} change
 * @param {UIEvent & { clientX?: number, clientY?: number }} event  what set it off, a click or a change
 * @returns {Promise<void>}  done when the movement is done
 */
export async function grow(change, event) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();

  // Pressed with the keyboard there is no position, so it starts in the middle of the button.
  const { left, top, width, height } = /** @type {Element} */ (event.target).getBoundingClientRect();
  const [x, y] = event.detail ? [event.clientX, event.clientY] : [left + width / 2, top + height / 2];

  const root = document.documentElement;
  const { style, dataset } = root;
  style.setProperty('--av-x', `${x}px`);
  style.setProperty('--av-y', `${y}px`);
  dataset.avGrow = '';

  const mine = (latest = document.startViewTransition(change));

  // Until it is done, every press lands on the page itself. Finish early, and pass the press on to what is really there.
  /** @param {MouseEvent} press */
  const passOn = press => {
    if (press.target !== root) return;
    mine.skipTransition();
    document.elementFromPoint(press.clientX, press.clientY)?.dispatchEvent(new MouseEvent('click', press));
  };
  root.addEventListener('click', passOn);

  try {
    await mine.finished;
  } finally {
    root.removeEventListener('click', passOn);
    // A newer one cuts this one short, and still needs all of it.
    if (latest === mine) {
      style.removeProperty('--av-x');
      style.removeProperty('--av-y');
      delete dataset.avGrow;
    }
  }
}
