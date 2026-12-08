// Hero: la frase bajo el logotipo, un poco más chica y con letras espaciadas para medir lo mismo que el logotipo
(() => {
  const fit = () => {
    const lede = document.querySelector('.hero__lede'), logo = document.querySelector('.hero__title img');
    if (!lede || !logo || !logo.offsetWidth) return;
    lede.style.letterSpacing = ''; lede.style.paddingLeft = ''; lede.style.fontSize = '';
    const base = parseFloat(getComputedStyle(lede).fontSize);
    lede.style.fontSize = (base * 0.78).toFixed(1) + 'px';
    const r = document.createRange(); r.selectNodeContents(lede);
    const textW = r.getBoundingClientRect().width / (lede.getBoundingClientRect().width / lede.offsetWidth || 1);
    const n = lede.textContent.trim().length;
    const target = Math.min(logo.offsetWidth, lede.clientWidth);
    const ls = n > 1 ? Math.max(0, (target - textW) / (n - 1)) : 0;
    lede.style.letterSpacing = ls.toFixed(2) + 'px';
    lede.style.paddingLeft = ls.toFixed(2) + 'px';
  };
  const run = () => requestAnimationFrame(fit);
  window.addEventListener('load', run); window.addEventListener('resize', run);
  document.fonts && document.fonts.ready.then(run);
  const l = document.querySelector('.hero__lede'); if (l) new MutationObserver(run).observe(l, { childList: true, characterData: true, subtree: true });
  run();
})();
