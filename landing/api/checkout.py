"""GET /api/checkout → ¿está activo el pago en línea?   POST /api/checkout {ids:[…], lang} → {url} de Stripe Checkout."""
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
