"""GET /api/fx → {"rate": 19.6, "date": "...", "source": "..."} tipo de cambio USD→MXN del día (público)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _http import Base
from _fx import usd_mxn


class handler(Base):
    def do_GET(self):
        if 'ig=1' in (self.path or ''):   # /api/igfeed → feed de Instagram (ver _igfeed.py)
            import _igfeed
            return _igfeed.serve(self)
        d = usd_mxn()
        if d:
            self.send_json(200, d)
        else:
            self.send_json(503, {'error': 'rate unavailable'})
