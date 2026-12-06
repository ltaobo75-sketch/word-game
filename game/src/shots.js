// shots.js — deterministic screenshot scenes behind ?shot=start|play|freeze|end.
// Each scene plays the real rules forward from a fresh world for a fixed amount of
// game time, steered by a simple autopilot (find the longest word the board spells,
// type it, submit), so every frame is what a real game looks like and the same
// seed always gives the same frame. No state is faked: the autopilot only presses
// the same keys a player would.
import { WORD_LIST } from './words.js';

const LONGEST_FIRST = [...WORD_LIST].sort((a, b) => b.length - a.length || a.localeCompare(b));

/** Longest dictionary word the board's letters can spell (min length `minLen`,
 *  at most `maxLen`). With `shortest`, the shortest instead — the sloppy player's word. */
export function findWord(counts, minLen = 3, shortest = false, maxLen = Infinity) {
  const list = shortest ? [...LONGEST_FIRST].reverse() : LONGEST_FIRST;
  for (const word of list) {
    if (word.length > maxLen) continue;
    if (!shortest && word.length < minLen) break;
    if (shortest && word.length < minLen) continue;
    const need = {};
    for (const ch of word.toUpperCase()) need[ch] = (need[ch] ?? 0) + 1;
    let ok = true;
    for (const ch in need) {
      if ((counts[ch] ?? 0) < need[ch]) { ok = false; break; }
    }
    if (ok) return word;
  }
  return null;
}

const STEP = 50; // ms per simulated tick

/** Advance the game `ms` of rain, running `act` every tick (may type/submit). */
function simulate(game, ms, act) {
  const ticks = Math.round(ms / STEP);
  for (let i = 0; i < ticks; i += 1) {
    game.step(STEP);
    if (game.over) break;
    act?.(game);
  }
}

/** Type a whole word through the game's own key path, then submit it. */
function playWord(game, word) {
  for (const ch of word) game.typeLetter(ch);
  return game.submitWord();
}

/**
 * Set `game` to the named scene and return the screen to show over it.
 * start: 5s of rain under the title screen. play: ~26s of good play, ending with
 *   a word half-typed. freeze: play until a 5+ letter word freezes the rain.
 *   end: sloppy play (rare short words only) until the stack hits the top.
 */
export function stageShot(name, game) {
  game.reset();
  game.started = true;
  if (name !== 'play' && name !== 'freeze' && name !== 'end') {
    simulate(game, 5000);
    game.started = false; // title screen sits over a lightly rained-on board
    return { screen: 'title' };
  }
  if (name === 'end') {
    // Sloppy play: only short words, rarely, so the stack wins in the end —
    // but a few words do land, so the final score is a real game, not 0.
    let nextAct = 6000;
    simulate(game, 600000, (g) => {
      if (g.gameTime >= nextAct) {
        nextAct = g.gameTime + 6000;
        const word = findWord(g.boardLetters(), 3, true);
        if (word && word.length <= 4) playWord(g, word);
      }
    });
    return { screen: game.over ? 'over' : 'play' };
  }
  if (name === 'freeze') {
    // First ~15s of good play so the board is full, then hunt a 5+ letter word
    // and stop the instant it freezes the rain.
    let nextAct = 2200;
    let phase = 'warmup';
    let frozen = false;
    const ticks = Math.round(180000 / STEP);
    for (let i = 0; i < ticks && !frozen && !game.over; i += 1) {
      game.step(STEP);
      if (game.over) break;
      if (phase === 'warmup' && game.gameTime >= 20000) phase = 'hunt';
      if (game.gameTime >= nextAct) {
        nextAct = game.gameTime + 1500;
        const word = findWord(game.boardLetters(), phase === 'hunt' ? 5 : 3, false, phase === 'hunt' ? Infinity : 5);
        if (word) {
          const res = playWord(game, word);
          if (res.ok && res.frozen) frozen = true;
        }
      }
    }
    // If no 5-letter word ever appeared, fall back to the longest available word.
    if (!frozen && !game.over) {
      const word = findWord(game.boardLetters(), 3);
      if (word) playWord(game, word);
    }
    return { screen: 'play' };
  }
  // play: good play for ~26s, then leave a fresh word half-typed on the bar.
  // The pilot plays human-sized words (3-5 letters) so the board stays full.
  let nextAct = 2200;
  simulate(game, 26000, (g) => {
    if (g.gameTime >= nextAct) {
      nextAct = g.gameTime + 2200;
      const word = findWord(g.boardLetters(), 3, false, 5);
      if (word) playWord(g, word);
    }
  });
  if (!game.over) {
    const word = findWord(game.boardLetters(), 3);
    if (word) {
      const half = word.slice(0, Math.max(2, Math.ceil(word.length / 2)));
      for (const ch of half) game.typeLetter(ch);
      game.lastFeedback = { kind: 'info', text: `Spelling "${word}"… press Enter to blast it!` };
    } else {
      // Board too bare for a word: still show two picked tiles on the bar.
      const open = game.tiles.filter((t) => !t.selected).slice(0, 2);
      for (const t of open) game.selectTile(t);
      if (open.length > 0) game.lastFeedback = { kind: 'info', text: 'Picking tiles… spell a word, then Enter!' };
    }
  }
  return { screen: game.over ? 'over' : 'play' };
}
