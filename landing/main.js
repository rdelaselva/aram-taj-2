const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* palabras para el texto de "Nosotros" */
function splitWords() {
  document.querySelectorAll('[data-words]').forEach(el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  });
}
splitWords();

const hero = document.querySelector('.hero');
const stage = document.querySelector('.hero__stage');
// Alto de pantalla estable (100svh): no cambia cuando la barra de Safari aparece o se esconde al hacer scroll
let VH = stage.clientHeight || innerHeight;
// Tamaño de la portada guardado (se mide solo al cambiar el tamaño de la pantalla, no en cada cuadro)
let SW = stage.clientWidth, SH = stage.clientHeight;
const clip = document.querySelector('.hero__clip');
const heroImg = document.querySelector('.hero__img');

const sparkle = document.querySelector('.sparkle');
const titleSpans = document.querySelectorAll('.hero__title span');
const caption = document.querySelector('.hero__caption');
const cta = document.querySelector('.hero__actions');
const hint = document.querySelector('.hero__hint');
const meta = document.querySelector('.hero__meta');
const line = document.querySelector('.hero__line');
const eyebrow = document.querySelector('.hero__eyebrow');
const lede = document.querySelector('.hero__lede');
const nav = document.querySelector('.nav');
const trioHead = document.querySelector('.trio__head');
const trio = document.querySelector('.trio');
const cats = [...document.querySelectorAll('.cat')];
const ringsPh = document.querySelector('.cat--rings .ph');
const catCaps = document.querySelectorAll('.cat__cap');
const deck = document.querySelector('.deck');
const toc = document.querySelector('.toc');
const ringsCard = document.querySelector('.cat--rings');
const ringImg = document.querySelector('.ring-img');
const heroVid = document.querySelector('.hero__vid');
const simpleHero = hero.classList.contains('simple');   // Aram Taj 2: video en la portada (en vez de la mano); al llegar a Rings se funde con la foto
// que el navegador tenga listas (decodificadas) las fotos que aparecen de golpe: sin tirón al llegar a las cartas
const predecode = () => document.querySelectorAll('.deck img').forEach(im => { if (im.decode) im.decode().catch(() => {}); });
if ('requestIdleCallback' in window) requestIdleCallback(predecode, { timeout: 2500 }); else setTimeout(predecode, 1500);
document.documentElement.classList.toggle('is-touch', matchMedia('(pointer: coarse)').matches);
// Las fotos de las cartas de categorías se decodifican apenas abre la página: al llegar a la pila ya están listas
addEventListener('load', () => document.querySelectorAll('.cat img').forEach(i => { if (i.decode) i.decode().catch(() => {}); }), { once: true });
let deckReset = () => {};
let deckUsed = false;
let dealPose = null;
let dealt = null, dealTimer = 0;
let wasLanded = null;   // la mano ya es la carta Rings (para cambiar fotos solo en ese momento)   // las cartas de detrás ya se repartieron   // pose de cada carta en el abanico (la define el bloque de las cartas)   // ya movieron las cartas: todas se muestran completas
const car = document.querySelector('.car');
const bar = document.querySelector('.car__bar');

/* cámara sobre la foto HD (2000×1328): de la mano completa al anillo de rubí */
const IW = 2000, IH = 1328;
const RUBY = { x: 873 / IW, y: 536 / IH };
let tall = false;
const coarse = matchMedia('(pointer: coarse)').matches;   // pantalla táctil (celular/tablet, también en horizontal)
function layoutMedia() {
  tall = matchMedia('(max-width:800px) and (max-aspect-ratio:13/10), (max-width:1100px) and (max-aspect-ratio:4/5)').matches;   // mismo corte que el CSS: diseño de celular (también tablet en vertical)
  craftVideoSrc();
  document.documentElement.classList.toggle('is-tall', tall);
  tick();
}
function camera(z) {
  const W = SW, H = SH;
  const cover = Math.max(W / IW, H / IH);
  let s0, s1, c0, fy0;
  if (tall) {
    // de las uñas a la muñeca, a todo el ancho; en pantallas bajas (iPhone SE, Safari con barras) la mano se achica
    // para quedar entre la cuenta regresiva y el título, sin encimarse
    const k = Math.min(1, Math.max(.9, (H / W - 1.3) / .45));   // .9 = la foto sigue cubriendo todo el ancho
    s0 = W / 1640 * k;
    c0 = { x: (98 + 1738) / 2 / IW, y: .5 };
    fy0 = .44;                           // mano centrada entre la cuenta regresiva y el título
    s1 = cover * 1.25;                   // zoom final: se acerca al anillo sin ampliar la foto de más
  } else {
    s0 = Math.min(W / IW, H / IH) * .76; // mano completa y algo más pequeña: deja el pie libre al logotipo
    c0 = { x: .5, y: .5 };
    fy0 = .095 + .5 * IH * s0 / H;       // computadora: la mano un poco más abajo (antes .045, pegada al menú)
    s1 = cover * 2.1;
  }
  const s = Math.exp(lerp(Math.log(s0), Math.log(s1), z));
  // Una sola toma continua: la cámara se acerca directo al rubí y el rubí se queda en su lugar de la pantalla.
  // (Antes el encuadre cambiaba de regla a medio camino y la mano subía, bajaba o iba y regresaba.)
  const w0 = IW * s0, h0 = IH * s0;
  // encuadre inicial: celular centrado en la mano; computadora apoyada a la derecha (el brazo sale por el borde)
  const l0 = w0 >= W ? clamp(W / 2 - c0.x * w0, W - w0, 0) : tall ? W / 2 - c0.x * w0 : W - w0 + W * .1;   // computadora: un poco a la derecha para que la mano no toque ARAM TAJ
  const rx0 = l0 + RUBY.x * w0, ry0 = H * fy0 - c0.y * h0 + RUBY.y * h0;
  const w = IW * s, h = IH * s;
  let left = rx0 - RUBY.x * w, top = ry0 - RUBY.y * h;
  if (tall) {   // celular: límites continuos (dentro mientras es chica, cubriendo cuando es grande), sin brincos
    left = Math.min(Math.max(left, Math.min(0, W - w)), Math.max(0, W - w));
    top = Math.min(Math.max(top, Math.min(0, H - h)), Math.max(0, H - h));
  }
  return { s, left, top, w, h };
}

// Progreso suavizado de la portada: la mano sigue al scroll con inercia (celular y computadora), sin brincos.
// Con la rueda del mouse cada giro saltaba ~100px de golpe; ahora la cámara llega ahí deslizándose.
// El suavizado se mide en tiempo (no en cuadros), así se siente igual a 60 o a 120 Hz.
let hp = null, hpT = 0, hpIdle = true;
// Rueda de mouse (saltos de ~100px) = más inercia; touchpad (ya viene suave) = casi pegado al dedo, si no se siente "flotado"
let wheelT = -1e9;
addEventListener('wheel', e => {
  const w = e.wheelDeltaY;
  if (e.deltaMode === 1 || (w && Math.abs(w) >= 120 && w % 120 === 0)) wheelT = performance.now();
}, { passive: true });
let ringKey = '', bgKey = '', heroBottom = Infinity;
function heroFrame() {
  // primero se mide todo (una sola vez por cuadro); después se mueve. Medir entre cambios obligaba al iPhone a recalcular la página varias veces por cuadro.
  const r = hero.getBoundingClientRect();
  const sr = stage.getBoundingClientRect(), rr = ringsPh.getBoundingClientRect();
  heroBottom = r.bottom;
  // portada simple (solo video, Aram Taj 2): sin animación ligada al scroll; las categorías están en su propia sección
  if (simpleHero) return;   // el menú se queda visible (cristal) — navfly.js
  let p = clamp(-r.top / (r.height - VH));
  if (!reduce) {
    const now = performance.now(), dt = hpIdle ? 16 : Math.min(48, now - hpT);
    hpT = now;
    if (hp === null || Math.abs(p - hp) > .25) hp = p;               // saltos grandes (enlaces a secciones): directo
    else hp += (p - hp) * (1 - Math.exp(-dt / (tall || coarse ? 28 : window.AramSmooth && AramSmooth.active ? 1 : now - wheelT < 700 ? 110 : 40)));   // celular y touchpad: sigue al dedo de cerca
    if (Math.abs(p - hp) > .0003) { hpIdle = false; if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
    else { hp = p; hpIdle = true; }
    p = hp;
  }
  // la animación termina antes del final (85% celular, 90% computadora) y las categorías se quedan quietas el último tramo
  p = clamp(p / (tall ? .85 : .9));
  // con video en la portada no hay acercamiento a la mano: el título se va y enseguida el video se vuelve la carta Rings
  if (heroVid) p = p < .1 ? p * 1.2 : .68 + (p - .1) / .9 * .32;
  line.style.setProperty('--p', range(p, 0, .5));
  nav.classList.toggle('hide', -r.top > 30);   // relativo a la sección: en el inicio mezcla hay un video antes

  // 1. zoom de la cámara hacia el anillo (0 → 0.5), con un leve desenfoque de movimiento
  const z = ease(range(p, 0, .5)) * .35 + range(p, 0, .5) * .65;
  const cam = camera(z);
  // 5a. al encogerse hacia la tarjeta "Rings", el rubí viaja con el recorte y queda centrado en ella
  const k0 = range(p, .76, .9), k = k0 * k0 * (3 - 2 * k0);   // arranca y termina suave (antes arrancaba de golpe)
  // encuadre final dentro de la carta Rings: el rubí centrado, con zoom de joyería
  const sc = Math.max(rr.width / IW, rr.height / IH) * (tall ? 1.35 : 1.8);   // celular: menos zoom = más nitidez
  const rk = `${Math.round(IW * sc)}|${Math.round(IH * sc)}|${Math.round(rr.width / 2 - RUBY.x * IW * sc)}|${Math.round(rr.height / 2 - RUBY.y * IH * sc)}`;
  if (rk !== ringKey) {   // solo si cambió (antes se reescribía en cada cuadro y obligaba a recalcular)
    ringKey = rk;
    const [w, h, l, t] = rk.split('|');
    Object.assign(ringImg.style, { width: w + 'px', height: h + 'px', left: l + 'px', top: t + 'px' });
  }
  if (k > 0) {
    const s2 = Math.exp(lerp(Math.log(cam.s), Math.log(sc), k));
    const px = lerp(cam.left + RUBY.x * cam.w, rr.left - sr.left + rr.width / 2, k);
    const py = lerp(cam.top + RUBY.y * cam.h, rr.top - sr.top + rr.height / 2, k);
    cam.s = s2; cam.w = IW * s2; cam.h = IH * s2;
    cam.left = px - RUBY.x * cam.w; cam.top = py - RUBY.y * cam.h;
  }
  // al terminar, la foto pasa a vivir dentro de la carta (y ya se puede arrastrar)
  const landed = k >= .999;
  if (landed !== wasLanded) {   // solo al cambiar; con opacidad (no visibility) las fotos ya están dibujadas y el cambio no da tirón
    wasLanded = landed;
    clip.style.opacity = landed ? '0' : '';
    clip.style.pointerEvents = landed ? 'none' : '';
    ringImg.style.opacity = landed ? '1' : '0';
  }
  if (heroVid) { const vo = (1 - k).toFixed(3); if (heroVid.style.opacity !== vo) heroVid.style.opacity = vo; if (heroVid.nextElementSibling) heroVid.nextElementSibling.style.opacity = vo; }
  if (!landed) deckReset();
  // la foto se mueve y se acerca como una capa (transform), sin recalcular su tamaño en cada cuadro
  heroImg.style.transform = `translate3d(${cam.left}px, ${cam.top}px, 0) scale(${cam.s})`;
  heroImg.style.filter = '';   // sin desenfoque de movimiento: se veía como foto fuera de foco
  const rx = cam.left + RUBY.x * cam.w, ry = cam.top + RUBY.y * cam.h;

  // 2. el título se desenfoca y se va
  titleSpans.forEach((s, i) => {
    const t = range(p, .005 + i * .025, .07 + i * .03);
    s.style.opacity = 1 - t;
    s.style.filter = tall || coarse ? '' : `blur(${t * 12}px)`;   // celular: solo se desvanece (el desenfoque pesa mucho en iPhone)
  });
  cta.style.opacity = meta.style.opacity = eyebrow.style.opacity = lede.style.opacity = 1 - range(p, .005, .05);
  const cnt = document.querySelector('.hero__count'); if (cnt) cnt.style.opacity = eyebrow.style.opacity;
  hint.style.opacity = 1 - range(p, .07, .12);

  // 4. ficha y destello
  const cap = range(p, .55, .6) - range(p, .7, .74);
  caption.style.opacity = cap;
  caption.style.filter = tall || coarse ? '' : `blur(${(1 - cap) * 6}px)`;   // celular: solo fundido, nítida
  const s = range(p, .58, .63) - range(p, .63, .69);
  sparkle.style.opacity = s;

  sparkle.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%) scale(${(.3 + s * .9) * cam.s * 1.6}) rotate(${p * 120}deg)`;

  // 5. se encoge hacia la columna central y aparecen los otros dos anillos
  // destino: el hueco de la tarjeta "Rings"
  const T = [(rr.top - sr.top) / sr.height * 100, (sr.bottom - rr.bottom) / sr.height * 100,
             (rr.left - sr.left) / sr.width * 100, (sr.right - rr.right) / sr.width * 100];
  clip.style.setProperty('--ct', `${k * T[0]}%`);
  clip.style.setProperty('--cb', `${k * T[1]}%`);
  clip.style.setProperty('--cl', `${k * T[2]}%`);
  clip.style.setProperty('--cr', `${k * T[3]}%`);
  clip.style.setProperty('--crad', `${k * 14}px`);   // esquinas redondeadas al convertirse en la carta "Rings"
  const g = range(p, .82, .94);
  const bg = g > 0 ? `color-mix(in srgb, #f2ecea ${Math.round((1 - g) * 50) * 2}%, #f6f3ef)` : '';
  if (bg !== bgKey) { bgKey = bg; stage.style.background = bg; hero.style.background = bg; }   // solo al cambiar: repintar todo el fondo en cada cuadro pesa   // iPhone: al esconderse la barra de Safari queda una franja bajo la portada; que sea del mismo color
  trioHead.style.opacity = g;
  trio.classList.toggle('on', g > .5);
  // al llegar la mano a Rings, toda la interfaz de categorías aparece junta con su propia animación (no hay que seguir bajando)
  car.style.opacity = bar.style.opacity = landed ? 1 : range(p, .88, .98);
  toc.style.opacity = landed ? 1 : range(p, .84, .95);
  // el papel de la tarjeta Rings aparece cuando la foto ya llegó (antes quedaba encima de la foto como un velo lechoso)
  if (hero.classList.contains('is-landed') !== landed) hero.classList.toggle('is-landed', landed);
  ringsCard.style.setProperty('--paper', landed ? 1 : .001);
  // entrada de las cartas de detrás: cortinilla de abajo arriba y la foto que se asienta
  // las cartas de detrás se reparten solas: en cuanto la mano llega a la carta Rings, se abren en abanico
  // con su propia animación (rápida y escalonada), sin depender de cuánto se siga bajando. Al subir, se juntan.
  const dealNow = !!(deckUsed || landed);   // atado al momento exacto en que la mano ya es la carta Rings (antes de eso, la carta Rings es transparente y se verían las de atrás)   // siempre sí/no (con null el primer cuadro no escondía las cartas)   // margen para que no parpadee justo en el límite
  if (dealNow !== dealt) {
    const first = dealt === null;   // primer cuadro (al cargar o recargar): sin animación, para que no se vean ni un instante
    dealt = dealNow;
    if (first) cats.slice(1).forEach(el => { el.style.transition = 'none'; });
    cats.slice(1).forEach((el, i) => {
      el.classList.remove('dealing');
      // al bajar: se reparten con su animación; al subir: desaparecen en el mismo cuadro en que la carta Rings vuelve a ser la mano
      el.style.transition = dealt ? '' : 'none';
      el.style.transitionDelay = dealt ? `${i * 40}ms` : '';
      el.style.opacity = dealt ? 1 : .001;   // casi 0: invisible pero ya pintada
      el.style.setProperty('--rv', '0%');
      if (!deckUsed && dealPose) el.style.transform = dealPose(dealt ? i + 1 : 0);
      const im = el.querySelector('.ph img');
      if (im) im.style.setProperty('--es', dealt ? 1 : 1.08);
    });
    if (first) { void document.body.offsetHeight; cats.slice(1).forEach(el => { el.style.transition = ''; }); }
    clearTimeout(dealTimer);
    dealTimer = setTimeout(() => cats.forEach(el => { el.style.transitionDelay = ''; }), 800);   // después, sin retraso (al deslizar responde al instante)
  }
  cats.forEach((el, i) => {
    const ci = landed ? 1 : .001;   // casi 0: ya pintada (la etiqueta lleva desenfoque de fondo, costoso la primera vez)   // las etiquetas solo existen en las cartas (sobre la mano no se ven)
    const cap = el.querySelector('.cat__cap');
    cap.style.opacity = ci;
    cap.style.setProperty('--cy', `${(1 - ci) * 18}px`);
  });
}

const about = document.querySelector('.about');
let words = [...document.querySelectorAll('.about__text .w')];
const floats = document.querySelectorAll('.float');
const items = document.querySelectorAll('.item');
const tex = document.querySelector('.craft__tex video');
const wsImg = document.querySelector('.workshop__img');

function aboutFrame() {
  const r = about.getBoundingClientRect();
  if (r.top > VH + 50) { for (const w of words) if (w.classList.contains('on')) w.classList.remove('on'); return; }   // aún abajo: frase desenfocada para la próxima vez
  if (r.bottom < -50) return;   // ya pasó: no se calcula nada
  const p = clamp((VH - r.top) / (r.height + VH));
  floats.forEach(f => {
    const sp = parseFloat(f.dataset.speed);
    f.style.transform = `translateY(${(p - .5) * sp * VH * (matchMedia('(max-width:800px) and (max-aspect-ratio:13/10), (max-width:1100px) and (max-aspect-ratio:4/5)').matches ? .35 : 1)}px) rotate(${(p - .5) * sp * 30}deg)`;
  });
  const shown = Math.round(range(p, .18, .48) * words.length);
  // las palabras se revelan al bajar y se vuelven a desenfocar al subir (solo se toca la que cambia)
  for (let i = 0; i < words.length; i++) { const on = i < shown; if (words[i].classList.contains('on') !== on) words[i].classList.toggle('on', on); }
}

function parallaxFrame() {
  // primero se mide todo, después se mueve (medir y mover alternado obliga al iPhone a recalcular la página varias veces por cuadro)
  const ir = [...items].map(it => it.getBoundingClientRect());
  const tr = tex ? tex.parentElement.getBoundingClientRect() : null;
  const wr = wsImg ? wsImg.getBoundingClientRect() : null;
  const near = b => b.bottom > -100 && b.top < VH + 100;
  items.forEach((it, i) => {
    if (!near(ir[i])) return;
    const d = (ir[i].top + ir[i].height / 2 - VH / 2) / VH;
    it.style.transform = `translateY(${d * parseFloat(it.dataset.speed) * -220}px)`;
  });
  // celular/táctil: sin profundidad ligada al scroll (en iPhone va un instante detrás del dedo); la página baja nativa y fluida
  if (!tex) {}
  else if (tall || coarse) { if (tex.style.transform) tex.style.transform = ''; }
  else if (near(tr)) tex.style.transform = `translateY(${-range(VH - tr.top, 0, VH + tr.height) * 7}%)`;
  if (wr && near(wr)) {
    const wp = range(VH - wr.top, 0, VH * .9);
    wsImg.style.setProperty('--wi', `${(1 - ease(wp)) * 10}%`);
    wsImg.firstElementChild.style.transform = `translateY(${-wp * 12}%)`;
  }
}


/* catálogo de cartas: se arrastran con la mano; lanzada lejos, la carta pasa al fondo */
(() => {
  const num = car.querySelector('.car__num b');
  const prev = car.querySelector('.car__prev'), next = car.querySelector('.car__next');
  const tocBtns = [...toc.querySelectorAll('button')];
  let order = cats.map((_, i) => i), shown = 0;
  const tallMQ = matchMedia('(max-width:800px) and (max-aspect-ratio:13/10), (max-width:1100px) and (max-aspect-ratio:4/5)');

  let numT;
  function setCount(i) {
    if (i === shown) return;
    const dir = (i - shown + cats.length) % cats.length <= cats.length / 2 ? 1 : -1;
    shown = i;
    clearTimeout(numT);
    // con el mouse sobre la lista los cambios son seguidos: el número cambia al instante (si no, se veía vacío a medio camino)
    if (deck.classList.contains('quick')) {
      num.style.transition = 'none';
      num.textContent = String(i + 1).padStart(2, '0');
      num.style.transform = 'translateY(0)';
      num.offsetHeight;
      num.style.transition = '';
      return;
    }
    num.style.transform = `translateY(${-110 * dir}%)`;
    numT = setTimeout(() => {
      num.textContent = String(i + 1).padStart(2, '0');
      num.style.transition = 'none';
      num.style.transform = `translateY(${110 * dir}%)`;
      num.offsetHeight;
      num.style.transition = '';
      num.style.transform = 'translateY(0)';
    }, 150);
  }
  // posición de cada carta según su profundidad en la pila: abanico suave hacia la derecha
  function pose(d) {
    const m = tallMQ.matches ? .55 : 1;
    return `translate3d(${d * 22 * m}px, ${d * 6 * m}px, 0) rotate(${d * 2.4}deg) scale(${1 - d * .045})`;
  }
  dealPose = pose;
  function layout() {
    deckUsed = order.some((v, i) => v !== i);
    if (deckUsed) cats.forEach(el => { el.style.opacity = 1; el.style.setProperty('--rv', '0%'); const im = el.querySelector('.ph img'); if (im) im.style.setProperty('--es', 1); });
    order.forEach((ci, d) => {
      const el = cats[ci];
      el.style.zIndex = 20 - d;
      el.style.transitionDelay = '';   // al deslizar las cartas, sin el retraso del reparto
      el.style.transform = deckUsed || dealt || !d ? pose(d) : pose(0);   // antes del reparto, las de detrás esperan juntas
      el.style.filter = d ? `brightness(${1 - d * .035})` : '';
      el.style.pointerEvents = d ? 'none' : '';
      el.setAttribute('tabindex', d ? '-1' : '0');
      const im = el.querySelector('.ph img:not(.ring-img)');
      if (im) im.style.setProperty('--px', '0px');
    });
    const top = order[0];
    tocBtns.forEach((b, i) => b.classList.toggle('on', i === top));
    setCount(top);
    bar.style.setProperty('--cp', (top + 1) / cats.length);
  }
  const rotateTo = i => { const at = order.indexOf(i); order = order.slice(at).concat(order.slice(0, at)); layout(); };

  // lanza la carta de arriba fuera y la manda al fondo
  function fling(dir = -1, vy = 0) {
    const el = cats[order[0]];
    const w = el.offsetWidth;
    el.classList.remove('held');
    el.classList.add('fly');
    el.style.transform = `translate3d(${dir * w * 1.25}px, ${vy * 120 - 30}px, 0) rotate(${dir * 16}deg)`;
    setTimeout(() => {
      el.classList.remove('fly');
      order.push(order.shift());
      layout();
    }, 230);
  }
  // trae la última carta de vuelta desde la izquierda
  function bringBack() {
    const ci = order[order.length - 1], el = cats[ci];
    el.style.transition = 'none';
    el.style.zIndex = 30;
    el.style.transform = `translate3d(${-el.offsetWidth * 1.25}px, -30px, 0) rotate(-16deg)`;
    el.offsetHeight;
    el.style.transition = '';
    order.unshift(order.pop());
    layout();
  }
  deckReset = () => { if (order[0] !== 0 || order.some((v, i) => v !== i)) { order = cats.map((_, i) => i); layout(); } };

  next.addEventListener('click', () => fling(-1));
  prev.addEventListener('click', bringBack);
  // Lista de categorías: con mouse, al pasar encima la carta se adelanta y un clic entra directo a la colección;
  // en pantalla táctil, el primer toque muestra la carta y el segundo entra
  const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
  let quickT;
  tocBtns.forEach((b, i) => {
    b.addEventListener('pointerenter', () => {
      if (!fineMQ.matches || order[0] === i) return;
      // al recorrer la lista con el mouse, las cartas cambian rápido (no con la calma del arrastre)
      deck.classList.add('quick'); clearTimeout(quickT); quickT = setTimeout(() => deck.classList.remove('quick'), 320);
      rotateTo(i);
    });
    b.addEventListener('click', () => {
      if (order[0] === i || fineMQ.matches) { location.href = cats[i].getAttribute('href'); return; }
      rotateTo(i);
    });
  });
  deck.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); fling(-1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); bringBack(); }
  });
  // Con ratón o dedo, los botones de la lista y las flechas no se quedan "seleccionados":
  // así las flechas del teclado no dibujan el rectángulo de foco (con Tab sí se sigue viendo)
  document.querySelectorAll('.toc button, .car__btn, .deck').forEach(b =>
    b.addEventListener('pointerup', () => setTimeout(() => b.blur(), 0)));
  // Flechas del teclado sin tener que enfocar las cartas: mientras las categorías están en pantalla
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (!trio.classList.contains('on') || document.documentElement.classList.contains('menu-open')) return;
    if (hero.getBoundingClientRect().bottom < innerHeight * .6) return; // la portada ya quedó atrás
    if (e.target.closest && e.target.closest('input, textarea, select, .deck')) return;
    e.preventDefault();
    if (e.key === 'ArrowRight') fling(-1); else bringBack();
  });

  // arrastre con ratón o dedo: la carta se inclina con el gesto y la foto se desplaza dentro
  let drag = null, moved = false;
  deck.addEventListener('pointerdown', e => {
    const el = e.target.closest('.cat');
    if (!el || el !== cats[order[0]]) return;
    drag = { el, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), v: 0, axis: null, id: e.pointerId };
    moved = false;
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    // un clic con un temblor de pocos px sigue siendo clic
    if (!drag.axis && Math.hypot(dx, dy) > 12) drag.axis = Math.abs(dx) > Math.abs(dy) * .8 ? 'x' : 'y';
    if (drag.axis !== 'x') return;
    moved = true;
    drag.el.classList.add('held');
    drag.el.style.transform = `translate3d(${dx}px, ${dy * .3}px, 0) rotate(${dx * .045}deg)`;
    const im = drag.im || (drag.im = drag.el.querySelector('.ph img:not(.ring-img)'));
    if (im) im.style.setProperty('--px', `${-dx * .06}px`);
    // las de detrás se acercan un poco, como si la pila respirara
    const t = Math.min(Math.abs(dx) / drag.el.offsetWidth, 1);
    order.slice(1).forEach((ci, d) => { cats[ci].style.transform = pose(d + 1 - t * .6); });
    const now = performance.now();
    drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt);
    drag.lx = e.clientX; drag.lt = now; drag.dx = dx; drag.dy = dy;
  });
  const end = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const { el, dx = 0, dy = 0, v } = drag;
    drag = null;
    if (Math.abs(dx) > el.offsetWidth * .28 || Math.abs(v) > .55) fling(Math.sign(dx || v), dy / 200);
    else { el.classList.remove('held'); layout(); }
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  deck.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
  deck.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('resize', layout);
  layout();
})();

let ticking = false;
function tick() {
  ticking = false;   // antes de dibujar: así la inercia de la portada puede pedir el siguiente cuadro (si no, se quedaba a medias al dejar de mover el dedo)
  heroFrame();
  // mientras la portada llena la pantalla, las secciones de abajo ni se miden (no se ven)
  if (!reduce && heroBottom < VH + 120) { aboutFrame(); parallaxFrame(); }
}
addEventListener('scroll', () => {
  if (window.AramSmooth && AramSmooth.active) return;   // con el scroll suave de computadora ya se dibujó en el mismo cuadro
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
}, { passive: true });
// scroll suave (computadora): la portada y las fotos con profundidad se mueven en el mismo cuadro que la página, sin desfase
addEventListener('aram:scroll', () => tick());
let lastW = innerWidth;
addEventListener('resize', () => {
  VH = stage.clientHeight || innerHeight; SW = stage.clientWidth; SH = stage.clientHeight;
  if (innerWidth !== lastW) { lastW = innerWidth; layoutMedia(); }   // la barra de Safari solo cambia el alto: no se rehace nada
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
});
layoutMedia();
tick();
if (reduce) words.forEach(w => w.classList.add('on'));

/* apariciones y contadores */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    const b = e.target.querySelector('[data-count]');
    if (b && !b.dataset.done) {
      b.dataset.done = 1;
      const to = +b.dataset.count, suf = b.dataset.suffix || '', t0 = performance.now();
      const step = now => {
        const t = ease(clamp((now - t0) / 1600));
        b.textContent = Math.round(to * t) + suf;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    io.unobserve(e.target);
  });
}, { threshold: .2 });
document.querySelectorAll('.reveal, .stat, .about, .facts, .wordmark').forEach(el => io.observe(el));

/* botón Agregar */
document.querySelectorAll('.add').forEach(b => b.addEventListener('click', () => {
  b.classList.toggle('done');
  b.firstChild.textContent = addLabel(b.classList.contains('done'));
  b.querySelector('i').innerHTML = b.classList.contains('done') ? '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6l3.1 3.1 6.5-7.2"/></svg>' : '+';
}));

/* idioma: inglés por defecto, español opcional (se recuerda la elección) */
function addLabel(done) {
  const es = document.documentElement.lang === 'es';
  return done ? (es ? 'Agregado ' : 'Added ') : (es ? 'Agregar ' : 'Add ');
}
function applyLang(l) {
  document.documentElement.lang = l;
  document.querySelectorAll('[data-es]').forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.hasAttribute('data-words') ? el.textContent.trim() : el.innerHTML;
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
  document.querySelectorAll('.add').forEach(b => { b.firstChild.textContent = addLabel(b.classList.contains('done')); });
  splitWords();
  words = [...document.querySelectorAll('.about__text .w')];
  if (reduce) words.forEach(w => w.classList.add('on')); else aboutFrame();
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
  try { localStorage.setItem('lang', l); } catch (e) {}
  dispatchEvent(new Event('aram:lang'));
}
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lang_pick', b.dataset.l); } catch (e) {} applyLang(b.dataset.l); }));
let savedLang = 'es';
try { savedLang = localStorage.getItem('lang_pick') || 'es'; } catch (e) {}
applyLang(savedLang);

/* video de "Made unhurried": vertical o horizontal según la forma del hueco; solo suena (en silencio) cuando se ve */
function craftVideoSrc() {
  if (!tex) return;
  const box = tex.parentElement;
  const src = tex.dataset.base || (box.clientWidth / Math.max(1, box.clientHeight) > 1.1 ? 'video/portada-h' : 'video/portada-v');
  if (tex.dataset.src === src) return;
  tex.dataset.src = src;
  tex.poster = src + '.jpg';
  tex.src = src + '.mp4';
  if (tex.dataset.visible === '1') tex.play().catch(() => {});
}
craftVideoSrc();
if (tex) new IntersectionObserver(([e]) => {
  tex.dataset.visible = e.isIntersecting ? '1' : '';
  if (e.isIntersecting && !reduce) tex.play().catch(() => {}); else tex.pause();
}, { threshold: .15 }).observe(tex.parentElement);


// La colección se precarga en cuanto la portada está lista: al tocar una categoría la página abre al instante.
// Chrome: la prepara completa al pasar el mouse o tocar (speculation rules). Safari: baja sus archivos con anticipación.
(() => {
  if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    const s = document.createElement('script');
    s.type = 'speculationrules';
    s.textContent = JSON.stringify({ prerender: [{ where: { href_matches: '/shop.html*' }, eagerness: 'moderate' }] });
    document.head.appendChild(s);
  }
  const go = () => fetch('shop.html').then(r => r.ok ? r.text() : '').then(html => {
    const urls = ['shop.html', ...[...html.matchAll(/<(?:script[^>]+src|link[^>]+rel="stylesheet"[^>]+href)="([^"]+)"/g)].map(m => m[1])];
    urls.filter(u => !/^https?:/.test(u)).forEach(u => {
      const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l);
    });
  }).catch(() => {});
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1200));
  addEventListener('load', () => idle(go, { timeout: 4000 }), { once: true });
})();
