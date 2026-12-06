// main.js — bootstrap: build the game, wire the UI, and either play it live
// (requestAnimationFrame loop) or stage one deterministic screenshot scene
// (?shot=start|play|freeze|end&seed=N) for the screenshots/ folder.
import { Letterfall } from './engine.js';
import { UI } from './ui.js';
import { Sounds } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const game = new Letterfall(seed);
const sounds = new Sounds();
const ui = new UI(game, sounds);

// Best score survives across sessions (guarded: file:// and headless have no storage).
try {
  game.best = Number(localStorage.getItem('letterfall-best') ?? 0) || 0;
} catch { game.best = 0; }
const saveBest = () => {
  try { localStorage.setItem('letterfall-best', String(Math.max(game.best, game.score))); } catch { /* no storage */ }
};
const origShowOver = ui.showGameOver.bind(ui);
ui.showGameOver = () => { saveBest(); origShowOver(); };

// Debug / test handle: lets the headless play-test drive the real page.
window.__letterfall = { game, ui, sounds };

if (shot) {
  const { screen } = stageShot(shot, game);
  // The title screen only belongs on the start shot; the other scenes are
  // mid-game / game-over frames and must show the board itself.
  if (screen !== 'title') document.getElementById('titleScreen').classList.add('hidden');
  if (screen === 'over') ui.showGameOver();
  ui.render();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(100, now - last);
    last = now;
    const wasOver = game.over;
    game.step(dt);
    if (game.over && !wasOver) ui.showGameOver();
    ui.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
