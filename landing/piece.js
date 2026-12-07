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

/* Ficha de cada pieza: piece.html?id=vb-r001 — fotos, firma, década, medidas, estado, bolsa y WhatsApp.
   Las piezas vienen de catalog.js (PRODUCTS / CATS). */
(() => {
  const WA = 'https://wa.me/447734884545'; // WhatsApp de Aram (+44 7734 884545)
  const id = new URLSearchParams(location.search).get('id');
  const keyOf = p => p.id || p.img + p.en;
  const p = PRODUCTS.find(x => keyOf(x) === id);
  const bag = window.AramBag;
// Miniatura ligera (img/thumbs/, 800px) para tarjetas; si no existe (foto recién subida), usa la original
  const thumbAttrs = src => `src="img/thumbs/${String(src).split("/").pop()}?v=26" onerror="this.onerror=null;this.src='${src}'"`;
  // Encuadre elegido en el admin ("x y zoom"): con encuadre se usa la foto original (la miniatura ya viene recortada)
  const frameCss = f => { if (!f) return ''; const [x, y, z] = String(f).split(' '); return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%${z && z !== '1' ? `;scale:${z}` : ''}`; };
  const cardImg = (src, f) => f ? `src="${src}" style="${frameCss(f)}"` : thumbAttrs(src);
  const $ = s => document.getElementById(s);
  let lang = 'en';

  const T = {
    en: { soldBtn: 'Sold', soldPill: 'Sold', add: 'Add to bag', added: 'In your bag', ask: 'Ask on WhatsApp', onReq: 'Price on request',
          note: 'One of one. No online checkout yet: we confirm availability and shipping on WhatsApp.',
          designer: 'Designer', decade: 'Decade', origin: 'Origin', materials: 'Materials', condition: 'Condition', measurements: 'Measurements', clasp: 'Clasp', earring: 'Earrings',
          clip: 'Clip-on', pierced: 'Pierced', unsigned: 'Unsigned', more: c => `More <em>${c}</em>`, photo: (i, n) => `Photo ${i} of ${n}`,
          msg: (n, ref, price) => `Hi Aram, I'm interested in this piece:\n\n${n}${price ? ` — ${price}` : ''}\nRef. ${ref}\n${location.origin}/p/${encodeURIComponent(id)}\n\nIs it still available?` },
    es: { soldBtn: 'Vendido', soldPill: 'Vendido', add: 'Agregar a la bolsa', added: 'En tu bolsa', ask: 'Preguntar por WhatsApp', onReq: 'Precio a consultar',
          note: 'Pieza única. Precio en pesos al tipo de cambio del día. Por ahora no hay pago en línea: confirmamos disponibilidad y envío por WhatsApp.',
          designer: 'Firma', decade: 'Década', origin: 'Origen', materials: 'Materiales', condition: 'Estado', measurements: 'Medidas', clasp: 'Cierre', earring: 'Aretes',
          clip: 'De clip', pierced: 'Para oreja perforada', unsigned: 'Sin firma', more: c => `Más <em>${c.toLowerCase()}</em>`, photo: (i, n) => `Foto ${i} de ${n}`,
          msg: (n, ref, price) => `Hola Aram, me interesa esta pieza:\n\n${n}${price ? ` — ${price}` : ''}\nRef. ${ref}\n${location.origin}/p/${encodeURIComponent(id)}?l=es\n\n¿Sigue disponible?` },
  };
  const money = n => AramFX.price(n, lang === 'es');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  if (!p) {
    $('pc').hidden = true; document.querySelector('.pc-crumbs').hidden = true; $('pc-missing').hidden = false;
    document.title = 'Aram Taj';
    return;
  }
  const imgs0 = (p.images && p.images.length ? p.images : [p.img]);
  const fi = +new URLSearchParams(location.search).get('f') || 0;   // tarjeta de una foto concreta: esa va primero
  const imgs = fi > 0 && fi < imgs0.length ? [imgs0[fi], ...imgs0.filter((_, k) => k !== fi)] : imgs0;
  const cat = CATS.find(c => c.id === p.cat) || CATS[0];

  // encuadre: la joya al centro de la foto (dato calculado en focus.js; si no hay, al centro)
  const focusOf = src => { const f = window.AramFocus && window.AramFocus[String(src).split('/').pop()]; return f ? ` style="object-position:${f}"` : ''; };
  function renderGallery() {
    const t = T[lang], name = lang === 'es' ? p.es : p.en;
    $('pc-gallery').innerHTML = `<div class="pc-slides" tabindex="0" aria-label="${esc(name)}">${imgs.map((src, i) => `
      <figure class="pc-slide">${p.saleStatus === 'sold' ? `<span class="sold-pill sold-pill--lg">${t.soldPill}</span>` : ''}<img src="${src}"${focusOf(src)} alt="${esc(name)}${imgs.length > 1 ? ' — ' + t.photo(i + 1, imgs.length) : ''}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></figure>`).join('')}</div>
      ${imgs.length > 1 ? `<div class="pc-dots">${imgs.map((_, i) => `<button type="button" aria-label="${t.photo(i + 1, imgs.length)}" data-i="${i}" ${i ? '' : 'aria-current="true"'}></button>`).join('')}</div>` : ''}`;
    const slides = $('pc-gallery').querySelector('.pc-slides');
    // fotos horizontales: completas (sin recorte) sobre el beige del fondo
    slides.querySelectorAll('.pc-slide img').forEach(im => {
      const edge = (y) => { try { const c = document.createElement('canvas'); c.width = 1; c.height = 1; const x = c.getContext('2d'); x.drawImage(im, im.naturalWidth * .3, y, im.naturalWidth * .4, Math.max(1, im.naturalHeight * .008), 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; } catch (e) { return null; } };
      const mark = () => {
        if (im.naturalWidth <= im.naturalHeight * 1.05) return;
        const fig = im.closest('.pc-slide'); fig.classList.add('is-wide');
        const top = edge(0), bot = edge(im.naturalHeight * .992);
        if (top && bot) fig.style.background = `linear-gradient(${top} 0 50%, ${bot} 50% 100%)`;
        const fade = () => {
          const r = im.getBoundingClientRect(); if (!r.width || !r.height) return;
          const dh = r.width * im.naturalHeight / im.naturalWidth, off = Math.max(0, (r.height - dh) / 2), f = Math.min(70, dh * .14);
          const m = `linear-gradient(transparent ${off}px, #000 ${off + f}px, #000 ${off + dh - f}px, transparent ${off + dh}px)`;
          im.style.webkitMaskImage = m; im.style.maskImage = m;
        };
        fade(); addEventListener('resize', fade, { passive: true });
      };
      if (im.complete && im.naturalWidth) mark(); else im.addEventListener('load', mark, { once: true });
    });
    const dots = [...$('pc-gallery').querySelectorAll('.pc-dots button')];
    dots.forEach(d => d.onclick = () => slides.children[+d.dataset.i].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' }));
    if (dots.length) slides.addEventListener('scroll', () => {
      const i = Math.round(slides.scrollLeft / slides.clientWidth);
      dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i));
    }, { passive: true });
  }

  // Visor de fotos: al tocar una foto se abre completa (sin recorte), a pantalla completa.
  // Celular: se desliza con el dedo entre fotos. Computadora: flechas y teclado. Cierra con ✕, Esc o "atrás".
  let lb = null;
  function openViewer(start) {
    const t = T[lang], name = lang === 'es' ? p.es : p.en;
    if (!lb) {
      lb = document.createElement('div');
      lb.className = 'pc-lb';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      document.body.appendChild(lb);
      lb.addEventListener('click', e => {
        if (e.target.closest('.pc-lb__x')) return closeViewer();
        if (e.target.closest('.pc-lb__prev')) return go(-1);
        if (e.target.closest('.pc-lb__next')) return go(1);
      });
      addEventListener('keydown', e => {
        if (!lb || lb.hidden) return;
        if (e.key === 'Escape') closeViewer();
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      });
      addEventListener('popstate', () => { if (lb && !lb.hidden) closeViewer(true); });
    }
    lb.setAttribute('aria-label', name);
    lb.innerHTML = `<div class="pc-lb__track">${imgs.map((src, i) => `<figure class="pc-lb__slide"><img src="${src}" alt="${esc(name)}${imgs.length > 1 ? ' — ' + t.photo(i + 1, imgs.length) : ''}" decoding="async"></figure>`).join('')}</div>
      <div class="pc-lb__top"><span class="pc-lb__count"></span><button type="button" class="pc-lb__x" aria-label="${lang === 'es' ? 'Cerrar' : 'Close'}"><i></i><i></i></button></div>
      ${imgs.length > 1 ? `<button type="button" class="pc-lb__prev" aria-label="${lang === 'es' ? 'Foto anterior' : 'Previous photo'}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="pc-lb__next" aria-label="${lang === 'es' ? 'Foto siguiente' : 'Next photo'}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>` : ''}`;
    const track = lb.querySelector('.pc-lb__track'), count = lb.querySelector('.pc-lb__count');
    const upd = () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); count.textContent = imgs.length > 1 ? `${i + 1} / ${imgs.length}` : ''; };
    track.addEventListener('scroll', upd, { passive: true });
    lb.hidden = false;
    document.documentElement.classList.add('lb-open');
    requestAnimationFrame(() => { track.scrollLeft = start * track.clientWidth; upd(); lb.classList.add('is-open'); lb.querySelector('.pc-lb__x').focus({ preventScroll: true }); });
    try { history.pushState({ lb: 1 }, ''); } catch (e) {}
  }
  function go(d) {
    const track = lb.querySelector('.pc-lb__track');
    const i = Math.round(track.scrollLeft / track.clientWidth) + d;
    if (i < 0 || i >= imgs.length) return;
    track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
  }
  function closeViewer(fromBack) {
    if (!lb || lb.hidden) return;
    lb.classList.remove('is-open');
    document.documentElement.classList.remove('lb-open');
    setTimeout(() => { lb.hidden = true; lb.innerHTML = ''; }, 250);
    if (!fromBack) try { if (history.state && history.state.lb) history.back(); } catch (e) {}
  }
  document.getElementById('pc-gallery').addEventListener('click', e => {
    const fig = e.target.closest('.pc-slide');
    if (!fig) return;
    openViewer([...fig.parentElement.children].indexOf(fig));
  });

  // SEO y vista previa al compartir (WhatsApp, Instagram, Google): título, descripción, foto y datos de producto
  function meta(attr, key, val) {
    let m = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!m) { m = document.createElement('meta'); m.setAttribute(attr, key); document.head.appendChild(m); }
    m.setAttribute('content', val);
  }
  function seo(name, desc) {
    const abs = u => new URL(u, location.href).href;
    const d = (desc || `${name}. Signed vintage jewelry, one of one, handpicked across Europe.`).slice(0, 160);
    meta('name', 'description', d);
    meta('property', 'og:title', `${name} · Aram Taj`);
    meta('property', 'og:description', d);
    meta('property', 'og:image', abs(imgs[0]));
    meta('property', 'og:type', 'product');
    meta('name', 'twitter:card', 'summary_large_image');
    let ld = document.getElementById('pc-ld');
    if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'pc-ld'; document.head.appendChild(ld); }
    const status = p.saleStatus === 'sold' ? 'SoldOut' : p.saleStatus === 'reserved' ? 'LimitedAvailability' : 'InStock';
    const data = { '@context': 'https://schema.org', '@type': 'Product', name: p.en, image: imgs.map(abs), description: p.desc || p.den || undefined, sku: keyOf(p),
      category: cat.en, itemCondition: 'https://schema.org/UsedCondition' };
    if (p.designer) data.brand = { '@type': 'Brand', name: p.designer };
    if (p.price) data.offers = { '@type': 'Offer', price: p.price, priceCurrency: 'USD', availability: 'https://schema.org/' + status, url: location.href };
    ld.textContent = JSON.stringify(data);
  }

  function renderInfo() {
    const t = T[lang], es = lang === 'es';
    const name = es ? p.es : p.en, catName = cat[lang];
    document.title = `${name} · Aram Taj`;
    $('pc-cat').textContent = catName; $('pc-cat').href = `shop.html?c=${p.cat}`;
    // "Back": si llegaste desde la colección o la portada de este sitio, regresa exactamente a donde estabas
    // (misma categoría y mismo lugar); si llegaste de fuera (WhatsApp, Instagram), abre la categoría de la pieza
    $('pc-back').href = `shop.html?c=${p.cat}`;
    const { brand, title: shown } = splitTitle(p, es);   // la firma va arriba del título; el título no la repite
    $('pc-sig').innerHTML = p.designer
      ? `<a href="shop.html?d=${encodeURIComponent(p.designer)}">${esc(brand)}</a>${p.decade ? ' · ' + esc(p.decade) : ''}`
      : esc(p.decade || catName);
    seo(name, es ? (p.desc_es || p.des) : (p.desc || p.den));
    $('pc-name').textContent = shown;
    $('pc-name').classList.toggle('is-long', shown.length > 38);   // nombres largos: un poco más chicos para que no pesen
    $('pc-price').textContent = p.price ? money(p.price) : t.onReq;
    const inBag = bag && bag.has(keyOf(p));
    const sold = p.saleStatus === 'sold';
    $('pc-add').innerHTML = sold ? t.soldBtn : `${inBag ? t.added : t.add} <i>${inBag ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+'}</i>`;
    $('pc-add').classList.toggle('done', !!inBag && !sold);
    $('pc-add').disabled = sold;
    $('pc-add').classList.toggle('is-sold', sold);
    $('pc-wa').innerHTML = `${t.ask} <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.3 14.8L2.3 21.8l4.9-1.3A9.7 9.7 0 1 0 12 2.2Z"/></svg></i>`;
    const circle = window.AramCircle && window.AramCircle.code();
    $('pc-wa').href = `${WA}?text=${encodeURIComponent(t.msg(p.en, keyOf(p), p.price ? (lang === 'es' && AramFX.rate ? `${money(p.price)} (${AramFX.usd(p.price)})` : money(p.price)) : '') + (circle ? `\n\n${es ? 'Código del Círculo' : 'Circle code'}: ${circle}` : ''))}`;
    $('pc-note').textContent = t.note;
    const desc = es ? (p.desc_es || p.des) : (p.desc || p.den);
    $('pc-desc').textContent = desc || '';
    $('pc-desc').hidden = !desc;
    // Medidas más limpias al mostrarlas (no cambia lo que se guarda): "(1 in; 1 in)" → "(1 × 1 in)", "; " → " · ",
    // y sin cortes de renglón entre el número y su unidad ni dentro de fracciones como "1 1/2"
    const tidyMeasure = v => !v ? v : String(v)
      .replace(/\(([^;()×]+?) in; ([^;()×]+?) in\)/g, '($1 × $2 in)')
      .replace(/; (?![^()]*\))/g, ' · ')
      .replace(/(\d) (\d+\/\d+)/g, '$1\u00a0$2')
      .replace(/([\d¼½¾]) (cm|in)\b/g, '$1\u00a0$2')
      .replace(/(\d) × (\d)/g, '$1\u00a0×\u00a0$2');
    const rows = [
      [t.designer, p.designer || (p.id && p.id.startsWith('vb-') ? t.unsigned : '')],
      [t.decade, p.decade],
      [t.materials, es ? (p.materials_es || p.materials) : p.materials],
      [t.condition, es ? (p.condition_es || p.condition) : p.condition],
      [t.measurements, tidyMeasure(es ? (p.measurements_es || p.measurements) : p.measurements)],
      [t.clasp, p.clasp],
      [t.earring, p.earring ? (t[p.earring] || p.earring) : ''],
      [t.origin, es ? (p.origin_es || p.origin) : p.origin],
    ].filter(r => r[1]);
    $('pc-specs').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('pc-specs').hidden = !rows.length;

    // Más de la misma categoría
    // las que siguen a esta en la colección (dando la vuelta), primero las disponibles: cada pieza sugiere otras distintas
    const same = PRODUCTS.filter(x => x.cat === p.cat), at = same.findIndex(x => keyOf(x) === keyOf(p));
    const ring = same.slice(at + 1).concat(same.slice(0, Math.max(at, 0))).filter(x => keyOf(x) !== keyOf(p));
    const more = ring.filter(x => x.saleStatus !== 'sold').concat(ring.filter(x => x.saleStatus === 'sold')).slice(0, 4);
    $('pc-more').hidden = !more.length;
    $('pc-more-title').innerHTML = t.more(catName);
    $('pc-grid').innerHTML = more.map(x => `
      <article class="cp-item in"><a class="cp-link" href="piece.html?id=${encodeURIComponent(keyOf(x))}">
        <div class="ph"><img ${cardImg(x.img, x.frames && x.frames[x.img])} alt="${esc(es ? x.es : x.en)}" loading="lazy" decoding="async"></div>
        <div class="cp-item__cap">${(st => `<h3>${esc(st.title)}</h3>${st.brand ? `<span class="cp-item__sig">${esc(st.brand)}</span>` : ''}`)(splitTitle(x, es))}<span>${x.price ? money(x.price) : t.onReq}</span></div>
      </a></article>`).join('');
  }

  // Celular: barra fija con precio + bolsa + WhatsApp cuando los botones principales salen de la vista
  const bar = document.createElement('div');
  bar.className = 'pc-bar';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = `<div class="pc-bar__info"><b></b><span></span></div>
    <button class="pc-bar__add" type="button"></button>
    <a class="pc-bar__wa" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.3 14.8L2.3 21.8l4.9-1.3A9.7 9.7 0 1 0 12 2.2Z"/></svg><span></span></a>`;
  document.body.appendChild(bar);
  const syncBar = () => {
    const t = T[lang], inBag = bag && bag.has(keyOf(p));
    bar.querySelector('b').textContent = lang === 'es' ? p.es : p.en;
    bar.querySelector('.pc-bar__info span').textContent = p.price ? money(p.price) : t.onReq;
    const add = bar.querySelector('.pc-bar__add');
    add.innerHTML = inBag ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+';
    add.setAttribute('aria-label', inBag ? t.added : t.add);
    add.classList.toggle('done', !!inBag);
    add.hidden = p.saleStatus === 'sold';
    bar.querySelector('.pc-bar__wa').href = $('pc-wa').href;
    bar.querySelector('.pc-bar__wa span').textContent = 'WhatsApp';
  };
  bar.querySelector('.pc-bar__add').addEventListener('click', () => $('pc-add').click());
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      const show = !e.isIntersecting && e.boundingClientRect.top < 0;
      bar.classList.toggle('on', show);
      bar.setAttribute('aria-hidden', String(!show));
    }).observe(document.querySelector('.pc-actions'));
  }

  $('pc-add').addEventListener('click', () => {
    if (!bag || p.saleStatus === 'sold') return;
    const added = bag.toggle({ id: keyOf(p), img: p.img, en: p.en, es: p.es, price: p.price, cat: p.cat });
    renderInfo(); syncBar();
    if (added) { const b = document.querySelector('.bag-btn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  });
  if (bag) bag.subscribe(() => { renderInfo(); syncBar(); });
  addEventListener('aram:fx', () => { if (lang === 'es') { renderInfo(); syncBar(); } });   // llegó el tipo de cambio del día

  // Idioma: mismo sistema que el resto del sitio (data-es) + volver a dibujar la ficha
  function applyLang(l) {
    lang = l;
    document.documentElement.lang = l;
    document.querySelectorAll('[data-es]').forEach(el => {
      if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
      el.innerHTML = l === 'es' ? el.dataset.es : el.dataset.en;
    });
    document.querySelectorAll('[data-es-attr]').forEach(el => {
      el.dataset.esAttr.split('|').forEach(pair => {
        const i = pair.indexOf(':'), name = pair.slice(0, i), v = pair.slice(i + 1);
        const key = 'en_' + name.replace(/-/g, '_');
        if (el.dataset[key] === undefined) el.dataset[key] = el.getAttribute(name) || '';
        el.setAttribute(name, l === 'es' ? v : el.dataset[key]);
      });
    });
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    try { localStorage.setItem('lang', l); } catch (e) {}
    renderGallery(); renderInfo(); syncBar();
  }
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.l)));
  $('pc-back').addEventListener('click', e => {
    let ref = null; try { ref = document.referrer ? new URL(document.referrer) : null; } catch (x) {}
    if (ref && ref.origin === location.origin && history.length > 1 && !/\/piece\.html$/.test(ref.pathname)) { e.preventDefault(); history.back(); }
  });
  let saved = 'en';
  try { saved = localStorage.getItem('lang') || 'en'; } catch (e) {}
  applyLang(saved);
})();
