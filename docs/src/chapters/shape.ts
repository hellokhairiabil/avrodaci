import type { Chapter } from '.';
import { each, find, live, slider } from '../page';
import { onTheme, rules, token } from '../theme';

const steps = (scale: string) => Object.keys(rules).filter(name => name.startsWith(`${scale}-`));

export const shape: Chapter = {
  id: 'shape',
  title: 'Shape',
  note: 'Spacing, radius, dan shadow. Pilihannya sedikit, jadi hasilnya gampang konsisten.',
  look: 'paper',
  sections: [
    {
      id: 'spacing',
      title: 'Spacing',
      note: 'Angkanya tinggal dikali 4px: space-6 berarti 24px.',
      words: 'space spacing padding margin gap jarak',
      body: `<ul class="stage spaces av-enter-group">${each(
        steps('space'),
        name => `<li class="av-enter"><i style="width: var(--av-${name}); height: var(--av-${name})"></i><b>${name.slice('space-'.length)}</b><small>${parseFloat(token(name)) * 16}px</small></li>`,
      )}</ul>`,
    },
    {
      id: 'radius',
      title: 'Radius',
      note: rules['radius-md'].why,
      words: 'radius rounded border-radius lengkung sudut',
      body: `<ul class="tiles corners">${each(
        steps('radius'),
        name => `<li class="av-enter"><div class="stage"><i style="border-radius: var(--av-${name})"></i></div><p>${name}</p><small data-radius="${name}"></small></li>`,
      )}</ul>
      <div class="stage nested av-enter"><div class="view"><div class="outer"><div class="inner"></div></div></div>
        <div class="tools">${slider('gap', 'Padding', 0, 16, 1, 8)}<p></p></div></div>`,
      start(root) {
        const sizes = root.querySelectorAll<HTMLElement>('[data-radius]');
        onTheme(() => sizes.forEach(el => (el.textContent = el.dataset.radius === 'radius-full' ? 'pill' : token(el.dataset.radius!))));

        const [nested, sum] = [find('.nested', root), find('.nested .tools p', root)];
        live(nested, value => {
          const [gap, outer] = [Number(value('gap')), parseFloat(token('radius-lg'))];
          nested.style.setProperty('--gap', `${gap}px`);
          find('output', nested).textContent = `${gap}px`;
          sum.innerHTML = `Radius luar ${outer}px, padding ${gap}px, jadi radius dalamnya <b>${outer - gap}px</b>.`;
        });
      },
    },
    {
      id: 'shadow',
      title: 'Shadow',
      note: 'Dua level buat elevation: menempel dan melayang. Dua lagi khusus button.',
      words: 'shadow elevation bayangan',
      body: `<ul class="tiles shadows">${each(
        steps('shadow'),
        name => `<li class="av-enter"><div class="stage"><i data-shadow="${name}" style="box-shadow: var(--av-${name})"></i></div><p>${name}</p><small>${rules[name].use}</small></li>`,
      )}</ul>`,
    },
  ],
};
