"""GET /api/subscribers → lista privada de correos (admin). POST {entries} → guardar (borrar correos). Requiere sesión."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base, core


class handler(Base):
    def do_GET(self):
        if not self.authed():
            return self.deny()
        try:
            data, _ = core.gh_private_read('subscribers.json')
            out = core.clean_subs(data)
            try:   # también las cuentas creadas en la página (nombre, correo, teléfono; nunca la contraseña)
                cust, _ = core.cust_read()
                out['accounts'] = [{'name': str(c.get('name', ''))[:80], 'email': str(c.get('email', '')).lower()[:254],
                                    'phone': str(c.get('phone', ''))[:20], 'date': str(c.get('date', ''))[:20]}
                                   for c in (cust or {}).get('entries', [])]
            except Exception:  # noqa: BLE001
                out['accounts'] = []
            return self.send_json(200, out)
        except LookupError as e:
            return self.send_json(503, {'error': str(e)})
        except Exception as e:  # noqa: BLE001
            return self.send_json(500, {'error': str(e)})

    def do_POST(self):
        if not self.authed():
            return self.deny()
        try:
            _, sha = core.gh_private_read('subscribers.json')
            core.gh_private_write('subscribers.json', core.clean_subs(self.body_json()), sha, 'Subscribers: edit')
            return self.send_json(200, {'ok': True})
        except LookupError as e:
            return self.send_json(503, {'error': str(e)})
        except Exception as e:  # noqa: BLE001
            return self.send_json(500, {'error': str(e)})
