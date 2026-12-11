/* Header: íconos de búsqueda y cuenta junto a la bolsa (todas las páginas).
   Búsqueda: panel que filtra las piezas de catalog.js por nombre, diseñador, categoría, década o material.
   Cuenta: lleva a account.html. Todo el texto visible en inglés con data-es para español. */
(() => {
  const bagBtn = document.querySelector('.nav .bag-btn');
  if (!bagBtn) return;
  const es = () => document.documentElement.lang === 'es';
  const ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4l4.8 4.8"/></svg>';
  const ICON_ACCOUNT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.6" r="3.9"/><path d="M4.6 20.4c.9-3.9 3.9-6.1 7.4-6.1s6.5 2.2 7.4 6.1"/></svg>';

  const sBtn = document.createElement('button');
  sBtn.type = 'button';
  sBtn.className = 'tag nav-ico nav-ico--search';
  sBtn.setAttribute('aria-label', 'Search');
  sBtn.setAttribute('data-es-attr', 'aria-label:Buscar');
  sBtn.setAttribute('aria-haspopup', 'dialog');
  sBtn.setAttribute('aria-controls', 'site-search');
  sBtn.innerHTML = ICON_SEARCH;

  const aLink = document.createElement('a');
  aLink.className = 'tag nav-ico nav-ico--account';
  aLink.href = 'account.html';
  aLink.setAttribute('aria-label', 'Account');
  aLink.setAttribute('data-es-attr', 'aria-label:Cuenta');
  aLink.innerHTML = ICON_ACCOUNT;

  bagBtn.before(sBtn, aLink);
  // celular: la lupa va a la izquierda junto al menú (a la derecha no cabe con EN / ES, la cuenta y la bolsa)
  const sBtnM = sBtn.cloneNode(true);
  sBtnM.classList.add('nav-ico--m');
  const burger = document.querySelector('.nav .burger');
  if (burger) burger.after(sBtnM);

  /* ---------- panel de búsqueda ---------- */
  const box = document.createElement('div');
  box.className = 'srch';
  box.id = 'site-search';
  box.hidden = true;
  box.innerHTML = `
    <div class="srch__scrim" data-srch-close></div>
    <div class="srch__panel" role="dialog" aria-modal="true" aria-label="Search">
      <div class="srch__bar">
        ${ICON_SEARCH}
        <input class="srch__input" type="search" autocomplete="off" spellcheck="false">
        <button class="srch__close" type="button" data-srch-close><i></i><i></i></button>
      </div>
      <p class="srch__hint tag"></p>
      <ol class="srch__list"></ol>
    </div>`;
  document.body.appendChild(box);
  const input = box.querySelector('.srch__input');
  const list = box.querySelector('.srch__list');
  const hint = box.querySelector('.srch__hint');
  const panel = box.querySelector('.srch__panel');
  const closeBtn = box.querySelector('.srch__close');

  // catalog.js no está en todas las páginas: se carga la primera vez que se abre la búsqueda
  let loading = null;
  const catalog = () => {
    if (typeof PRODUCTS !== 'undefined') return Promise.resolve();
    if (!loading) loading = new Promise(res => {
      const s = document.createElement('script');
      s.src = 'catalog.js?v=31';
      s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
    return loading;
  };
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const catName = id => { try { const c = CATS.find(x => x.id === id); return c ? c.en + ' ' + c.es : ''; } catch (e) { return ''; } };
  const hay = p => norm([p.en, p.es, p.designer, catName(p.cat), p.decade, p.materials, p.materials_es, p.earring === 'clip' ? 'clip-on clip' : p.earring === 'pierced' ? 'pierced poste' : ''].join(' '));
  const thumb = src => `src="img/thumbs/${String(src).split('/').pop()}?v=30" onerror="this.onerror=null;this.src='${src}'"`;
  const price = n => n ? (window.AramFX ? AramFX.price(n, es()) : 'US$ ' + n) : (es() ? 'Precio a consultar' : 'Price on request');

  function texts() {
    input.placeholder = es() ? 'Busca piezas, diseñadores…' : 'Search pieces, designers…';
    panel.setAttribute('aria-label', es() ? 'Buscar' : 'Search');
    input.setAttribute('aria-label', es() ? 'Buscar' : 'Search');
    closeBtn.setAttribute('aria-label', es() ? 'Cerrar búsqueda' : 'Close search');
  }
  function render() {
    const q = norm(input.value).trim();
    if (typeof PRODUCTS === 'undefined') { list.innerHTML = ''; hint.textContent = ''; return; }
    if (!q) {
      list.innerHTML = '';
      hint.textContent = es() ? 'Escribe un nombre, diseñador o tipo de pieza' : 'Type a name, designer or kind of piece';
      return;
    }
    const words = q.split(/\s+/);
    const found = PRODUCTS.filter(p => { const h = hay(p); return words.every(w => h.includes(w)); });
    hint.textContent = found.length
      ? (es() ? `${found.length} ${found.length === 1 ? 'pieza' : 'piezas'}` : `${found.length} ${found.length === 1 ? 'piece' : 'pieces'}`)
      : (es() ? 'No encontramos piezas con esa búsqueda' : 'No pieces match your search');
    list.innerHTML = found.slice(0, 24).map(p => {
      const name = (es() ? p.es : p.en) || p.en;
      return `<li><a href="piece.html?id=${encodeURIComponent(p.id)}"><img ${thumb(p.img)} alt="" loading="lazy" decoding="async"><span class="srch__txt"><b>${name}</b>${p.designer ? `<small>${p.designer}</small>` : ''}</span><span class="srch__price">${p.saleStatus === 'sold' ? (es() ? 'AGOTADO' : 'SOLD OUT') : price(p.price)}</span></a></li>`;
    }).join('');
  }
  let lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    texts();
    box.hidden = false;
    document.documentElement.classList.add('srch-open');
    requestAnimationFrame(() => box.classList.add('is-open'));
    [sBtn, sBtnM].forEach(b => b.setAttribute('aria-expanded', 'true'));
    input.focus();
    catalog().then(render);
  }
  function close() {
    box.classList.remove('is-open');
    document.documentElement.classList.remove('srch-open');
    [sBtn, sBtnM].forEach(b => b.setAttribute('aria-expanded', 'false'));
    setTimeout(() => { if (!box.classList.contains('is-open')) box.hidden = true; }, 280);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  [sBtn, sBtnM].forEach(b => b.setAttribute('aria-expanded', 'false'));
  sBtn.addEventListener('click', open);
  sBtnM.addEventListener('click', open);
  box.addEventListener('click', e => { if (e.target.closest('[data-srch-close]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) close(); });
  input.addEventListener('input', render);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const a = list.querySelector('a'); if (a) location.href = a.href; }
  });
  // cambio de idioma con el panel abierto
  new MutationObserver(() => { if (!box.hidden) { texts(); render(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
