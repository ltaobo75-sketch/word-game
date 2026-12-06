// engine.js — the pure rules of Letterfall. No DOM, no sound: the UI and the
// screenshot autopilot both drive this one class, so a tested engine is a working game.
//
// The rain: letters fall one tile at a time down 8 columns and stack at the bottom.
// The player spells words from the tiles on the board (type or click), Enter submits.
// A valid word (3+ letters, in the dictionary) blasts its tiles away; the tiles above
// drop down. If any column's stack touches the top line, the game is over.
// The twist: a 5+ letter word FREEZES the rain for 3 seconds — spelling buys time.
import { LETTER_FREQ, isWord, wordPoints } from './words.js';
import { mulberry32, pickWeighted } from './random.js';

export const COLS = 8;
export const ROWS = 12;
export const MIN_WORD = 3;
export const FREEZE_WORD_LEN = 5;
export const FREEZE_MS = 3000;
export const WORDS_PER_LEVEL = 6;
export const COMBO_WINDOW_MS = 6000;
export const COLUMN_COOLDOWN_MS = 9000; // min time between two landings in one column

let nextTileId = 1;

export class Letterfall {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.tiles = []; // {id, letter, col, y (float rows from top), settled, selected}
    this.score = 0;
    this.best = 0;
    this.level = 1;
    this.wordsFound = []; // {word, points} newest last
    this.longestWord = '';
    this.bestWord = '';
    this.bestWordPoints = 0;
    this.combo = 0;
    this.lastWordAt = -Infinity; // game-time ms of the last valid word
    this.gameTime = 0; // ms since start (rain clock; frozen time still counts)
    this.freezeMs = 0; // rain frozen while > 0
    this.spawnTimer = 0;
    this.lastLandAt = new Array(COLS).fill(-Infinity); // game-time ms of each column's last landing
    this.over = false;
    this.started = false;
    this.paused = false;
    this.selection = []; // tile ids in the order the player picked them
    this.lastFeedback = null; // {kind: 'good'|'bad'|'freeze'|'level'|'info', text}
    this.prefill();
  }

  // --- timing / difficulty -------------------------------------------------
  fallSpeed() { return Math.min(3.2, 1.6 + 0.2 * (this.level - 1)); } // rows per second
  spawnInterval() { return Math.max(400, 700 - 40 * (this.level - 1)); } // ms

  // --- board ---------------------------------------------------------------
  settledCount(col) {
    let n = 0;
    for (const t of this.tiles) if (t.col === col && t.settled) n += 1;
    return n;
  }
  fallingIn(col) {
    return this.tiles.some((t) => t.col === col && !t.settled);
  }
  landingRow(col) { return ROWS - 1 - this.settledCount(col); }

  spawnLetter() {
    // Pick a column with room, no tile currently falling in it, and whose last
    // landing was at least a cooldown ago — the cooldown, not the fall time,
    // sets the rain's pace, so the stack can't snowball as it nears the top.
    const open = [];
    for (let c = 0; c < COLS; c += 1) {
      if (this.settledCount(c) < ROWS && !this.fallingIn(c) && this.gameTime - this.lastLandAt[c] >= COLUMN_COOLDOWN_MS) open.push(c);
    }
    if (open.length === 0) return;
    const col = open[Math.floor(this.rng() * open.length)];
    const letter = pickWeighted(this.rng, LETTER_FREQ);
    this.tiles.push({ id: nextTileId += 1, letter, col, y: 0, settled: false, selected: false });
  }

  prefill() {
    // Start with a playable board: 2 settled tiles per column, plus 2 falling.
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < 2; r += 1) {
        const letter = pickWeighted(this.rng, LETTER_FREQ);
        this.tiles.push({ id: nextTileId += 1, letter, col: c, y: ROWS - 1 - r, settled: true, selected: false });
      }
    }
    this.spawnLetter();
    this.spawnLetter();
  }

  // --- the rain -------------------------------------------------------------
  step(dtMs) {
    if (this.over || this.paused || !this.started) return;
    this.gameTime += dtMs;
    if (this.freezeMs > 0) {
      this.freezeMs = Math.max(0, this.freezeMs - dtMs);
      return; // frozen: no spawning, no falling
    }
    // Warm-up ramp: the rain starts at half speed and reaches full speed after
    // 20s, so a new player gets time to read the rules and spell a first word.
    const ramp = Math.min(1, 0.5 + this.gameTime / 40000);
    const dt = dtMs * ramp;
    this.spawnTimer += dt;
    const interval = this.spawnInterval();
    while (this.spawnTimer >= interval) {
      this.spawnTimer -= interval;
      this.spawnLetter();
    }
    const fall = (this.fallSpeed() * dt) / 1000;
    for (const t of this.tiles) {
      if (t.settled) continue;
      t.y += fall;
      const floor = this.landingRow(t.col);
      if (t.y >= floor) {
        t.y = floor;
        t.settled = true;
        this.lastLandAt[t.col] = this.gameTime;
        if (this.settledCount(t.col) >= ROWS) this.gameOver();
      }
    }
  }

  gameOver() {
    this.over = true;
    this.lastFeedback = { kind: 'bad', text: 'The stack touched the sky — game over!' };
  }

  // --- selecting letters -----------------------------------------------------
  // Selection order is the word order: the player spells left to right as they
  // type or click, whatever order the tiles sit in on the board.
  selectedTiles() { return this.selection.map((id) => this.tiles.find((t) => t.id === id)).filter(Boolean); }
  currentWord() { return this.selectedTiles().map((t) => t.letter).join(''); }

  selectTile(tile) {
    if (tile.selected) return;
    tile.selected = true;
    this.selection.push(tile.id);
  }
  deselectFrom(tile) {
    // Deselect this tile and every tile selected after it (keeps the word a prefix).
    const at = this.selection.indexOf(tile.id);
    if (at === -1) return;
    for (const id of this.selection.slice(at)) {
      const t = this.tiles.find((x) => x.id === id);
      if (t) t.selected = false;
    }
    this.selection.length = at;
  }
  clickTile(id) {
    const tile = this.tiles.find((t) => t.id === id);
    if (!tile || this.over) return;
    if (tile.selected) this.deselectFrom(tile);
    else this.selectTile(tile);
  }
  typeLetter(ch) {
    if (this.over) return false;
    const letter = ch.toUpperCase();
    // Prefer the lowest settled tile with that letter, then any falling one.
    const candidates = this.tiles.filter((t) => !t.selected && t.letter === letter);
    if (candidates.length === 0) return false;
    candidates.sort((a, b) => {
      if (a.settled !== b.settled) return a.settled ? -1 : 1;
      return b.y - a.y;
    });
    this.selectTile(candidates[0]);
    return true;
  }
  backspace() {
    const id = this.selection.pop();
    if (id === undefined) return;
    const t = this.tiles.find((x) => x.id === id);
    if (t) t.selected = false;
  }
  clearSelection() {
    for (const t of this.tiles) t.selected = false;
    this.selection = [];
  }

  // --- submitting a word ------------------------------------------------------
  submitWord() {
    const word = this.currentWord();
    if (word.length < MIN_WORD) {
      this.lastFeedback = { kind: 'bad', text: `"${word || '…'}" is too short — words need ${MIN_WORD}+ letters.` };
      return { ok: false, reason: 'short' };
    }
    if (!isWord(word)) {
      this.lastFeedback = { kind: 'bad', text: `"${word}" is not in the dictionary.` };
      return { ok: false, reason: 'not-a-word' };
    }
    const sel = this.selectedTiles();
    const colsHit = new Set(sel.map((t) => t.col));
    const points = wordPoints(word);
    // Combo: another valid word inside the window keeps the chain going.
    this.combo = this.gameTime - this.lastWordAt <= COMBO_WINDOW_MS ? this.combo + 1 : 1;
    const comboBonus = 10 * (this.combo - 1);
    const total = points + comboBonus;
    this.score += total;
    this.lastWordAt = this.gameTime;
    this.wordsFound.push({ word, points: total });
    if (word.length > this.longestWord.length) this.longestWord = word;
    if (total > this.bestWordPoints) { this.bestWord = word; this.bestWordPoints = total; }
    // Remove the tiles and let the columns above drop down.
    this.tiles = this.tiles.filter((t) => !t.selected);
    this.selection = [];
    for (const col of colsHit) this.compactColumn(col);
    const frozen = word.length >= FREEZE_WORD_LEN;
    if (frozen) this.freezeMs = FREEZE_MS;
    const leveled = this.wordsFound.length % WORDS_PER_LEVEL === 0;
    if (leveled) this.level += 1;
    this.lastFeedback = frozen
      ? { kind: 'freeze', text: `TIME FREEZE! "${word}" stops the rain for 3s  ·  +${total}` }
      : leveled
        ? { kind: 'level', text: `LEVEL ${this.level}! The rain falls faster  ·  "${word}" +${total}` }
        : { kind: 'good', text: `"${word}"  +${total}${this.combo > 1 ? `  ·  COMBO ×${this.combo}` : ''}` };
    return { ok: true, word, points: total, frozen, leveled };
  }

  compactColumn(col) {
    // Keep settled tiles contiguous from the bottom, preserving their order.
    const settled = this.tiles.filter((t) => t.col === col && t.settled).sort((a, b) => b.y - a.y);
    settled.forEach((t, i) => { t.y = ROWS - 1 - i; });
  }

  // --- helpers for the UI / autopilot -----------------------------------------
  boardLetters() {
    // Multiset of letters currently on the board (unselected), for word finding.
    const counts = {};
    for (const t of this.tiles) {
      if (t.selected) continue;
      counts[t.letter] = (counts[t.letter] ?? 0) + 1;
    }
    return counts;
  }
  freezeSeconds() { return (this.freezeMs / 1000).toFixed(1); }
}
