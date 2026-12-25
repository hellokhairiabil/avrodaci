import { version } from '../../package.json';
import { chapters } from './chapters';
import { choice, each, find, icon, mark } from './page';
import { changeTheme, onTheme, themeId, themeIds, themes, type ThemeId } from './theme';

const brand = `<a class="brand" href="#atas">${mark()}<span>AVRODACI</span></a>`;

export const nav = `
  <a class="av-button skip" href="#isi">Langsung ke isinya</a>
  <header class="bar">${brand}<button type="button" class="av-button av-button--ghost" data-open aria-expanded="false" aria-controls="side">${icon('menu')}Menu</button></header>
  <button type="button" class="av-button av-button--outline unfold" data-fold aria-label="Buka menu samping">${icon('panel')}</button>
  <aside class="side" id="side">
    <div class="side-top">${brand}
      <button type="button" class="av-button av-button--ghost only-wide" data-fold aria-label="Tutup menu samping">${icon('panel')}</button>
      <button type="button" class="av-button av-button--ghost only-narrow" data-close aria-label="Tutup menu">${icon('cross')}</button></div>
    <label class="search">${icon('search')}<input type="search" placeholder="Cari bagian" aria-label="Cari bagian" autocomplete="off" /><kbd class="only-wide">Ctrl K</kbd></label>
    <nav aria-label="Isi panduan"><ul>${each(
      chapters,
      (chapter, c) => `<li class="chapter" data-look="${chapter.look}"><a href="#${chapter.id}"><i class="spot">${mark()}</i>${chapter.title}</a>
        <div class="fold"><ol>${each(
          chapter.sections,
          (section, s) => `<li><a href="#${section.id}" data-words="${`${section.title} ${section.words ?? ''}`.toLowerCase()}"><span>${c + 1}.${s + 1}</span>${section.title}</a></li>`,
        )}</ol></div></li>`,
    )}</ul><p class="nothing" hidden>Nggak ada yang cocok.</p></nav>
    <footer><span>${version}</span>${choice('theme', 'Tema', Object.fromEntries(themeIds.map(id => [id, themes[id].label])), themeId())}</footer>
  </aside>`;

const root = document.documentElement;
const narrow = matchMedia('(width < 64rem)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function startNav() {
  const [side, list, search] = [find('.side'), find('.side nav'), find<HTMLInputElement>('.search input')];
  const links = new Map([...list.querySelectorAll('a')].map(link => [link.hash.slice(1), link]));

  // On a phone the menu lies on top of the page, so the page has to stay out of reach.
  const opener = find('[data-open]');
  const open = (on: boolean) => {
    side.classList.toggle('open', on);
    opener.setAttribute('aria-expanded', `${on}`);
    for (const behind of [find('main'), find('.bar')]) behind.inert = on;
  };
  opener.addEventListener('click', () => {
    open(true);
    find('[data-close]').focus();
  });
  find('[data-close]').addEventListener('click', () => {
    open(false);
    opener.focus();
  });
  narrow.addEventListener('change', () => open(false));

  // Folding changes the width of everything. What people were looking at should not jump away.
  let here: Element = find('#atas');
  const fold = () => {
    const before = here.getBoundingClientRect().top;
    // The browser would correct the scroll position too, on top of this.
    root.style.overflowAnchor = 'none';
    root.toggleAttribute('data-folded');
    scrollBy({ top: here.getBoundingClientRect().top - before, behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(() => (root.style.overflowAnchor = '')));
  };
  document.querySelectorAll('[data-fold]').forEach(button =>
    button.addEventListener('click', async () => {
      if (!document.startViewTransition || calm.matches) fold();
      else {
        root.toggleAttribute('data-folding', true);
        await document.startViewTransition(fold).finished;
        root.removeAttribute('data-folding');
      }
      find(root.hasAttribute('data-folded') ? '.unfold' : '.side [data-fold]').focus({ preventScroll: true });
    }),
  );

  // Close by it glides, far away it goes at once: a dozen sections rushing past tell nobody anything.
  document.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target) return;
    open(false);
    root.toggleAttribute('data-glide', Math.abs(target.getBoundingClientRect().top) < innerHeight * 2);
  });

  const spy = new IntersectionObserver(
    entries => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) point(target);
    },
    { rootMargin: '-35% 0px -65% 0px' },
  );
  document.querySelectorAll('main > section, main > article > section').forEach(section => spy.observe(section));

  function point(section: Element) {
    here = section;
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const link = links.get(section.id);
    const chapter = link?.closest<HTMLElement>('.chapter');
    list.querySelectorAll('.chapter').forEach(item => item.classList.toggle('open', item === chapter));
    if (!link || !chapter) return;
    link.setAttribute('aria-current', 'true');
    chapter.style.setProperty('--at', `${[...chapter.querySelectorAll('ol a')].indexOf(link)}`);
    list.scrollTop = chapter.offsetTop - list.clientHeight / 4;
  }

  search.addEventListener('input', () => {
    const words = search.value.trim().toLowerCase();
    let found = false;
    list.classList.toggle('searching', !!words);
    list.querySelectorAll('.chapter').forEach(chapter => {
      const whole = chapter.querySelector('a')!.textContent!.toLowerCase().includes(words);
      const hits = [...chapter.querySelectorAll<HTMLElement>('ol a')].filter(link => (link.parentElement!.hidden = !whole && !link.dataset.words!.includes(words)) === false);
      (chapter as HTMLElement).hidden = !hits.length;
      found ||= hits.length > 0;
    });
    find('.nothing').hidden = found;
  });
  search.addEventListener('keydown', event => {
    const first = event.key === 'Enter' && list.querySelector<HTMLElement>('.chapter:not([hidden]) li:not([hidden]) a');
    if (!first) return;
    // Safari keeps the field in view for as long as it has the focus, and would jump straight back.
    first.focus({ preventScroll: true });
    first.click();
  });

  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (narrow.matches) open(true);
      else if (root.hasAttribute('data-folded')) fold();
      search.focus();
      search.select();
    }
    if (event.key === 'Escape' && side.classList.contains('open')) {
      open(false);
      opener.focus();
    }
  });

  find('.side footer').addEventListener('change', event => changeTheme((event.target as HTMLInputElement).value as ThemeId, event));
  onTheme(() => (find<HTMLInputElement>(`.side [name=theme][value=${themeId()}]`).checked = true));
}
