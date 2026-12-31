import { version } from '../../package.json';
import { enter } from '../../src/motion.js';
import { chapters, type Section } from './chapters';
import { copyButton, downloadButton, files, startCopying } from './copy';
import { replay } from './motion';
import { nav, startNav } from './nav';
import { comma, each, find, icon, markSymbol } from './page';
import { rings, type Look } from './rings';

interface Cover {
  id: string;
  title: string;
  note: string;
  look: Look;
}

const cover = ({ id, title, note, look }: Cover, { heading = 'h2', extra = '', withMark = false } = {}) => `
  <section class="cover av-enter-group" id="${id}" data-look="${look}">
    ${rings(look, withMark)}
    <${heading} class="av-enter" style="--av-order: 4">${title}</${heading}>
    <div class="av-enter" style="--av-order: 8"><p>${note}</p>${extra}</div>
  </section>`;

const part = ({ id, title, note, body }: Section, number: string) => `
  <section class="part" id="${id}">
    <header><h3 class="av-enter"><span>${number}</span> ${title}</h3><p class="av-enter">${note}</p></header>
    ${body}
  </section>`;

const KIT = [
  ['tokens.css', 'Semua token, dua tema. Pasang ini dulu.'],
  ['tokens.json', 'Token yang sama dalam bentuk JSON, buat dibaca script.'],
  ['motion.css', 'Animasi enter dan grow.'],
  ['motion.js', 'Pasangannya, dua function.'],
  ['AGENTS.md', 'Aturan pakai buat AI agent. Taruh bareng file lainnya.'],
];
const REPO = 'https://github.com/hellokhairiabil/avrodaci';
const view = (href: string) => `<div><a class="av-button av-button--outline av-button--sm" href="${href}">View</a></div>`;

document.body.insertAdjacentHTML(
  'afterbegin',
  `${markSymbol}${nav}
  <main id="content" tabindex="-1">
    ${cover(
      { id: 'top', title: 'AVRODACI', note: 'Design system buat portfolio dan project lainnya. Semua token dan component ada alasannya.', look: 'dew' },
      { heading: 'h1', withMark: true, extra: copyButton('tokens.css', 'Copy tokens.css', 'av-button--outline av-button--lg') },
    )}
    <section class="part" id="quick-start">
      <header><h2 class="av-enter">Quick start</h2><p class="av-enter">File CSS biasa, tanpa framework. Cara pasangnya ada di <a href="${REPO}#quick-start">README</a>.</p></header>
      <ul class="kit">${each(KIT, ([name, use]) => `<li class="av-enter"><b>${name}</b><p>${use}</p><small>${comma(new Blob([files[name]]).size / 1024, 1)} KB</small><div>${copyButton(name)}${downloadButton(name)}</div></li>`)}
        <li class="av-enter"><b>Fonts</b><p>Mona Sans dan Archivo, lengkap dengan lisensinya.</p><small>2 fonts</small>${view(`${REPO}/tree/main/fonts`)}</li>
        <li class="av-enter"><b>Components</b><p>Satu file CSS per component. Copy langsung di section-nya.</p><small>${chapters.find(({ id }) => id === 'components')!.sections.length} components</small>${view('#components')}</li></ul>
    </section>
    <section class="part" id="contents">
      <header><h2 class="av-enter">Contents</h2></header>
      <ol class="contents">${each(chapters, ({ id, title, note }, i) => `<li class="av-enter"><a href="#${id}"><span>${i + 1}</span><b>${title}</b><p>${note}</p></a></li>`)}</ol>
    </section>
    ${each(chapters, (chapter, c) => `<article aria-label="${chapter.title}">${cover(chapter)}${each(chapter.sections, (section, s) => part(section, `${c + 1}.${s + 1}`))}</article>`)}
    ${cover(
      { id: 'end', title: 'Sampai sini dulu.', note: `Version ${version}. Nama token masih bisa berubah sampai 0.1.0.`, look: 'night' },
      { withMark: true, extra: `<a class="av-button av-button--lg" href="#top">${icon('up')}Back to top</a>` },
    )}
  </main>
  <p class="unseen" id="status" role="status"></p>`,
);

for (const { id, start } of chapters.flatMap(chapter => chapter.sections)) start?.(find(`#${id}`));
startCopying();
startNav();
document.addEventListener('click', event => {
  const group = (event.target as Element).closest('[data-replay]')?.closest<HTMLElement>('.av-enter-group');
  if (group) replay(group);
});

// The page did not exist yet when the browser looked for the part in the link.
document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
enter();
