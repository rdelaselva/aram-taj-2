/* My account (sin inicio de sesión por ahora): cuántas piezas hay en la bolsa de este dispositivo, abrir la bolsa,
   y llevar al formulario de la lista del pie de página */
(() => {
  const bag = window.AramBag, out = document.querySelector('.acc-bag');
  const es = () => document.documentElement.lang === 'es';
  const paint = () => {
    if (!out || !bag) return;
    const n = bag.items().length;
    out.textContent = n
      ? (es() ? `${n} ${n === 1 ? 'pieza guardada' : 'piezas guardadas'} en este dispositivo` : `${n} ${n === 1 ? 'piece' : 'pieces'} saved on this device`)
      : (es() ? 'Todavía no hay piezas en tu bolsa' : 'No pieces in your bag yet');
  };
  paint();
  if (bag && bag.subscribe) bag.subscribe(paint);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-open-bag]')) { e.preventDefault(); const b = document.querySelector('.nav .bag-btn'); if (b) b.click(); }
    if (e.target.closest('[data-to-news]')) {
      e.preventDefault();
      const f = document.querySelector('.ft__news input, .ft__news, #contacto');
      if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (f.focus && f.tagName === 'INPUT') setTimeout(() => f.focus({ preventScroll: true }), 500); }
    }
  });
})();

/* Cuenta: crear cuenta (nombre completo, teléfono, correo, contraseña) e iniciar sesión con el teléfono */
(() => {
  const box = document.querySelector('.acc-auth');
  if (!box) return;
  const es = () => document.documentElement.lang === 'es';
  const T = {
    phone: ['Enter a valid phone number, with country code if outside Mexico', 'Escribe un teléfono válido, con lada de país si no es de México'],
    name: ['Enter your full name (first and last name)', 'Escribe tu nombre completo (nombre y apellido)'],
    email: ['Enter a valid email', 'Escribe un correo válido'],
    password: ['The password needs at least 6 characters', 'La contraseña necesita al menos 6 caracteres'],
    exists: ['There is already an account with this phone. Sign in instead.', 'Ya hay una cuenta con este teléfono. Mejor inicia sesión.'],
    emailtaken: ['There is already an account with this email.', 'Ya hay una cuenta con este correo.'],
    wrong: ['Phone or password is incorrect', 'El teléfono o la contraseña no coinciden'],
    'not-configured': ['Accounts are not available yet. Please try again soon.', 'Las cuentas todavía no están disponibles. Intenta pronto.'],
    net: ['Could not connect. Try again.', 'No se pudo conectar. Intenta de nuevo.'],
    wait: ['One moment…', 'Un momento…'],
  };
  const t = k => (T[k] || T.net)[es() ? 1 : 0];
  const show = u => {
    box.dataset.state = u ? 'in' : 'out';
    if (!u) return;
    box.querySelector('.acc-name').textContent = u.name;
    box.querySelector('.acc-phone').textContent = u.phone;
    box.querySelector('.acc-email').textContent = u.email;
  };
  const tab = name => {
    box.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    box.querySelectorAll('[data-form]').forEach(f => { f.hidden = f.dataset.form !== name; });
  };
  const api = body => fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) })
    .then(r => r.json().catch(() => ({})).then(j => ({ ...j, ok: r.ok, status: r.status })));

  fetch('/api/account', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : {}).then(j => show(j.user)).catch(() => show(null));
  if (location.hash === '#signup') tab('signup');
  if (/[?&]next=bag/.test(location.search)) {
    const n = document.createElement('p'); n.className = 'acc-need';
    n.dataset.es = 'Crea tu cuenta (o inicia sesión) para añadir piezas a tu bolsa.';
    n.textContent = es() ? n.dataset.es : 'Create your account (or sign in) to add pieces to your bag.';
    n.style.cssText = 'grid-column:1/-1;margin:0 0 18px;font-family:var(--serif);font-style:italic;font-size:19px;color:#7a5c24';
    box.prepend(n);
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) tab(b.dataset.tab);
    if (e.target.closest('.acc-out')) api({ action: 'signout' }).finally(() => { show(null); tab('signin'); });
  });
  box.querySelectorAll('[data-form]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const msg = f.querySelector('.ct-msg'), btn = f.querySelector('button[type=submit]');
    const data = Object.fromEntries(new FormData(f));
    const say = (k, err = true) => { msg.textContent = t(k); msg.classList.toggle('err', err); };
    const digits = String(data.phone || '').replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return say('phone');
    if (f.dataset.form === 'signup') {
      if (String(data.name || '').trim().split(/\s+/).length < 2) return say('name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.email || '').trim())) return say('email');
    }
    if (String(data.password || '').length < 6) return say('password');
    btn.disabled = true; say('wait', false);
    api({ action: f.dataset.form, ...data }).then(j => {
      if (j.ok && j.user) {
        msg.textContent = ''; f.reset(); show(j.user);
        // Venía de "Add to bag": agrega la pieza y regresa a donde estaba
        let item = null, next = '';
        try { item = JSON.parse(sessionStorage.getItem('at_pending') || 'null'); next = sessionStorage.getItem('at_next') || ''; sessionStorage.removeItem('at_pending'); sessionStorage.removeItem('at_next'); } catch (e2) {}
        if (item && window.AramBag) { AramBag.setUser(j.user); AramBag.add(item); if (next && next.charAt(0) === '/') location.href = next; }
        return;
      }
      say(j.status === 409 && j.error === 'email' ? 'emailtaken' : j.error);
    }).catch(() => say('net')).finally(() => { btn.disabled = false; });
  }));
})();
