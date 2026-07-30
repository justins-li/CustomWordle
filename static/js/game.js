/* Tiffanordle — custom-word Wordle client */
(() => {
  'use strict';

  const CFG = window.TIFFANORDLE;
  const $ = (id) => document.getElementById(id);

  const el = {
    createPanel: $('create-panel'),
    createForm: $('create-form'),
    wordInput: $('word-input'),
    wordCount: $('word-count'),
    createError: $('create-error'),
    shareBox: $('share-box'),
    shareLink: $('share-link'),
    copyLink: $('copy-link'),
    gamePanel: $('game-panel'),
    letterCount: $('letter-count'),
    guessCounter: $('guess-counter'),
    board: $('board'),
    boardWrap: $('board-wrap'),
    message: $('game-message'),
    keyboard: $('keyboard'),
    resultCard: $('result-card'),
    resultEmoji: $('result-emoji'),
    resultTitle: $('result-title'),
    resultBody: $('result-body'),
    shareResult: $('share-result'),
    playMine: $('play-mine'),
  };

  let pending = null; // { token, length } from the word just created

  const state = {
    token: null,
    length: 0,
    turn: 0,
    current: '',
    rows: [],          // arrays of tile states, for the shareable bouquet
    over: false,
    busy: false,
    keyState: {},      // letter -> absent | present | correct
  };

  const RANK = { absent: 0, present: 1, correct: 2 };
  const EMOJI = { correct: '🌸', present: '💜', absent: '🤍' };

  /* ── helpers ─────────────────────────────────────────────────── */

  const post = async (url, body) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something wilted. Try again.');
    return data;
  };

  const flash = (text, tone = 'rose') => {
    el.message.textContent = text;
    el.message.style.color = tone === 'plum' ? 'rgba(92,59,82,.7)' : '';
  };

  /* ── board ───────────────────────────────────────────────────── */

  function sizeBoard() {
    if (!state.length) return;
    const cols = state.length;
    const gap = cols > 11 ? 4 : 6;
    const avail = el.boardWrap.clientWidth - 2;
    const raw = (avail - gap * (cols - 1)) / cols;
    const tile = Math.max(18, Math.min(58, Math.floor(raw)));
    el.board.style.setProperty('--tile', `${tile}px`);
    el.board.style.setProperty('--gap', `${gap}px`);
    el.board.style.setProperty('--cols', cols);
  }

  function buildBoard() {
    el.board.innerHTML = '';
    for (let r = 0; r < CFG.maxGuesses; r++) {
      const row = document.createElement('div');
      row.className = 'board-row';
      row.dataset.row = r;
      for (let c = 0; c < state.length; c++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        row.appendChild(tile);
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
      state.current = state.current.slice(0, -1);
      return paintCurrent();
    }
    if (/^[A-Z]$/.test(key) && state.current.length < state.length) {
      state.current += key;
      flash('');
      paintCurrent();
    }
  }

  async function submitGuess() {
    if (state.current.length !== state.length) {
      const row = rowEl(state.turn);
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
      return flash(`${state.length} letters, petal — you have ${state.current.length}.`);
    }

    state.busy = true;
    let data;
    try {
      data = await post('/api/guess', {
        token: state.token,
        guess: state.current,
        turn: state.turn,
      });
    } catch (err) {
      state.busy = false;
      return flash(err.message);
    }

    const row = rowEl(state.turn);
    const tiles = [...row.children];
    state.rows.push(data.tiles);

    data.tiles.forEach((result, i) => {
      setTimeout(() => {
        tiles[i].classList.add('flip');
        setTimeout(() => {
          tiles[i].classList.remove('filled');
          tiles[i].classList.add(`tile-${result}`);
        }, 260);
      }, i * Math.min(110, 900 / state.length));
    });

    data.tiles.forEach((result, i) => {
      const letter = state.current[i];
      const prev = state.keyState[letter];
      if (prev === undefined || RANK[result] > RANK[prev]) state.keyState[letter] = result;
    });

    const settle = state.length * Math.min(110, 900 / state.length) + 400;
    setTimeout(() => {
      paintKeyboard();
      state.busy = false;
      state.turn += 1;
      state.current = '';
      el.guessCounter.textContent = `${state.turn}/${CFG.maxGuesses}`;

      if (data.won) {
        row.classList.add('dance');
        finish(true, data.answer);
      } else if (data.lost) {
        finish(false, data.answer);
      }
    }, settle);
  }

  function finish(won, answer) {
    state.over = true;
    flash('');
    const praise = ['Straight to the heart 💘', 'One petal, perfect 🌷', 'Beautifully done 🌸',
                    'Lovely guessing 💐', 'Just in time 💕', 'Down to the last petal 🌹'];
    el.resultEmoji.textContent = won ? '💐' : '🥀';
    el.resultTitle.textContent = won ? praise[Math.min(state.turn - 1, praise.length - 1)] : 'The garden closed';
    el.resultBody.innerHTML = won
      ? `You found it in <b>${state.turn}</b> ${state.turn === 1 ? 'guess' : 'guesses'}.`
      : `The word was <b>${answer}</b>.`;
    el.resultCard.classList.remove('hidden');
    el.resultCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function bouquet() {
    const score = state.over && state.rows.length && state.rows[state.rows.length - 1].every((t) => t === 'correct')
      ? `${state.turn}/${CFG.maxGuesses}` : `X/${CFG.maxGuesses}`;
    const grid = state.rows.map((row) => row.map((t) => EMOJI[t]).join('')).join('\n');
    return `Tiffanordle 🌸 ${state.length} letters — ${score}\n\n${grid}\n\n${location.href}`;
  }

  async function copy(text, button, done = 'Copied 💗') {
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = text;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
    }
    button.textContent = done;
    setTimeout(() => { button.textContent = label; }, 1800);
  }

  /* ── boot ────────────────────────────────────────────────────── */

  async function startGame(token, length) {
    Object.assign(state, {
      token, length, turn: 0, current: '', rows: [], over: false, busy: false, keyState: {},
    });
    el.createPanel.classList.add('hidden');
    el.gamePanel.classList.remove('hidden');
    el.resultCard.classList.add('hidden');
    el.letterCount.textContent = length;
    el.guessCounter.textContent = `0/${CFG.maxGuesses}`;
    buildBoard();
    buildKeyboard();
    flash('');
    el.gamePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  el.wordInput?.addEventListener('input', () => {
    const cleaned = el.wordInput.value.replace(/[^A-Za-z]/g, '').toUpperCase();
    if (cleaned !== el.wordInput.value) el.wordInput.value = cleaned;
    el.wordCount.textContent = `${cleaned.length}/${CFG.maxLen}`;
    el.wordCount.classList.toggle('ok', cleaned.length >= CFG.minLen);
    el.createError.classList.add('hidden');
  });

  el.createForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const word = el.wordInput.value.trim();
    try {
      const data = await post('/api/create', { word });
      const url = `${location.origin}${location.pathname}?w=${data.token}`;
      pending = { token: data.token, length: data.length };
      el.shareLink.value = url;
      el.shareBox.classList.remove('hidden');
      el.wordInput.value = '';
      el.wordCount.textContent = `0/${CFG.maxLen}`;
      el.shareBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      el.createError.textContent = err.message;
      el.createError.classList.remove('hidden');
    }
  });

  el.copyLink?.addEventListener('click', () => copy(el.shareLink.value, el.copyLink));
  el.playMine?.addEventListener('click', () => {
    if (!pending) return;
    history.replaceState(null, '', `?w=${pending.token}`);
    startGame(pending.token, pending.length);
  });
  el.shareResult?.addEventListener('click', () => copy(bouquet(), el.shareResult, 'Copied 💗'));

  document.addEventListener('keydown', (event) => {
    if (el.gamePanel.classList.contains('hidden')) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter' || key === 'Backspace' || /^[a-zA-Z]$/.test(key)) {
      event.preventDefault();
      handleKey(key);
    }
  });

  window.addEventListener('resize', sizeBoard);

  // reveal-on-scroll
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((node) => io.observe(node));

  // a shared puzzle?
  const token = new URLSearchParams(location.search).get('w');
  if (token) {
    post('/api/game', { token })
      .then((data) => startGame(token, data.length))
      .catch((err) => {
        el.createError.textContent = err.message;
        el.createError.classList.remove('hidden');
      });
  }
})();
