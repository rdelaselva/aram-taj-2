/* Página "How I curate": idioma EN/ES (comparte la elección con el resto del sitio) y apariciones suaves */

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
  document.title = (l === 'es' ? 'Cómo selecciono' : 'How I curate') + ' · Aram Taj';
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
  try { localStorage.setItem('lang', l); } catch (e) {}
}
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lang_pick', b.dataset.l); } catch (e) {} applyLang(b.dataset.l); }));
let saved = 'es';
try { saved = localStorage.getItem('lang_pick') || 'es'; } catch (e) {}
applyLang(saved);

const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.rv').forEach((el, i) => { el.style.setProperty('--d', `${(i % 4) * 90}ms`); io.observe(el); });

// video: se reproduce solo cuando está a la vista (cuando tenga src)
const vid = document.querySelector('.cu-video video');
if (vid) new IntersectionObserver(([e]) => {
  if (!vid.currentSrc && !vid.getAttribute('src')) return;
  e.isIntersecting ? vid.play().catch(() => {}) : vid.pause();
}, { threshold: .2 }).observe(vid);
