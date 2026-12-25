import type { Chapter } from '.';
import { each, find, live, slider } from '../page';
import { rules, token } from '../theme';

const steps = (scale: string) => Object.keys(rules).filter(name => name.startsWith(`${scale}-`));

export const shape: Chapter = {
  id: 'bentuk',
  title: 'Bentuk',
  note: 'Jarak, sudut, dan bayangan. Pilihannya sedikit, jadi hasilnya gampang serasi.',
  look: 'paper',
  sections: [
    {
      id: 'jarak',
      title: 'Jarak',
      note: 'Angkanya tinggal dikali 4px: space-6 berarti 24px.',
      words: 'space spacing padding margin gap',
      body: `<ul class="stage spaces av-enter-group">${each(
        steps('space'),
        name => `<li class="av-enter"><i style="width: var(--av-${name}); height: var(--av-${name})"></i><b>${name.slice('space-'.length)}</b><small>${parseFloat(token(name)) * 16}px</small></li>`,
      )}</ul>`,
    },
    {
      id: 'sudut',
      title: 'Sudut',
      note: rules['radius-md'].why,
      words: 'radius rounded border-radius lengkung',
      body: `<ul class="tiles corners">${each(
        steps('radius'),
        name => `<li class="av-enter"><div class="stage"><i style="border-radius: var(--av-${name})"></i></div><p>${name}</p><small>${name === 'radius-full' ? 'bulat' : token(name)}</small></li>`,
      )}</ul>
      <div class="stage nested av-enter"><div class="view"><div class="outer"><div class="inner"></div></div></div>
        <div class="tools">${slider('gap', 'Jarak ke tepi', 0, 16, 1, 8)}<p></p></div></div>`,
      start(root) {
        const [nested, sum] = [find('.nested', root), find('.nested .tools p', root)];
        live(nested, value => {
          const [gap, outer] = [Number(value('gap')), parseFloat(token('radius-lg'))];
          nested.style.setProperty('--gap', `${gap}px`);
          find('output', nested).textContent = `${gap}px`;
          sum.innerHTML = `Luar ${outer}px, jarak ${gap}px, jadi dalamnya <b>${outer - gap}px</b>.`;
        });
      },
    },
    {
      id: 'bayangan',
      title: 'Bayangan',
      note: 'Dua tingkat buat benda: menempel dan melayang. Dua lagi khusus tombol.',
      words: 'shadow elevation',
      body: `<ul class="tiles shadows">${each(
        steps('shadow'),
        name => `<li class="av-enter"><div class="stage"><i data-shadow="${name}" style="box-shadow: var(--av-${name})"></i></div><p>${name}</p><small>${rules[name].use}</small></li>`,
      )}</ul>`,
    },
  ],
};
