# Tiffanordle 🌸

A little games site. No ads, no accounts, no build step.

- `/` — home, with the games list
- `/wordle.html` — Wordle with your own word, 5–17 letters

Type a word, hit Play, guess it in six. Rose = right letter, right spot. Lilac = right
letter, wrong spot. Grey = not in the word.

To add a game later: drop in a new page and copy the `.game-card` block in `index.html`.
The grid already goes two-up on wider screens.

## Deploy to GitHub Pages

Push to GitHub, then **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)`**.
It's live at `https://<user>.github.io/<repo>/` in a minute or so. Nothing to compile —
the repo *is* the site.

## Run it locally

```bash
python -m http.server 5000      # or: pip install -r requirements.txt && python app.py
```

`app.py` is a small Flask server that serves the same files with no-cache headers, handy
while editing. Neither server is part of the deployed site.

## Layout

| Path | Purpose |
| --- | --- |
| `index.html` | Home page — the games list |
| `wordle.html` | The Wordle game |
| `static/js/home.js` | Home page: sound toggle, entrance, card feedback |
| `static/js/wordle.js` | Game rules: validation and Wordle scoring, no DOM |
| `static/js/game.js` | Board, keyboard, screens |
| `static/js/audio.js` | Web Audio ambience and interface sounds |
| `static/css/style.css` | Utilities, design system, and the CSS 3D flower |
| `manifest.json`, `icon.svg` | Add-to-home-screen on phones |
| `.nojekyll` | Serve files as-is, no Jekyll pass |

## Notes

**No CDNs.** The page was built with Tailwind + daisyUI, but shipping the Tailwind Play
CDN would mean compiling CSS in the browser on every visit — slow on phones, and the site
breaks entirely if that host is blocked. The utilities the page actually uses are written
out in the `utilities` block of `style.css` under their Tailwind names, so a real
`tailwindcss` build can replace that block wholesale if the markup grows new classes.
daisyUI was dropped because no daisyUI component class was in use. Google Fonts is the one
remote asset left, and the page falls back to Georgia / system-ui without it.

**Mobile.** Tiles resize to fit the viewport, so a 17-letter word still fits a 320px
phone; the keyboard tightens below 380px and on short landscape screens. Safe-area insets
keep it clear of notches, and the manifest makes it installable to the home screen.

**Sound** is synthesised at runtime — a slow four-chord pad with scattered bell tones, and
shaped blips for taps, reveals, wins and losses. No audio files. The 🔊 toggle remembers
itself in `localStorage`; browsers only start audio after your first tap.

**The flower** is pure CSS `preserve-3d` — three petal layers and a core, no assets, no
WebGL.
