/* Newsletter del footer: guarda el correo en la lista privada del admin (/api/subscribe) */
(() => {
  document.querySelectorAll('form.news').forEach(f => {
    f.removeAttribute('onsubmit');
    const input = f.querySelector('input[type=email]');
    const btn = f.querySelector('button');
    let msg = f.parentElement.querySelector('.news__msg');
    if (!msg) { msg = document.createElement('p'); msg.className = 'news__msg'; msg.setAttribute('role', 'status'); f.after(msg); }
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const es = document.documentElement.lang === 'es';
      const email = input.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = es ? 'Escribe un correo válido.' : 'Please enter a valid email.'; msg.className = 'news__msg err'; return; }
      btn.disabled = true;
      let ok = false;
      try {
        const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, source: 'footer', lang: es ? 'es' : 'en' }) });
        ok = r.ok;
      } catch (x) {}
      btn.disabled = false;
      if (ok) {
        input.value = '';
        f.classList.add('ok');
        msg.textContent = es ? 'Listo, ya estás en la lista ✓' : 'You’re on the list ✓';
        msg.className = 'news__msg ok';
        try { localStorage.setItem('at_circle_joined', '1'); localStorage.setItem('at_circle_email', email); } catch (x) {}   // el 10% se aplica solo al pagar en línea
      } else {
        msg.textContent = es ? 'No pudimos guardarlo. Intenta de nuevo.' : 'We couldn’t save it. Please try again.';
        msg.className = 'news__msg err';
      }
    });
  });
})();
