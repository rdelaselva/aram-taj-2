"""POST /api/stripe_webhook — Stripe avisa que un pago se completó: las piezas pasan a "vendida" en el catálogo.
En Stripe: Developers → Webhooks → endpoint https://<sitio>/api/stripe_webhook con los eventos
checkout.session.completed y checkout.session.async_payment_succeeded."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base
import _stripe as st


class handler(Base):
    def do_POST(self):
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
        return self.send_json(200, {'ok': True, 'pieces': sorted(ids), 'commit': sha})
