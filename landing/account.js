/* My account (sin inicio de sesión por ahora): cuántas piezas hay en la bolsa de este dispositivo, abrir la bolsa,
   y llevar al formulario de la lista del pie de página */
(() => {
  const bag = window.AramBag, out = document.querySelector('.acc-bag');
  const es = () => document.documentElement.lang === 'es';
  const paint = () => {
    if (!out || !bag) return;
    const n = bag.items().length;
    out.textContent = n
      ? (es() ? `${n} ${n === 1 ? 'pieza guardada' : 'piezas guardadas'} en este dispositivo` : `${n} ${n === 1 ? 'piece' : 'pieces'} saved on this device`)
      : (es() ? 'Todavía no hay piezas en tu bolsa' : 'No pieces in your bag yet');
  };
  paint();
  if (bag && bag.subscribe) bag.subscribe(paint);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-open-bag]')) { e.preventDefault(); const b = document.querySelector('.nav .bag-btn'); if (b) b.click(); }
    if (e.target.closest('[data-to-news]')) {
      e.preventDefault();
      const f = document.querySelector('.ft__news input, .ft__news, #contacto');
      if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (f.focus && f.tagName === 'INPUT') setTimeout(() => f.focus({ preventScroll: true }), 500); }
    }
  });
})();
