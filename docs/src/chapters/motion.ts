import type { Chapter } from '.';
import { code } from '../copy';
import { growLayer } from '../motion';
import { each, find, icon, middleOf, toggle } from '../page';
import { rules, token } from '../theme';

const again = `<button type="button" class="av-button av-button--outline" data-replay>${icon('replay')}Replay</button>`;
const LANES = ['dur-fast', 'dur-base', 'dur-slow'];

/** Where the curve is after a share of the time, by walking along the same cubic-bezier the CSS uses. */
function curve([x1, y1, x2, y2]: number[]) {
  const at = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  const points = Array.from({ length: 41 }, (_, i) => `${(at(i / 40, x1, x2) * 200).toFixed(1)} ${(200 - at(i / 40, y1, y2) * 200).toFixed(1)}`);
  return `M${points.join('L')}`;
}

export const motion: Chapter = {
  id: 'motion',
  title: 'Motion',
  note: 'Mulai cepat, selesai halus. Kalau reduced motion aktif, semuanya langsung di tempatnya.',
  look: 'trail',
  sections: [
    {
      id: 'enter',
      title: 'Enter',
      note: 'Fade in sambil naik 28px, bergantian dari kiri ke kanan. Mulainya begitu kontennya masuk sedikit dari bawah layar, dan cuma sekali.',
      words: 'av-enter animasi reveal scroll stagger rise masuk',
      body: `<div class="stage enter-demo av-enter-group"><div class="view">${each([...'1234'], () => '<div class="card av-enter"><i></i><i></i><i></i></div>')}</div>
          <div class="tools">${again}${toggle('still', 'Reduced motion')}</div></div>
        ${code(`<link rel="stylesheet" href="motion.css" />

<h2 class="av-enter">Title</h2>
<p class="av-enter">Description</p>

<script type="module">
  import { enter } from './motion.js';
  enter();
</script>`, 'av-enter example')}`,
      start(root) {
        const demo = find('.enter-demo', root);
        find('[name=still]', root).addEventListener('change', event => {
          const still = (event.target as HTMLInputElement).checked;
          for (const name of ['dur-slow', 'stagger']) demo.style.setProperty(`--av-${name}`, still ? '0ms' : '');
        });
      },
    },
    {
      id: 'grow',
      title: 'Grow',
      note: 'Warna baru mulai dari titik yang ditekan, jadi jelas apa yang mengubahnya. Theme switch di halaman ini juga pakai grow.',
      words: 'grow ripple view transition ganti tema tumbuh',
      body: `<button type="button" class="stage grow-demo av-enter"><span class="view"></span></button>
        ${code(`import { grow } from './motion.js';

button.addEventListener('click', event =>
  grow(() => {
    document.documentElement.dataset.avTheme = 'tactile';
  }, event),
);`, 'grow example')}`,
      start(root) {
        const [demo, view] = [find('.grow-demo', root), find('.grow-demo .view', root)];
        const looks = [['highlight-bg', 'highlight-text'], ['action-bg', 'action-text'], ['inverse-bg', 'inverse-text'], ['surface', 'text']];
        let turn = 0;
        const layer = () => {
          const [bg, text] = looks[turn++ % looks.length];
          const next = document.createElement('span');
          next.className = 'layer';
          next.style.cssText = `background: var(--av-${bg}); color: var(--av-${text})`;
          next.textContent = 'Tap di mana aja';
          return next;
        };
        view.append(layer());
        demo.addEventListener('click', event => growLayer(view, layer(), event.detail ? event : middleOf(demo)));
      },
    },
    {
      id: 'timing',
      title: 'Timing',
      note: 'Tiga durasi dan satu easing buat hampir semuanya, kecuali spinner dan grow. Sebagian besar geraknya terjadi di awal, jadi responsnya terasa instan.',
      words: 'durasi duration easing kurva cubic-bezier dur ease waktu',
      body: `<div class="stage time av-enter-group"><div class="view av-enter">
          <svg viewBox="-4 -4 208 208" fill="none" stroke="currentColor" role="img" aria-label="Curve ease-out: naik curam di awal, lalu mendatar"><path d="M0 200V0M0 200H200"/><path class="curve" pathLength="1" d="${curve(token('ease-out').match(/[\d.]+/g)!.map(Number))}"/></svg>
          <ul>${each(LANES, name => `<li style="--dur: var(--av-${name})"><b>${name}</b><small>${token(name)}</small><span><i></i></span><p>${rules[name].use}</p></li>`)}</ul></div>
        <div class="tools end">${again}</div></div>`,
    },
  ],
};
