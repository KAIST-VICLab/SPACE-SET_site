#!/usr/bin/env python3
"""Render source/build/og.html (1200x630) to the JPEG social card.

Usage: python3 tools/make_og.py <site_root> <out_jpg>
Needs Playwright with Chrome (pip install playwright pillow; playwright install chrome).
The site root is served on a local port while the card is rendered.
"""
import functools
import http.server
import io
import os
import sys
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

root, out = os.path.abspath(sys.argv[1]), sys.argv[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--no-sandbox", "--force-color-profile=srgb"])
    page = b.new_page(viewport={"width": 1200, "height": 630})
    page.goto(f"http://127.0.0.1:{srv.server_address[1]}/source/build/og.html", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(300)
    png = page.screenshot()
    b.close()
srv.shutdown()
Image.open(io.BytesIO(png)).convert("RGB").save(out, "JPEG", quality=88, optimize=True, progressive=True)
print("wrote", out, os.path.getsize(out) // 1024, "KB")
