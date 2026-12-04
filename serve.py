"""Local & LAN Smartphone Preview Server for LIVE STAGE 3D SIMULATOR.

Usage:
    python serve.py
"""
from __future__ import annotations

import http.server
import socket
import socketserver
from pathlib import Path

PORT = 8000
ROOT = Path(__file__).resolve().parent


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)


def main() -> None:
    lan_ip = get_lan_ip()
    print("=" * 56)
    print("  LIVE STAGE 3D SIMULATOR — Web / スマホ プレビューサーバー")
    print("=" * 56)
    print(f"  PCブラウザ      : http://localhost:{PORT}")
    print(f"  スマホ (同じWi-Fi): http://{lan_ip}:{PORT}")
    print("  停止するには Ctrl+C を押してください。")
    print("=" * 56)
    with socketserver.TCPServer(("0.0.0.0", PORT), Handler) as httpd:
        httpd.serve_forever()


if __name__ == "__main__":
    main()
