"""POST /api/login {code} → cookie de sesión firmada (12 h).
POST /api/logout (rewrite a /api/login?out=1) → borra la cookie. Juntas: el plan de Vercel permite máximo 12 funciones.

Cuentas de clientas (rewrite /api/account → /api/login?acct=1):
  GET  /api/account                                   → {user} si hay sesión, si no {user: null}
  POST /api/account {action:'signup', name, phone, email, password}
  POST /api/account {action:'signin', phone, password}
  POST /api/account {action:'signout'}
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time
from _http import Base, core


class handler(Base):
    def _acct(self):
        return 'acct=1' in self.path or self.path.startswith('/api/account')

    def _secure(self):
        return bool(os.environ.get('VERCEL'))

    def do_GET(self):
        if not self._acct():
            return self.send_json(405, {'error': 'method'})
        try:
            p = core.user_from_cookie(self.headers.get('Cookie'))
            c = core.cust_find(core.cust_read()[0], p) if p else None
        except Exception:  # noqa: BLE001
            return self.send_json(503, {'error': 'not-configured'})
        ready = bool(core.ledger_repo()) or not os.environ.get('VERCEL')
        self.send_json(200, {'user': core.cust_public(c) if c else None, 'ready': ready})

    def do_POST(self):
        if self._acct():
            return self.account()
        if 'out=1' in self.path or self.path.startswith('/api/logout'):
            return self.send_json(200, {'ok': True}, cookie=core.session_cookie('', clear=True))
        code = str(self.body_json().get('code', ''))
        if not core.check_code(code):
            time.sleep(0.8)  # frena intentos a ciegas
            return self.send_json(401, {'error': 'Incorrect code'})
        try:
            tok = core.new_session()
        except PermissionError as e:
            return self.send_json(503, {'error': str(e)})
        self.send_json(200, {'ok': True}, cookie=core.session_cookie(tok))

    def account(self):
        b = self.body_json()
        act = str(b.get('action', ''))
        if act == 'signout':
            return self.send_json(200, {'ok': True}, cookie=core.user_cookie('', clear=True, secure=self._secure()))
        if str(b.get('company', '')).strip():  # honeypot
            return self.send_json(200, {'ok': True})
        phone = core.norm_phone(b.get('phone'))
        pw = str(b.get('password', ''))
        if not phone:
            return self.send_json(400, {'error': 'phone'})
        try:
            if act == 'signup':
                name = ' '.join(str(b.get('name', '')).split())[:80]
                email = str(b.get('email', '')).strip().lower()
                if len(name) < 3 or ' ' not in name:
                    return self.send_json(400, {'error': 'name'})
                if len(email) > 254 or not core.EMAIL_RE.match(email):
                    return self.send_json(400, {'error': 'email'})
                if len(pw) < 6 or len(pw) > 200:
                    return self.send_json(400, {'error': 'password'})
                try:
                    c = core.cust_signup(name, phone, email, pw)
                except KeyError as e:
                    return self.send_json(409, {'error': str(e).strip("'")})
            elif act == 'signin':
                c = core.cust_check(phone, pw)
                if not c:
                    time.sleep(0.8)
                    return self.send_json(401, {'error': 'wrong'})
            else:
                return self.send_json(400, {'error': 'action'})
            tok = core.user_token(c['phone'])
        except PermissionError:
            return self.send_json(503, {'error': 'not-configured'})
        except LookupError:
            return self.send_json(503, {'error': 'not-configured'})
        self.send_json(200, {'ok': True, 'user': core.cust_public(c)}, cookie=core.user_cookie(tok, secure=self._secure()))
