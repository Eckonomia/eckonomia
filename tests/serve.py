# Servidor local que imita o Cloudflare: /pagina serve pagina.html
import http.server, os, sys
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and os.path.exists(p + ".html"): return p + ".html"
        return p
os.chdir(sys.argv[1] if len(sys.argv) > 1 else "public")
http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H).serve_forever()
