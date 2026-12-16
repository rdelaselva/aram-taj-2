"""GET /admin → panel (con sesión) o pantalla del código.
GET /admin?doc=brandbook → el brand book en PDF (solo con sesión; &dl=1 lo descarga)."""
import os, sys
from urllib.parse import urlparse, parse_qs
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base, HERE

DOCS = {'brandbook': ('brandbook.pdf', 'Aram-Taj-Brand-Book.pdf')}


class handler(Base):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query)
        doc = (q.get('doc') or [''])[0]
        if doc:
            if not self.authed():
                return self.deny()
            if doc not in DOCS:
                return self.send_json(404, {'error': 'Not found'})
            name, out = DOCS[doc]
            body = open(os.path.join(HERE, '_admin', name), 'rb').read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/pdf')
            self.send_header('Content-Disposition', f'{"attachment" if q.get("dl") else "inline"}; filename="{out}"')
            self.send_header('Cache-Control', 'private, no-store')
            self.send_header('X-Robots-Tag', 'noindex')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        self.send_page('index.html' if self.authed() else 'login.html')
