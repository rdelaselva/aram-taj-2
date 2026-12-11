"""Admin local de la landing de Aram Taj (la misma lógica que el admin en línea de Vercel, api/).

Uso (desde la carpeta landing/):
    python3 tools/admin.py          # abre http://localhost:5181/admin

En local guarda directo en los archivos (index.html, catalog.js, img/uploads/) y antes copia
index.html y catalog.js en tools/admin/.backup/<fecha>/. En Vercel, el mismo panel guarda en GitHub.
Solo escucha en 127.0.0.1.
"""
import base64
import http.server
import json
import os
import shutil
import sys
import time
import urllib.parse

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'api'))
import _core as core  # noqa: E402

INDEX = os.path.join(ROOT, 'index.html')
SHOPJS = os.path.join(ROOT, 'catalog.js')
PAGES = os.path.join(ROOT, 'api', '_admin')
BACKUPS = os.path.join(ROOT, 'tools', 'admin', '.backup')
LEDGER = os.path.join(ROOT, 'tools', 'admin', 'ledger.json')  # cuentas privadas: fuera de git
SUBS = os.path.join(ROOT, 'tools', 'admin', 'subscribers.json')  # correos (privados): fuera de git
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5181
_fails = {'n': 0, 'until': 0.0}


def read(p):
    return open(p, encoding='utf-8').read()


def backup(note=''):
    """Copia de index.html y catalog.js ANTES de un guardado, con la nota de qué cambió (para deshacer)."""
    d = os.path.join(BACKUPS, time.strftime('%Y%m%d-%H%M%S') + f'-{int(time.time() * 1000) % 1000:03d}')
    os.makedirs(d, exist_ok=True)
    for p in (INDEX, SHOPJS):
        shutil.copy2(p, d)
    open(os.path.join(d, 'note.txt'), 'w', encoding='utf-8').write(core.note_line(note))
    return d


def local_history(limit=20):
    if not os.path.isdir(BACKUPS):
        return []
    items = []
    for name in sorted(os.listdir(BACKUPS), reverse=True)[:limit]:
        d = os.path.join(BACKUPS, name)
        nf = os.path.join(d, 'note.txt')
        note = read(nf).strip() if os.path.exists(nf) else 'Site content saved'
        t = time.strptime(name[:15], '%Y%m%d-%H%M%S')
        items.append({'id': name, 'date': time.strftime('%Y-%m-%dT%H:%M:%S', t), 'note': note, 'local': True})
    return items


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def send_json(self, code, obj, cookie=None):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        if cookie:
            self.send_header('Set-Cookie', cookie)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authed(self):
        return core.session_from_cookie(self.headers.get('Cookie'))

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path.startswith(('/tools/', '/api/_')):
            return self.send_error(404)
        if path in ('/admin', '/admin/'):
            body = open(os.path.join(PAGES, 'index.html' if self.authed() else 'login.html'), 'rb').read()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        if path == '/api/subscribers':
            if not self.authed():
                return self.send_json(401, {'error': 'Access code required'})
            data = json.load(open(SUBS, encoding='utf-8')) if os.path.exists(SUBS) else {'entries': []}
            return self.send_json(200, core.clean_subs(data))
        if path == '/api/ledger':
            if not self.authed():
                return self.send_json(401, {'error': 'Access code required'})
            data = json.load(open(LEDGER, encoding='utf-8')) if os.path.exists(LEDGER) else {'entries': []}
            return self.send_json(200, core.clean_ledger(data))
        if path == '/api/history':
            if not self.authed():
                return self.send_json(401, {'error': 'Access code required'})
            return self.send_json(200, {'items': local_history(), 'online': False})
        if path == '/api/content' and 'legal=1' in self.path:
            if not self.authed():
                return self.send_json(401, {'error': 'Access code required'})
            docs = {k: dict(core.read_legal(read(os.path.join(ROOT, k + '.html'))), label=v) for k, v in core.LEGAL_DOCS.items()}
            return self.send_json(200, {'docs': docs})
        if path == '/api/content':
            if not self.authed():
                return self.send_json(401, {'error': 'Access code required'})
            try:
                data = core.read_content(read(INDEX), read(SHOPJS))
                data['mode'] = 'local'
                return self.send_json(200, data)
            except Exception as e:  # noqa: BLE001
                return self.send_json(500, {'error': str(e)})
        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        n = int(self.headers.get('Content-Length') or 0)
        try:
            body = json.loads(self.rfile.read(n).decode('utf-8') or '{}')
        except ValueError:
            body = {}
        if path == '/api/login':
            now = time.time()
            if now < _fails['until']:
                return self.send_json(429, {'error': 'Too many attempts. Try again in a minute.'})
            if not core.check_code(str(body.get('code', ''))):
                _fails['n'] += 1
                if _fails['n'] >= 5:
                    _fails['n'], _fails['until'] = 0, now + 60
                time.sleep(0.6)
                return self.send_json(401, {'error': 'Incorrect code'})
            _fails['n'] = 0
            return self.send_json(200, {'ok': True}, cookie=core.session_cookie(core.new_session(), secure=False))
        if path == '/api/subscribe':   # público: la tarjeta del 10% y el newsletter
            if str(body.get('company', '')).strip():
                return self.send_json(200, {'ok': True})
            email = str(body.get('email', '')).strip().lower()
            if len(email) > 254 or not core.EMAIL_RE.match(email):
                return self.send_json(400, {'error': 'invalid'})
            data = json.load(open(SUBS, encoding='utf-8')) if os.path.exists(SUBS) else {'entries': []}
            data, _ = core.add_sub(data, email, str(body.get('source', 'site')), str(body.get('lang', 'en')))
            os.makedirs(os.path.dirname(SUBS), exist_ok=True)
            json.dump(data, open(SUBS, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            return self.send_json(200, {'ok': True})
        if path == '/api/logout':
            return self.send_json(200, {'ok': True}, cookie=core.session_cookie('', clear=True, secure=False))
        if not self.authed():
            return self.send_json(401, {'error': 'Access code required'})
        try:
            if path == '/api/content' and 'legal=1' in self.path:
                out = {}
                for k, doc in (body.get('docs') or {}).items():
                    if k in core.LEGAL_DOCS and isinstance(doc, dict):
                        f = os.path.join(ROOT, k + '.html')
                        new = core.write_legal(read(f), {l: doc[l] for l in ('en', 'es') if isinstance(doc.get(l), str)})
                        open(f, 'w', encoding='utf-8').write(new)
                        out[k] = core.read_legal(new)
                return self.send_json(200, {'ok': True, 'docs': out})
            if path == '/api/content':
                src, js = core.apply_content(read(INDEX), read(SHOPJS), body)
                where = backup(body.get('_note'))
                open(INDEX, 'w', encoding='utf-8').write(src)
                open(SHOPJS, 'w', encoding='utf-8').write(js)
                return self.send_json(200, {'ok': True, 'backup': os.path.relpath(where, ROOT)})
            if path == '/api/history':   # volver a como estaba antes de un guardado (sus copias de respaldo)
                name = os.path.basename(str(body.get('id', '')))
                d = os.path.join(BACKUPS, name)
                if not name or not os.path.isdir(d):
                    return self.send_json(404, {'error': 'That version no longer exists'})
                nf = os.path.join(d, 'note.txt')
                note = read(nf).strip() if os.path.exists(nf) else 'Site content saved'
                src, js = core.restore_data(read(INDEX), read(SHOPJS), read(os.path.join(d, 'index.html')), read(os.path.join(d, 'catalog.js')))
                where = backup(f'Undo — back to before: {note}')
                open(INDEX, 'w', encoding='utf-8').write(src)
                open(SHOPJS, 'w', encoding='utf-8').write(js)
                return self.send_json(200, {'ok': True, 'id': os.path.basename(where)})
            if path == '/api/upload':
                raw = base64.b64decode(str(body.get('data', '')).split(',')[-1])
                if not raw:
                    raise ValueError('Photo is empty')
                rel = core.upload_name(body.get('name', 'photo'))
                os.makedirs(os.path.join(ROOT, 'img', 'uploads'), exist_ok=True)
                open(os.path.join(ROOT, rel), 'wb').write(raw)
                return self.send_json(200, {'ok': True, 'path': rel})
            if path == '/api/subscribers':
                os.makedirs(os.path.dirname(SUBS), exist_ok=True)
                json.dump(core.clean_subs(body), open(SUBS, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                return self.send_json(200, {'ok': True})
            if path == '/api/ledger':
                os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
                json.dump(core.clean_ledger(body), open(LEDGER, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                return self.send_json(200, {'ok': True})
            if path == '/api/translate':
                return self.send_json(200, {'ok': True, 'es': core.translate(str(body.get('text', '')))})
        except Exception as e:  # noqa: BLE001
            return self.send_json(400, {'error': str(e)})
        self.send_json(404, {'error': 'Not found'})


if __name__ == '__main__':
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print(f'Aram Taj admin: http://localhost:{PORT}/admin  (Ctrl+C to stop)')
    srv.serve_forever()
