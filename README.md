# Tiffanordle 🌸

Wordle with your own word, 5–17 letters. No ads, no accounts, no database.

```bash
pip install -r requirements.txt
python app.py   # http://127.0.0.1:5000
```

Type a word, hit Play, guess it in six. Rose = right letter, right spot. Lilac = right
letter, wrong spot. Grey = not in the word.

| Path | Purpose |
| --- | --- |
| `app.py` | Word validation, token encode/decode, Wordle scoring, JSON API |
| `templates/index.html` | The page |
| `static/css/style.css` | Design system + the CSS 3D flower |
| `static/js/game.js` | Board, keyboard, API calls |
| `static/js/audio.js` | Web Audio ambience and interface sounds |

`POST /api/start` `{word}` → `{token, length}` · `POST /api/guess` `{token, guess, turn}`
→ `{tiles, won, lost, answer?}`

The word never touches the page — it lives XOR-scrambled inside an opaque token, and
guesses are scored server-side, so the answer only comes back once the game is over.
That keeps the app stateless.

Flask · Tailwind (Play CDN) · daisyUI · vanilla JS. The flower is pure CSS
`preserve-3d` — three petal layers, no assets, no WebGL. Sound is synthesised at runtime
through the Web Audio API — also no assets — and the 🔊 toggle remembers itself in
`localStorage`.

For anything but local play, swap the dev server for `waitress-serve --port=8000 app:app`.
