/* Página de colección (las piezas vienen de catalog.js): todos los productos, filtrables por categoría (?c=rings …), en inglés o español */


const T = {
  en: { all: 'All <em>pieces</em>', pieces: n => `${String(n).padStart(2, '0')} ${n === 1 ? 'piece' : 'pieces'}`, add: 'Add to bag', added: 'Added',
        soon: 'New pieces arriving soon', soonSub: 'Write to us on WhatsApp and we’ll let you know first.' },
  es: { all: 'Todas las <em>piezas</em>', pieces: n => `${String(n).padStart(2, '0')} ${n === 1 ? 'pieza' : 'piezas'}`, add: 'Agregar a la bolsa', added: 'Agregado',
        soon: 'Muy pronto llegan piezas nuevas', soonSub: 'Escríbenos por WhatsApp y te avisamos primero.' },
};

const filtersEl = document.querySelector('.cp-filters');
const gridEl = document.querySelector('.cp-grid');
const countEl = document.querySelector('.cp-count');
const titleEl = document.getElementById('cp-title');
// La bolsa vive en bag.js (compartida por todas las páginas y guardada en el navegador)
const bag = window.AramBag;
// Miniatura ligera (img/thumbs/, 800px) para tarjetas; si no existe (foto recién subida), usa la original
const thumbAttrs = src => `src="img/thumbs/${String(src).split("/").pop()}?v=19" onerror="this.onerror=null;this.src='${src}'"`;
const keyOf = p => p.id || p.img + p.en;
// Encuadre elegido en el admin ("x y zoom"): con encuadre se usa la foto original (la miniatura ya viene recortada)
const frameCss = f => { if (!f) return ''; const [x, y, z] = String(f).split(' '); return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%${z && z !== '1' ? `;scale:${z}` : ''}`; };
const cardImg = (src, f) => f ? `src="${src}" style="${frameCss(f)}"` : thumbAttrs(src);
let lang = 'en';
// Regresar desde una pieza: la colección vuelve a la misma categoría y al mismo lugar, sin repetir la animación
const navType = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0] || {}).type;
const posKey = () => 'at_shop_y:' + location.search;
let restoring = navType === 'back_forward';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const savePos = () => { try { sessionStorage.setItem(posKey(), String(Math.round(scrollY))); } catch (e) {} };
addEventListener('pagehide', savePos);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('a[href*="piece.html"]')) savePos(); }, true);
let current = new URLSearchParams(location.search).get('c') || 'all';
if (!CATS.some(c => c.id === current)) current = 'all';
// Firma (diseñador): ?d=Givenchy. Se combina con la categoría.
const sigEl = document.getElementById('cp-sig');
let sig = new URLSearchParams(location.search).get('d') || '';
const bySig = p => !sig || p.designer === sig;
// Aretes: Clip-on / Pierced (campo "earring" del catálogo). ?t=clip | ?t=pierced
const SUBS = { earrings: [{ id: 'clip', en: 'Clip-on', es: 'De clip' }, { id: 'pierced', en: 'Pierced', es: 'De poste' }] };
const subEl = document.querySelector('.cp-sub');
let sub = new URLSearchParams(location.search).get('t') || '';
const subsOf = () => SUBS[current] || [];
if (!subsOf().some(s => s.id === sub)) sub = '';
const bySub = p => !sub || p.earring === sub;
if (sig && !PRODUCTS.some(p => p.designer === sig)) sig = '';

const count = id => PRODUCTS.filter(p => (id === 'all' || p.cat === id) && bySig(p)).length;
const syncUrl = () => {
  const q = new URLSearchParams();
  if (current !== 'all') q.set('c', current);
  if (sig) q.set('d', sig);
  if (sub) q.set('t', sub);
  history.replaceState(null, '', 'shop.html' + (q.toString() ? '?' + q : ''));
};
function renderSig() {
  const m = {};
  PRODUCTS.forEach(p => { if (p.designer && (current === 'all' || p.cat === current)) m[p.designer] = (m[p.designer] || 0) + 1; });
  if (sig && !m[sig]) m[sig] = 0;
  const names = Object.keys(m).sort((a, b) => m[b] - m[a] || a.localeCompare(b));
  sigEl.innerHTML = `<option value="">${lang === 'es' ? 'Todas las firmas' : 'All designers'}</option>` +
    names.map(n => `<option value="${n.replace(/"/g, '&quot;')}"${n === sig ? ' selected' : ''}>${n} (${m[n]})</option>`).join('');
  sigEl.closest('.cp-sig').hidden = !names.length;
}
sigEl.addEventListener('change', () => {
  sig = sigEl.value; syncUrl(); renderFilters();
  gridEl.classList.add('out');
  setTimeout(() => { gridEl.classList.remove('out'); renderGrid(); }, 220);
});

function renderSub() {
  const subs = subsOf();
  subEl.hidden = !subs.length;
  if (!subs.length) { subEl.innerHTML = ''; return; }
  const base = PRODUCTS.filter(p => p.cat === current && bySig(p));
  const n = id => base.filter(p => !id || p.earring === id).length;
  subEl.innerHTML = [{ id: '', en: 'All', es: 'Todos' }, ...subs].map(s => `<button role="tab" aria-selected="${s.id === sub}" data-t="${s.id}">${s[lang]}<sup>${n(s.id)}</sup></button>`).join('');
}
subEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.dataset.t === sub) return;
  sub = b.dataset.t; syncUrl(); renderSub();
  gridEl.classList.add('swap'); renderGrid();
});

function renderFilters() {
  renderSig();
  renderSub();
  filtersEl.innerHTML = CATS.filter(c => count(c.id) || c.id === current || c.id === 'all').map(c => `
    <button role="tab" aria-selected="${c.id === current}" data-c="${c.id}">
      ${c[lang]}<sup>${count(c.id)}</sup>
    </button>`).join('');
}

// Título sin la firma (la firma va en su propia línea): "Kenneth Jay Lane Green Enamel…" → firma "Kenneth Jay Lane", título "Green Enamel…"
function splitTitle(p, es) {
  const name = (es ? p.es : p.en) || p.en || '';
  const brand = p.designer ? ((p.es || '').includes(' — ') && p.es.startsWith(p.designer) ? p.es.split(' — ')[0] : p.designer) : '';
  let title = name;
  if (brand) {
    if (es && name.startsWith(brand + ' — ')) title = name.slice(brand.length + 3);
    else if (name.startsWith(brand + ' ')) title = name.slice(brand.length + 1);
    title = title.replace(/^[,:—–-]\s*/, '');
    title = title.length < 4 ? name : title.charAt(0).toUpperCase() + title.slice(1);
  }
  return { brand, title };
}

// En "All": orden por estilo de foto (order.js), las parecidas juntas. Piezas que no estén en la lista (nuevas) van primero.
const styleRank = p => { const o = window.AramOrder || []; const i = o.indexOf(p.id); return i < 0 ? -1 : i; };
const withNewFirst = list => list.slice().sort((a, b) => styleRank(a) - styleRank(b));

function renderGrid() {
  const t = T[lang];
  const list = (current === 'all' ? PRODUCTS.slice() : PRODUCTS.filter(p => p.cat === current)).filter(bySig).filter(bySub);  // mismo orden que el inventario de Aram
  const cat = CATS.find(c => c.id === current);
  titleEl.innerHTML = sig ? `<em>${sig}</em>${current === 'all' ? '' : ' · ' + cat[lang]}` : (current === 'all' ? t.all : `<em>${cat[lang]}</em>`);
  countEl.textContent = t.pieces(list.length);
  document.title = `${current === 'all' ? (lang === 'es' ? 'Colección' : 'Collection') : cat[lang]} · Aram Taj`;

  if (!list.length) {
    gridEl.innerHTML = `<div class="cp-empty"><img src="img/aramtaj-isotipo.svg" alt=""><h2>${t.soon}</h2><p>${t.soonSub}</p>
      <a class="pill" href="https://wa.me/447734884545" target="_blank" rel="noopener">WhatsApp <i>+</i></a></div>`;
    return;
  }
  // Piezas con "cardsIn": en esa categoría se muestran con una tarjeta por foto (misma pieza, mismo precio y bolsa)
  const cards = list.flatMap(p => (current !== 'all' && (p.cardsIn || []).includes(current))
    ? (p.images || [p.img]).map((im, n) => ({ ...p, img: im, _n: n })) : [p]);
  gridEl.innerHTML = cards.map((p, i) => {
    const key = keyOf(p), done = bag.has(key);
    return `
    <article class="cp-item" style="--d:${Math.min(i, 8) * 35}ms">
      <a class="cp-link" href="piece.html?id=${encodeURIComponent(key)}${p._n ? '&f=' + p._n : ''}">
        <div class="ph"><img ${cardImg(p.img, p.frames && p.frames[p.img])} alt="${p[lang]}" loading="lazy" decoding="async">${(alt => alt ? `<img class="ph-alt" ${cardImg(alt, p.frames && p.frames[alt])} alt="" aria-hidden="true" loading="lazy" decoding="async">` : '')(p._n === undefined && (p.hover || (p.images || []).find(x => x !== p.img)))}${p.saleStatus === 'sold' ? `<span class="sold-pill">${lang === 'es' ? 'Vendido' : 'Sold'}</span>` : ''}</div>
        <div class="cp-item__cap">
          ${(st => `<h3>${st.title}</h3>${st.brand ? `<span class="cp-item__sig">${st.brand}</span>` : ''}`)(splitTitle(p, lang === 'es'))}<span>${p.price ? AramFX.price(p.price, lang === 'es') : (lang === 'es' ? 'Precio a consultar' : 'Price on request')}</span>
        </div>
      </a>
${p.saleStatus === 'sold' ? '' : `      <button class="add${done ? ' done' : ''}" data-k="${key}" aria-label="${(done ? t.added : t.add) + ': ' + p[lang]}">${done ? t.added : t.add} <i>${done ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+'}</i></button>`}
    </article>`;
  }).join('');
  if (restoring) gridEl.querySelectorAll('.cp-item').forEach(el => el.classList.add('in', 'now'));   // al regresar: ya están ahí, sin animación
  else requestAnimationFrame(() => gridEl.querySelectorAll('.cp-item').forEach(el => el.classList.add('in')));
  placeAdds();
}

filtersEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.dataset.c === current) return;
  current = b.dataset.c;
  sub = '';
  syncUrl();
  renderFilters();
  // cambio al instante (antes: 0.22 s de espera + casi 2 s de entrada escalonada)
  gridEl.classList.add('swap');
  renderGrid();
  // si estabas más abajo, la nueva categoría empieza desde arriba de la cuadrícula
  const top = gridEl.getBoundingClientRect().top, bar = document.querySelector('.cp-bar, .cp-filters');
  const off = (bar ? bar.getBoundingClientRect().bottom : 120) + 8;
  if (top < off) scrollTo({ top: scrollY + top - off, behavior: 'instant' });
});

// Las primeras fotos de una categoría se bajan desde que el mouse pasa por el filtro (o el dedo lo toca):
// al hacer clic ya están listas
const warmed = new Set();
function warm(c) {
  if (!c || warmed.has(c)) return;
  warmed.add(c);
  const list = c === 'all' ? withNewFirst(PRODUCTS) : PRODUCTS.filter(p => p.cat === c);
  list.slice(0, 8).forEach(p => { const im = new Image(); im.decoding = 'async'; im.src = `img/thumbs/${String(p.img).split('/').pop()}?v=19`; });
}
['pointerover', 'touchstart', 'focusin'].forEach(ev => filtersEl.addEventListener(ev, e => {
  const b = e.target.closest && e.target.closest('button[data-c]'); if (b) warm(b.dataset.c);
}, { passive: true, capture: true }));

gridEl.addEventListener('click', e => {
  const b = e.target.closest('.add');
  if (!b) return;
  const k = b.dataset.k;
  const p = PRODUCTS.find(x => keyOf(x) === k);
  if (!p) return;
  const done = bag.toggle({ id: k, img: p.img, fr: (p.frames && p.frames[p.img]) || null, en: p.en, es: p.es, price: p.price, cat: p.cat });
  b.classList.toggle('done', done);
  b.innerHTML = `${done ? T[lang].added : T[lang].add} <i>${done ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+'}</i>`;
  if (done) { const btn = document.querySelector('.bag-btn'); btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump'); }
});
// Si se quita una pieza desde el panel de la bolsa, la tarjeta vuelve a "Add"
bag.subscribe(() => gridEl.querySelectorAll('.add').forEach(b => {
  const done = bag.has(b.dataset.k);
  if (b.classList.contains('done') !== done) { b.classList.toggle('done', done); b.innerHTML = `${done ? T[lang].added : T[lang].add} <i>${done ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+'}</i>`; }
}));

/* idioma: mismo sistema que la portada (data-es), comparte la elección guardada */
function applyLang(l) {
  lang = l;
  document.documentElement.lang = l;
  document.querySelectorAll('[data-es]').forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
    el.innerHTML = l === 'es' ? el.dataset.es : el.dataset.en;
  });
  document.querySelectorAll('[data-es-attr]').forEach(el => {
    el.dataset.esAttr.split('|').forEach(pair => {
      const i = pair.indexOf(':'), name = pair.slice(0, i), es = pair.slice(i + 1);
      const key = 'en_' + name.replace(/-/g, '_');
      if (el.dataset[key] === undefined) el.dataset[key] = el.getAttribute(name) || '';
      el.setAttribute(name, l === 'es' ? es : el.dataset[key]);
    });
  });
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
  try { localStorage.setItem('lang', l); } catch (e) {}
  renderFilters();
  renderGrid();
}
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.l)));
let saved = 'en';
try { saved = localStorage.getItem('lang') || 'en'; } catch (e) {}
applyLang(saved);
if (restoring) {
  let y = 0; try { y = +sessionStorage.getItem(posKey()) || 0; } catch (e) {}
  if (y) { scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); }
  restoring = false;
}
addEventListener('aram:fx', () => { if (lang === 'es') renderGrid(); });   // llegó el tipo de cambio del día

// el filtro activo queda visible en la barra deslizable del celular
(() => {   // sin dejar pedazos de otro filtro cortados en la orilla: se ve completo el filtro anterior y el activo
  const on = filtersEl.querySelector('[aria-selected="true"]'); if (!on) return;
  const box = filtersEl.getBoundingClientRect(), r = on.getBoundingClientRect();
  if (r.left >= box.left && r.right <= box.right) return;
  const prev = on.previousElementSibling;
  filtersEl.scrollLeft += ((prev || on).getBoundingClientRect().left - box.left) - 14;
})();

// "Add to bag" en la esquina inferior derecha de la foto (la tarjeta incluye el nombre debajo, por eso se mide la foto)
function placeAdds() {
  gridEl.querySelectorAll('.cp-item').forEach(it => {
    const ph = it.querySelector('.ph'), b = it.querySelector('.add');
    if (ph && b) b.style.top = Math.max(8, ph.offsetHeight - b.offsetHeight - (matchMedia('(max-width:800px) and (max-aspect-ratio:13/10), (max-width:1100px) and (max-aspect-ratio:4/5)').matches ? 10 : 14)) + 'px';
  });
}
addEventListener('resize', () => requestAnimationFrame(placeAdds));

// Filtros de categoría (celular): quita el desvanecido cuando ya se llegó al final
(() => {
  const f = document.querySelector('.cp-filters'); if (!f) return;
  const upd = () => f.classList.toggle('at-end', f.scrollLeft + f.clientWidth >= f.scrollWidth - 4);
  f.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 300);
})();
