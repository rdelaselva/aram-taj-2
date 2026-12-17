/* Bolsa: panel lateral con las piezas elegidas, compartido por todas las páginas.
   Se guarda en el navegador (localStorage) para que no se pierda al cambiar de página.
   No hay checkout todavía: el botón final arma un mensaje de WhatsApp con la lista. */
(() => {
  const KEY = 'at_bag';
  const WA = 'https://wa.me/528119997720'; // WhatsApp de Aram (+52 81 1999 7720)
  const listeners = new Set();
// Miniatura ligera (img/thumbs/, 800px) para tarjetas; si no existe (foto recién subida), usa la original
  const thumbAttrs = src => `src="img/thumbs/${String(src).split("/").pop()}?v=30" onerror="this.onerror=null;this.src='${src}'"`;

  // Encuadre elegido en el admin ("x y zoom"): con encuadre se usa la foto original (la miniatura ya viene recortada)
  const frameCss = f => { if (!f) return ''; const [x, y, z] = String(f).split(' '); return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%${z && z !== '1' ? `;scale:${z}` : ''}`; };
  const cardImg = (src, f) => f ? `src="${src}" style="${frameCss(f)}"` : thumbAttrs(src);

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let items = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} listeners.forEach(fn => fn(items)); };

  const acct = { known: false, ready: false, user: null };
  acct.wait = fetch('/api/account', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
    .then(j => { acct.user = j.user || null; acct.ready = !!j.ready; acct.known = true; });
  const askAccount = item => {
    try { sessionStorage.setItem('at_pending', JSON.stringify(item)); sessionStorage.setItem('at_next', location.pathname + location.search); } catch (e) {}
    location.href = 'account.html?next=bag#signup';
  };
  const Bag = {
    items: () => items.slice(),
    has: id => items.some(i => i.id === id),
    add(item) {
      if (Bag.has(item.id)) return;
      // Para añadir a la bolsa hay que tener cuenta: sin sesión, lleva a crear cuenta y la pieza se agrega al terminar
      if (acct.ready && !acct.user) return askAccount(item);
      if (!acct.known) { acct.wait.then(() => Bag.add(item)); return; }
      items.push(item); save();
    },
    remove(id) { items = items.filter(i => i.id !== id); save(); },
    toggle(item) { Bag.has(item.id) ? Bag.remove(item.id) : Bag.add(item); return Bag.has(item.id); },
    clear() { items = []; save(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    open: () => open(),
  };
  window.AramBag = Bag;
  Bag.setUser = u => { acct.user = u || null; };
  // Otra pestaña cambió la bolsa
  addEventListener('storage', e => { if (e.key === KEY) { items = read(); listeners.forEach(fn => fn(items)); } });

  const es = () => document.documentElement.lang === 'es';
  const T = () => es()
    ? { title: 'Tu <em>bolsa</em>', empty: 'Tu bolsa está vacía', emptySub: 'Cada pieza es única: agrégala antes de que se vaya.', shop: 'Ver la colección', remove: 'Quitar',
        onReq: 'Precio a consultar', sold: 'AGOTADO · ya no está disponible', subtotal: 'Subtotal', ship: 'Envío · México', shipFree: 'Gratis', shipHint: r => `Gratis con ${r.n} piezas o más desde $${r.min.toLocaleString('en-US')} MXN`, shipObj: 'Los objetos se cotizan por WhatsApp', plusReq: n => ` + ${n} a consultar`, note: 'Precios en pesos al tipo de cambio del día. Por ahora no hay pago en línea: confirmamos disponibilidad y envío por WhatsApp.',
        cta: 'Pedir por WhatsApp', pay: 'Pagar ahora', soon: 'Pronto', payMsg: 'El pago en línea abre muy pronto. Por ahora, pide tus piezas por WhatsApp: Aram confirma disponibilidad y envío.', clear: 'Vaciar bolsa', close: 'Cerrar bolsa',
        noteLive: cur => `Paga seguro con tarjeta en Stripe${cur === 'usd' ? ' (el cobro es en dólares, USD)' : ' (el cobro es en pesos, MXN)'}, o pide tus piezas por WhatsApp.`, going: 'Abriendo el pago…',
        payErr: 'No pudimos abrir el pago. Intenta de nuevo o pide tus piezas por WhatsApp.', payBad: 'Algunas piezas no se pueden pagar en línea (vendidas, apartadas, con precio a consultar u objetos con envío a cotizar). Quítalas de la bolsa o pide por WhatsApp.', pieces: n => `${n} ${n === 1 ? 'pieza' : 'piezas'}`,
        msg: list => `Hola Aram, me interesan estas piezas:\n\n${list}\n\n¿Siguen disponibles? ¿Cuánto sería el envío?` }
    : { title: 'Your <em>bag</em>', empty: 'Your bag is empty', emptySub: 'Every piece is one of one — add it before it’s gone.', shop: 'Shop the collection', remove: 'Remove',
        onReq: 'Price on request', sold: 'SOLD OUT · no longer available', subtotal: 'Subtotal', ship: 'Shipping · Mexico', shipFree: 'Free', shipHint: r => `Free with ${r.n}+ pieces from MX$${r.min.toLocaleString('en-US')}`, shipObj: 'Objects: shipping quoted on WhatsApp', plusReq: n => ` + ${n} on request`, note: 'No online checkout yet: we confirm availability and shipping on WhatsApp.',
        cta: 'Request on WhatsApp', pay: 'Pay now', soon: 'Soon', payMsg: 'Online payment opens very soon. For now, request your pieces on WhatsApp: Aram confirms availability and shipping.', clear: 'Clear bag', close: 'Close bag',
        noteLive: cur => `Pay securely by card with Stripe${cur === 'mxn' ? ' (charged in Mexican pesos)' : ' (charged in US dollars)'}, or request your pieces on WhatsApp.`, going: 'Opening checkout…',
        payErr: 'We couldn’t open checkout. Please try again or request your pieces on WhatsApp.', payBad: 'Some pieces can’t be paid online (sold, reserved, price on request, or objects whose shipping is quoted). Remove them from your bag or ask on WhatsApp.', pieces: n => `${n} ${n === 1 ? 'piece' : 'pieces'}`,
        msg: list => `Hi Aram, I'd love these pieces:\n\n${list}\n\nAre they still available? How much would shipping be?` };
  const name = i => (es() ? i.es : i.en) || i.en;
  // Firma en su propia línea (como en la tienda): el nombre no la repite
  const split = i => {
    const nm = name(i), d = i.designer;
    if (!d) return { title: nm, brand: '' };
    const brand = (i.es || '').includes(' — ') && i.es.startsWith(d) ? i.es.split(' — ')[0] : d;
    let t = nm;
    if (es() && nm.startsWith(brand + ' — ')) t = nm.slice(brand.length + 3);
    else if (nm.startsWith(brand + ' ')) t = nm.slice(brand.length + 1);
    t = t.replace(/^[,:—–-]\s*/, '');
    return t.length < 4 ? { title: nm, brand } : { title: t.charAt(0).toUpperCase() + t.slice(1), brand };
  };
  const money = n => window.AramFX ? AramFX.price(n, es()) : 'US$ ' + Number(n).toLocaleString('en-US');

  // ---------- Al día con el catálogo ----------
  // La bolsa guarda una copia de la pieza al agregarla. Cada vez que se abre, se actualiza con el catálogo:
  // precio nuevo (cuando Aram lo confirma), nombre, foto y si ya se vendió.
  const catalog = () => { try { return typeof PRODUCTS !== 'undefined' ? PRODUCTS : null; } catch (e) { return null; } };
  const keyOf = p => p.id || p.img + p.en;
  function sync() {
    const list = catalog();
    if (!list) return;
    const byKey = new Map(list.map(p => [keyOf(p), p]));
    let changed = false;
    items.forEach(i => {
      const p = byKey.get(i.id);
      if (!p) return;
      const next = { price: p.price ?? null, en: p.en, es: p.es, designer: p.designer || null, img: p.img, fr: (p.frames && p.frames[p.img]) || null, sold: p.saleStatus === 'sold', cat: p.cat || null };
      for (const k in next) if ((i[k] ?? null) !== (next[k] ?? null)) { i[k] = next[k]; changed = true; }
    });
    if (changed) save();
  }
  let loading = false;
  function ensureCatalog(then) {
    if (catalog()) { sync(); return then && then(); }
    if (loading) return;
    loading = true;   // páginas sin catálogo (inicio, políticas): se carga al abrir la bolsa
    const cur = document.querySelector('script[src*="catalog.js"]');
    const s = document.createElement('script');
    s.src = cur ? cur.getAttribute('src') : '/catalog.js?v=12';
    s.onload = () => { sync(); then && then(); };
    document.head.appendChild(s);
  }

  // ---------- Panel ----------
  const root = document.createElement('div');
  root.className = 'bag';
  root.id = 'bag-drawer';
  root.hidden = true;
  root.innerHTML = `<div class="bag__scrim" data-bag-close></div>
    <aside class="bag__panel" role="dialog" aria-modal="true" aria-labelledby="bag-title">
      <header class="bag__top"><h2 id="bag-title" class="bag__title"></h2><span class="bag__count tag"></span>
        <button class="menu__close bag__x" type="button" aria-label="${document.documentElement.lang === 'es' ? 'Cerrar' : 'Close'}" data-bag-close><i></i><i></i></button></header>
      <div class="bag__body"></div>
      <footer class="bag__foot"></footer>
    </aside>`;
  document.body.appendChild(root);
  const panel = root.querySelector('.bag__panel'), body = root.querySelector('.bag__body'), foot = root.querySelector('.bag__foot');


  // Bolsa vacía: el mismo isotipo con firma del footer (se traza, se rellena y le cruza un brillo)
  function sigMark() {
    const svg = document.querySelector('.wordmark .sig');
    if (!svg) return '<img src="img/aramtaj-isotipo.svg" alt="">';
    const html = svg.outerHTML.replace(/-foot\b/g, '-bag').replace(/role="img"[^>]*?aria-label="[^"]*"/, 'aria-hidden="true"');
    return `<div class="wordmark bag__sig">${html}</div>`;
  }
  function signBag() {
    const m = body.querySelector('.bag__sig'); if (!m) return;
    m.classList.remove('is-signed'); void m.offsetWidth;
    setTimeout(() => m.classList.add('is-signed'), 320);   // empieza cuando el panel ya entró
  }
  function render() {
    const t = T();
    root.querySelector('.bag__title').innerHTML = t.title;
    root.querySelector('.bag__count').textContent = items.length ? t.pieces(items.length) : '';
    root.querySelector('.bag__x').setAttribute('aria-label', t.close);
    if (!items.length) {
      body.innerHTML = `<div class="bag__empty">${sigMark()}<p class="bag__emptyt">${t.empty}</p><p>${t.emptySub}</p>
        <a class="pill pill--dark" href="shop.html">${t.shop} <i>+</i></a></div>`;
      foot.innerHTML = '';
      if (!root.hidden) signBag();
      return;
    }
    body.innerHTML = `<ul class="bag__list">${items.map(i => `
      <li class="bag__item">
        <span class="bag__ph"><img ${cardImg(i.img, i.fr)} alt="" loading="lazy"></span>
        <div><p class="bag__name">${split(i).title}</p>${split(i).brand ? `<p class="bag__sig">${split(i).brand}</p>` : ''}<p class="bag__price">${i.sold ? `<span class="bag__sold">${t.sold}</span>` : (i.price ? money(i.price) : t.onReq)}</p></div>
        <button class="bag__rm" data-rm="${encodeURIComponent(i.id)}" aria-label="${t.remove}: ${name(i)}"><i></i><i></i></button>
      </li>`).join('')}</ul>`;
    const live = items.filter(i => !i.sold);
    const priced = live.filter(i => i.price), req = live.length - priced.length;
    const sum = priced.reduce((a, i) => a + Number(i.price), 0);
    const circle = window.AramCircle && window.AramCircle.code();
    const list = live.map(i => `• ${i.en}${i.price ? ` — ${money(i.price)}${es() && window.AramFX && AramFX.rate ? ` (${AramFX.usd(i.price)})` : ''}` : ''}${/^[\w-]+$/.test(i.id || '') ? `\n  ${location.origin}/p/${i.id}${es() ? '?l=es' : ''}` : ''}`).join('\n') + (circle ? `\n\n${es() ? 'Código del Círculo' : 'Circle code'}: ${circle}` : '');
    foot.innerHTML = `<p class="bag__sub"><span>${t.subtotal}</span><b>${priced.length ? (window.AramFX ? AramFX.total(priced.map(i => i.price), es()) : money(sum)) : '—'}${req && priced.length ? `<small>${t.plusReq(req)}</small>` : (req ? `<small>${t.onReq}</small>` : '')}</b></p>
      ${shipLine(t, priced)}
      ${pay.on && priced.length ? clubLine() : ''}
      <p class="bag__note">${pay.on ? t.noteLive(pay.cur === 'auto' ? (es() ? 'mxn' : 'usd') : pay.cur) : t.note}</p>
      <button type="button" class="pill bag__pay${pay.on ? ' bag__pay--live' : ''}" aria-describedby="bag-pay-msg" aria-expanded="false"${pay.on && !priced.length ? ' disabled' : ''}>${t.pay} ${pay.on ? '<i>+</i>' : `<span class="bag__soon">${t.soon}</span>`}</button>
      <p class="bag__paymsg" id="bag-pay-msg" role="status" hidden>${t.payMsg}</p>
      <a class="pill pill--dark bag__cta" href="${WA}?text=${encodeURIComponent(t.msg(list))}" target="_blank" rel="noopener">${t.cta} <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.3 14.8L2.3 21.8l4.9-1.3A9.7 9.7 0 1 0 12 2.2Z"/></svg></i></a>
      <button class="bag__clear">${t.clear}</button>`;
  }

  // Envío: las cifras se leen de la Política de Envíos (shipping.html, texto en inglés), igual que el cobro del servidor
  // (api/_stripe.py), así que al cambiar la política en el admin la bolsa cambia sola. Objetos (home): por WhatsApp.
  const ship = { per: 150, n: 2, min: 3100 };
  fetch('/shipping.html', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(h => {
    const a = new DOMParser().parseFromString(h, 'text/html').querySelector('article.lg-text[lang="en"]');
    const tx = a ? a.textContent.replace(/\s+/g, ' ') : '';
    const num = s => parseInt(s.replace(/,/g, ''), 10);
    const per = tx.match(/MXN\s*\$\s*([\d,]+)\s*(?:per|for each|each)\s*(?:item|piece|jewel)/i);
    const free = tx.match(/MXN\s*\$\s*([\d,]+)\s*or more/i);
    const cnt = tx.match(/at least (\w+) (?:jewel|item|piece)/i);
    const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
    if (per) ship.per = num(per[1]);
    if (free) ship.min = num(free[1]);
    if (cnt) ship.n = /^\d+$/.test(cnt[1]) ? +cnt[1] : (words[cnt[1].toLowerCase()] || ship.n);
    if (!root.hidden) render();
  }).catch(() => {});
  function shipLine(t, priced) {
    const rate = window.AramFX && AramFX.rate;
    const jewels = priced.filter(i => i.cat !== 'home'), objs = priced.length - jewels.length;
    if (!priced.length) return '';
    if (!jewels.length) return `<p class="bag__sub bag__ship"><span>${t.ship}</span><b><small>${t.shipObj}</small></b></p>`;
    let val = '', hint = objs ? t.shipObj : '';
    if (rate) {
      const total = jewels.reduce((a, i) => a + Math.round(Number(i.price) * rate / 10) * 10, 0);
      const mxn = jewels.length >= ship.n && total >= ship.min ? 0 : ship.per * jewels.length;
      val = !mxn ? t.shipFree : (es() ? '$' + mxn.toLocaleString('en-US') + ' MXN' : AramFX.usd(Math.round(mxn / rate * 100) / 100));
      if (mxn && !hint) hint = t.shipHint(ship);
    } else hint = t.shipHint(ship);
    return `<p class="bag__sub bag__ship"><span>${t.ship}</span><b>${val}${hint ? `<small>${hint}</small>` : ''}</b></p>`;
  }

  // ---------- Pago en línea (Stripe) ----------
  // /api/checkout dice si el pago está activo. El servidor toma los precios del catálogo, nunca de la bolsa.
  const pay = { on: false, cur: 'usd', busy: false };
  fetch('/api/checkout', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (j && j.enabled) { pay.on = true; pay.cur = j.currency || 'usd'; if (!root.hidden) { render(); clubRefresh(); } }
  }).catch(() => {});
  const say = (txt) => { const m = panel.querySelector('.bag__paymsg'); if (!m) return; m.textContent = txt; m.hidden = false; m.classList.remove('is-in'); void m.offsetWidth; m.classList.add('is-in'); };
  // ---------- Círculo: 10% en la primera compra en línea ----------
  // La bolsa pregunta al servidor si aplica (correo de la cuenta o el que dejó en el Círculo / newsletter).
  // Si no hay correo en este navegador, la clienta lo escribe aquí; si no está en la lista, se registra aquí mismo.
  const club = { state: '', email: '', asked: null, form: false, busy: false, typed: '' };
  const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const C = () => es() ? {
    ok: '10% del Círculo', okSub: 'Se descuenta al pagar con tarjeta', ask: '¿Eres del Círculo? Usa tu 10%', ph: 'Tu correo del Círculo', go: 'Aplicar',
    not: 'Ese correo aún no está en el Círculo.', join: 'Registrarme y usar mi 10%', used: 'Ese correo ya usó su 10% en una compra anterior.',
    other: 'Usar otro correo', bad: 'Escribe un correo válido.', err: 'No pudimos revisar tu descuento. Intenta de nuevo.', wait: 'Revisando…'
  } : {
    ok: '10% Circle discount', okSub: 'Comes off when you pay by card', ask: 'In the Circle? Use your 10%', ph: 'Your Circle email', go: 'Apply',
    not: 'That email isn’t in the Circle yet.', join: 'Join and use my 10%', used: 'That email already used its 10% on a previous order.',
    other: 'Use another email', bad: 'Please enter a valid email.', err: 'We couldn’t check your discount. Please try again.', wait: 'Checking…'
  };
  const escH = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function clubLine() {
    const c = C();
    if (club.busy) return `<div class="bag__club"><p class="bag__club-msg">${c.wait}</p></div>`;
    if (club.state === 'ok') return `<div class="bag__club is-ok"><p class="bag__sub"><span>${c.ok}</span><b>−10%</b></p><p class="bag__club-msg">${c.okSub}${club.email ? ` · ${escH(club.email)}` : ''}</p></div>`;
    const msg = club.state === 'not' ? c.not : club.state === 'used' ? c.used : club.state === 'bad' ? c.bad : club.state === 'error' ? c.err : '';
    if (!club.form && !msg) return `<div class="bag__club"><button type="button" class="bag__club-ask">${c.ask}</button></div>`;
    return `<div class="bag__club"><form class="bag__club-f" novalidate><input type="email" name="email" autocomplete="email" inputmode="email" placeholder="${c.ph}" value="${escH(club.typed)}" aria-label="${c.ph}"><button type="submit">${c.go}</button></form>
      ${msg ? `<p class="bag__club-msg is-warn" role="status">${msg}</p>` : ''}${club.state === 'not' ? `<button type="button" class="bag__club-join">${c.join}</button>` : ''}</div>`;
  }
  async function checkClub(email) {
    club.asked = email; club.busy = true; if (!root.hidden) render();
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ check: 1, email }) });
      const j = await r.json();
      club.state = j.circle || 'error'; club.email = j.email || '';
      if (club.state === 'ok' && club.email) { lsSet('at_circle_email', club.email); lsSet('at_circle_joined', '1'); club.form = false; }
      if (club.state === 'none') club.state = '';
    } catch (e) { club.state = email ? 'error' : ''; }
    club.busy = false; if (!root.hidden) render();
  }
  function clubRefresh() {
    if (!pay.on || club.busy) return;
    const em = lsGet('at_circle_email');
    if (club.asked === null || (em && em !== club.asked && club.state !== 'ok')) checkClub(em);
  }
  async function clubJoin() {
    const email = club.typed;
    club.busy = true; render();
    try {
      const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, source: 'bag', lang: es() ? 'es' : 'en' }) });
      if (!r.ok) throw 0;
      lsSet('at_circle_joined', '1'); lsSet('at_circle_email', email);
      if (window.gtag) gtag('event', 'circle_join', { source: 'bag' });
    } catch (e) { club.busy = false; club.state = 'error'; return render(); }
    club.busy = false; checkClub(email);
  }

  async function checkout(btn) {
    const t = T();
    btn.setAttribute('aria-expanded', 'true');
    if (!pay.on) return say(t.payMsg);
    if (pay.busy) return;
    const ids = items.filter(i => !i.sold && i.price).map(i => i.id);
    if (!ids.length) return say(t.payBad);
    pay.busy = true; btn.disabled = true; say(t.going);
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, lang: es() ? 'es' : 'en', email: club.email || lsGet('at_circle_email') }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { location.href = j.url; return; }
      say(r.status === 409 ? t.payBad : t.payErr);
    } catch (e) { say(t.payErr); }
    pay.busy = false; btn.disabled = false;
  }
  // Volver de Stripe sin pagar: la bolsa se abre sola
  if (/[?&]bag=open\b/.test(location.search)) addEventListener('load', () => setTimeout(() => open(), 300));

  // Contador en el header de todas las páginas: "[ Bag · 2 ]"
  function badge() {
    document.querySelectorAll('.bag-n').forEach(el => { el.textContent = items.length ? String(items.length) : ''; });
  }
  Bag.subscribe(() => { badge(); if (!root.hidden) render(); });
  badge();
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => catalog() && sync()); else if (catalog()) sync();

  // ---------- Abrir / cerrar ----------
  let last = null;
  function open() {
    last = document.activeElement;
    if (catalog()) sync();
    render();
    root.hidden = false;
    clubRefresh();
    signBag();
    ensureCatalog(() => { if (!root.hidden) render(); });
    requestAnimationFrame(() => root.classList.add('is-open'));
    document.documentElement.classList.add('menu-open');
    document.querySelectorAll('.bag-btn').forEach(b => b.setAttribute('aria-expanded', 'true'));
    root.querySelector('.bag__x').focus({ preventScroll: true });
  }
  function close() {
    if (root.hidden) return;
    root.classList.remove('is-open');
    document.documentElement.classList.remove('menu-open');
    document.querySelectorAll('.bag-btn').forEach(b => b.setAttribute('aria-expanded', 'false'));
    const done = () => { root.hidden = true; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else panel.addEventListener('transitionend', done, { once: true });
    if (last) last.focus({ preventScroll: true });
  }
  document.querySelectorAll('.bag-btn').forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(); }));
  root.addEventListener('click', e => {
    if (e.target.closest('[data-bag-close]')) return close();
    const rm = e.target.closest('[data-rm]');
    if (rm) return Bag.remove(decodeURIComponent(rm.dataset.rm));
    if (e.target.closest('.bag__clear')) return Bag.clear();
    const pay = e.target.closest('.bag__pay');
    if (pay) return checkout(pay);
    if (e.target.closest('.bag__club-ask')) { club.form = true; render(); const i = panel.querySelector('.bag__club-f input'); if (i) i.focus(); return; }
    if (e.target.closest('.bag__club-join')) return clubJoin();
  });
  root.addEventListener('input', e => { if (e.target.closest('.bag__club-f')) club.typed = e.target.value; });
  root.addEventListener('submit', e => {
    const f = e.target.closest('.bag__club-f');
    if (!f) return;
    e.preventDefault();
    const email = f.email.value.trim().toLowerCase();
    club.typed = email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { club.state = 'bad'; return render(); }
    checkClub(email);
  });
  document.addEventListener('keydown', e => {
    if (root.hidden) return;
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const f = [...panel.querySelectorAll('a[href], button')].filter(el => el.offsetParent);
    const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  });
  // El idioma cambió: volver a dibujar
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setTimeout(() => { if (!root.hidden) render(); }, 0)));
  addEventListener('aram:fx', () => { if (!root.hidden) render(); });
})();
