"""Pago en línea con Stripe (solo biblioteca estándar).

Variables en Vercel:
  STRIPE_SECRET_KEY        llave secreta (sk_live_… o rk_live_… restringida; sk_test_… para probar). Sin ella el botón sigue en "Pronto".
  STRIPE_WEBHOOK_SECRET    whsec_… del endpoint /api/stripe_webhook (marca las piezas como vendidas al pagarse).
  STRIPE_CURRENCY          auto (por defecto): cobra en la moneda que la persona ve — inglés en USD, español en MXN
                           (al tipo de cambio del día y con el mismo redondeo a 10 pesos que el sitio).
                           usd-only / mxn-only: fuerza una sola moneda.

Envío: se lee de la Política de Envíos (shipping.html, texto en inglés) cada vez que se abre un pago, así que al
cambiarla en el admin el cobro cambia solo. Busca "MXN $150 per item", "at least two jewel…" y "MXN $3,100 or more";
si no los encuentra usa SHIP_* de abajo. Los objetos (categoría home) se cotizan por WhatsApp: no se pagan en línea.
La política solo cubre México, así que el pago en línea solo envía a México.

Los precios SIEMPRE salen del catálogo (nunca del navegador) y una pieza vendida o sin precio no se puede pagar.
"""
import hashlib
import hmac
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request

import _core as core

API = 'https://api.stripe.com/v1'


def key():
    return (os.environ.get('STRIPE_SECRET_KEY') or '').strip()


def enabled():
    return key().startswith(('sk_', 'rk_'))


def mode():
    k = key()
    return 'test' if '_test_' in k else ('live' if k else 'off')


def currency(lang=None):
    c = (os.environ.get('STRIPE_CURRENCY') or 'auto').strip().lower()
    if c in ('usd-only', 'mxn-only'):
        return c[:3]
    if lang is None:
        return 'auto'
    return 'mxn' if lang == 'es' else 'usd'


def _flat(obj, prefix=''):
    """{'a': {'b': [1]}} → [('a[b][0]', '1')] — el formato que pide Stripe."""
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            out += _flat(v, f'{prefix}[{k}]' if prefix else str(k))
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            out += _flat(v, f'{prefix}[{i}]')
    elif obj is not None:
        out.append((prefix, 'true' if obj is True else 'false' if obj is False else str(obj)))
    return out


def call(method, path, params=None, idem=None):
    data = urllib.parse.urlencode(_flat(params or {})).encode() if params is not None else None
    headers = {'Authorization': 'Bearer ' + key(), 'Stripe-Version': '2024-06-20'}
    if data is not None:
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    if idem:
        headers['Idempotency-Key'] = idem
    req = urllib.request.Request(API + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e)['error'].get('message', '')
        except Exception:  # noqa: BLE001
            msg = ''
        raise ValueError(f'Stripe {e.code}: {msg}'[:300])


# ---------- Catálogo ----------
def catalog_text(origin=None):
    """El catálogo más reciente: de GitHub (al instante tras una venta) o, si no se puede, del propio sitio."""
    try:
        return core.gh_read('catalog.js')
    except Exception:  # noqa: BLE001
        if not origin:
            raise
        req = urllib.request.Request(origin.rstrip('/') + '/catalog.js?fresh=' + str(int(time.time())),
                                     headers={'User-Agent': 'aramtaj-checkout'})
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.read().decode('utf-8')


def read_products(js):
    """Las piezas de catalog.js: una por línea, en JSON."""
    out = []
    for line in js.split('\n'):
        s = line.strip()
        if s.startswith('{"id"'):
            out.append(json.loads(s.rstrip(',')))
    return out


SHIP_MXN_PER_PIECE = 150      # MXN por pieza de joyería
SHIP_FREE_MIN_PIECES = 2       # envío gratis desde 2 piezas de joyería…
SHIP_FREE_MIN_MXN = 3100       # …que sumen al menos MXN $3,100
OBJECT_CATS = {'home'}         # objetos: envío cotizado por WhatsApp
SHIP_COUNTRIES = ['MX']


_NUM_WORDS = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6}


def parse_ship_rules(page):
    """Las cifras de envío escritas en la política (texto en inglés). Devuelve (por pieza, mín. piezas, mín. MXN)."""
    m = re.search(r'<article class="lg-text" lang="en"[^>]*>(.*?)</article>', page or '', re.S)
    text = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', m.group(1) if m else '')).replace('&amp;', '&')
    num = lambda s: int(s.replace(',', ''))
    per = re.search(r'MXN\s*\$\s*([\d,]+)\s*(?:per|for each|each)\s*(?:item|piece|jewel)', text, re.I)
    free = re.search(r'MXN\s*\$\s*([\d,]+)\s*or more', text, re.I)
    cnt = re.search(r'at least (\w+) (?:jewel|item|piece)', text, re.I)
    pieces = SHIP_FREE_MIN_PIECES
    if cnt:
        w = cnt.group(1).lower()
        pieces = int(w) if w.isdigit() else _NUM_WORDS.get(w, SHIP_FREE_MIN_PIECES)
    return (num(per.group(1)) if per else SHIP_MXN_PER_PIECE, pieces, num(free.group(1)) if free else SHIP_FREE_MIN_MXN)


def ship_rules(origin=None):
    try:
        return parse_ship_rules(core.gh_read('shipping.html'))
    except Exception:  # noqa: BLE001
        try:
            req = urllib.request.Request(origin.rstrip('/') + '/shipping.html', headers={'User-Agent': 'aramtaj-checkout'})
            with urllib.request.urlopen(req, timeout=10) as r:
                return parse_ship_rules(r.read().decode('utf-8'))
        except Exception:  # noqa: BLE001
            return SHIP_MXN_PER_PIECE, SHIP_FREE_MIN_PIECES, SHIP_FREE_MIN_MXN


def mxn_price(usd, rate):
    """Precio en pesos igual que lo muestra el sitio (fx.js): redondeado a 10 pesos."""
    return round(float(usd) * rate / 10) * 10


def shipping_mxn(prices_usd, rate, rules=None):
    """Envío en pesos para una lista de precios (USD) de joyería, según la política."""
    per, min_n, min_mxn = rules or (SHIP_MXN_PER_PIECE, SHIP_FREE_MIN_PIECES, SHIP_FREE_MIN_MXN)
    n = len(prices_usd)
    total = sum(mxn_price(u, rate) for u in prices_usd)
    if n >= min_n and total >= min_mxn:
        return 0
    return per * n


def pieces(ids, origin=None):
    """Valida la bolsa contra el catálogo. Devuelve (piezas pagables, problemas)."""
    items = {p.get('id'): p for p in read_products(catalog_text(origin))}
    ok, bad = [], []
    for pid in dict.fromkeys(i for i in ids if isinstance(i, str)):
        p = items.get(pid)
        if not p:
            bad.append({'id': pid, 'why': 'missing'})
        elif p.get('saleStatus') in ('sold', 'reserved'):
            bad.append({'id': pid, 'why': p['saleStatus']})
        elif not p.get('price'):
            bad.append({'id': pid, 'why': 'on_request'})
        elif p.get('cat') in OBJECT_CATS:
            bad.append({'id': pid, 'why': 'object'})
        else:
            ok.append(p)
    return ok, bad


# ---------- Crear el pago ----------
def create_session(ids, origin, lang='en', circle=''):
    ok, bad = pieces(ids, origin)
    if bad or not ok:
        return None, bad
    cur = currency(lang)
    from _fx import usd_mxn   # el tipo de cambio se usa para el precio en pesos y para el envío (que está en pesos)
    fx = usd_mxn()
    if not fx:
        raise ValueError('No exchange rate available right now')
    rate = fx['rate']
    es = lang == 'es'
    line_items = []
    for p in ok:
        usd = float(p['price'])
        amount = round(usd * 100) if cur == 'usd' else mxn_price(usd, rate) * 100   # mismo redondeo a 10 pesos que muestra el sitio (fx.js)
        name = (p.get('es') if es else p.get('en')) or p.get('en')
        img = p.get('img') or ''
        pd = {'name': name[:250], 'metadata': {'piece_id': p['id']}}
        if img:
            pd['images'] = [origin.rstrip('/') + '/' + urllib.parse.quote(img)]
        pd['description'] = ('Pieza vintage única · 1 de 1' if es else 'One-of-one vintage piece')
        line_items.append({'quantity': 1, 'price_data': {'currency': cur, 'unit_amount': amount, 'product_data': pd}})
    rules = ship_rules(origin)
    ship = shipping_mxn([p['price'] for p in ok], rate, rules)
    ship_amount = ship * 100 if cur == 'mxn' else round(ship / rate * 100)
    ship_name = (('Envío gratis · México' if es else 'Free standard shipping · Mexico') if not ship else
                 (f'Envío estándar · México ({len(ok)} × MXN ${rules[0]:,})' if es else f'Standard shipping · Mexico ({len(ok)} × MXN ${rules[0]:,})'))
    piece_ids = ','.join(p['id'] for p in ok)
    params = {
        'mode': 'payment',
        'line_items': line_items,
        'locale': 'es' if es else 'en',
        'success_url': f"{origin.rstrip('/')}/thanks.html?session_id={{CHECKOUT_SESSION_ID}}{'&l=es' if es else ''}",
        'cancel_url': f"{origin.rstrip('/')}/shop.html?bag=open{'&l=es' if es else ''}",
        'shipping_address_collection': {'allowed_countries': SHIP_COUNTRIES},
        'shipping_options': [{'shipping_rate_data': {'type': 'fixed_amount', 'display_name': ship_name[:100],
                                                     'fixed_amount': {'amount': ship_amount, 'currency': cur}}}],
        'phone_number_collection': {'enabled': True},
        'billing_address_collection': 'auto',
        'expires_at': int(time.time()) + 30 * 60,   # 30 min: una pieza única no se queda apartada en un pago abandonado
        'metadata': {'pieces': piece_ids[:480], 'site': 'aramtaj', **({'circle': '1'} if circle else {})},
        'payment_intent_data': {'metadata': {'pieces': piece_ids[:480]}, 'description': ('Aram Taj — ' + piece_ids)[:300]},
    }
    # Cliente con su idioma: Stripe manda el recibo y los datos de OXXO / transferencia en el idioma de la clienta
    # (preferred_locales). Las transferencias (SPEI) también necesitan un cliente.
    # Círculo: el 10% va con el correo de la clienta, fijo en el pago (así la próxima compra ya cuenta como no-primera).
    if circle:
        try:
            params['discounts'] = [{'coupon': circle_coupon()}]
        except Exception as e:  # noqa: BLE001  — si el cupón falla, el pago sigue (sin descuento) en vez de romperse
            print('circle: coupon failed:', e)
            circle = ''
            params['metadata'].pop('circle', None)
    try:
        params['customer'] = call('POST', '/customers', {'preferred_locales': ['es-419' if es else 'en'], **({'email': circle} if circle else {}),
                                                         'metadata': {'site': 'aramtaj', 'lang': 'es' if es else 'en'}})['id']
    except Exception as e:  # noqa: BLE001  — si falla, Checkout crea el cliente (recibo en el idioma por defecto)
        params['customer_creation'] = 'always'
        if circle:
            params['customer_email'] = circle
        print('stripe customer locale failed:', e)
    s = call('POST', '/checkout/sessions', params)
    return s, []


# ---------- Confirmación (webhook) ----------
# ---------- Círculo de Aram Taj: 10% automático en la primera compra ----------
# Aplica si el correo de la clienta (el de su cuenta, o el que dejó en la tarjeta del Círculo en ese navegador)
# está en la lista privada de suscriptoras Y ese correo nunca ha pagado en línea (se revisa en Stripe).
# Las compras por WhatsApp no pasan por aquí: ahí Aram aplica el código BIJOUX10 a mano.
CIRCLE_COUPON = 'CIRCLE10'
_EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')


def circle_coupon():
    """El cupón de 10% (una vez) existe en Stripe; si no, se crea solo."""
    try:
        call('GET', f'/coupons/{CIRCLE_COUPON}')
    except ValueError:
        call('POST', '/coupons', {'id': CIRCLE_COUPON, 'percent_off': 10, 'duration': 'once', 'name': 'Aram Taj Circle · 10%'},
             idem='coupon-' + CIRCLE_COUPON)
    return CIRCLE_COUPON


def paid_before(email):
    """¿Este correo ya pagó en línea alguna vez? Ante cualquier duda (error de Stripe) cuenta como sí: sin descuento."""
    try:
        q = urllib.parse.urlencode({'customer_details[email]': email, 'status': 'complete', 'limit': 100})
        r = call('GET', f'/checkout/sessions?{q}')
    except Exception as e:  # noqa: BLE001
        print('circle: stripe lookup failed:', e)
        return True
    return any(x.get('payment_status') in ('paid', 'no_payment_required') for x in r.get('data', []))


def circle_email(cookie, guest_email=''):
    """Correo con derecho al 10% en esta compra, o '' si no aplica."""
    return circle_check(cookie, guest_email)[0]


def circle_check(cookie, guest_email=''):
    """(correo con 10%, estado). Estado: 'ok' · 'used' (ya compró en línea) · 'not' (no está en la lista)
    · 'none' (no hay correo que revisar) · 'error' (no se pudo leer la lista)."""
    cands = []
    phone = core.user_from_cookie(cookie)
    if phone:
        try:
            c = core.cust_find(core.cust_read()[0], phone)
            if c and c.get('email'):
                cands.append(c['email'])
        except Exception as e:  # noqa: BLE001
            print('circle: account lookup failed:', e)
    g = str(guest_email or '').strip().lower()[:254]
    if _EMAIL_RE.match(g):
        cands.append(g)
    cands = list(dict.fromkeys(e.strip().lower() for e in cands))
    if not cands:
        return '', 'none'
    try:
        subs = {e.get('email') for e in core.gh_private_read('subscribers.json')[0].get('entries', [])}
    except Exception as e:  # noqa: BLE001
        print('circle: subscriber list unavailable:', e)
        return '', 'error'
    state = 'not'
    for em in cands:
        if em in subs:
            if not paid_before(em):
                return em, 'ok'
            state = 'used'
    return '', state


def verify(payload, header, tolerance=300):
    secret = (os.environ.get('STRIPE_WEBHOOK_SECRET') or '').strip()
    if not secret:
        raise PermissionError('STRIPE_WEBHOOK_SECRET is not set')
    parts = {}
    for kv in (header or '').split(','):
        k, _, v = kv.strip().partition('=')
        parts.setdefault(k, []).append(v)
    try:
        t = int(parts['t'][0])
    except (KeyError, ValueError, IndexError):
        raise PermissionError('Bad signature header')
    if abs(time.time() - t) > tolerance:
        raise PermissionError('Signature too old')
    want = hmac.new(secret.encode(), f'{t}.'.encode() + payload, hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(want, v) for v in parts.get('v1', [])):
        raise PermissionError('Bad signature')
    return json.loads(payload.decode('utf-8'))


def mark_sold(ids, note=''):
    """Marca las piezas como vendidas en el catálogo (un commit; Vercel vuelve a publicar solo).
    Solo cambia la línea de cada pieza vendida: el resto del archivo queda idéntico."""
    return mark_status(ids, 'sold', note)


def mark_status(ids, status, note='', only_from=None):
    """Cambia saleStatus (sold / reserved / available). only_from: solo si la pieza está en ese estado
    (p. ej. liberar solo las que estaban apartadas por un pago OXXO que no llegó)."""
    js = core.gh_read('catalog.js')
    lines = js.split('\n')
    changed = []
    for n, line in enumerate(lines):
        s = line.strip()
        if not s.startswith('{"id"'):
            continue
        comma = s.endswith(',')
        rec = json.loads(s.rstrip(','))
        cur = rec.get('saleStatus') or 'available'
        if rec.get('id') in ids and cur != status and (only_from is None or cur == only_from) and not (status == 'reserved' and cur == 'sold'):
            rec['saleStatus'] = status
            lines[n] = line[:len(line) - len(line.lstrip())] + json.dumps(rec, ensure_ascii=False) + (',' if comma else '')
            changed.append(rec['id'])
    if not changed:
        return None
    label = {'sold': 'Sold online (Stripe)', 'reserved': 'Reserved: payment pending (Stripe)', 'available': 'Released: pending payment expired (Stripe)'}[status]
    return core.gh_commit({'catalog.js': '\n'.join(lines)}, f"{label}: {', '.join(changed)}{(' — ' + note) if note else ''}")


# ---------- Aviso de venta por WhatsApp (CallMeBot) ----------
# Opcional. Variables en Vercel:
#   WHATSAPP_NOTIFY_PHONE   número de Aram con lada de país, solo dígitos (p. ej. 5218112345678)
#   CALLMEBOT_APIKEY        la clave que CallMeBot le manda a ese número al activarlo
# Solo manda qué piezas se vendieron y el monto: los datos de la clienta se ven en Stripe, no pasan por terceros.
def notify_sale(obj, ids, pending=False):
    phone = re.sub(r'\D', '', os.environ.get('WHATSAPP_NOTIFY_PHONE') or '')
    key = (os.environ.get('CALLMEBOT_APIKEY') or '').strip()
    if not phone or not key:
        return False
    try:
        names = {p.get('id'): p.get('en') or p.get('id') for p in read_products(core.gh_read('catalog.js'))}
    except Exception:  # noqa: BLE001
        names = {}
    cur = (obj.get('currency') or '').upper()
    total = (obj.get('amount_total') or 0) / 100
    amount = (f'${total:,.0f} MXN' if cur == 'MXN' else f'US$ {total:,.2f}') if total else ''
    head = 'Pedido con pago pendiente (OXXO / transferencia)' if pending else 'Nueva venta en aramtajvintage.com'
    lines = [head, ''] + [f'- {names.get(i, i)}' for i in sorted(ids)]
    if amount:
        lines += ['', f"Total {'por pagar' if pending else 'pagado'} (con envío): {amount}" + (' · con 10% del Círculo' if (obj.get('metadata') or {}).get('circle') else '')]
    lines += ['La pieza queda APARTADA hasta que llegue el pago; si no llega, vuelve a estar disponible sola.' if pending
              else 'La pieza ya aparece como SOLD OUT. Datos de envío en Stripe > Payments.']
    url = 'https://api.callmebot.com/whatsapp.php?' + urllib.parse.urlencode({'phone': phone, 'text': '\n'.join(lines), 'apikey': key})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'aramtaj-notify'}), timeout=12) as r:
            return 200 <= r.status < 300
    except Exception:  # noqa: BLE001  — un aviso fallido nunca debe romper la venta
        return False
