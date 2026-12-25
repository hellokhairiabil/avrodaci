import type { Chapter } from '.';
import { copyButton } from '../copy';
import { timing } from '../motion';
import { each, find, icon, mark, MARK, swatches } from '../page';
import { onTheme, palette, readable } from '../theme';

const urls = import.meta.glob<string>('../../../logo/*.svg', { query: '?url', import: 'default', eager: true });
const variants = ['primary', 'secondary', 'app-icon', 'mono-black', 'mono-white', 'outline'];
const PURPLE = '#733ce0';

export const logo: Chapter = {
  id: 'logo',
  title: 'Logo',
  note: 'Huruf A dan R dalam satu bentuk. Outline-nya juga jadi pattern di semua cover.',
  look: 'logo',
  sections: [
    {
      id: 'logo-variants',
      title: 'Logo variants',
      note: 'Satu bentuk, enam versi. Copy SVG-nya, lalu paste di mana aja.',
      words: 'svg ikon icon ungu putih hitam unduh semua versi',
      body: `<ul class="tiles logos">${each(
        variants,
        name => `<li class="av-enter"><div class="stage" data-name="${name}"><img src="${urls[`../../../logo/${name}.svg`]}" alt="" width="1024" height="1024" /></div>
          <p>${name}</p>${copyButton(`${name}.svg`, 'SVG')}</li>`,
      )}</ul>`,
    },
    {
      id: 'on-color',
      title: 'On color',
      note: 'Di atas warna apa pun, logonya cukup satu warna. Gelap atau putih, mana yang kontrasnya lebih tinggi.',
      words: 'latar background kontras di atas warna',
      body: `<div class="stage av-enter"><div class="view on-colour">${mark('class="mark"')}</div><div class="tools"></div></div>`,
      start(root) {
        const [view, tools] = [find('.view', root), find('.tools', root)];
        const colours = () => ({ purple: PURPLE, ...Object.fromEntries(palette().map(({ name, value }) => [name, value])) }) as Record<string, string>;

        const show = (name: string, spread: boolean) => {
          const colour = colours()[name];
          find('output', tools).textContent = `${name} ${colour}`;
          view.style.color = readable(colour);
          if (!spread) {
            view.style.backgroundColor = colour;
            return;
          }
          // The colour leaves the logo the way the ripples on the covers do.
          view.insertAdjacentHTML('afterbegin', `<svg class="spread" viewBox="0 0 460 460" style="color: ${colour}" fill="currentColor" stroke="currentColor"><use href="#mark"/></svg>`);
          const ripple = view.firstElementChild!;
          view.querySelector('.mark')!.before(ripple);
          ripple.animate({ strokeWidth: ['0px', '5200px'] }, { ...timing(2), fill: 'forwards' }).finished.then(() => {
            view.style.backgroundColor = colour;
            ripple.remove();
          });
        };

        onTheme(() => {
          tools.innerHTML = swatches('logo-on', 'Background', colours(), 'purple');
          show('purple', false);
        });
        tools.addEventListener('change', event => show((event.target as HTMLInputElement).value, true));
      },
    },
    {
      id: 'logo-motion',
      title: 'Logo motion',
      note: 'Outline-nya digambar dulu, baru terisi. Cuma sekali dan kurang dari dua detik, jadi nggak mengganggu yang lagi baca.',
      words: 'animasi motion pembuka gerak digambar',
      body: `<div class="stage av-enter-group"><div class="view drawn av-enter">
          <svg viewBox="348.5 1047.5 460 460" fill="currentColor" stroke="currentColor" stroke-width="3" role="img" aria-label="AVRODACI logo">${each(
            MARK.split(/(?=M)/),
            (part, i) => `<path d="${part}" pathLength="1" style="--i: ${i}"/>`,
          )}<path class="whole" d="${MARK}" fill-rule="evenodd" stroke="none"/></svg></div>
        <div class="tools end"><button type="button" class="av-button av-button--outline" data-replay>${icon('replay')}Replay</button></div></div>`,
    },
  ],
};
