/* Aram Taj · "El joyero" (inicio versión 2) */
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const isEs = () => (root.lang || '').startsWith('es');

  // Video de portada: horizontal en pantallas anchas, vertical en celular
  const vid = $('#heroVid');
  const pickVid = () => {
    const src = innerWidth / Math.max(1, innerHeight) > 1 ? 'video/portada-h' : 'video/portada-v';
    if (vid.dataset.src === src) return;
    vid.dataset.src = src; vid.poster = src + '.jpg'; vid.src = src + '.mp4'; vid.play().catch(() => {});
  };
  pickVid(); addEventListener('resize', pickVid);

  // Videos que no son la portada: se cargan y reproducen solo en pantalla
  document.querySelectorAll('video[data-src]').forEach(v => new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  }, { threshold: .2 }).observe(v));

  // Barra: transparente sobre la portada, marfil después
  const nav = $('#nav'), hero = $('.jb-hero');
  const onScroll = () => nav.classList.toggle('solid', scrollY > hero.offsetHeight - 90);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Menú
  const mBtn = $('#menuBtn'), menu = $('#jbmenu');
  const setMenu = open => {
    menu.hidden = !open; mBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open); root.classList.toggle('menu-open', open);
    root.style.overflow = open ? 'hidden' : '';
  };
  mBtn.addEventListener('click', () => setMenu(menu.hidden));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  // Just in: las piezas más recientes, disponibles
  const order = window.AramOrder || [];
  const rank = p => { const i = order.indexOf(p.id); return i < 0 ? -1 : i; };
  const all = typeof PRODUCTS !== 'undefined' ? PRODUCTS : [];
  const list = all.filter(p => p.saleStatus !== 'sold' && p.img).slice().sort((a, b) => rank(a) - rank(b)).slice(0, 10);
  const thumb = src => `img/thumbs/${String(src).split('/').pop()}?v=21`;
  const track = $('#newTrack');
  // Agregar a la bolsa desde el inicio (misma bolsa que el resto del sitio)
  const bag = window.AramBag;
  const CK = '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>';
  const inBag = p => !!(bag && bag.has(p.id));
  track.addEventListener('click', e => {
    const b = e.target.closest('.jb-card__add'); if (!b || !bag) return;
    e.preventDefault(); e.stopPropagation();
    const p = list.find(x => x.id === b.dataset.id); if (!p) return;
    bag.toggle({ id: p.id, img: p.img, fr: (p.frames && p.frames[p.img]) || null, en: p.en, es: p.es, price: p.price, cat: p.cat });
    renderNew();
  });
  if (bag && bag.subscribe) bag.subscribe(() => renderNew());
  function renderNew() {
    track.innerHTML = list.map((p, k) => {
      const name = (isEs() ? p.es : p.en) || p.en;
      const price = p.price ? (window.AramFX ? AramFX.price(p.price, isEs()) : 'US$ ' + p.price) : (isEs() ? 'Precio a consultar' : 'Price on request');
      return `<a class="jb-card" href="piece.html?id=${encodeURIComponent(p.id)}">
        <span class="jb-card__ph"><img src="${thumb(p.img)}" onerror="this.onerror=null;this.src='${p.img}'" alt="${name.replace(/"/g, '&quot;')}" loading="lazy"><em class="jb-card__one">${isEs() ? 'Pieza única' : 'One of one'}</em><button type="button" class="jb-card__add${inBag(p) ? ' done' : ''}" data-id="${p.id}" aria-label="${(inBag(p) ? (isEs() ? 'En tu bolsa' : 'In your bag') : (isEs() ? 'Agregar a la bolsa' : 'Add to bag')) + ': ' + name.replace(/"/g, '&quot;')}">${inBag(p) ? CK : '+'}<span>${inBag(p) ? (isEs() ? 'En tu bolsa' : 'In your bag') : (isEs() ? 'Agregar' : 'Add to bag')}</span></button></span>
        <span class="jb-card__meta"><i>Nº ${String(k + 1).padStart(2, '0')}</i><span class="jb-card__sig">${p.designer || ''}</span></span>
        <span class="jb-card__name">${name}</span>
        <span class="jb-card__price">${price}</span></a>`;
    }).join('');
  }
  const step = dir => { const c = track.querySelector('.jb-card'); track.scrollBy({ left: dir * ((c ? c.offsetWidth : 300) + 20) * 2, behavior: 'smooth' }); };
  $('#newPrev').addEventListener('click', () => step(-1));
  $('#newNext').addEventListener('click', () => step(1));

  // Índice de categorías: cuántas piezas hay, y una foto que sigue al mouse
  document.querySelectorAll('.jb-count').forEach(el => {
    const n = all.filter(p => p.cat === el.dataset.c && p.saleStatus !== 'sold').length;
    el.dataset.n = n;
  });
  const paintCounts = () => document.querySelectorAll('.jb-count').forEach(el => { const n = +el.dataset.n; el.textContent = `${n} ${isEs() ? (n === 1 ? 'pieza' : 'piezas') : (n === 1 ? 'piece' : 'pieces')}`; });
  const peek = $('#idxPeek'), peekImg = peek.querySelector('img');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('#idxList a').forEach(a => {
      const pre = new Image(); pre.src = a.dataset.img;
      a.addEventListener('mouseenter', () => { peekImg.src = a.dataset.img; peek.classList.add('on'); });
      a.addEventListener('mouseleave', () => peek.classList.remove('on'));
    });
    let raf = 0, mx = 0, my = 0;
    $('#idxList').addEventListener('mousemove', e => {
      mx = e.clientX + 170; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; peek.style.left = mx + 'px'; peek.style.top = my + 'px'; });
    });
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Cita de Aram: se ilumina palabra por palabra al bajar
  const quote = $('.jb-dark blockquote');
  function splitQuote() {
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) frag.appendChild(document.createTextNode(w)); else { const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = w; frag.appendChild(sp); } });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('w')) walk(n);
    });
    walk(quote); paintQuote();
  }
  function paintQuote() {
    const ws = quote.querySelectorAll('.w'); if (!ws.length) return;
    const r = quote.getBoundingClientRect(), vh = innerHeight;
    const t = Math.max(0, Math.min(1, (vh * .85 - r.top) / (r.height + vh * .35)));
    const n = reduce ? ws.length : Math.round(t * ws.length);
    ws.forEach((w, i) => w.classList.toggle('on', i < n));
  }

  // Al bajar: el video de portada se aleja, el texto sube y se desvanece; barra dorada de progreso;
  // las fotos del mosaico se mueven con profundidad dentro de su marco
  const tiles = [...document.querySelectorAll('.jb-m')];
  let sraf = 0;
  function onFrame() {
    sraf = 0;
    const vh = innerHeight, y = scrollY, max = document.documentElement.scrollHeight - vh;
    root.style.setProperty('--sp', (max > 0 ? y / max : 0).toFixed(4));
    if (!reduce) {
      hero.style.setProperty('--hp', Math.min(1, y / vh).toFixed(4));
      const band = $('.jb-band img'); if (band) { const br = band.parentElement.getBoundingClientRect(); if (br.bottom > 0 && br.top < vh) band.style.setProperty('--by', (((br.top + br.height / 2) - vh / 2) * -.12).toFixed(1) + 'px'); }
      tiles.forEach(t => { const r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; const k = (r.top + r.height / 2 - vh / 2) / vh; t.style.setProperty('--py', (k * -38).toFixed(1) + 'px'); });
    }
    paintQuote(); if (!reduce) revealTiles();
  }
  addEventListener('scroll', () => { if (!sraf) sraf = requestAnimationFrame(onFrame); }, { passive: true });
  addEventListener('resize', () => { if (!sraf) sraf = requestAnimationFrame(onFrame); });

  // Mosaico: cada foto se descubre con un barrido al llegar
  // (la máscara oculta la foto, así que se mide su lugar en la página en vez de "si se ve")
  const revealTiles = () => tiles.forEach(t => { if (!t.classList.contains('in') && t.getBoundingClientRect().top < innerHeight * .88) t.classList.add('in'); });
  if (reduce) tiles.forEach(t => t.classList.add('in'));

  // Just in: se arrastra con el mouse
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

  // Etiqueta "View" junto al mouse sobre fotos y piezas (la flecha del sistema se queda: responde al instante)
  // y botones magnéticos (solo computadora)
  if (fine && !reduce) {
    const cur = $('#cursor'), lbl = cur.querySelector('b');
    addEventListener('mousemove', e => {
      cur.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
      const view = e.target.closest && e.target.closest('.jb-m, .jb-card__ph, .jb-index__list a');
      if (view && !(e.target.closest('.jb-card__add'))) { if (!cur.classList.contains('view')) { lbl.textContent = isEs() ? 'Ver' : 'View'; cur.classList.add('view'); } }
      else cur.classList.remove('view');
    }, { passive: true });
    document.addEventListener('mouseleave', () => cur.classList.remove('view'));
    document.querySelectorAll('.jb-btn, .jb-arrow').forEach(b => {
      b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .12}px, ${(e.clientY - r.top - r.height / 2) * .2}px)`; });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });
  }

  // Cortina de entrada: una vez por visita
  const curtain = $('#curtain');
  let seen = false; try { seen = sessionStorage.getItem('jb_intro') === '1'; sessionStorage.setItem('jb_intro', '1'); } catch (e) {}
  const reveal = () => { document.body.classList.add('ready'); onFrame(); };
  if (seen || reduce) { curtain.classList.add('gone'); requestAnimationFrame(reveal); }
  else {
    root.style.overflow = 'hidden';
    setTimeout(() => { curtain.classList.add('up'); root.style.overflow = ''; setTimeout(reveal, 350); setTimeout(() => curtain.classList.add('gone'), 1400); }, 1150);
  }

  // Casas firmantes: los nombres reales del catálogo, de la que más piezas tiene a la que menos
  (() => {
    const el = $('#houses'); if (!el) return;
    const c = {}; all.forEach(p => { if (p.designer && p.saleStatus !== 'sold') c[p.designer] = (c[p.designer] || 0) + 1; });
    const names = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const row = names.map(n => `<a href="shop.html?d=${encodeURIComponent(n)}">${n}</a><i aria-hidden="true">✦</i>`).join('');
    el.innerHTML = `<div class="jb-houses__row">${row}</div><div class="jb-houses__row" aria-hidden="true">${row}</div>`;
  })();

  // Idioma (el mismo del resto del sitio)
  function applyLang(l) {
    root.lang = l;
    try { localStorage.setItem('lang', l); } catch (e) {}
    document.querySelectorAll('[data-es]').forEach(el => {
      if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
      el.innerHTML = l === 'es' ? el.dataset.es : el.dataset.en;
    });
    document.querySelectorAll('[data-es-attr]').forEach(el => {
      if (!el.dataset.esAttrEn) el.dataset.esAttrEn = el.dataset.esAttr.split('|').map(p => { const a = p.slice(0, p.indexOf(':')); return a + ':' + (el.getAttribute(a) || ''); }).join('|');
      (l === 'es' ? el.dataset.esAttr : el.dataset.esAttrEn).split('|').forEach(p => { const i = p.indexOf(':'); el.setAttribute(p.slice(0, i), p.slice(i + 1)); });
    });
    document.querySelectorAll('.jb-lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    renderNew(); paintCounts(); splitQuote();
  }
  document.querySelectorAll('.jb-lang button').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lang_pick', b.dataset.l); } catch (e) {} applyLang(b.dataset.l); }));
  addEventListener('aram:fx', renderNew);
  let saved = 'es'; try { saved = localStorage.getItem('lang_pick') || 'es'; } catch (e) {}
  applyLang(saved);
})();
