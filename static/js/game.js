/* Tiffanordle — custom-word Wordle client */
(() => {
  'use strict';

  const CFG = window.TIFFANORDLE;
  const $ = (id) => document.getElementById(id);

  const el = {
    setup: $('setup'),
    setupForm: $('setup-form'),
    wordInput: $('word-input'),
    wordCount: $('word-count'),
    setupHint: $('setup-hint'),
    game: $('game'),
    letterCount: $('letter-count'),
    guessCounter: $('guess-counter'),
    board: $('board'),
    boardWrap: $('board-wrap'),
    message: $('game-message'),
    keyboard: $('keyboard'),
    result: $('result'),
    resultText: $('result-text'),
    restart: $('restart'),
    soundToggle: $('sound-toggle'),
    soundIcon: $('sound-icon'),
  };

  const state = {
    token: null,
    length: 0,
    turn: 0,
    current: '',
    over: false,
    busy: false,
    keyState: {},
  };

  const RANK = { absent: 0, present: 1, correct: 2 };

  const post = async (url, body) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  };

  const flash = (text) => { el.message.textContent = text; };

  /* ── board ───────────────────────────────────────────────────── */

  function sizeBoard() {
    if (!state.length) return;
    const cols = state.length;
    const gap = cols > 11 ? 4 : 6;
    const avail = el.boardWrap.clientWidth - 2;
    const tile = Math.max(18, Math.min(58, Math.floor((avail - gap * (cols - 1)) / cols)));
    el.board.style.setProperty('--tile', `${tile}px`);
    el.board.style.setProperty('--gap', `${gap}px`);
    el.board.style.setProperty('--cols', cols);
  }

  function buildBoard() {
    el.board.innerHTML = '';
    for (let r = 0; r < CFG.maxGuesses; r++) {
      const row = document.createElement('div');
      row.className = 'board-row';
      for (let c = 0; c < state.length; c++) {
        row.appendChild(Object.assign(document.createElement('div'), { className: 'tile' }));
      }
      el.board.appendChild(row);
    }
    sizeBoard();
  }

  const rowEl = (i) => el.board.children[i];

  function paintCurrent() {
    const row = rowEl(state.turn);
    if (!row) return;
    [...row.children].forEach((tile, i) => {
      const ch = state.current[i] || '';
      tile.textContent = ch;
      tile.classList.toggle('filled', Boolean(ch));
    });
  }

  /* ── keyboard ────────────────────────────────────────────────── */

  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  function buildKeyboard() {
    el.keyboard.innerHTML = '';
    ROWS.forEach((letters, idx) => {
      const row = document.createElement('div');
      row.className = 'kb-row';
      if (idx === 2) row.appendChild(makeKey('Enter', 'ENTER', true));
      [...letters].forEach((ch) => row.appendChild(makeKey(ch, ch, false)));
      if (idx === 2) row.appendChild(makeKey('Backspace', '⌫', true));
      el.keyboard.appendChild(row);
    });
  }

  function makeKey(value, label, wide) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'key' + (wide ? ' wide' : '');
    key.textContent = label;
    key.dataset.key = value;
    key.addEventListener('click', () => handleKey(value));
    return key;
  }

  function paintKeyboard() {
    el.keyboard.querySelectorAll('.key').forEach((key) => {
      const st = state.keyState[key.dataset.key];
      key.classList.remove('key-correct', 'key-present', 'key-absent');
      if (st) key.classList.add(`key-${st}`);
    });
  }

  /* ── play ────────────────────────────────────────────────────── */

  function handleKey(raw) {
    if (state.over || state.busy) return;
    const key = raw.length === 1 ? raw.toUpperCase() : raw;

    if (key === 'Enter') return submitGuess();
    if (key === 'Backspace') {
      if (state.current) Sound.erase();
      state.current = state.current.slice(0, -1);
      return paintCurrent();
    }
    if (/^[A-Z]$/.test(key) && state.current.length < state.length) {
      state.current += key;
      Sound.tap();
      flash('');
      paintCurrent();
    }
  }

  async function submitGuess() {
    const row = rowEl(state.turn);

    if (state.current.length !== state.length) {
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
      Sound.nudge();
      return flash(`${state.length} letters`);
    }

    state.busy = true;
    let data;
    try {
      data = await post('/api/guess', { token: state.token, guess: state.current, turn: state.turn });
    } catch (err) {
      state.busy = false;
      return flash(err.message);
    }

    const tiles = [...row.children];
    const stagger = Math.min(110, 900 / state.length);

    data.tiles.forEach((result, i) => {
      setTimeout(() => {
        tiles[i].classList.add('flip');
        setTimeout(() => {
          tiles[i].classList.remove('filled');
          tiles[i].classList.add(`tile-${result}`);
          Sound.reveal(result, i);
        }, 260);
      }, i * stagger);

      const letter = state.current[i];
      const prev = state.keyState[letter];
      if (prev === undefined || RANK[result] > RANK[prev]) state.keyState[letter] = result;
    });

    setTimeout(() => {
      paintKeyboard();
      state.busy = false;
      state.turn += 1;
      state.current = '';
      el.guessCounter.textContent = `${state.turn}/${CFG.maxGuesses}`;

      if (data.won) {
        row.classList.add('dance');
        Sound.win();
        finish(`Solved in ${state.turn}.`);
      } else if (data.lost) {
        Sound.lose();
        finish(`It was ${data.answer}.`);
      }
    }, state.length * stagger + 400);
  }

  function finish(text) {
    state.over = true;
    flash('');
    el.resultText.textContent = text;
    el.result.classList.remove('hidden');
  }

  /* ── screens ─────────────────────────────────────────────────── */

  function showSetup() {
    el.game.classList.add('hidden');
    el.game.classList.remove('flex');
    el.setup.classList.remove('hidden');
    el.setup.classList.add('flex');
    el.result.classList.add('hidden');
    el.wordInput.value = '';
    el.wordCount.textContent = `0/${CFG.maxLen}`;
    el.wordCount.classList.remove('ok');
    resetHint();
  }

  function resetHint() {
    el.setupHint.textContent = `${CFG.minLen}–${CFG.maxLen} letters`;
    el.setupHint.classList.remove('text-rose');
    el.setupHint.classList.add('text-plum/45');
  }

  function startGame(token, length) {
    Object.assign(state, { token, length, turn: 0, current: '', over: false, busy: false, keyState: {} });
    el.setup.classList.add('hidden');
    el.setup.classList.remove('flex');
    el.game.classList.remove('hidden');
    el.game.classList.add('flex');
    el.result.classList.add('hidden');
    el.letterCount.textContent = length;
    el.guessCounter.textContent = `0/${CFG.maxGuesses}`;
    buildBoard();
    buildKeyboard();
    flash('');
  }

  el.wordInput.addEventListener('input', () => {
    const cleaned = el.wordInput.value.replace(/[^A-Za-z]/g, '').toUpperCase();
    if (cleaned !== el.wordInput.value) el.wordInput.value = cleaned;
    el.wordCount.textContent = `${cleaned.length}/${CFG.maxLen}`;
    el.wordCount.classList.toggle('ok', cleaned.length >= CFG.minLen);
    resetHint();
  });

  el.setupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const data = await post('/api/start', { word: el.wordInput.value.trim() });
      Sound.click();
      startGame(data.token, data.length);
    } catch (err) {
      Sound.nudge();
      el.setupHint.textContent = err.message;
      el.setupHint.classList.add('text-rose');
      el.setupHint.classList.remove('text-plum/45');
    }
  });

  el.restart.addEventListener('click', () => {
    Sound.click();
    showSetup();
  });

  el.soundToggle.addEventListener('click', () => {
    const on = Sound.toggle();
    el.soundIcon.textContent = on ? '🔊' : '🔇';
    el.soundToggle.classList.toggle('muted', !on);
    el.soundToggle.setAttribute('aria-pressed', String(on));
    if (on) Sound.click();
  });

  // browsers withhold audio until the first gesture
  const unlock = () => Sound.unlock();
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  document.addEventListener('keydown', (event) => {
    if (el.game.classList.contains('hidden')) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter' || key === 'Backspace' || /^[a-zA-Z]$/.test(key)) {
      event.preventDefault();
      handleKey(key);
    }
  });

  window.addEventListener('resize', sizeBoard);

  if (!Sound.enabled) {
    el.soundIcon.textContent = '🔇';
    el.soundToggle.classList.add('muted');
    el.soundToggle.setAttribute('aria-pressed', 'false');
  }

  el.wordInput.focus({ preventScroll: true });
})();
