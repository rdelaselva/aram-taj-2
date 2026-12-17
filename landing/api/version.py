"""GET /api/version → qué commit está publicado ahora (lo usa el admin para avisar "ya está en el sitio").
También atiende /p/<id> (ficha con vista previa para compartir): vercel.json la manda aquí como ?p=<id>,
porque el plan de Vercel permite un máximo de 12 funciones."""
import os, sys
from urllib.parse import parse_qs, urlparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base


class handler(Base):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query)
        if q.get('p'):
            import _preview
            host = self.headers.get('x-forwarded-host') or self.headers.get('Host') or 'aramtajvintage.com'
            code, hdrs, body = _preview.render(f'https://{host}', q['p'][0], (q.get('l') or [''])[0] == 'es')
            self.send_response(code)
            for k, v in hdrs.items():
                self.send_header(k, v)
            if code != 200:
                self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_json(200, {'commit': os.environ.get('VERCEL_GIT_COMMIT_SHA', '')[:7]})
