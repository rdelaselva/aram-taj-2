/* Páginas de políticas: idioma EN/ES de la interfaz (comparte la elección con el resto del sitio).
   El texto legal tiene versión EN y ES: se muestra el <article lang> del idioma elegido. */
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
  document.querySelectorAll('article.lg-text[lang]').forEach(a => { a.hidden = a.lang !== l; });
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
  try { localStorage.setItem('lang', l); } catch (e) {}
}
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lang_pick', b.dataset.l); } catch (e) {} applyLang(b.dataset.l); }));
let saved = 'es';
try { saved = localStorage.getItem('lang_pick') || 'es'; } catch (e) {}
applyLang(saved);
