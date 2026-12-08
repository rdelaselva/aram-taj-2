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
    const ls = n > 1 ? Math.max(0, (Math.min(lw, lede.clientWidth) - textW) / (n - 1)) * 0.62 : 0;
    set(lede, 'letter-spacing', ls.toFixed(2) + 'px');
    set(lede, 'padding-left', ls.toFixed(2) + 'px');
    // Juntarla al título: deja un espacio corto entre el logotipo y la frase
    lede.style.removeProperty('translate');
    const lb = logo.getBoundingClientRect(), tb = r.getBoundingClientRect();
    const gap = tb.top - lb.bottom, want = Math.max(16, lb.height * 0.7);
    if (gap > want) set(lede, 'translate', `0 ${(-(gap - want) / sc).toFixed(1)}px`);
  };
  const run = () => requestAnimationFrame(fit);
  window.addEventListener('load', run); window.addEventListener('resize', run);
  document.fonts && document.fonts.ready.then(run);
  const logo = document.querySelector('.hero__title img'); if (logo && !logo.complete) logo.addEventListener('load', run);
  const l = document.querySelector('.hero__lede'); if (l) new MutationObserver(run).observe(l, { childList: true, characterData: true, subtree: true });
  run(); setTimeout(run, 1500); setTimeout(run, 4000);
})();
