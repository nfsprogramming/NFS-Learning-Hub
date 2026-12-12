import http.server
import socketserver
import webbrowser
import threading
import os
import sys
import json

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8080"))
DIRECTORY = os.path.dirname(os.path.abspath(__file__))


def _load_env_key(env_path: str) -> str | None:
    if not os.path.exists(env_path):
        return None
    with open(env_path, "r", encoding="utf-8") as ef:
        for raw_line in ef:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            if key.strip() == "FIREBASE_API_KEY":
                return value.strip().strip('"').strip("'")
    return None


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def _is_blocked_path(self) -> bool:
        clean_path = self.path.split("?", 1)[0].split("#", 1)[0]
        parts = [p for p in clean_path.split("/") if p]
        return any(part.startswith(".") for part in parts)

    def do_GET(self):
        if self._is_blocked_path():
            self.send_error(403, "Forbidden")
            return

        # Handle /firebase.js specifically to inject the API Key from the environment
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/firebase.js":
            try:
                file_path = os.path.join(DIRECTORY, "firebase.js")
                with open(file_path, "r", encoding="utf-8") as f:
                    content = f.read()

                api_key = os.environ.get("FIREBASE_API_KEY") or _load_env_key(
                    os.path.join(DIRECTORY, ".env")
                )

                if api_key:
                    # Safely serialize key as a JS string literal (without outer quotes)
                    safe_key = json.dumps(api_key)[1:-1]
                    content = content.replace("ENV_FIREBASE_API_KEY", safe_key)

                self.send_response(200)
                self.send_header("Content-type", "application/javascript; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(content.encode("utf-8"))
                return
            except Exception as e:
                print(f"Error serving firebase.js: {e}", file=sys.stderr)
                self.send_error(500, "Internal Server Error")
                return

        return super().do_GET()


def start_server():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer((HOST, PORT), Handler) as httpd:
        print(f"🚀 Microsoft Course Hub running at http://{HOST}:{PORT}")
        print("Press Ctrl+C to stop the server.")
        httpd.serve_forever()

if __name__ == "__main__":
    # Change to root directory
    os.chdir(DIRECTORY)
    
    # Start server in a separate thread
    threading.Thread(target=start_server, daemon=True).start()
    
    # Open the browser
    webbrowser.open(f"http://localhost:{PORT}/index.html")
    
    print("\n--- NFS Microsoft Course Hub ---")
    print(f"Serving files from: {DIRECTORY}")
    print(f"URL: http://localhost:{PORT}/index.html")
    print("------------------------------------\n")
    
    try:
        # Keep main thread alive
        import time
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nShutting down hub...")
        sys.exit(0)
