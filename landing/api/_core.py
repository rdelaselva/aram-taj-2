"""Lógica común del admin de Aram Taj (la usan el servidor local tools/admin.py y las funciones de Vercel en api/).
Trabaja sobre el TEXTO de index.html y catalog.js; no lee ni escribe archivos."""
import hashlib
import hmac
import html
import json
import os
import re
import time
import urllib.parse
import urllib.error
import urllib.request
from html.parser import HTMLParser

# ---------- Código de acceso ----------
# Solo se guarda el hash (PBKDF2-SHA256) del código, nunca el código en texto.
# Para cambiarlo: python3 -c "import hashlib,os;s=os.urandom(16).hex();print(s, hashlib.pbkdf2_hmac('sha256', b'NUEVO', bytes.fromhex(s), 200000).hex())"
CODE_SALT = 'b962e1fe983715eed42aebf9fb5c242f'
CODE_HASH = '6c8e1b416b85ce6835171f04651bcf58b05050b2f72e7f970cc0ec5b16413918'
SESSION_HOURS = 12


def check_code(code):
    h = hashlib.pbkdf2_hmac('sha256', code.encode('utf-8'), bytes.fromhex(CODE_SALT), 200000).hex()
    return hmac.compare_digest(h, CODE_HASH)


# Sesión sin estado: "expiración.firma" (HMAC con ADMIN_SECRET). Sirve igual en local y en Vercel.
def _secret():
    s = os.environ.get('ADMIN_SECRET')
    if not s:
        if os.environ.get('VERCEL'):
            # En línea, sin un secreto privado la sesión se podría falsificar: el admin queda cerrado.
            raise PermissionError('Admin is not set up yet: add ADMIN_SECRET in the Vercel project settings')
        s = CODE_HASH  # solo en local
    return s.encode('utf-8')


def new_session():
    exp = str(int(time.time() + SESSION_HOURS * 3600))
    sig = hmac.new(_secret(), exp.encode(), hashlib.sha256).hexdigest()
    return f'{exp}.{sig}'


def valid_session(tok):
    exp, _, sig = (tok or '').partition('.')
    if not exp.isdigit() or int(exp) < time.time():
        return False
    good = hmac.new(_secret(), exp.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, good)


def session_from_cookie(cookie):
    try:
        for part in (cookie or '').split(';'):
            k, _, v = part.strip().partition('=')
            if k == 'at_admin' and valid_session(v):
                return True
    except PermissionError:
        return False
    return False


def session_cookie(tok, clear=False, secure=True):
    sec = ' Secure;' if secure else ''
    if clear:
        return f'at_admin=; HttpOnly;{sec} SameSite=Strict; Path=/; Max-Age=0'
    return f'at_admin={tok}; HttpOnly;{sec} SameSite=Strict; Path=/; Max-Age={SESSION_HOURS * 3600}'


CATS = ['rings', 'necklaces', 'earrings', 'bracelets', 'brooches', 'sets', 'accessories', 'home']

# Etiquetas legibles para el panel: (sección, etiqueta)
LABELS = {
    'hero.eyebrow': ('Hero', 'Top label (under the menu)'),
    'hero.lede': ('Hero', 'Line under the wordmark'),
    'hero.meta': ('Hero', 'Bottom-right text'),
    'hero.caption.tag': ('Hero', 'Ring zoom · label'),
    'hero.caption.name': ('Hero', 'Ring zoom · name'),
    'hero.caption.type': ('Hero', 'Ring zoom · type'),
    'banner.eyebrow': ('Banner "Some pieces…"', 'Top line (two parts separated by " · ")'),
    'banner.text': ('Banner "Some pieces…"', 'Main statement'),
    'banner.fact1': ('Banner "Some pieces…"', 'Fact 1'),
    'banner.fact2': ('Banner "Some pieces…"', 'Fact 2'),
    'banner.fact3': ('Banner "Some pieces…"', 'Fact 3'),
    'banner.fact4': ('Banner "Some pieces…"', 'Fact 4'),
    'na.tag': ('Collection', 'Label'),
    'na.title': ('Collection', 'Title'),
    'na.intro': ('Collection', 'Intro text'),
    'na.marquee': ('Collection', 'Scrolling ribbon'),
    'about.tag': ('About me', 'Label'),
    'about.title': ('About me', 'Title'),
    'about.p1': ('About me', 'Paragraph 1'),
    'about.p2': ('About me', 'Paragraph 2'),
    'why.tag': ('Why Aram Taj', 'Label'),
    'why.title': ('Why Aram Taj', 'Title'),
}
for k in range(1, 5):
    LABELS[f'why.{k}.title'] = ('Why Aram Taj', f'Point {k} · title')
    LABELS[f'why.{k}.text'] = ('Why Aram Taj', f'Point {k} · text')
# Partes que siguen en el HTML pero ya no se ven en la página actual: el panel no las muestra
HIDDEN = {'hero.eyebrow', 'hero.meta', 'hero.caption.tag', 'hero.caption.name', 'hero.caption.type',
          'na.tag', 'na.intro', 'na.marquee', 'cats.title', 'cats.list', 'cats.cards'}
MOVE_LABELS = {
    'hero.wordmark': 'ARAM TAJ wordmark', 'hero.buttons': 'Hero buttons',
    'cats.title': 'Shop by category · title', 'cats.list': 'Shop by category · list', 'cats.cards': 'Shop by category · cards',
    'na.carousel': 'Collection carousel', 'about.photo': 'About me · photo', 'about.button': 'About me · button',
    'foot.photo': 'Footer photo',
    'sc.title': 'Shop by category · title', 'sc.orn': 'Shop by category · ornament', 'sc.cards': 'Shop by category · cards',
    'banner.facts': 'Banner · facts', 'ig.title': 'Instagram · title', 'ig.handle': 'Instagram · @handle', 'ig.grid': 'Instagram · photos',
}
IMG_LABELS = {f'cat.{c}': ('Objects' if c == 'home' else c.capitalize()) for c in CATS}

VOID = {'img', 'br', 'hr', 'input', 'meta', 'link', 'source'}


# ---------- Texto "simple" ↔ HTML ----------
# En el panel: *palabra* = itálica, salto de línea = <br>.
def html_to_simple(h):
    h = re.sub(r'<br\s*/?>', '\n', h)
    h = re.sub(r'<em>(.*?)</em>', lambda m: '*' + re.sub(r'<[^>]+>', '', m.group(1)) + '*', h, flags=re.S)
    h = re.sub(r'<[^>]+>', '', h)
    return html.unescape(h).strip()


def simple_to_html(t, heading=False):
    t = html.escape(t.strip(), quote=False)
    if heading:  # en títulos, las palabras con guion no se parten ("mass-made")
        t = re.sub(r'(?<![\w-])([^\W\d_]+(?:-[^\W\d_]+)+)(?![\w-])', r'<span class="nowrap">\1</span>', t)
    t = re.sub(r'\*(.+?)\*', r'<em>\1</em>', t)
    return t.replace('\r', '').replace('\n', '<br>')


def eyebrow_to_simple(h):
    parts = [html.unescape(re.sub(r'<[^>]+>', '', p)).strip() for p in re.findall(r'<span>(.*?)</span>', h, re.S)]
    return ' · '.join(parts) if parts else html_to_simple(h)


def simple_to_eyebrow(t):
    a, _, b = t.partition(' · ')
    out = f'<span>{html.escape(a.strip(), quote=False)}</span>'
    if b.strip():
        out += f'<i> · </i><span>{html.escape(b.strip(), quote=False)}</span>'
    return out


# ---------- Localizar elementos marcados ----------
class Finder(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=True)
        self.src = src
        self.lines = [0]
        for m in re.finditer('\n', src):
            self.lines.append(m.end())
        self.found = {}      # key -> dict
        self.imgs = {}       # key -> dict
        self.moves = {}      # bloques que se pueden mover (data-move): key -> dict
        self.open = []       # pila de (tag, key|None)

    def off(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        start = self.off()
        end = start + len(self.get_starttag_text())
        if 'data-edit-img' in a:
            self.imgs[a['data-edit-img']] = {'start': start, 'end': end, 'attrs': a}
        if 'data-move' in a:
            self.moves[a['data-move']] = {'start': start, 'end': end, 'attrs': a}
        key = a.get('data-edit')
        if tag in VOID:
            return
        if key:
            self.found[key] = {'tag': tag, 'start': start, 'inner': end, 'attrs': a, 'depth': len(self.open)}
        self.open.append((tag, key))

    def handle_startendtag(self, tag, attrs):
        a = dict(attrs)
        if 'data-edit-img' in a:
            start = self.off()
            self.imgs[a['data-edit-img']] = {'start': start, 'end': start + len(self.get_starttag_text()), 'attrs': a}

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        # cerrar hasta el tag correspondiente (tolerante con HTML imperfecto)
        for i in range(len(self.open) - 1, -1, -1):
            if self.open[i][0] == tag:
                t, key = self.open[i]
                del self.open[i:]
                if key and key in self.found and 'close' not in self.found[key]:
                    s = self.off()
                    self.found[key]['close'] = s
                    self.found[key]['after'] = s + len(f'</{tag}>')
                break


def find(src):
    f = Finder(src)
    f.feed(src)
    f.close()
    return f


def set_attr(tag_text, name, value):
    """Pone o reemplaza un atributo en el texto de una etiqueta de apertura."""
    esc = html.escape(value, quote=True)
    pat = re.compile(r'(\s' + re.escape(name) + r'=")([^"]*)(")')
    if pat.search(tag_text):
        return pat.sub(lambda m: m.group(1) + esc + m.group(3), tag_text, count=1)
    return re.sub(r'(\s*/?>)$', f' {name}="{esc}"\\1', tag_text, count=1)



# ---------- Posición y tamaño de textos (solo computadora) ----------
# Se guardan en el style del elemento como --ed-x / --ed-y (en unidades del diseño, --u) y --ed-s (escala).
# El CSS del sitio los aplica con translate/scale solo en computadora: no empujan nada alrededor y el celular los ignora.
ED_VARS = ('--ed-x', '--ed-y', '--ed-s', '--ed-i')


def pos_from_style(style):
    if not style:
        return None
    out = {}
    for k, name in (('x', '--ed-x'), ('y', '--ed-y'), ('s', '--ed-s')):
        m = re.search(re.escape(name) + r'\s*:\s*(-?[\d.]+)', style)
        if m:
            out[k] = float(m.group(1))
    if not out:
        return None
    return {'x': out.get('x', 0.0), 'y': out.get('y', 0.0), 's': out.get('s', 1.0), 'inline': bool(re.search(r'--ed-i\s*:\s*1', style))}


def clean_pos(pos):
    if not isinstance(pos, dict):
        return None
    def num(v, lo, hi, d):
        try:
            v = float(v)
        except (TypeError, ValueError):
            return d
        return max(lo, min(hi, round(v, 2))) if v == v else d
    x, y, sc = num(pos.get('x'), -600, 600, 0.0), num(pos.get('y'), -600, 600, 0.0), num(pos.get('s'), 0.4, 3, 1.0)
    if abs(x) < 0.05 and abs(y) < 0.05 and abs(sc - 1) < 0.005:
        return None
    return {'x': x, 'y': y, 's': sc, 'inline': bool(pos.get('inline'))}


def style_with_pos(style, pos):
    parts = [p.strip() for p in (style or '').split(';') if p.strip()]
    parts = [p for p in parts if p.split(':')[0].strip() not in ED_VARS]
    pos = clean_pos(pos)
    if pos:
        fmt = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
        parts += [f'--ed-x:{fmt(pos["x"])}', f'--ed-y:{fmt(pos["y"])}', f'--ed-s:{fmt(pos["s"])}']
        if pos['inline']:
            parts.append('--ed-i:1')
    return ';'.join(parts)

# ---------- Encuadre de fotos ("x y zoom": posición en % y acercamiento) ----------
FRAME_PROPS = ('object-position', 'transform-origin', 'scale')


def clean_frame(fr):
    """Normaliza '50 40 1.2' (o lista) → '50 40 1.2'; None si es el encuadre por defecto o inválido."""
    if not fr:
        return None
    try:
        parts = [float(x) for x in (fr.split() if isinstance(fr, str) else fr)][:3]
        x, y = (max(0.0, min(100.0, v)) for v in parts[:2])
        z = max(0.5, min(4.0, parts[2] if len(parts) > 2 else 1.0))
    except (ValueError, TypeError):
        return None
    fmt = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
    return f'{fmt(x)} {fmt(y)} {fmt(z)}'


def frame_css(fr):
    x, y, z = clean_frame(fr).split()
    css = f'object-position:{x}% {y}%;transform-origin:{x}% {y}%'
    return css + (f';scale:{z}' if z != '1' else '')


def style_with_frame(style, fr):
    """Quita el encuadre anterior de un style="" y pone el nuevo (los demás estilos se conservan)."""
    keep = [d.strip() for d in (style or '').split(';') if d.strip() and d.split(':')[0].strip() not in FRAME_PROPS]
    if clean_frame(fr):
        keep.append(frame_css(fr))
    return ';'.join(keep)


def frame_from_style(style):
    m = re.search(r'object-position:\s*([\d.]+)%\s+([\d.]+)%', style or '')
    if not m:
        return None
    z = re.search(r'(?:^|;)\s*scale:\s*([\d.]+)', style)
    return clean_frame([m.group(1), m.group(2), z.group(1) if z else 1])


# ---------- New Arrivals ----------
def read_na(src, js):
    items = []
    for m in re.finditer(r'<li class="nac-slide"[^>]*>(.*?)</li>', src, re.S):
        block = m.group(1)
        img = re.search(r'<img[^>]*?\bsrc="([^"]+)"', block).group(1)
        alt = re.search(r'\balt="([^"]*)"', block)
        alt_es = re.search(r'data-es-attr="alt:([^"]*)"', block)
        cat = re.search(r'href="shop\.html\?c=([a-z]+)"', block).group(1)
        sp = re.search(r'<span data-es="([^"]*)">(.*?)</span>', block, re.S)
        st = re.search(r'<img[^>]*?\bstyle="([^"]*)"', block)
        items.append({'frame': frame_from_style(st.group(1)) if st else None, 'img': img, 'cat': cat, 'en': html.unescape(sp.group(2)), 'es': html.unescape(sp.group(1)), 'den': '', 'des': '',
                      'alt': html.unescape(alt.group(1)) if alt else '', 'alt_es': html.unescape(alt_es.group(1)) if alt_es else ''})
    try:
        for line in re.findall(r'^\s*(\{"(?:id|cat)".*?\}),\s*$', js, re.M):
            p = json.loads(line)
            for it in items:
                if it['img'] == p.get('img'):
                    it['den'], it['des'] = p.get('den', ''), p.get('des', '')
    except ValueError:
        pass
    return items


def na_markup(items):
    n = len(items)
    slides = ''
    for i, it in enumerate(items):
        en = html.escape(it['en'].strip(), quote=False)
        es_attr = html.escape(it['es'].strip() or it['en'].strip(), quote=True)
        alt = html.escape((it.get('alt') or it['en']).strip(), quote=True)
        alt_es = html.escape((it.get('alt_es') or it['es'] or it['en']).strip(), quote=True)
        lazy = ' loading="lazy"'   # la sección está lejos de la portada: todas al acercarse
        if clean_frame(it.get('frame')):
            lazy += f' style="{frame_css(it["frame"])}"'
        slides += (f'      <li class="nac-slide" data-i="{i}">\n'
                   f'        <img src="{html.escape(it["img"], quote=True)}" alt="{alt}" data-es-attr="alt:{alt_es}"{lazy} decoding="async" draggable="false">\n'
                   f'        <a class="nac-label" href="shop.html?c={it["cat"]}" tabindex="-1"><span data-es="{es_attr}">{en}</span></a>\n'
                   f'      </li>\n')
    dots = ''.join(f'<button role="tab" aria-label="{i + 1} / {n}" data-i="{i}"><i></i></button>' for i in range(n))
    return slides, dots


def write_na(src, items):
    slides, dots = na_markup(items)
    src, k1 = re.subn(r'(<ul class="nac-track">\n).*?(      </ul>)', lambda m: m.group(1) + slides + m.group(2), src, count=1, flags=re.S)
    src, k2 = re.subn(r'(<div class="nac-dots"[^>]*>).*?(</div>)', lambda m: m.group(1) + dots + m.group(2), src, count=1, flags=re.S)
    if not (k1 and k2):
        raise ValueError('Could not find the Collection carousel in index.html')
    n = len(items)
    src = re.sub(r'(<span class="tag tag--plain" data-edit="na.count"[^>]*data-es=")[^"]*(">)[^<]*(</span>)',
                 lambda m: f'{m.group(1)}{n:02d} piezas{m.group(2)}{n:02d} {"piece" if n == 1 else "pieces"}{m.group(3)}', src, count=1)
    return src


def write_shop_na(js, items):
    # La tienda ya no tiene la lista aparte de New Arrivals (solo el catálogo real): el carrusel vive solo en la home
    if '  // New Arrivals' not in js or CAT_HEAD not in js:
        return js
    a = js.index('  // New Arrivals')
    b = js.index('  // Catálogo real de Aram')
    # Fotos del carrusel que ya son parte de una pieza del catálogo: no se duplican en la tienda
    used = set()
    for p in read_catalog(js):
        used.add(p.get('img'))
        used.update(p.get('images') or [])
        used.update(p.get('na_imgs') or [])  # foto del carrusel que es la misma pieza (otro archivo)
    prev = {}
    for line in js[a:b].splitlines():
        line = line.strip().rstrip(',')
        if line.startswith('{'):
            p = json.loads(line)
            prev[p.get('id')] = p
    lines = '  // New Arrivals (fotos editoriales; precio a consultar: price null). Se edita desde el admin.\n'
    for it in items:
        if it['img'] in used:
            continue
        base = re.sub(r'\W+', '-', it['img'].split('/')[-1].rsplit('.', 1)[0])
        nid = base if base.startswith('na-') else 'na-' + base
        rec = {'id': nid, 'cat': it['cat'], 'img': it['img'], 'en': it['en'].replace('*', ''), 'es': (it['es'] or it['en']).replace('*', ''),
               'den': it.get('den', ''), 'des': it.get('des', '') or it.get('den', ''), 'price': None}
        if clean_frame(it.get('frame')):
            rec['frames'] = {it['img']: clean_frame(it['frame'])}
        for k, v in prev.get(nid, {}).items():  # conserva fotos extra y datos de la ficha
            if k not in rec and k != 'frames':
                rec[k] = v
        lines += '  ' + json.dumps(rec, ensure_ascii=False) + ',\n'
    return js[:a] + lines + js[b:]


# ---------- Catálogo (las piezas de cada categoría, en catalog.js) ----------
CAT_HEAD = '  // Catálogo real de Aram'


def catalog_bounds(js):
    # La lista va dentro de "const PRODUCTS = [ … ];". Si su primera línea es un comentario
    # ("// Catálogo real de Aram…", "// Catálogo de Aram (76 piezas…)", etc.), se reemplaza junto con la lista.
    if CAT_HEAD in js:
        a = js.index(CAT_HEAD)
        start = js.index('\n', a) + 1
    else:
        a = js.index('\n', js.index('const PRODUCTS = [')) + 1
        start = js.index('\n', a) + 1 if js[a:].lstrip(' ').startswith('//') else a
    end = js.index('\n];', start) + 1
    return a, start, end


def read_catalog(js):
    _, start, end = catalog_bounds(js)
    items = []
    for line in js[start:end].splitlines():
        line = line.strip().rstrip(',')
        if line.startswith('{'):
            items.append(json.loads(line))  # todos los campos: los de la ficha (firma, medidas…) se conservan
    return items


def write_catalog(js, items):
    a, start, end = catalog_bounds(js)
    head = f'  // Catálogo real de Aram ({len(items)} piezas). Precios en USD; price null = "precio a consultar". Se edita desde el admin.\n'
    lines = ''
    used = set()
    for it in items:
        pid = (it.get('id') or '').strip() or 'ad-' + (re.sub(r'[^a-z0-9]+', '-', (it.get('en') or 'pieza').lower()).strip('-')[:40] or 'pieza')
        while pid in used:
            pid += '-2'
        used.add(pid)
        price = it.get('price')
        try:
            price = None if price in (None, '') else round(float(str(price).replace('$', '').replace(',', '').strip()), 2)
            if price is not None and price == int(price):
                price = int(price)
        except ValueError:
            raise ValueError(f'Invalid price for "{it.get("en")}": {it.get("price")}')
        cat = it.get('cat') if it.get('cat') in CATS else 'necklaces'
        rec = {'id': pid, 'cat': cat, 'img': it['img'], 'en': it['en'].strip(), 'es': (it.get('es') or it['en']).strip(),
               'den': (it.get('den') or '').strip(), 'des': (it.get('des') or it.get('den') or '').strip(), 'price': price}
        # conserva los datos de la ficha de la pieza (firma, década, medidas, fotos extra…)
        for k, v in it.items():
            if k not in rec and not k.startswith('_') and v not in (None, '', []):
                rec[k] = v
        if isinstance(rec.get('frames'), dict):   # encuadre solo de las fotos que sigue teniendo la pieza
            pics = set([rec['img']] + list(rec.get('images') or []))
            fr = {k: clean_frame(v) for k, v in rec['frames'].items() if k in pics and clean_frame(v)}
            if fr:
                rec['frames'] = fr
            else:
                del rec['frames']
        if rec.get('saleStatus') == 'available':   # disponible es lo normal: no se escribe (marcar y desmarcar no deja rastro)
            del rec['saleStatus']
        if isinstance(rec.get('images'), list) and rec['images']:
            rec['images'] = [rec['img']] + [x for x in rec['images'][1:] if x != rec['img']]
        lines += '  ' + json.dumps(rec, ensure_ascii=False) + ',\n'
    return js[:a] + head + lines + js[end:]


# ---------- Leer / escribir contenido ----------
def read_content(src, js):
    f = find(src)
    fields = []
    for key, (section, label) in LABELS.items():
        if key in HIDDEN:
            continue
        el = f.found.get(key)
        if not el or 'close' not in el:
            continue
        inner = src[el['inner']:el['close']]
        typ = el['attrs'].get('data-edit-type', 'text')
        es = el['attrs'].get('data-es')
        if typ == 'eyebrow2':
            en_v, es_v = eyebrow_to_simple(inner), eyebrow_to_simple(es or '')
        elif typ == 'marquee':
            sp = re.search(r'<span data-es="([^"]*)">(.*?)</span>', inner, re.S)
            en_v = html.unescape(sp.group(2)).strip().rstrip('·').strip()
            es_v = html.unescape(sp.group(1)).strip().rstrip('·').strip()
        else:
            en_v, es_v = html_to_simple(inner), html_to_simple(es) if es is not None else ''
        fields.append({'key': key, 'section': section, 'label': label, 'type': typ, 'en': en_v, 'es': es_v, 'pos': pos_from_style(el['attrs'].get('style'))})
    images = []
    for key, label in IMG_LABELS.items():
        im = f.imgs.get(key)
        if im:
            images.append({'key': key, 'label': label, 'src': im['attrs'].get('src', ''), 'frame': frame_from_style(im['attrs'].get('style'))})
    moves = [{'key': k, 'label': lbl, 'pos': pos_from_style(f.moves[k]['attrs'].get('style'))} for k, lbl in MOVE_LABELS.items() if k in f.moves and k not in HIDDEN]
    return {'fields': fields, 'images': images, 'moves': moves, 'na': read_na(src, js), 'catalog': read_catalog(js), 'cats': CATS}


def apply_content(src, js, data):
    """Aplica los cambios del panel al texto de index.html y catalog.js; devuelve (index, shop_js)."""
    f = find(src)
    edits = []  # (start, end, replacement)
    for fld in data.get('fields', []):
        key = fld['key']
        el = f.found.get(key)
        if not el or 'close' not in el or key not in LABELS:
            continue
        typ = el['attrs'].get('data-edit-type', 'text')
        en, es = fld.get('en', ''), fld.get('es', '')
        start_tag = src[el['start']:el['inner']]
        if typ == 'eyebrow2':
            inner = simple_to_eyebrow(en)
            start_tag = set_attr(start_tag, 'data-es', simple_to_eyebrow(es or en))
        elif typ == 'marquee':
            one_en = html.escape(en.strip(), quote=False) + ' · '
            one_es = html.escape((es or en).strip(), quote=True) + ' · '
            inner = ''.join(f'<span data-es="{one_es}">{one_en}</span>' for _ in range(4))
        else:
            inner = simple_to_html(en, heading=el['tag'] in ('h1', 'h2', 'h3'))
            if es.strip() or 'data-es' in el['attrs']:
                start_tag = set_attr(start_tag, 'data-es', simple_to_html(es or en))
        if 'pos' in fld:
            old_style = el['attrs'].get('style')
            if clean_pos(fld.get('pos')) != clean_pos(pos_from_style(old_style)):
                st = style_with_pos(old_style, fld.get('pos'))
                if st:
                    start_tag = set_attr(start_tag, 'style', st)
                elif old_style is not None:
                    start_tag = re.sub(r'\s+style="[^"]*"', '', start_tag, count=1)
        edits.append((el['start'], el['close'], start_tag + inner))
    for img in data.get('images', []):
        im = f.imgs.get(img['key'])
        if im and img.get('src'):
            tag = set_attr(src[im['start']:im['end']], 'src', img['src'])
            if 'frame' in img and clean_frame(img['frame']) != frame_from_style(im['attrs'].get('style')):
                tag = set_attr(tag, 'style', style_with_frame(im['attrs'].get('style'), img['frame']))
            edits.append((im['start'], im['end'], tag))
    for mv in data.get('moves', []) or []:
        m = f.moves.get(mv.get('key'))
        if not m or mv.get('key') not in MOVE_LABELS:
            continue
        old_style = m['attrs'].get('style')
        if clean_pos(mv.get('pos')) == clean_pos(pos_from_style(old_style)):
            continue
        tag = src[m['start']:m['end']]
        st = style_with_pos(old_style, mv.get('pos'))
        tag = set_attr(tag, 'style', st) if st else re.sub(r'\s+style="[^"]*"', '', tag, count=1)
        edits.append((m['start'], m['end'], tag))
    for s, e, rep in sorted(edits, key=lambda x: x[0], reverse=True):
        src = src[:s] + rep + src[e:]
    items = data.get('na')
    new_js = js
    if items is not None:
        clean = []
        for it in items:
            if not it.get('img') or not it.get('en', '').strip():
                continue
            if it.get('cat') not in CATS:
                it['cat'] = 'necklaces'
            clean.append(it)
        if not clean:
            raise ValueError('Collection needs at least one piece with a photo and a name')
        src = write_na(src, clean)
        new_js = js = write_shop_na(js, clean)
    cat_items = data.get('catalog')
    if cat_items is not None:
        clean = [it for it in cat_items if it.get('img') and (it.get('en') or '').strip()]
        missing = [it for it in cat_items if not (it.get('en') or '').strip()]
        if missing:
            raise ValueError('Some pieces in the catalogue have no name')
        new_js = write_catalog(js, clean)
    return src, new_js


# ---------- Traducción automática EN → ES ----------
# Servicio gratuito MyMemory (sin cuenta ni clave). Solo se envía el texto público del sitio.
_tcache = {}


def _translate_chunk(text):
    text = text.strip()
    if not text:
        return ''
    if text in _tcache:
        return _tcache[text]
    url = 'https://api.mymemory.translated.net/get?' + urllib.parse.urlencode({'q': text, 'langpair': 'en|es'})
    req = urllib.request.Request(url, headers={'User-Agent': 'aramtaj-admin/1.0'})
    with urllib.request.urlopen(req, timeout=12) as r:
        d = json.load(r)
    if int(d.get('responseStatus') or 0) != 200:
        raise ValueError(d.get('responseDetails') or 'Translation service error')
    out = html.unescape(d['responseData']['translatedText'] or '').strip()
    out = re.sub(r'«([^»\s]+)»', r'\1', out)          # «vintage» → vintage
    if text[:1].isupper() and out[:1].islower():
        out = out[:1].upper() + out[1:]
    _tcache[text] = out
    return out


def _match_case(src, out):
    if src[:1].isupper() and out[:1].islower():
        return out[:1].upper() + out[1:]
    if src[:1].islower() and out[:1].isupper():
        return out[:1].lower() + out[1:]
    return out


def _translate_line(line):
    m = re.match(r'^(\[\s*)(.*?)(\s*\])$', line.strip())
    if m:  # "[ Why Aram Taj ]": se traduce lo de adentro y se conservan los corchetes con sus espacios
        return m.group(1) + _translate_line(m.group(2)) + m.group(3)
    italics = re.findall(r'\*([^*]+)\*', line)
    plain_src = line.replace('*', '')
    if not italics:
        return _match_case(plain_src.strip(), _translate_long(plain_src.strip()))
    # la frase completa, con <em>, para que se traduzca con contexto
    tagged = re.sub(r'\*([^*]+)\*', r'<em>\1</em>', line.strip())
    out = _translate_long(tagged)
    out = re.sub(r'<em>\s*</em>', '', out)
    out_it = re.findall(r'<em>(.+?)</em>', out)
    if len(out_it) == len(italics):
        res = re.sub(r'<em>(.+?)</em>', lambda k: '*' + k.group(1).strip() + '*', out)
        res = re.sub(r'<[^>]+>', '', res)
        return _match_case(plain_src.strip(), res)
    # respaldo: traducción sin itálica y la itálica en la última palabra (estilo de los títulos)
    res = re.sub(r'<[^>]+>', '', _translate_long(plain_src.strip())).strip()
    if line.strip().endswith('*'):
        words = res.rsplit(' ', 1)
        res = (words[0] + ' *' + words[1] + '*') if len(words) == 2 else '*' + res + '*'
    return _match_case(plain_src.strip(), res)


def _translate_long(text):
    if len(text) <= 450:
        return _translate_chunk(text)
    sentences = re.split(r'(?<=[.!?])\s+', text)
    return ' '.join(_translate_chunk(s) for s in sentences if s.strip())


# Español de México y vocabulario del catálogo (el traductor automático tiende al español de España)
_MX = [(r'\bpendientes\b', 'aretes'), (r'\bpendiente\b', 'arete'), (r'\bdiamantes de imitación\b', 'cristales'),
       (r'\bdiamante de imitación\b', 'cristal'), (r'\bstrass\b', 'cristales')]


def _mx(text):
    for pat, rep in _MX:
        text = re.sub(pat, lambda m, rep=rep: rep[0].upper() + rep[1:] if m.group(0)[0].isupper() else rep, text, flags=re.I)
    return text


def translate(text):
    return '\n'.join(_mx(_translate_line(l)) if l.strip() else '' for l in text.replace('\r', '').split('\n'))



def upload_name(name, ext='jpg'):
    base = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(name or 'foto')[0].lower()).strip('-') or 'photo'
    return f'img/uploads/{base[:40]}-{time.strftime("%Y%m%d-%H%M%S")}.{ext}'


# ---------- GitHub (admin en línea) ----------
# El admin en Vercel lee y guarda index.html / catalog.js / fotos en la rama de GitHub; Vercel publica solo tras cada commit.
# Variables de entorno: GITHUB_TOKEN (permiso de escritura), GITHUB_REPO (dueño/repo), GITHUB_BRANCH, GITHUB_DIR (carpeta del sitio).
import base64


def _gh_cfg():
    return {
        'token': os.environ.get('GITHUB_TOKEN', ''),
        'repo': os.environ.get('GITHUB_REPO', 'jairmaldonador8/Aramtaj-Vintage'),
        'branch': os.environ.get('GITHUB_BRANCH', 'landing-estatica'),
        'dir': os.environ.get('GITHUB_DIR', 'landing').strip('/'),
    }


def _gh(method, path, body=None):
    c = _gh_cfg()
    c['token'] = c['token'].strip()
    # una llave de GitHub es una sola palabra (ghp_…, github_pat_…); si se pegó otra cosa, se avisa sin mostrarla
    if c['token'] and not re.fullmatch(r'[A-Za-z0-9_]+', c['token']):
        raise ValueError('GITHUB_TOKEN in Vercel is not a valid GitHub token (it has spaces or line breaks). Paste the token again, then Redeploy.')
    req = urllib.request.Request('https://api.github.com' + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Accept': 'application/vnd.github+json', 'User-Agent': 'aramtaj-admin',
                                          'X-GitHub-Api-Version': '2022-11-28',
                                          **({'Authorization': 'Bearer ' + c['token']} if c['token'] else {}),
                                          **({'Content-Type': 'application/json'} if body is not None else {})})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        msg = e.read().decode('utf-8', 'replace')[:300]
        if e.code == 401:
            raise ValueError('GITHUB_TOKEN in Vercel was rejected by GitHub (expired or wrong). Create a new token, paste it in Vercel and Redeploy.')
        raise ValueError(f'GitHub {e.code}: {msg}')


def gh_read(rel, ref=None):
    """Texto de un archivo del sitio en la rama (o en un commit, ref) — rel = ruta dentro de la carpeta del sitio."""
    c = _gh_cfg()
    p = f"{c['dir']}/{rel}" if c['dir'] else rel
    d = _gh('GET', f"/repos/{c['repo']}/contents/{urllib.parse.quote(p)}?ref={urllib.parse.quote(ref or c['branch'])}")
    if d.get('content') is None or d.get('encoding') == 'none':   # archivos grandes: se piden como blob
        d = _gh('GET', f"/repos/{c['repo']}/git/blobs/{d['sha']}")
    return base64.b64decode(d['content']).decode('utf-8')


# ---------- Historial (deshacer) ----------
# Cada guardado del admin es un commit "Admin: <qué cambió>". Volver atrás = tomar los textos, fotos, piezas y precios
# de antes de ese cambio y ponerlos sobre los archivos actuales (las mejoras de diseño del código no se pierden).
ADMIN_TAG = 'Saved from the admin panel'   # firma de los guardados del admin (el historial solo muestra estos)


def note_line(note):
    note = re.sub(r'\s+', ' ', str(note or '')).replace('✓', '').strip()
    return (note or 'Site content saved')[:120]


def restore_data(cur_src, cur_js, old_src, old_js):
    old = read_content(old_src, old_js)
    data = {'fields': old['fields'], 'images': old['images'], 'na': old['na'], 'catalog': old['catalog']}
    return apply_content(cur_src, cur_js, data)


def gh_history(limit=20):
    c = _gh_cfg()
    seen, items = set(), []
    for rel in ('catalog.js', 'index.html'):
        p = f"{c['dir']}/{rel}" if c['dir'] else rel
        for cm in _gh('GET', f"/repos/{c['repo']}/commits?sha={urllib.parse.quote(c['branch'])}&path={urllib.parse.quote(p)}&per_page=40"):
            msg = cm['commit']['message'].split('\n')[0]
            full = cm['commit']['message']
            if cm['sha'] in seen or not (ADMIN_TAG in full or msg == 'Admin: update site content'):
                continue
            seen.add(cm['sha'])
            items.append({'id': cm['sha'], 'date': cm['commit']['author']['date'], 'note': msg[6:].strip(),
                          'parent': (cm.get('parents') or [{}])[0].get('sha', '')})
    items.sort(key=lambda x: x['date'], reverse=True)
    return items[:limit]


def gh_restore_before(sha):
    c = _gh_cfg()
    cm = _gh('GET', f"/repos/{c['repo']}/commits/{urllib.parse.quote(sha)}")
    parent = cm['parents'][0]['sha']
    note = cm['commit']['message'].split('\n')[0][6:].strip()
    cur_src, cur_js = gh_read('index.html'), gh_read('catalog.js')
    new_src, new_js = restore_data(cur_src, cur_js, gh_read('index.html', parent), gh_read('catalog.js', parent))
    files = {}
    if new_src != cur_src:
        files['index.html'] = new_src
    if new_js != cur_js:
        files['catalog.js'] = new_js
    if not files:
        return None
    return gh_commit(files, f'Admin: Undo — back to before: {note_line(note)}\n\n{ADMIN_TAG}')


def gh_commit(files, message):
    """Un solo commit con varios archivos. files = {ruta_en_el_sitio: bytes|str}."""
    c = _gh_cfg()
    if not c['token']:
        raise ValueError('Saving online needs GITHUB_TOKEN in the Vercel project settings')
    repo, br = c['repo'], c['branch']
    ref = _gh('GET', f'/repos/{repo}/git/ref/heads/{urllib.parse.quote(br)}')
    head = ref['object']['sha']
    base_tree = _gh('GET', f'/repos/{repo}/git/commits/{head}')['tree']['sha']
    tree = []
    for rel, content in files.items():
        data = content.encode('utf-8') if isinstance(content, str) else content
        blob = _gh('POST', f'/repos/{repo}/git/blobs', {'content': base64.b64encode(data).decode(), 'encoding': 'base64'})
        path = f"{c['dir']}/{rel}" if c['dir'] else rel
        tree.append({'path': path, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']})
    new_tree = _gh('POST', f'/repos/{repo}/git/trees', {'base_tree': base_tree, 'tree': tree})
    commit = _gh('POST', f'/repos/{repo}/git/commits', {'message': message, 'tree': new_tree['sha'], 'parents': [head]})
    _gh('PATCH', f'/repos/{repo}/git/refs/heads/{urllib.parse.quote(br)}', {'sha': commit['sha']})
    return commit['sha']


# ---------- Cuentas de Aram (ventas, costos, delivery): PRIVADAS ----------
# Nunca van al repo del sitio (es público). Local: tools/admin/ledger.json (fuera de git).
# En línea: un repo PRIVADO aparte (LEDGER_REPO = "usuario/repo"), archivo ledger.json, con el mismo GITHUB_TOKEN.
def clean_ledger(data):
    out = []
    for e in (data or {}).get('entries', [])[:5000]:
        def num(v):
            try:
                return round(float(str(v).replace('$', '').replace(',', '').strip() or 0), 2)
            except ValueError:
                return 0.0
        out.append({'id': str(e.get('id', ''))[:40], 'pieceId': str(e.get('pieceId', ''))[:60], 'name': str(e.get('name', ''))[:160],
                    'img': str(e.get('img', ''))[:200], 'date': str(e.get('date', ''))[:10], 'price': num(e.get('price')),
                    'cost': num(e.get('cost')), 'delivery': num(e.get('delivery')), 'note': str(e.get('note', ''))[:300],
                    # moneda en que se capturó la venta y el tipo de cambio de ese día (sin "cur" = dólares, como antes)
                    'cur': 'mxn' if e.get('cur') == 'mxn' else 'usd', 'fx': max(0.0, min(num(e.get('fx')), 1000.0)),
                    # el costo y el envío pueden ir en otra moneda que el precio (p. ej. Aram compra en pesos)
                    **{k: e[k] for k in ('costCur', 'deliveryCur') if e.get(k) in ('usd', 'mxn')}})
    return {'entries': out}


def ledger_repo():
    return os.environ.get('LEDGER_REPO', '').strip()


def gh_ledger_read():
    repo = ledger_repo()
    if not repo:
        raise LookupError('Sales are not set up online yet: add LEDGER_REPO (a private GitHub repo) in Vercel')
    try:
        r = _gh('GET', f'/repos/{repo}/contents/ledger.json')
    except ValueError as e:
        if 'GitHub 404' in str(e):
            return {'entries': []}, None
        raise
    return json.loads(base64.b64decode(r['content']).decode('utf-8') or '{}'), r.get('sha')


def gh_ledger_write(data):
    repo = ledger_repo()
    if not repo:
        raise LookupError('Sales are not set up online yet: add LEDGER_REPO (a private GitHub repo) in Vercel')
    _, sha = gh_ledger_read()
    body = {'message': 'Sales: update', 'content': base64.b64encode(json.dumps(clean_ledger(data), ensure_ascii=False, indent=1).encode('utf-8')).decode()}
    if sha:
        body['sha'] = sha
    _gh('PUT', f'/repos/{repo}/contents/ledger.json', body)


# ---------- Lista de correos (tarjeta del 10%, newsletter, QR): PRIVADA ----------
# Local: tools/admin/subscribers.json (fuera de git). En línea: subscribers.json en el repo privado LEDGER_REPO.
EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')


def clean_subs(data):
    out, seen = [], set()
    for e in (data or {}).get('entries', [])[:20000]:
        em = str(e.get('email', '')).strip().lower()[:254]
        if not EMAIL_RE.match(em) or em in seen:
            continue
        seen.add(em)
        out.append({'email': em, 'date': str(e.get('date', ''))[:20], 'source': str(e.get('source', ''))[:30], 'lang': str(e.get('lang', ''))[:2]})
    out.sort(key=lambda x: x['date'], reverse=True)   # más nuevo primero
    return {'entries': out}


def add_sub(data, email, source='site', lang='en'):
    """Agrega un correo (sin duplicar). Devuelve (data, nuevo?)."""
    data = clean_subs(data)
    em = email.strip().lower()
    if any(x['email'] == em for x in data['entries']):
        return data, False
    data['entries'].insert(0, {'email': em, 'date': time.strftime('%Y-%m-%d %H:%M', time.gmtime()), 'source': source[:30], 'lang': lang[:2]})
    return data, True


def gh_private_read(name):
    repo = ledger_repo()
    if not repo:
        raise LookupError('The private list is not set up online yet: add LEDGER_REPO (a private GitHub repo) in Vercel')
    try:
        r = _gh('GET', f'/repos/{repo}/contents/{name}')
    except ValueError as e:
        if 'GitHub 404' in str(e):
            return {'entries': []}, None
        raise
    return json.loads(base64.b64decode(r['content']).decode('utf-8') or '{}'), r.get('sha')


def gh_private_write(name, data, sha, message):
    repo = ledger_repo()
    body = {'message': message, 'content': base64.b64encode(json.dumps(data, ensure_ascii=False, indent=1).encode('utf-8')).decode()}
    if sha:
        body['sha'] = sha
    _gh('PUT', f'/repos/{repo}/contents/{name}', body)


def gh_add_sub(email, source, lang):
    """Agrega en el repo privado; reintenta si dos personas se registran al mismo tiempo."""
    for _ in range(3):
        data, sha = gh_private_read('subscribers.json')
        data, new = add_sub(data, email, source, lang)
        if not new:
            return
        try:
            gh_private_write('subscribers.json', data, sha, 'Subscribers: new sign-up')
            return
        except ValueError as e:
            if 'GitHub 409' not in str(e):
                raise
    raise ValueError('Could not save, try again')


# ── Cuentas de clientas: nombre, teléfono, correo y contraseña (hash) en el repo privado, customers.json ──
PHONE_RE = re.compile(r'^\+?\d{8,15}$')
USER_DAYS = 30


def norm_phone(p):
    p = re.sub(r'[\s\-().]', '', str(p or ''))
    return p if PHONE_RE.match(p) else ''


def _pw_hash(pw, salt=None):
    salt = salt or os.urandom(16).hex()
    return salt, hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), bytes.fromhex(salt), 200000).hex()


def _cust_local():
    return os.path.join(os.environ.get('TMPDIR', '/tmp'), 'aramtaj-customers.json')


def cust_read():
    if not ledger_repo() and not os.environ.get('VERCEL'):  # solo en local, para probar
        try:
            return json.load(open(_cust_local())), None
        except (OSError, ValueError):
            return {'entries': []}, None
    return gh_private_read('customers.json')


def cust_write(data, sha, msg):
    if not ledger_repo() and not os.environ.get('VERCEL'):
        json.dump(data, open(_cust_local(), 'w'))
        return
    gh_private_write('customers.json', data, sha, msg)


def _same_phone(a, b):
    da, db = re.sub(r'\D', '', a), re.sub(r'\D', '', b)
    return da == db or (len(da) >= 10 and len(db) >= 10 and da[-10:] == db[-10:])


def cust_find(data, phone):
    return next((c for c in data.get('entries', []) if _same_phone(c['phone'], phone)), None)


def cust_public(c):
    return {'name': c['name'], 'phone': c['phone'], 'email': c['email'], 'since': c.get('date', '')}


def cust_signup(name, phone, email, pw):
    for _ in range(3):
        data, sha = cust_read()
        if cust_find(data, phone):
            raise KeyError('exists')
        if any(c['email'] == email for c in data.get('entries', [])):
            raise KeyError('email')
        salt, h = _pw_hash(pw)
        c = {'name': name, 'phone': phone, 'email': email, 'salt': salt, 'hash': h, 'date': time.strftime('%Y-%m-%d %H:%M', time.gmtime())}
        data.setdefault('entries', []).insert(0, c)
        try:
            cust_write(data, sha, 'Customers: new account')
            return c
        except ValueError as e:
            if 'GitHub 409' not in str(e):
                raise
    raise ValueError('Could not save, try again')


def cust_check(phone, pw):
    data, _ = cust_read()
    c = cust_find(data, phone)
    if not c:
        return None
    return c if hmac.compare_digest(_pw_hash(pw, c['salt'])[1], c['hash']) else None


def user_token(phone):
    exp = str(int(time.time() + USER_DAYS * 86400))
    p = re.sub(r'\D', '', phone)
    sig = hmac.new(_secret(), f'u|{p}|{exp}'.encode(), hashlib.sha256).hexdigest()
    return f'{p}.{exp}.{sig}'


def user_from_cookie(cookie):
    for part in (cookie or '').split(';'):
        k, _, v = part.strip().partition('=')
        if k != 'at_user':
            continue
        p, exp, sig = (v.split('.') + ['', '', ''])[:3]
        if not exp.isdigit() or int(exp) < time.time():
            return ''
        good = hmac.new(_secret(), f'u|{p}|{exp}'.encode(), hashlib.sha256).hexdigest()
        return p if hmac.compare_digest(sig, good) else ''
    return ''


def user_cookie(tok, clear=False, secure=True):
    sec = ' Secure;' if secure else ''
    if clear:
        return f'at_user=; HttpOnly;{sec} SameSite=Lax; Path=/; Max-Age=0'
    return f'at_user={tok}; HttpOnly;{sec} SameSite=Lax; Path=/; Max-Age={USER_DAYS * 86400}'


# ---------- Documentos legales (Términos, Privacidad, Devoluciones, Envíos) ----------
# Cada página tiene <article class="lg-text" lang="en"> y <article class="lg-text" lang="es" hidden>.
# El admin edita el HTML de ambos; aquí se limpia (solo títulos, párrafos, listas, negritas, itálicas y links)
# y la fecha "Last updated / Última actualización" se pone sola al guardar.
LEGAL_DOCS = {'terms': 'Terms & Conditions', 'privacy': 'Privacy Policy', 'returns': 'Returns & Refunds', 'shipping': 'Shipping & Delivery'}
_LEGAL_TAGS = {'p', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'em', 'strong', 'b', 'i', 'br'}
_LEGAL_BLOCK = {'p', 'h2', 'h3', 'ul', 'ol', 'li'}
_LEGAL_MAP = {'div': 'p', 'h1': 'h2', 'h4': 'h3', 'h5': 'h3', 'h6': 'h3'}
_MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
_MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']


class _LegalClean(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.stack, self.skip = [], [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'iframe', 'object', 'svg'):
            self.skip += 1
            return
        tag = _LEGAL_MAP.get(tag, tag)
        if self.skip or tag not in _LEGAL_TAGS:
            return
        if tag == 'br':
            self.out.append('<br>')
            return
        a = dict(attrs)
        extra = ''
        if tag == 'a':
            href = (a.get('href') or '').strip()
            if not re.match(r'^(https?://|mailto:|tel:|#|[\w./-]+\.html(#[\w-]*)?$)', href, re.I):
                href = ''
            if not href:
                self.stack.append(None)
                return
            extra = (' class="link"' if 'link' in (a.get('class') or '').split() else '') + f' href="{html.escape(href, quote=True)}"'
        elif tag == 'p' and 'lg-read' in (a.get('class') or '').split():
            extra = ' class="lg-read"'
        if tag in _LEGAL_BLOCK:
            self.out.append('\n')
        self.out.append(f'<{tag}{extra}>')
        self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'iframe', 'object', 'svg'):
            self.skip = max(0, self.skip - 1)
            return
        tag = _LEGAL_MAP.get(tag, tag)
        if self.skip or tag not in _LEGAL_TAGS or tag == 'br':
            return
        while self.stack:   # cierra hasta la etiqueta abierta correspondiente
            t = self.stack.pop()
            if t:
                self.out.append(f'</{t}>')
            if t == tag or (t is None and tag == 'a'):
                break

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data, quote=False))

    def result(self):
        while self.stack:
            t = self.stack.pop()
            if t:
                self.out.append(f'</{t}>')
        s = ''.join(self.out)
        s = re.sub(r'<(p|h2|h3|li)>(\s|<br>|&nbsp;|\xa0)*</\1>', '', s)          # bloques vacíos
        s = re.sub(r'(<br>\s*)+(</(p|h2|h3|li)>)', r'\2', s)                       # <br> sobrante al final
        lines = [l.strip() for l in s.split('\n') if l.strip()]
        return ''.join('\n      ' + l for l in lines) + '\n    '


def clean_legal(h):
    c = _LegalClean()
    c.feed(str(h or ''))
    c.close()
    return c.result()


def _legal_span(src, lang):
    m = re.search(r'<article class="lg-text" lang="%s"[^>]*>' % lang, src)
    if not m:
        raise ValueError(f'Legal page has no {lang.upper()} text block')
    end = src.index('</article>', m.end())
    return m.end(), end


def read_legal(src):
    out = {}
    for lang in ('en', 'es'):
        a, b = _legal_span(src, lang)
        out[lang] = src[a:b].strip()
    m = re.search(r'<p class="lg-updated"[^>]*>(.*?)</p>', src, re.S)
    out['updated'] = html.unescape(re.sub(r'<[^>]+>', '', m.group(1))).strip() if m else ''
    return out


def write_legal(src, doc, today=None):
    """Pone el texto EN/ES limpio. Si algo cambió, la fecha de actualización pasa a hoy."""
    new = src
    for lang in ('en', 'es'):
        if lang not in doc:
            continue
        body = clean_legal(doc[lang])
        if len(re.sub(r'<[^>]+>|\s', '', body)) < 20:
            raise ValueError(f'The {lang.upper()} text is empty — write something before saving')
        a, b = _legal_span(new, lang)
        new = new[:a] + body + new[b:]
    if new != src:
        t = today or time.gmtime(time.time() - 6 * 3600)   # hora de México
        en = f'Last updated: {t.tm_mday} {_MONTHS_EN[t.tm_mon - 1]} {t.tm_year}'
        es = f'Última actualización: {t.tm_mday} de {_MONTHS_ES[t.tm_mon - 1]} de {t.tm_year}'
        new = re.sub(r'<p class="lg-updated"[^>]*>.*?</p>',
                     f'<p class="lg-updated" data-es="{html.escape(es, quote=True)}">{html.escape(en)}</p>', new, count=1, flags=re.S)
    return new
