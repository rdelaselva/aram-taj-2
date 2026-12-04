/* Menú lateral: se abre con las 3 líneas junto al isotipo (mismo archivo en todas las páginas). */
(() => {
  const menu = document.getElementById('site-menu');
  const burger = document.querySelector('.burger');
  if (!menu || !burger) return;
  const panel = menu.querySelector('.menu__panel');
  let lastFocus = null;

  function open() {
    lastFocus = document.activeElement;
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add('is-open'));
    burger.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('menu-open');
    // el foco va al panel (sin marco); con teclado, Tab entra a los links y ahí sí se ve el indicador
    if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (menu.hidden) return;
    menu.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('menu-open');
    const done = () => { menu.hidden = true; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else panel.addEventListener('transitionend', done, { once: true });
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  burger.addEventListener('click', () => (menu.hidden ? open() : close()));
  menu.querySelectorAll('[data-menu-close]').forEach(el => el.addEventListener('click', close));
  // Un enlace a una sección de esta misma página: cerrar y dejar que el navegador haga el scroll.
  menu.querySelectorAll('.menu__body a').forEach(a => a.addEventListener('click', close));

  document.addEventListener('keydown', e => {
    if (menu.hidden) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    // Mantener el foco dentro del panel mientras está abierto.
    const f = [...panel.querySelectorAll('a[href], button')].filter(el => el.offsetParent);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();

/* Isotipo del footer: se firma la primera vez que entra en pantalla. */
(() => {
  const mark = document.querySelector('.wordmark');
  if (!mark) return;
  if (!('IntersectionObserver' in window)) { mark.classList.add('is-signed'); return; }
  const io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { mark.classList.add('is-signed'); io.disconnect(); }
  }, { threshold: 0.45 });
  io.observe(mark);
})();

/* Enlaces a secciones de esta misma página (#why, #about-me, #top…): salto directo, sin recorrer el hero.
   El scroll suave atravesaba la animación larga de la portada y se veía raro. Un fundido corto suaviza el salto. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const topOf = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.target === '_blank') return;
    let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    if (u.origin !== location.origin || u.pathname.replace(/\/index\.html$/, '/') !== location.pathname.replace(/\/index\.html$/, '/')) return;
    const id = decodeURIComponent(u.hash.slice(1));
    if (!id) return;
    const target = id === 'top' ? null : document.getElementById(id);
    if (id !== 'top' && !target) return;
    e.preventDefault();
    const y = target ? Math.max(0, topOf(target) - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)) : 0;
    const go = () => {
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
      try { history.pushState(null, '', '#' + id); } catch (x) {}
      if (!reduce) { root.classList.remove('jump-fade'); void root.offsetWidth; root.classList.add('jump-fade'); }
    };
    // si el menú lateral estaba abierto, se cierra primero (libera el bloqueo de scroll) y luego salta
    requestAnimationFrame(go);
  });
  root.addEventListener('animationend', e => { if (e.animationName === 'jump-fade') root.classList.remove('jump-fade'); });
})();

/* Menú lateral: "Shop" abre y cierra la lista de categorías */
(() => {
  document.querySelectorAll('.menu__shop-btn').forEach(btn => {
    const list = document.getElementById(btn.getAttribute('aria-controls'));
    if (!list) return;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      list.hidden = !open;
    });
  });
})();

/* Header en computadora: "Shop" abre la misma lista de categorías del menú lateral (Shop all pieces + 01…07) */
(() => {
  const src = document.getElementById('menu-shop-cats');
  const link = [...document.querySelectorAll('.nav__links a')].find(a => /(^|\/)shop\.html$/.test(a.getAttribute('href') || ''));
  if (!src || !link) return;
  const li = link.parentElement;
  li.classList.add('nav-shop');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = link.className + ' nav-shop__btn';
  btn.innerHTML = link.innerHTML;
  if (link.dataset.es) btn.dataset.es = link.dataset.es;
  if (link.dataset.en !== undefined) btn.dataset.en = link.dataset.en;
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'nav-shop-cats');
  link.replaceWith(btn);
  const box = document.createElement('div');
  box.className = 'nav-shop__panel';
  box.id = 'nav-shop-cats';
  box.hidden = true;
  // Columnas: Rings/Brooches · Necklaces/Sets · Earrings (Clip-on, Pierced) · Bracelets/Accessories · Objects
  const pick = c => { const a = src.querySelector(`a[href="shop.html?c=${c}"]`); return a ? a.cloneNode(true) : null; };
  const sub = (t, en, es) => { const a = document.createElement('a'); a.className = 'nsx-sub'; a.href = `shop.html?c=earrings&t=${t}`; a.innerHTML = `<span data-es="${es}">${en}</span>`; return a; };
  const grid = document.createElement('div');
  grid.className = 'nsx';
  const all = src.querySelector('.menu__all');
  if (all) { const a = all.cloneNode(true); a.classList.add('nsx-all'); grid.appendChild(a); }
  [['rings', 'brooches'], ['necklaces', 'sets'], ['earrings', sub('clip', 'Clip-on', 'De clip'), sub('pierced', 'Pierced', 'De poste')], ['bracelets', 'accessories'], ['home']].forEach(col => {
    const d = document.createElement('div');
    d.className = 'nsx-col';
    col.forEach(x => { const a = typeof x === 'string' ? pick(x) : x; if (a) d.appendChild(a); });
    grid.appendChild(d);
  });
  box.appendChild(grid);
  li.appendChild(box);
  const set = open => {
    btn.setAttribute('aria-expanded', String(open));
    box.hidden = !open;
    requestAnimationFrame(() => box.classList.toggle('is-open', open));
  };
  btn.addEventListener('click', () => set(box.hidden));
  document.addEventListener('click', e => { if (!box.hidden && !li.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { set(false); btn.focus(); } });
  box.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
})();

/* Pie en computadora: el campo del newsletter termina en el último renglón de Contact (@ de Instagram) */
(() => {
  const news = document.querySelector('.ft__news'), col = document.querySelector('.ft__contact');
  if (!news || !col) return;
  const mq = matchMedia('(min-width:1101px) and (min-aspect-ratio:4/5)');
  const fit = () => {
    news.style.marginTop = '';
    if (!mq.matches) return;
    const links = col.querySelectorAll('a'); const last = links[links.length - 1] || col;
    const box = news.querySelector('form') || news;
    const d = last.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    news.style.marginTop = Math.round(d) + 'px';
  };
  addEventListener('resize', fit);
  addEventListener('load', fit);
  if (document.fonts) document.fonts.ready.then(fit);
  fit();
})();

/* Menú lateral: Earrings con "+" que abre sus dos secciones (Clip-on, Pierced) */
(() => {
  const a = document.querySelector('#menu-shop-cats a[href="shop.html?c=earrings"]');
  if (!a) return;
  const li = a.closest('li');
  li.classList.add('menu__has-sub');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu__sub-btn';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'menu-earring-types');
  btn.setAttribute('aria-label', 'Earring types');
  btn.setAttribute('data-es-attr', 'aria-label:Tipos de arete');
  btn.innerHTML = '<i aria-hidden="true"></i>';
  const sub = document.createElement('ul');
  sub.className = 'menu__subcats';
  sub.id = 'menu-earring-types';
  sub.hidden = true;
  sub.innerHTML = '<li><a href="shop.html?c=earrings"><span data-es="Todos los aretes">All earrings</span></a></li><li><a href="shop.html?c=earrings&t=clip"><span data-es="De clip">Clip-on</span></a></li><li><a href="shop.html?c=earrings&t=pierced"><span data-es="De poste">Pierced</span></a></li>';
  a.after(btn);
  li.appendChild(sub);
  const toggle = e => {
    if (e) e.preventDefault();
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    sub.hidden = !open;
  };
  btn.addEventListener('click', toggle);
  a.addEventListener('click', toggle);   // tocar "Earrings" también abre sus secciones (All earrings, Clip-on, Pierced)
})();
