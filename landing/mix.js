/* Aram Taj · inicio mezcla: video de portada + "Just in" comprable + casas + banda (de la versión editorial),
   sobre la página clásica (mano → cartas de categorías, que maneja main.js). */
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const isEs = () => (root.lang || '').startsWith('es');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Video de portada: horizontal en pantallas anchas, vertical en celular
  const vid = $('#heroVid'), top = $('.mix-top');
  const pickVid = () => {
    const src = innerWidth / Math.max(1, innerHeight) > 1 ? 'video/portada-h' : 'video/portada-v';
    if (vid.dataset.src === src) return;
    vid.dataset.src = src; vid.poster = src + '.jpg'; vid.src = src + '.mp4'; vid.play().catch(() => {});
  };
  pickVid(); addEventListener('resize', pickVid);
  // fuera de pantalla no se reproduce (ahorra batería y no compite con la mano)
  new IntersectionObserver(([e]) => { if (e.isIntersecting) vid.play().catch(() => {}); else vid.pause(); }).observe(vid);

  // Just in: las piezas más recientes, disponibles, con "Agregar a la bolsa"
  const order = window.AramOrder || [];
  const rank = p => { const i = order.indexOf(p.id); return i < 0 ? -1 : i; };
  const all = typeof PRODUCTS !== 'undefined' ? PRODUCTS : [];
  const list = all.filter(p => p.saleStatus !== 'sold' && p.img).slice().sort((a, b) => rank(a) - rank(b)).slice(0, 10);
  const thumb = src => `img/thumbs/${String(src).split('/').pop()}?v=20`;
  const track = $('#newTrack');
  const bag = window.AramBag;
  const CK = '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>';
  const inBag = p => !!(bag && bag.has(p.id));
  const q = s => String(s).replace(/"/g, '&quot;');
  function renderNew() {
    track.innerHTML = list.map((p, k) => {
      const name = (isEs() ? p.es : p.en) || p.en;
      const price = p.price ? (window.AramFX ? AramFX.price(p.price, isEs()) : 'US$ ' + p.price) : (isEs() ? 'Precio a consultar' : 'Price on request');
      const alt = (p.images || []).find(x => x !== p.img);
      const on = inBag(p);
      return `<a class="jb-card" href="piece.html?id=${encodeURIComponent(p.id)}">
        <span class="jb-card__ph"><img src="${thumb(p.img)}" onerror="this.onerror=null;this.src='${p.img}'" alt="${q(name)}" loading="lazy"><em class="jb-card__one">${isEs() ? 'Pieza única' : 'One of one'}</em><button type="button" class="jb-card__add${on ? ' done' : ''}" data-id="${p.id}" aria-label="${(on ? (isEs() ? 'En tu bolsa' : 'In your bag') : (isEs() ? 'Agregar a la bolsa' : 'Add to bag')) + ': ' + q(name)}">${on ? CK : '+'}<span>${on ? (isEs() ? 'En tu bolsa' : 'In your bag') : (isEs() ? 'Agregar' : 'Add to bag')}</span></button></span>
        <span class="jb-card__meta"><i>Nº ${String(k + 1).padStart(2, '0')}</i><span class="jb-card__sig">${p.designer || ''}</span></span>
        <span class="jb-card__name">${name}</span>
        <span class="jb-card__price">${price}</span></a>`;
    }).join('');
  }
  track.addEventListener('click', e => {
    const b = e.target.closest('.jb-card__add'); if (!b || !bag) return;
    e.preventDefault(); e.stopPropagation();
    const p = list.find(x => x.id === b.dataset.id); if (!p) return;
    bag.toggle({ id: p.id, img: p.img, fr: (p.frames && p.frames[p.img]) || null, en: p.en, es: p.es, price: p.price, cat: p.cat });
    renderNew();
  });
  if (bag && bag.subscribe) bag.subscribe(() => renderNew());
  const step = dir => { const c = track.querySelector('.jb-card'); track.scrollBy({ left: dir * ((c ? c.offsetWidth : 300) + 20) * 2, behavior: 'smooth' }); };
  $('#newPrev').addEventListener('click', () => step(-1));
  $('#newNext').addEventListener('click', () => step(1));
  // se arrastra con el mouse
  (() => {
    let down = null, moved = false;
    track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, l: track.scrollLeft }; moved = false; });
    addEventListener('pointermove', e => {
      if (!down) return; const dx = e.clientX - down.x;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('grab'); }
      if (moved) track.scrollLeft = down.l - dx;
    });
    addEventListener('pointerup', () => { if (!down) return; down = null; setTimeout(() => track.classList.remove('grab'), 0); });
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
    track.addEventListener('dragstart', e => e.preventDefault());
  })();

  // Casas firmantes: nombres reales del catálogo, de la que más piezas tiene a la que menos
  (() => {
    const el = $('#houses'); if (!el) return;
    const c = {}; all.forEach(p => { if (p.designer && p.saleStatus !== 'sold') c[p.designer] = (c[p.designer] || 0) + 1; });
    const names = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const row = names.map(n => `<a href="shop.html?d=${encodeURIComponent(n)}">${n}</a><i aria-hidden="true">✦</i>`).join('');
    el.innerHTML = `<div class="jb-houses__row">${row}</div><div class="jb-houses__row" aria-hidden="true">${row}</div>`;
  })();

  // Al bajar: el texto del video sube y se desvanece; la foto de la banda con profundidad.
  // El menú se ve en crema mientras está sobre el video.
  const hero = $('.jb-hero'), band = $('.jb-band img'), nav = $('.nav');
  let raf = 0;
  function frame() {
    raf = 0;
    const vh = innerHeight, y = scrollY;
    nav.classList.toggle('on-video', y < hero.offsetHeight - 60);
    if (reduce) return;
    if (y < vh * 1.2) hero.style.setProperty('--hp', Math.min(1, y / vh).toFixed(4));
    if (band) { const br = band.parentElement.getBoundingClientRect(); if (br.bottom > 0 && br.top < vh) band.style.setProperty('--by', (((br.top + br.height / 2) - vh / 2) * -.12).toFixed(1) + 'px'); }
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(frame); });
  frame();

  // Idioma: main.js traduce lo fijo; aquí se vuelven a pintar las piezas
  addEventListener('aram:lang', renderNew);
  addEventListener('aram:fx', renderNew);
  renderNew();
  requestAnimationFrame(() => document.querySelectorAll('.jb').forEach(el => el.classList.add('ready')));   // home2.css anima el texto del video al tener .ready
})();
