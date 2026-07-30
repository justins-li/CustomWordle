/* Tiffanordle — synthesised ambience and interface sounds (no audio files). */
window.Sound = (() => {
  'use strict';

  const KEY = 'tiffanordle-sound';
  const SCALE = [349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99, 880.00]; // F pentatonic-ish
  const CHORDS = [                      // Fmaj7 · Dm7 · B♭maj7 · Csus
    [174.61, 261.63, 329.63, 440.00],
    [146.83, 220.00, 293.66, 349.23],
    [116.54, 174.61, 293.66, 349.23],
    [130.81, 196.00, 261.63, 392.00],
  ];

  let ctx = null;
  let master = null;
  let padBus = null;
  let wet = null;
  let started = false;
  let chordTimer = null;
  let bellTimer = null;
  let chordIndex = 0;
  let enabled = localStorage.getItem(KEY) !== 'off';

  /* ── graph ───────────────────────────────────────────────────── */

  function impulse(seconds, decay) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
      }
    }
    return buffer;
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(3.2, 2.6);
    wet = ctx.createGain();
    wet.gain.value = 0.4;
    wet.connect(reverb);
    reverb.connect(master);

    padBus = ctx.createGain();
    padBus.gain.value = 0;
    padBus.connect(master);
    padBus.connect(wet);
    return true;
  }

  const ready = () => {
    if (!ctx && !build()) return false;
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  };

  /* ── ambient pad ─────────────────────────────────────────────── */

  function playChord(freqs) {
    const now = ctx.currentTime;
    const swell = 9;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.6;
    filter.connect(padBus);

    // slow shimmer across the chord's brightness
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
    lfo.stop(now + swell + 2);

    freqs.forEach((freq, i) => {
      [0, 4].forEach((detune) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = detune - 2;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055 / (i + 1.4), now + swell * 0.45);
        gain.gain.linearRampToValueAtTime(0.0001, now + swell);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(now);
        osc.stop(now + swell + 0.2);
      });
    });
  }

  function bell() {
    const now = ctx.currentTime;
    const freq = SCALE[Math.floor(Math.random() * SCALE.length)] * (Math.random() < 0.3 ? 2 : 1);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    osc.connect(gain);
    if (pan) {
      pan.pan.value = Math.random() * 1.4 - 0.7;
      gain.connect(pan);
      pan.connect(master);
      pan.connect(wet);
    } else {
      gain.connect(master);
      gain.connect(wet);
    }
    osc.start(now);
    osc.stop(now + 3.6);
  }

  function startAmbience() {
    if (started || !ready()) return;
    started = true;

    padBus.gain.cancelScheduledValues(ctx.currentTime);
    padBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    padBus.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 6);

    const nextChord = () => {
      playChord(CHORDS[chordIndex % CHORDS.length]);
      chordIndex++;
    };
    nextChord();
    chordTimer = setInterval(nextChord, 8600);

    const nextBell = () => {
      bell();
      bellTimer = setTimeout(nextBell, 3200 + Math.random() * 5200);
    };
    bellTimer = setTimeout(nextBell, 4000);
  }

  /* ── one-shots ───────────────────────────────────────────────── */

  function blip({ freq, type = 'sine', attack = 0.005, decay = 0.16, gain = 0.13, sweep = 0, delay = 0 }) {
    if (!enabled || !ready()) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweep) osc.frequency.exponentialRampToValueAtTime(freq * sweep, now + decay);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(amp);
    amp.connect(master);
    amp.connect(wet);
    osc.start(now);
    osc.stop(now + decay + 0.05);
  }

  const api = {
    /** a letter lands on the board */
    tap() {
      blip({ freq: 620 + Math.random() * 90, type: 'triangle', decay: 0.11, gain: 0.1 });
    },
    /** backspace */
    erase() {
      blip({ freq: 340, type: 'sine', decay: 0.13, gain: 0.09, sweep: 0.65 });
    },
    /** any button press */
    click() {
      blip({ freq: 523.25, type: 'sine', decay: 0.16, gain: 0.12 });
      blip({ freq: 783.99, type: 'sine', decay: 0.22, gain: 0.08, delay: 0.06 });
    },
    /** a tile turns over — pitch follows how good the result is */
    reveal(result, index = 0) {
      const base = { correct: 587.33, present: 466.16, absent: 293.66 }[result] || 330;
      blip({
        freq: base,
        type: result === 'absent' ? 'sine' : 'triangle',
        decay: result === 'absent' ? 0.14 : 0.3,
        gain: result === 'absent' ? 0.06 : 0.1,
        delay: index * 0.005,
      });
    },
    /** invalid guess */
    nudge() {
      blip({ freq: 233.08, type: 'triangle', decay: 0.2, gain: 0.1, sweep: 0.8 });
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        blip({ freq, type: 'sine', decay: 1.1, gain: 0.13, delay: i * 0.11 });
      });
    },
    lose() {
      [392.0, 349.23, 293.66].forEach((freq, i) => {
        blip({ freq, type: 'sine', decay: 0.9, gain: 0.1, delay: i * 0.16 });
      });
    },
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      localStorage.setItem(KEY, enabled ? 'on' : 'off');
      if (ready()) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.linearRampToValueAtTime(enabled ? 0.9 : 0, ctx.currentTime + 0.35);
      }
      if (enabled) startAmbience();
      return enabled;
    },
    /** browsers only allow audio after a gesture */
    unlock() {
      if (enabled) startAmbience();
    },
  };

  return api;
})();
