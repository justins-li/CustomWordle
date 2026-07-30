/* Tiffanordle — pure game logic, no DOM. Mirrors the old Flask endpoints. */
window.Wordle = (() => {
  'use strict';

  const MIN_LEN = 5;
  const MAX_LEN = 17;
  const MAX_GUESSES = 6;
  const WORD_RE = /^[A-Za-z]+$/;

  /** Return an error message, or null when the word is playable. */
  function validate(word) {
    if (!word) return 'Type a word first.';
    if (!WORD_RE.test(word)) return 'Letters only.';
    if (word.length < MIN_LEN || word.length > MAX_LEN) {
      return `${MIN_LEN}–${MAX_LEN} letters (${word.length} given).`;
    }
    return null;
  }

  /** Standard Wordle scoring with correct duplicate-letter handling. */
  function scoreGuess(guess, answer) {
    const result = new Array(guess.length).fill('absent');
    const remaining = Object.create(null);

    for (let i = 0; i < answer.length; i++) {
      if (guess[i] === answer[i]) {
        result[i] = 'correct';
      } else {
        remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
      }
    }

    for (let i = 0; i < guess.length; i++) {
      if (result[i] === 'correct') continue;
      if (remaining[guess[i]] > 0) {
        result[i] = 'present';
        remaining[guess[i]] -= 1;
      }
    }

    return result;
  }

  /**
   * A game holds the answer privately, so nothing that touches the UI ever
   * sees it until the game is over.
   */
  function create(rawWord) {
    const word = String(rawWord || '').trim().toUpperCase();
    const error = validate(word);
    if (error) throw new Error(error);

    let turn = 0;
    let done = false;

    return {
      length: word.length,
      maxGuesses: MAX_GUESSES,
      get turn() { return turn; },
      get over() { return done; },

      guess(rawGuess) {
        const attempt = String(rawGuess || '').trim().toUpperCase();
        if (done) throw new Error('Game over.');
        if (!WORD_RE.test(attempt)) throw new Error('Letters only.');
        if (attempt.length !== word.length) throw new Error(`${word.length} letters.`);

        const tiles = scoreGuess(attempt, word);
        turn += 1;
        const won = attempt === word;
        const lost = !won && turn >= MAX_GUESSES;
        done = won || lost;

        return { tiles, won, lost, answer: done ? word : null };
      },
    };
  }

  return { MIN_LEN, MAX_LEN, MAX_GUESSES, validate, scoreGuess, create };
})();
