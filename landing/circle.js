/* "The Aram Taj Circle": tarjeta de bienvenida (10% en la primera pieza + lista de espera EE. UU.).
   Se abre una vez por sesión, al entrar; si se cierra, no vuelve en 7 días; nunca después de registrarse.
   ?circle=qr la abre de inmediato (campañas con QR).
   El correo se envía a /api/subscribe (Vercel → LAUNCH_LIST_WEBHOOK_URL). Si no se puede guardar,
   ofrece mandarlo por WhatsApp para no perder a la clienta.
   El código viaja solo en los mensajes de WhatsApp (bag.js / piece.js leen window.AramCircle.code()). */
(() => {
  const CODE = 'BIJOUX10';            // confirmado por Jair (2026-11-28): 10% en la primera pieza
  const WA = 'https://wa.me/528119997720';
  const DELAY = 1800, SNOOZE_DAYS = 3;
  const K = { joined: 'at_circle_joined', email: 'at_circle_email', dismissed: 'at_circle_dismissed_at', session: 'at_circle_shown' };
  const get = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
  const set = (s, k, v) => { try { s.setItem(k, v); } catch (e) {} };
  const joined = () => get(localStorage, K.joined) === '1';
  // email(): el pago en línea lo manda al servidor, que revisa la lista y aplica el 10% si es la primera compra
  window.AramCircle = { code: () => (joined() ? CODE : ''), email: () => (joined() ? get(localStorage, K.email) || '' : '') };

  const es = () => document.documentElement.lang === 'es';
  const T = () => es() ? {
    title: 'Regístrate y recibe <em>10% de descuento</em>', join: 'Únete al Círculo de Aram Taj',
    more: 'Además, acceso anticipado a cada nuevo drop y un lugar en nuestra lista de espera de EE. UU.',
    email: 'Tu correo', cta: 'Regístrate aquí', sending: 'Enviando…', later: 'Quizá después', close: 'Cerrar',
    bad: 'Escribe un correo válido.', fine: 'Un uso por clienta, en tu primera compra. Al pagar en línea con este correo se descuenta solo; por WhatsApp, Aram lo aplica.',
    okTitle: 'Bienvenida <em>al Círculo</em>', okBody: 'Al pagar en línea con este correo, el 10% se descuenta solo en tu primera compra. Si apartas por WhatsApp, menciona tu código a Aram (en este dispositivo lo agregamos a tu mensaje).',
    codeLabel: 'Tu código', copy: 'Copiar código', copied: 'Copiado', shop: 'Ver las piezas',
    failTitle: 'No pudimos <em>guardar tu correo</em>', failBody: 'Mándaselo a Aram por WhatsApp y ella te agrega al Círculo.', failCta: 'Enviar por WhatsApp',
    waMsg: e => `Hola Aram, me gustaría unirme al Círculo de Aram Taj. Mi correo: ${e}`,
  } : {
    title: 'Register &amp; receive <em>10% off</em>', join: 'Join the Aram Taj Circle',
    more: 'Plus a first look at every new drop and a place on our US waiting list.',
    email: 'Your email', cta: 'Register here', sending: 'Joining…', later: 'Maybe later', close: 'Close',
    bad: 'Please enter a valid email.', fine: 'One use per client, on your first purchase. Pay online with this email and it comes off automatically; on WhatsApp, Aram applies it.',
    okTitle: 'Welcome <em>to the Circle</em>', okBody: 'Pay online with this email and the 10% comes off your first purchase automatically. Claiming on WhatsApp? Mention your code to Aram (on this device we add it to your message).',
    codeLabel: 'Your code', copy: 'Copy code', copied: 'Copied', shop: 'Shop the pieces',
    failTitle: 'We couldn’t <em>save your email</em>', failBody: 'Send it to Aram on WhatsApp and she’ll add you to the Circle.', failCta: 'Send on WhatsApp',
    waMsg: e => `Hi Aram, I’d like to join the Aram Taj Circle. My email: ${e}`,
  };

  const dlg = document.createElement('dialog');
  dlg.className = 'circle';
  dlg.setAttribute('aria-labelledby', 'circle-title');
  document.body.appendChild(dlg);
  let view = 'form', lastEmail = '', entrySource = 'welcome_popup';   // de dónde llegó el correo (se guarda en la lista del admin)

  function render() {
    const t = T();
    const head = `<button class="circle__x" type="button" aria-label="${t.close}" data-close><i></i><i></i></button>
      <div class="circle__brand"><span class="circle__wm" role="img" aria-label="Aram Taj"></span><b></b></div>`;
    let body;
    if (view === 'ok') {
      body = `<h2 class="circle__title" id="circle-title">${t.okTitle}</h2>
        <p class="circle__more">${t.okBody}</p>
        <div class="circle__code"><span>${t.codeLabel}</span><b>${CODE}</b><button type="button" class="circle__copy">${t.copy}</button></div>
        <a class="circle__cta" href="shop.html">${t.shop}</a>`;
    } else if (view === 'fail') {
      body = `<h2 class="circle__title" id="circle-title">${t.failTitle}</h2>
        <p class="circle__more">${t.failBody}</p>
        <a class="circle__cta" data-wa-free target="_blank" rel="noopener" href="${WA}?text=${encodeURIComponent(t.waMsg(lastEmail))}">${t.failCta}</a>
        <button class="circle__later" type="button" data-close>${t.later}</button>`;
    } else {
      body = `<h2 class="circle__title" id="circle-title">${t.title}</h2>
        <p class="circle__join">${t.join}</p>
        <p class="circle__more">${t.more}</p>
        <form class="circle__form" novalidate>
          <label class="sr-only" for="circle-email">${t.email}</label>
          <input id="circle-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="${t.email}" required value="${lastEmail.replace(/"/g, '&quot;')}">
          <input class="circle__hp" type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="circle__cta" type="submit">${t.cta}</button>
        </form>
        <p class="circle__err" role="alert"></p>
        <button class="circle__later" type="button" data-close>${t.later}</button>`;
    }
    dlg.innerHTML = `<div class="circle__card">
      <div class="circle__ph"><picture><source media="(max-width:800px) and (max-aspect-ratio:13/10), (max-width:1100px) and (max-aspect-ratio:4/5)" srcset="img/circle-m.jpg?v=2"><img src="img/circle.jpg?v=4" alt="" decoding="async"></picture></div>
      <div class="circle__body">${head}${body}</div></div>`;
  }

  function open(src) {
    if (dlg.open) return;
    render();
    set(sessionStorage, K.session, '1');
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    document.documentElement.classList.add('menu-open');
    requestAnimationFrame(() => dlg.classList.add('is-open'));
    if (window.gtag) gtag('event', 'circle_popup_view', { source: src || 'auto' });
  }
  function close() {
    if (!dlg.open) return;
    if (!joined()) set(localStorage, K.dismissed, new Date().toISOString());
    dlg.classList.remove('is-open');
    document.documentElement.classList.remove('menu-open');
    const done = () => { try { dlg.close(); } catch (e) { dlg.removeAttribute('open'); } view = joined() ? 'ok' : 'form'; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 380);
  }
  window.AramCircle.open = () => { view = joined() ? 'ok' : 'form'; open('manual'); };

  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const c = e.target.closest('.circle__copy');
    if (c) {
      const t = T();
      (navigator.clipboard ? navigator.clipboard.writeText(CODE) : Promise.reject()).catch(() => {}).finally(() => {
        c.textContent = t.copied; setTimeout(() => { c.textContent = t.copy; }, 1800);
      });
    }
  });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, t = T();
    const email = f.email.value.trim().toLowerCase();
    lastEmail = email;
    const err = dlg.querySelector('.circle__err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = t.bad; f.email.focus(); return; }
    const btn = f.querySelector('.circle__cta');
    btn.disabled = true; btn.textContent = t.sending;
    let ok = false;
    try {
      const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company: f.company.value, source: entrySource, lang: es() ? 'es' : 'en' }) });
      ok = r.ok;
    } catch (x) { ok = false; }
    if (ok) {
      set(localStorage, K.joined, '1');
      set(localStorage, K.email, email);
      view = 'ok';
      if (window.gtag) gtag('event', 'circle_join');
    } else view = 'fail';
    render();
    dlg.querySelector('.circle__cta')?.focus();
  });
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setTimeout(() => { if (dlg.open) render(); }, 0)));

  // Apertura automática
  if (window.top !== window) return;   // dentro de la vista previa del admin: no se abre sola
  const params = new URLSearchParams(location.search);
  if (params.get('circle') === 'qr') {
    params.delete('circle');
    try { history.replaceState(history.state, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash); } catch (e) {}
    view = joined() ? 'ok' : 'form';
    entrySource = 'qr';
    setTimeout(() => open('qr'), 400);
    return;
  }
  const dismissedAt = Date.parse(get(localStorage, K.dismissed) || '');
  const snoozed = Number.isFinite(dismissedAt) && Date.now() - dismissedAt < SNOOZE_DAYS * 864e5;
  if (joined() || snoozed || get(sessionStorage, K.session) === '1') return;
  const start = () => setTimeout(() => { if (!document.querySelector('.bag.is-open, .menu.is-open')) open('welcome_popup'); }, DELAY);
  // sale ~2 s después de que la página está lista, sin esperar a que terminen de bajar el video y todas las fotos
  if (document.readyState !== 'loading') start(); else addEventListener('DOMContentLoaded', start, { once: true });
})();
