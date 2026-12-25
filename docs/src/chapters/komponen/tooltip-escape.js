// Escape menutup tooltip. Baru bisa muncul lagi setelah kursor dan fokusnya pergi dari situ.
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
