// Escape closes the tooltip. It can only come back once the pointer and the focus have both left.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = document.querySelectorAll('.av-tip:is(:hover, :focus-within)');
  open.forEach(tip => tip.setAttribute('data-av-closed', ''));
});

for (const left of ['pointerout', 'focusout']) {
  document.addEventListener(left, () => {
    const alone = document.querySelectorAll('[data-av-closed]:not(:hover, :focus-within)');
    alone.forEach(tip => tip.removeAttribute('data-av-closed'));
  });
}
