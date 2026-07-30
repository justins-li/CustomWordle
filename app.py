"""Tiffanordle — Wordle with your own word (5-17 letters)."""

import base64
import re
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

MIN_LEN = 5
MAX_LEN = 17
MAX_GUESSES = 6
WORD_RE = re.compile(r"^[A-Za-z]+$")


def encode_word(word: str) -> str:
    """Pack a word into an opaque token so it isn't sitting in the DOM."""
    scrambled = bytes(b ^ 0x5C for b in word.upper().encode("utf-8"))
    return base64.urlsafe_b64encode(scrambled).decode("ascii").rstrip("=")


def decode_word(token: str) -> str | None:
    try:
        padded = token + "=" * (-len(token) % 4)
        scrambled = base64.urlsafe_b64decode(padded.encode("ascii"))
        word = bytes(b ^ 0x5C for b in scrambled).decode("utf-8").upper()
    except Exception:
        return None
    return word if validate(word) is None else None


def validate(word: str) -> str | None:
    """Return an error message, or None when the word is playable."""
    if not word:
        return "Type a word first."
    if not WORD_RE.match(word):
        return "Letters only."
    if not MIN_LEN <= len(word) <= MAX_LEN:
        return f"{MIN_LEN}–{MAX_LEN} letters ({len(word)} given)."
    return None


def score_guess(guess: str, answer: str) -> list[str]:
    """Standard Wordle scoring with correct duplicate-letter handling."""
    result = ["absent"] * len(guess)
    remaining: dict[str, int] = {}

    for i, letter in enumerate(answer):
        if guess[i] == letter:
            result[i] = "correct"
        else:
            remaining[letter] = remaining.get(letter, 0) + 1

    for i, letter in enumerate(guess):
        if result[i] == "correct":
            continue
        if remaining.get(letter, 0) > 0:
            result[i] = "present"
            remaining[letter] -= 1

    return result


@app.get("/")
def index():
    return render_template("index.html", min_len=MIN_LEN, max_len=MAX_LEN,
                           max_guesses=MAX_GUESSES)


@app.post("/api/start")
def start():
    word = (request.get_json(silent=True) or {}).get("word", "").strip().upper()
    error = validate(word)
    if error:
        return jsonify(error=error), 400
    return jsonify(token=encode_word(word), length=len(word))


@app.post("/api/guess")
def guess():
    data = request.get_json(silent=True) or {}
    answer = decode_word(data.get("token", ""))
    if not answer:
        return jsonify(error="Invalid game."), 404

    attempt = str(data.get("guess", "")).strip().upper()
    if not WORD_RE.match(attempt or ""):
        return jsonify(error="Letters only."), 400
    if len(attempt) != len(answer):
        return jsonify(error=f"{len(answer)} letters."), 400

    turn = data.get("turn", 0)
    turn = turn if isinstance(turn, int) else 0
    tiles = score_guess(attempt, answer)
    won = attempt == answer
    lost = not won and turn + 1 >= MAX_GUESSES

    return jsonify(tiles=tiles, won=won, lost=lost,
                   answer=answer if (won or lost) else None)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
