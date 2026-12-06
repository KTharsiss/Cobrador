"""Servidor local de desarrollo. Uso: python scripts/serve.py [puerto]

Como `python -m http.server`, pero obliga al navegador a comprobar si cada archivo cambió.
Sin eso puede mezclar archivos nuevos con otros viejos de su caché.
"""
import functools
import http.server
import pathlib
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    root = pathlib.Path(__file__).resolve().parent.parent
    print(f"Cobrador en http://localhost:{port}", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Handler, directory=str(root))).serve_forever()
