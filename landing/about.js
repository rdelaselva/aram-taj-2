/* Página "About me": idioma EN/ES (comparte la elección con el resto del sitio), apariciones suaves y el video solo cuando se ve */

function applyLang(l) {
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
  document.title = (l === 'es' ? 'Sobre mí' : 'About me') + ' · Aram Taj';
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
  try { localStorage.setItem('lang', l); } catch (e) {}
  dispatchEvent(new CustomEvent('aram:lang', { detail: l }));
}
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lang_pick', b.dataset.l); } catch (e) {} applyLang(b.dataset.l); }));
let saved = 'es';
try { saved = localStorage.getItem('lang_pick') || 'es'; } catch (e) {}
applyLang(saved);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.reveal, .wordmark').forEach(el => io.observe(el));

const vid = document.querySelector('.craft__tex video');
if (vid) new IntersectionObserver(([e]) => {
  e.isIntersecting && !reduce ? vid.play().catch(() => {}) : vid.pause();
}, { threshold: .15 }).observe(vid.parentElement);
