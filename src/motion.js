// The eighth one starts 420ms late. Anything after it starts at the same time, or a full screen would take too long.
const LAST = 7;

/**
 * Bikin tiap .av-enter nunggu sampai kelihatan di layar, baru masuk. Sekali saja.
 *
 *   import { enter } from './motion.js';
 *   enter();
 *
 * Panggil sesudah isinya ada di halaman. Buat isi yang datang belakangan, panggil lagi dengan wadahnya: enter(wadah).
 * Yang dikembalikan adalah fungsi buat berhenti. Yang masih nunggu langsung ditampilkan.
 *
 * @param {ParentNode} [root]
 */
export function enter(root = document) {
  /** @type {NodeListOf<HTMLElement>} */
  const all = root.querySelectorAll('.av-enter-group, .av-enter:not(.av-enter-group .av-enter)');

  const watcher = new IntersectionObserver(
    entries => {
      let order = 0;
      for (const { target, isIntersecting, intersectionRatio, boundingClientRect } of entries) {
        const waiting = target.hasAttribute('data-av-wait');
        if (!waiting) {
          // The first look. What is already on screen started by itself, and may even be done.
          if (isIntersecting) watcher.unobserve(target);
          else target.setAttribute('data-av-wait', '');
          continue;
        }

        // A tenth of it, so there is something to see. That much of a very tall element may never fit on the screen.
        if (!isIntersecting || (intersectionRatio < 0.1 && boundingClientRect.height <= innerHeight)) continue;

        const parts = target.matches('.av-enter-group') ? target.querySelectorAll('.av-enter') : [target];
        for (const part of /** @type {Iterable<HTMLElement>} */ (parts)) {
          if (!part.style.getPropertyValue('--av-order')) part.style.setProperty('--av-order', `${Math.min(order, LAST)}`);
          order += 1;
        }
        target.removeAttribute('data-av-wait');
        watcher.unobserve(target);
      }
    },
    { threshold: [0, 0.1] },
  );

  all.forEach(element => watcher.observe(element));

  return () => {
    watcher.disconnect();
    all.forEach(element => element.removeAttribute('data-av-wait'));
  };
}

/** @type {ViewTransition | undefined} */
let latest;

/**
 * Jalankan change(), lalu tampilkan hasilnya sebagai lingkaran yang tumbuh dari titik yang ditekan. Butuh motion.css.
 *
 *   button.addEventListener('click', event =>
 *     grow(() => document.documentElement.setAttribute('data-av-theme', 'tactile'), event),
 *   );
 *
 * Kalau animasinya dimatikan, atau browsernya belum bisa, change() tetap jalan tanpa gerakan.
 *
 * @param {() => void} change
 * @param {UIEvent & { clientX?: number, clientY?: number }} event  yang memicunya, misalnya click atau change
 * @returns {Promise<void>}  selesai waktu gerakannya selesai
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
