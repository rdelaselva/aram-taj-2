// Hero: la frase bajo el logotipo, mucho más chica que el título y con letras espaciadas para medir lo mismo que el logotipo
(() => {
  const set = (el, k, v) => el.style.setProperty(k, v, 'important');
  const fit = () => {
    const lede = document.querySelector('.hero__lede'), logo = document.querySelector('.hero__title img');
    if (!lede || !logo) return;
    const lw = logo.offsetWidth;
    if (!lw) { setTimeout(run, 300); return; }
    ['letter-spacing', 'padding-left', 'font-size'].forEach(k => lede.style.removeProperty(k));
    const base = parseFloat(getComputedStyle(lede).fontSize);
    set(lede, 'font-size', Math.max(12, base * 0.66).toFixed(1) + 'px');
    const r = document.createRange(); r.selectNodeContents(lede);
    const sc = lede.getBoundingClientRect().width / (lede.offsetWidth || 1) || 1;
    const textW = r.getBoundingClientRect().width / sc;
    const n = lede.textContent.trim().length;
    const ls = n > 1 ? Math.max(0, (Math.min(lw, lede.clientWidth) - textW) / (n - 1)) : 0;
    set(lede, 'letter-spacing', ls.toFixed(2) + 'px');
    set(lede, 'padding-left', ls.toFixed(2) + 'px');
    // Juntarla al título: deja un espacio corto entre el logotipo y la frase
    lede.style.removeProperty('translate');
    const title0 = logo.closest('.hero__title'); if (title0) title0.style.removeProperty('translate');
    const lb = logo.getBoundingClientRect(), tb = r.getBoundingClientRect();
    const gap = tb.top - lb.bottom, want = lb.height * 0.42;
    const up = -(gap - want) / sc;
    if (up) set(lede, 'translate', `0 ${up.toFixed(1)}px`);
    // Bajar logotipo y frase juntos hacia los botones (sin tanto aire)
    const title = logo.closest('.hero__title'), acts = document.querySelector('.hero__actions');
    if (title) title.style.removeProperty('translate');
    if (title && acts && acts.offsetWidth) {
      const ab = acts.getBoundingClientRect(), lb2 = lede.getBoundingClientRect();
      const room = ab.top - lb2.bottom, keep = Math.max(40, lb.height * 1.35);
      if (room > keep) {
        const down = (room - keep) / sc;
        set(title, 'translate', `0 ${down.toFixed(1)}px`);
        set(lede, 'translate', `0 ${(up + down).toFixed(1)}px`);
      }
    }
  };
  const run = () => requestAnimationFrame(fit);
  window.addEventListener('load', run); window.addEventListener('resize', run);
  document.fonts && document.fonts.ready.then(run);
  const logo = document.querySelector('.hero__title img'); if (logo && !logo.complete) logo.addEventListener('load', run);
  const l = document.querySelector('.hero__lede'); if (l) new MutationObserver(run).observe(l, { childList: true, characterData: true, subtree: true });
  run(); setTimeout(run, 1500); setTimeout(run, 4000);
})();
