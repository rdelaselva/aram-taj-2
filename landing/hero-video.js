/* Aram Taj 2 · video de portada (el del collar) en lugar de la mano.
   Horizontal en pantallas anchas, vertical en celular; solo se reproduce mientras se ve. */
(() => {
  const v = document.querySelector('.hero__vid'); if (!v) return;
  const pick = () => {
    const src = innerWidth / Math.max(1, innerHeight) > 1 ? 'video/hero-film-h' : 'video/hero-film-v';
    if (v.dataset.src === src) return;
    v.dataset.src = src; v.poster = src + '.jpg?v=3'; v.src = src + '.mp4?v=4'; v.play().catch(() => {});
  };
  pick(); addEventListener('resize', pick);
  // se pausa cuando ya no se ve (al convertirse en la carta Rings o al bajar más)
  let raf = 0;
  const check = () => { raf = 0; const on = +(v.style.opacity || 1) > .02 && v.getBoundingClientRect().bottom > 0; if (on && v.paused) v.play().catch(() => {}); else if (!on && !v.paused) v.pause(); };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(check); }, { passive: true });
})();
