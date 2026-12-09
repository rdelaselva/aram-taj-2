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
    // Posiciones sin la animación de entrada (offsetTop ignora transformaciones): así no se encima mientras anima
    lede.style.removeProperty('translate');
    const title = logo.closest('.hero__title'), acts = document.querySelector('.hero__actions');
    if (title) title.style.removeProperty('translate');
    const lr = lede.getBoundingClientRect(), tb = r.getBoundingClientRect();
    const logoBottom = (title ? title.offsetTop : 0) + logo.offsetTop + logo.offsetHeight;
    const textTop = lede.offsetTop + (tb.top - lr.top) / sc, textBottom = lede.offsetTop + (tb.bottom - lr.top) / sc;
    const lh = logo.offsetHeight;
    const up = (logoBottom + lh * 0.42) - textTop;
    let dy = 0;
    if (title && acts && acts.offsetWidth && acts.offsetParent === lede.offsetParent) {
      const room = acts.offsetTop - (textBottom + up), keep = Math.max(40, lh * 1.35);
      if (room > keep) dy = room - keep;
    }
    if (title && dy) set(title, 'translate', `0 ${dy.toFixed(1)}px`);
    set(lede, 'translate', `0 ${(up + dy).toFixed(1)}px`);
    const hero = lede.closest('.hero'); if (hero && fontsOk) hero.classList.add('is-fit');
  };
  let fontsOk = !document.fonts;
  const run = () => requestAnimationFrame(fit);
  window.addEventListener('load', run); window.addEventListener('resize', run);
  document.fonts && document.fonts.ready.then(() => { fontsOk = true; run(); });
  setTimeout(() => { const h = document.querySelector('.hero'); if (h) h.classList.add('is-fit'); }, 2500);
  const logo = document.querySelector('.hero__title img'); if (logo && !logo.complete) logo.addEventListener('load', run);
  const l = document.querySelector('.hero__lede'); if (l) new MutationObserver(run).observe(l, { childList: true, characterData: true, subtree: true });
  run(); setTimeout(run, 1500); setTimeout(run, 4000);
})();
