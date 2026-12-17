/* Cookies + Meta Pixel.
   Aviso de cookies en español / inglés (sigue el idioma de la página). El Pixel de Meta SOLO se carga si la persona acepta.
   La elección se guarda en localStorage ('at_consent' = 'all' | 'essential'). Para volver a mostrar el aviso: AramConsent.open()
   (el enlace "Preferencias de cookies" de privacy.html lo usa).
   Eventos que se mandan a Meta (en dólares, como el catálogo):
     PageView en cada página · ViewContent en la ficha de una pieza · AddToCart al agregar a la bolsa ·
     InitiateCheckout al tocar "pagar" · Contact al tocar WhatsApp · Purchase en thanks.html cuando Stripe confirma el pago.
   Prueba: ?consent=reset borra la elección y vuelve a mostrar el aviso. */
(() => {
  const PIXEL_ID = '1168375766158021';   // ← ID del conjunto de datos (Pixel) de Meta, solo números. Vacío = el pixel no se carga.
  const KEY = 'at_consent';
  const root = document.documentElement;
  const es = () => root.lang === 'es';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  if (/[?&]consent=reset\b/.test(location.search)) { try { localStorage.removeItem(KEY); } catch (e) {} }

  // ---------- Meta Pixel ----------
  let loaded = false;
  const queue = [];
  const track = (ev, data) => {
    if (loaded && window.fbq) return window.fbq('track', ev, data || {});
    if (get() === 'all') queue.push([ev, data]);
  };
  function loadPixel() {
    if (loaded || !/^\d{6,20}$/.test(PIXEL_ID)) return;
    loaded = true;
    /* Código base oficial de Meta */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL_ID);
    window.fbq('track', 'PageView');
    pageEvents();
    queue.splice(0).forEach(([ev, data]) => window.fbq('track', ev, data || {}));
  }

  // Eventos propios de la página
  function pageEvents() {
    const q = new URLSearchParams(location.search);
    // Ficha de pieza: piece.html?id=… o /p/<id>
    const pid = /piece\.html$/.test(location.pathname) ? q.get('id') : (location.pathname.match(/^\/p\/([\w-]+)/) || [])[1];
    if (pid) track('ViewContent', { content_ids: [pid], content_type: 'product' });
    // Compra confirmada (Stripe regresa a thanks.html?session_id=cs_…); una sola vez por pago
    const sid = q.get('session_id');
    if (sid && /^cs_/.test(sid)) {
      let done = null, buy = null;
      try { done = localStorage.getItem('at_px_paid'); buy = JSON.parse(sessionStorage.getItem('at_px_buy') || 'null'); } catch (e) {}
      if (done !== sid) {
        const data = buy ? { content_ids: buy.ids, content_type: 'product', num_items: buy.ids.length, value: buy.value, currency: 'USD' } : { currency: 'USD', value: 0 };
        track('Purchase', data);
        try { localStorage.setItem('at_px_paid', sid); sessionStorage.removeItem('at_px_buy'); } catch (e) {}
      }
    }
  }

  // Bolsa: agregar pieza y empezar el pago
  function bagEvents() {
    const B = window.AramBag;
    if (!B) return;
    let ids = new Set(B.items().map(i => i.id));
    B.subscribe(items => {
      items.filter(i => !ids.has(i.id)).forEach(i => track('AddToCart', { content_ids: [i.id], content_type: 'product', ...(i.price ? { value: Number(i.price), currency: 'USD' } : {}) }));
      ids = new Set(items.map(i => i.id));
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.bag__pay')) return;
      const live = B.items().filter(i => !i.sold && i.price);
      if (!live.length) return;
      const buy = { ids: live.map(i => i.id), value: live.reduce((a, i) => a + Number(i.price), 0) };
      try { sessionStorage.setItem('at_px_buy', JSON.stringify(buy)); } catch (e) {}
      track('InitiateCheckout', { content_ids: buy.ids, content_type: 'product', num_items: buy.ids.length, value: buy.value, currency: 'USD' });
    }, true);
    // Clic a WhatsApp = contacto (el canal de venta principal)
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href*="wa.me/"]');
      if (a && !(window.AramLaunch && !AramLaunch.isOpen())) track('Contact', { content_name: 'whatsapp', content_category: location.pathname });
    }, true);
  }

  // ---------- Aviso de cookies ----------
  const css = `
.cookiebar{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translate(-50%,24px);z-index:95;opacity:0;
  width:min(560px,calc(100vw - 24px));padding:18px 20px;border-radius:18px;background:#100d0b;color:#efe6d6;box-shadow:0 14px 40px rgba(0,0,0,.25);
  font-family:var(--sans,system-ui,sans-serif);font-size:12.5px;line-height:1.55;transition:opacity .35s,transform .35s cubic-bezier(.2,.8,.2,1)}
.cookiebar.on{opacity:1;transform:translate(-50%,0)}
.cookiebar p{margin:0}
.cookiebar a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.cookiebar__row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
.cookiebar button{font:inherit;cursor:pointer;padding:8px 16px;border-radius:99px;border:1px solid rgba(239,230,214,.45);background:none;color:inherit;
  font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;transition:background .25s,color .25s}
.cookiebar button:hover{background:rgba(239,230,214,.1)}
.cookiebar .cookiebar__ok{background:#efe6d6;color:#100d0b;border-color:#efe6d6}
.cookiebar .cookiebar__ok:hover{background:#fff}
.cookiebar button:focus-visible{outline:2px solid #a88a5a;outline-offset:2px}
@media (max-width:520px){.cookiebar__row button{flex:1}}
/* white.css pinta todo el texto de dorado con !important: aquí gana el color del aviso */
html:not(#_):not(#__):not(#___) body .cookiebar,html:not(#_):not(#__):not(#___) body .cookiebar :is(p,a,div,button){color:#efe6d6!important}
html:not(#_):not(#__):not(#___) body .cookiebar .cookiebar__ok{color:#100d0b!important}
@media (prefers-reduced-motion:reduce){.cookiebar{transition:none}}`;
  const T = () => es()
    ? { label: 'Aviso de cookies', text: 'Usamos cookies necesarias para que el sitio funcione y, si las aceptas, cookies de Meta para medir y mostrar anuncios. ', more: 'Aviso de privacidad', no: 'Solo necesarias', ok: 'Aceptar' }
    : { label: 'Cookie notice', text: 'We use cookies the site needs to work and, if you accept, Meta cookies to measure and show ads. ', more: 'Privacy policy', no: 'Essential only', ok: 'Accept' };
  let box = null;
  function paint() {
    if (!box) return;
    const t = T();
    box.setAttribute('aria-label', t.label);
    box.innerHTML = `<p>${t.text}<a href="/privacy.html#${es() ? 'cookies-es' : 'cookies'}">${t.more}</a>.</p>
      <div class="cookiebar__row"><button type="button" class="cookiebar__no">${t.no}</button><button type="button" class="cookiebar__ok">${t.ok}</button></div>`;
  }
  function open() {
    if (!document.getElementById('cookiebar-css')) { const s = document.createElement('style'); s.id = 'cookiebar-css'; s.textContent = css; document.head.appendChild(s); }
    if (!box) {
      box = document.createElement('div');
      box.className = 'cookiebar';
      box.setAttribute('role', 'region');
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        if (e.target.closest('.cookiebar__ok')) choose('all');
        else if (e.target.closest('.cookiebar__no')) choose('essential');
      });
    }
    paint();
    void box.offsetWidth;   // fuerza el estilo inicial para que la entrada se anime
    box.classList.add('on');
  }
  function hide() {
    if (!box) return;
    box.classList.remove('on');
    const b = box; box = null;
    setTimeout(() => b.remove(), 400);
  }
  function choose(v) {
    const before = get();
    set(v);
    hide();
    if (v === 'all') loadPixel();
    else if (before === 'all' && loaded) location.reload();   // retiró el permiso: recargar para que el pixel ya no corra
  }
  // Cambio de idioma con la página abierta
  addEventListener('aram:lang', paint);
  document.addEventListener('click', e => { if (e.target.closest('.lang button')) setTimeout(paint, 0); });

  window.AramConsent = { open, get, track };

  function start() {
    bagEvents();
    const c = get();
    if (c === 'all') loadPixel();
    else if (!c) setTimeout(open, 900);
    document.querySelectorAll('[data-cookie-prefs]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(); }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
