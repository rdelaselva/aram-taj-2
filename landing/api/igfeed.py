"""GET /api/igfeed → {"posts": [...]} últimas publicaciones de Instagram (vía Behold.so).

El feed de Behold cobra/limita por cada vista. Antes cada visita al inicio lo pedía directo;
ahora lo pide esta función y el CDN de Vercel guarda la respuesta 6 horas (y la sigue
sirviendo hasta 7 días si Behold falla), así Behold recibe unas pocas peticiones al día.
Si Behold no responde, devuelve 502 y la página se queda con las 6 fotos fijas.
"""
import json
import urllib.request
from http.server import BaseHTTPRequestHandler

FEED = 'https://feeds.behold.so/d20g5KX0nxZhBCHBa5ry'


def slim(p):
    s = p.get('sizes') or {}
    url = ((s.get('medium') or s.get('large') or s.get('small') or {}).get('mediaUrl')
           or (p.get('thumbnailUrl') if p.get('mediaType') == 'VIDEO' else p.get('mediaUrl'))
           or p.get('thumbnailUrl') or p.get('mediaUrl'))
    if not url or not p.get('permalink'):
        return None
    return {'permalink': p['permalink'], 'mediaUrl': url,
            'caption': (p.get('prunedCaption') or p.get('caption') or '')[:200]}


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            with urllib.request.urlopen(urllib.request.Request(FEED, headers={'User-Agent': 'aramtaj-site'}), timeout=10) as r:
                d = json.loads(r.read().decode('utf-8'))
            posts = [x for x in map(slim, d if isinstance(d, list) else d.get('posts', [])) if x][:12]
            code, obj = (200, {'posts': posts}) if posts else (502, {'error': 'empty feed'})
        except Exception:
            code, obj = 502, {'error': 'feed unavailable'}
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        if code == 200:
            self.send_header('Cache-Control', 'public, max-age=600')
            self.send_header('Vercel-CDN-Cache-Control', 'max-age=21600, stale-while-revalidate=604800, stale-if-error=604800')
        else:
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Vercel-CDN-Cache-Control', 'max-age=300')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass
