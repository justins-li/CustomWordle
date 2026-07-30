# Tiffanordle 🌸

Wordle, but the word is yours. Plant any word from **5 to 17 letters**, get a shareable
link, and let someone spend six guesses on it. No ads, no accounts, no database.

## Run it

```bash
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000

## How it works

- **Plant a word** — 5–17 letters, letters only. No dictionary check, so nicknames and
  inside jokes are fair game.
- **Share the link** — the word is XOR-scrambled and base64url-encoded into `?w=...`.
  It's obfuscation, not encryption; a determined player could decode it. That keeps the
  app fully stateless (no database, no sessions).
- **Guess** — six tries. Rose = right letter, right spot. Lilac = right letter, wrong
  spot. Grey = not in the word. Guesses are scored server-side, so the answer never
  reaches the page until the game ends.

## Layout

| Path | Purpose |
| --- | --- |
| `app.py` | Flask app: word validation, token encode/decode, Wordle scoring, JSON API |
| `templates/index.html` | Single page — hero, create panel, board, how-it-works |
| `static/css/style.css` | Pastel-romantic design system + the CSS 3D flower |
| `static/js/game.js` | Board, on-screen + physical keyboard, API calls, share bouquet |

## API

| Endpoint | Body | Returns |
| --- | --- | --- |
| `POST /api/create` | `{word}` | `{token, length, maxGuesses}` |
| `POST /api/game` | `{token}` | `{length, maxGuesses}` — metadata only |
| `POST /api/guess` | `{token, guess, turn}` | `{tiles, won, lost, answer?}` |

## Stack

Flask · Tailwind (Play CDN) · daisyUI · vanilla JS · Playfair Display + Plus Jakarta Sans.
The 3D flower is pure CSS `transform-style: preserve-3d` — three petal layers, no assets
and no WebGL.

## Deploying

`app.py` runs with `debug=True` for local play. Behind a real server, use a WSGI host
instead: `gunicorn app:app` (or `waitress-serve --port=8000 app:app` on Windows).
