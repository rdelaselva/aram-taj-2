"""POST /api/upload {name, data(base64 de la foto original)} → commit de la foto a img/uploads/."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base64
from _http import Base, core


class handler(Base):
    def do_POST(self):
        if not self.authed():
            return self.deny()
        try:
            d = self.body_json()
            data = d.get('data', '')
            raw = base64.b64decode(data.split(',')[-1])
            if not raw or len(raw) > 3_400_000:
                raise ValueError('Photo is empty or too large')
            # Se guarda tal cual llegó: misma extensión que el archivo, sin recomprimir.
            if raw[:8] == b'\x89PNG\r\n\x1a\n':
                ext = 'png'
            elif raw[:4] == b'RIFF' and raw[8:12] == b'WEBP':
                ext = 'webp'
            elif raw[:3] == b'\xff\xd8\xff':
                ext = 'jpg'
            else:
                raise ValueError('Use a JPG, PNG or WebP photo')
            path = core.upload_name(d.get('name', 'photo'), ext)
            core.gh_commit({path: raw}, f'Admin: upload {path}')
            self.send_json(200, {'ok': True, 'path': path})
        except Exception as e:  # noqa: BLE001
            self.send_json(400, {'error': str(e)})
