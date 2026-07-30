"""Local dev server for Tiffanordle.

The game itself is a static site (that's what GitHub Pages serves) — this just
hands out the same files over http:// so things like the web app manifest and
audio behave exactly as they will in production. `python -m http.server` works
too; this only adds no-cache headers so edits show up on reload.
"""

from pathlib import Path
from flask import Flask, send_from_directory

ROOT = Path(__file__).parent
app = Flask(__name__, static_folder=None)


@app.get("/")
def index():
    return send_from_directory(ROOT, "index.html")


@app.get("/<path:filename>")
def asset(filename):
    return send_from_directory(ROOT, filename)


@app.after_request
def no_cache(response):
    response.headers["Cache-Control"] = "no-store"
    return response


if __name__ == "__main__":
    app.run(debug=True, port=5000)
