"""GET /api/checkout → ¿está activo el pago en línea?   POST /api/checkout {ids:[…], lang} → {url} de Stripe Checkout.
POST /api/stripe_webhook (rewrite a /api/checkout?hook=1) → Stripe avisa que se pagó: las piezas pasan a "vendida".
Va todo en una sola función: el plan de Vercel permite máximo 12."""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base
import _stripe as st


def origin(h):
    host = (h.headers.get('X-Forwarded-Host') or h.headers.get('Host') or '').split(',')[0].strip()
    if not re.fullmatch(r'[A-Za-z0-9.-]+(:\d+)?', host):
        host = 'aram-taj-2.vercel.app'
    proto = 'http' if host.startswith(('localhost', '127.0.0.1')) else 'https'
    return f'{proto}://{host}'


class handler(Base):
    def do_GET(self):
        return self.send_json(200, {'enabled': st.enabled(), 'mode': st.mode(), 'currency': st.currency()})

    def do_POST(self):
        if 'hook=1' in self.path or 'stripe_webhook' in self.path or self.headers.get('Stripe-Signature'):
            return self.webhook()
        if not st.enabled():
            return self.send_json(503, {'error': 'Online payment is not set up yet'})
        body = self.body_json()
        ids = body.get('ids') if isinstance(body.get('ids'), list) else []
        ids = [i for i in ids if isinstance(i, str) and re.fullmatch(r'[\w-]{1,80}', i)][:30]
        if not ids:
            return self.send_json(400, {'error': 'Your bag is empty'})
        try:
            s, bad = st.create_session(ids, origin(self), 'es' if body.get('lang') == 'es' else 'en')
        except Exception as e:  # noqa: BLE001
            return self.send_json(502, {'error': str(e)})
        if bad:
            return self.send_json(409, {'error': 'Some pieces cannot be paid online', 'pieces': bad})
        return self.send_json(200, {'url': s['url']})

    def webhook(self):
        n = int(self.headers.get('Content-Length') or 0)
        payload = self.rfile.read(n)
        try:
            event = st.verify(payload, self.headers.get('Stripe-Signature'))
        except PermissionError as e:
            return self.send_json(400, {'error': str(e)})
        except ValueError:
            return self.send_json(400, {'error': 'Bad payload'})
        kind = event.get('type')
        obj = (event.get('data') or {}).get('object') or {}
        paid = kind == 'checkout.session.async_payment_succeeded' or (
            kind == 'checkout.session.completed' and obj.get('payment_status') in ('paid', 'no_payment_required'))
        if not paid:
            return self.send_json(200, {'ok': True, 'ignored': kind})
        ids = {i for i in ((obj.get('metadata') or {}).get('pieces') or '').split(',') if i}
        if not ids:
            return self.send_json(200, {'ok': True, 'pieces': []})
        try:
            sha = st.mark_sold(ids, obj.get('id', ''))
        except Exception as e:  # noqa: BLE001  — 500 hace que Stripe vuelva a intentar más tarde
            return self.send_json(500, {'error': str(e)})
        notified = st.notify_sale(obj, ids) if sha else False   # solo la primera vez (Stripe puede reenviar el evento)
        return self.send_json(200, {'ok': True, 'pieces': sorted(ids), 'commit': sha, 'notified': notified})
