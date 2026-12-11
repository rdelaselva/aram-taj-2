"""GET /api/content → contenido editable (desde la rama de GitHub). POST → aplica y guarda en un commit.
GET/POST /api/content?legal=1 → documentos legales (EN/ES) de terms/privacy/returns/shipping."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base, core


class handler(Base):
    def do_GET(self):
        if not self.authed():
            return self.deny()
        if 'legal=1' in self.path:
            try:
                docs = {k: dict(core.read_legal(core.gh_read(f'{k}.html')), label=v) for k, v in core.LEGAL_DOCS.items()}
                return self.send_json(200, {'docs': docs})
            except Exception as e:  # noqa: BLE001
                return self.send_json(500, {'error': str(e)})
        try:
            data = core.read_content(core.gh_read('index.html'), core.gh_read('catalog.js'))
            data['mode'] = 'online'
            self.send_json(200, data)
        except Exception as e:  # noqa: BLE001
            self.send_json(500, {'error': str(e)})

    def do_POST(self):
        if not self.authed():
            return self.deny()
        if 'legal=1' in self.path:
            return self.save_legal()
        try:
            data = self.body_json()
            src, js = core.gh_read('index.html'), core.gh_read('catalog.js')
            new_src, new_js = core.apply_content(src, js, data)
            files = {}
            if new_src != src:
                files['index.html'] = new_src
            if new_js != js:
                files['catalog.js'] = new_js
            if not files:
                return self.send_json(200, {'ok': True, 'note': 'No changes'})
            sha = core.gh_commit(files, 'Admin: ' + core.note_line(data.get('_note')) + '\n\n' + core.ADMIN_TAG)
            self.send_json(200, {'ok': True, 'commit': sha[:7], 'id': sha, 'online': True})
        except Exception as e:  # noqa: BLE001
            self.send_json(400, {'error': str(e)})

    def save_legal(self):
        try:
            data = self.body_json()
            files = {}
            for k, doc in (data.get('docs') or {}).items():
                if k not in core.LEGAL_DOCS or not isinstance(doc, dict):
                    continue
                src = core.gh_read(f'{k}.html')
                new = core.write_legal(src, {l: doc[l] for l in ('en', 'es') if isinstance(doc.get(l), str)})
                if new != src:
                    files[f'{k}.html'] = new
            if not files:
                return self.send_json(200, {'ok': True, 'note': 'No changes'})
            names = ', '.join(core.LEGAL_DOCS[f[:-5]] for f in files)
            sha = core.gh_commit(files, f'Admin: {names} updated\n\n' + core.ADMIN_TAG)
            self.send_json(200, {'ok': True, 'commit': sha[:7], 'online': True, 'docs': {f[:-5]: core.read_legal(t) for f, t in files.items()}})
        except Exception as e:  # noqa: BLE001
            self.send_json(400, {'error': str(e)})
