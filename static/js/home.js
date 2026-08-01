/* Tiffanordle — home page: sound toggle, entrance, card feedback. */
(() => {
  'use strict';

  const toggle = document.getElementById('sound-toggle');
  const icon = document.getElementById('sound-icon');

  if (!Sound.enabled) {
    icon.textContent = '🔇';
    toggle.classList.add('muted');
    toggle.setAttribute('aria-pressed', 'false');
  }

  toggle.addEventListener('click', () => {
    const on = Sound.toggle();
    icon.textContent = on ? '🔊' : '🔇';
    toggle.classList.toggle('muted', !on);
    toggle.setAttribute('aria-pressed', String(on));
    if (on) Sound.click();
  });

  // a tap on a game card chimes before the page changes
  document.querySelectorAll('.game-card').forEach((card) => {
    card.addEventListener('pointerdown', () => Sound.click());
  });

  // browsers withhold audio until the first gesture
  const unlock = () => Sound.unlock();
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  requestAnimationFrame(() => document.body.classList.add('ready'));
})();
