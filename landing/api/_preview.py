"""/p/<id> (lo atiende api/version.py: el plan de Vercel permite 12 funciones) → la ficha de la pieza con su propia vista previa (foto, nombre y precio) para WhatsApp, Instagram, etc.

Los que arman la vista previa (WhatsApp, iMessage, Facebook) no ejecutan JavaScript: leen las etiquetas del <head>.
piece.html es una sola página para todas las piezas, así que aquí se sirve la misma página con esas etiquetas
ya llenas para la pieza pedida. En el navegador, la página se comporta igual que piece.html?id=<id>.
"""
import html
import json
import os
import re
import sys
import urllib.request
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def _get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'aramtaj-preview'})
    with urllib.request.urlopen(req, timeout=8) as r:
        return r.read().decode('utf-8')


def _piece(catalog, pid):
    # catalog.js: una pieza por renglón, en JSON
    for line in catalog.splitlines():
        if f'"id": "{pid}"' in line:
            try:
                return json.loads(line.strip().rstrip(','))
            except ValueError:
                return None
    return None


def _set_meta(page, attr, key, value):
    tag = f'<meta {attr}="{key}" content="{html.escape(value, quote=True)}">'
    pat = re.compile(rf'<meta {attr}="{re.escape(key)}" content="[^"]*">')
    return pat.sub(lambda m: tag, page, count=1) if pat.search(page) else page.replace('</head>', tag + '\n</head>', 1)


def _exists(url):
    try:
        req = urllib.request.Request(url, method='HEAD', headers={'User-Agent': 'aramtaj-preview'})
        with urllib.request.urlopen(req, timeout=3) as r:
            return 200 <= r.status < 300
    except Exception:  # noqa: BLE001
        return False


def _share_img(base, imgs):
    """Foto para la vista previa (WhatsApp, Instagram…): primero img/og/<foto principal> si existe; si no,
    la miniatura ligera de la primera foto que la tenga.
    Las fotos subidas desde el admin (img/uploads/) no tienen miniatura: entonces se usa la de otra foto de la pieza,
    y si ninguna tiene, la foto original."""
    imgs = [i for i in imgs if isinstance(i, str) and i]
    if imgs and imgs[0].startswith('img/'):   # versión para compartir de la foto principal (sin recorte, ~150 KB)
        o = 'img/og/' + imgs[0].split('/')[-1]
        if _exists(f'{base}/{o}'):
            return o
    for i in imgs[:4]:
        if i.startswith('img/'):
            t = 'img/thumbs/' + i.split('/')[-1]
            if _exists(f'{base}/{t}'):
                return t
    return imgs[0] if imgs else 'img/og-bracelets.jpg'


def render(base, pid, es=False):
    """→ (código, encabezados, cuerpo). 302 con Location si no hay pieza."""
    if not re.fullmatch(r'[\w-]{1,80}', pid):
        return 302, {'Location': base + '/shop.html'}, b''
    try:
        page = _get(base + '/piece.html')
        p = _piece(_get(base + '/catalog.js'), pid)
    except Exception:
        return 302, {'Location': f'{base}/piece.html?id={pid}'}, b''
    if not p:
        return 302, {'Location': base + '/shop.html'}, b''

    name = (p.get('es') if es else p.get('en')) or p.get('en') or 'Aram Taj'
    sig = (p.get('des') if es else p.get('den')) or ''
    price = p.get('price')
    bits = [b for b in [sig, f'US$ {price:,}' if isinstance(price, (int, float)) else ''] if b]
    tail = 'Pieza única, firmada y seleccionada a mano en Europa.' if es else 'One of one, signed and handpicked across Europe.'
    desc = ' · '.join(bits + [tail])
    img = p.get('img') or (p.get('images') or ['img/og.jpg'])[0]
    thumb = _share_img(base, [img] + [x for x in (p.get('images') or []) if x != img])
    title = f'{name} · Aram Taj'

    page = page.replace('<head>', '<head>\n<base href="/">', 1)
    # el tamaño de la portada general (1200×630) no aplica a la foto de la pieza: que la plataforma lo lea sola
    page = re.sub(r'<meta property="og:image:(?:width|height)"[^>]*>\n?', '', page)
    page = re.sub(r'<title>[^<]*</title>', lambda m: f'<title>{html.escape(title)}</title>', page, count=1)
    for attr, key, val in [('name', 'description', desc), ('property', 'og:type', 'product'),
                           ('property', 'og:title', title), ('property', 'og:description', desc),
                           ('property', 'og:url', f'{base}/p/{pid}'), ('property', 'og:image', f'{base}/{thumb}'),
                           ('property', 'og:image:alt', name), ('name', 'twitter:card', 'summary_large_image')]:
        page = _set_meta(page, attr, key, val)
    # el código de la ficha lee ?id=: dejar la dirección como piece.html?id=… antes de que corra
    fix = f'<script>if(!/[?&]id=/.test(location.search))history.replaceState(null,"","/piece.html?id={pid}"+location.hash)</script>'
    page = page.replace('<base href="/">', '<base href="/">\n' + fix, 1)
    return 200, {'Content-Type': 'text/html; charset=utf-8',
                 'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400'}, page.encode('utf-8')
