"""Pago en línea con Stripe (solo biblioteca estándar).

Variables en Vercel:
  STRIPE_SECRET_KEY        llave secreta (sk_live_… o rk_live_… restringida; sk_test_… para probar). Sin ella el botón sigue en "Pronto".
  STRIPE_WEBHOOK_SECRET    whsec_… del endpoint /api/stripe_webhook (marca las piezas como vendidas al pagarse).
  STRIPE_CURRENCY          auto (por defecto): cobra en la moneda que la persona ve — inglés en USD, español en MXN
                           (al tipo de cambio del día y con el mismo redondeo a 10 pesos que el sitio).
                           usd-only / mxn-only: fuerza una sola moneda.
  STRIPE_SHIP_COUNTRIES    países de envío, p. ej. "MX,US" (por defecto).
  STRIPE_SHIPPING_RATES    opcional: ids shr_… de tarifas de envío creadas en Stripe, separados por coma.

Los precios SIEMPRE salen del catálogo (nunca del navegador) y una pieza vendida o sin precio no se puede pagar.
"""
import hashlib
import hmac
import json
import os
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
        else:
            ok.append(p)
    return ok, bad


# ---------- Crear el pago ----------
def create_session(ids, origin, lang='en'):
    ok, bad = pieces(ids, origin)
    if bad or not ok:
        return None, bad
    cur = currency(lang)
    rate = None
    if cur == 'mxn':
        from _fx import usd_mxn
        fx = usd_mxn()
        if not fx:
            raise ValueError('No exchange rate available right now')
        rate = fx['rate']
    es = lang == 'es'
    line_items = []
    for p in ok:
        usd = float(p['price'])
        amount = round(usd * 100) if cur == 'usd' else round(usd * rate / 10) * 10 * 100   # mismo redondeo a 10 pesos que muestra el sitio (fx.js)
        name = (p.get('es') if es else p.get('en')) or p.get('en')
        img = p.get('img') or ''
        pd = {'name': name[:250], 'metadata': {'piece_id': p['id']}}
        if img:
            pd['images'] = [origin.rstrip('/') + '/' + urllib.parse.quote(img)]
        pd['description'] = ('Pieza vintage única · 1 de 1' if es else 'One-of-one vintage piece')
        line_items.append({'quantity': 1, 'price_data': {'currency': cur, 'unit_amount': amount, 'product_data': pd}})
    countries = [c.strip().upper() for c in (os.environ.get('STRIPE_SHIP_COUNTRIES') or 'MX,US').split(',') if c.strip()]
    rates = [r.strip() for r in (os.environ.get('STRIPE_SHIPPING_RATES') or '').split(',') if r.strip()]
    piece_ids = ','.join(p['id'] for p in ok)
    params = {
        'mode': 'payment',
        'line_items': line_items,
        'locale': 'es' if es else 'en',
        'success_url': f"{origin.rstrip('/')}/thanks.html?session_id={{CHECKOUT_SESSION_ID}}{'&l=es' if es else ''}",
        'cancel_url': f"{origin.rstrip('/')}/shop.html?bag=open{'&l=es' if es else ''}",
        'shipping_address_collection': {'allowed_countries': countries},
        'phone_number_collection': {'enabled': True},
        'billing_address_collection': 'auto',
        'expires_at': int(time.time()) + 30 * 60,   # 30 min: una pieza única no se queda apartada en un pago abandonado
        'metadata': {'pieces': piece_ids[:480], 'site': 'aramtaj'},
        'payment_intent_data': {'metadata': {'pieces': piece_ids[:480]}, 'description': ('Aram Taj — ' + piece_ids)[:300]},
    }
    if rates:
        params['shipping_options'] = [{'shipping_rate': r} for r in rates[:5]]
    s = call('POST', '/checkout/sessions', params)
    return s, []


# ---------- Confirmación (webhook) ----------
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
    js = core.gh_read('catalog.js')
    lines = js.split('\n')
    changed = []
    for n, line in enumerate(lines):
        s = line.strip()
        if not s.startswith('{"id"'):
            continue
        comma = s.endswith(',')
        rec = json.loads(s.rstrip(','))
        if rec.get('id') in ids and rec.get('saleStatus') != 'sold':
            rec['saleStatus'] = 'sold'
            lines[n] = line[:len(line) - len(line.lstrip())] + json.dumps(rec, ensure_ascii=False) + (',' if comma else '')
            changed.append(rec['id'])
    if not changed:
        return None
    return core.gh_commit({'catalog.js': '\n'.join(lines)},
                          f"Sold online (Stripe): {', '.join(changed)}{(' — ' + note) if note else ''}")
