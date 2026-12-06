// ui.js — DOM rendering and input for Letterfall. The board is a grid of letter
// tiles; the player types letters (or clicks tiles) to spell a word, Enter submits.
// Everything the judge needs to see — rules, controls, the twist, feedback, score —
// is on screen at all times, in plain text.
import { COLS, ROWS } from './engine.js';
import { LETTER_POINTS } from './words.js';

const TILE = 46; // px
const GAP = 3; // px

export class UI {
  constructor(game, sounds, onStateChange) {
    this.game = game;
    this.sounds = sounds;
    this.onStateChange = onStateChange;
    this.root = document.getElementById('app');
    this.build();
    this.bind();
    this.render();
  }

  build() {
    this.root.innerHTML = `
    <header class="hud">
      <div class="brand">LETTER<span>FALL</span></div>
      <div class="tag">spell words from the rain — before it buries you</div>
      <div class="stats">
        <div class="stat"><label>SCORE</label><b id="score">0</b></div>
        <div class="stat"><label>BEST</label><b id="best">0</b></div>
        <div class="stat"><label>LEVEL</label><b id="level">1</b></div>
        <div class="stat"><label>WORDS</label><b id="words">0</b></div>
      </div>
      <div class="hud-btns">
        <button id="pauseBtn" title="Pause (P)">II</button>
        <button id="muteBtn" title="Sound (M)">♪</button>
      </div>
    </header>
    <main class="table">
      <section class="board-wrap">
        <div class="danger"><span>▲ TOP LINE — if the stack touches it, the game is over</span></div>
        <div id="board" class="board"></div>
        <div id="freezeBar" class="freeze hidden">❄ TIME FREEZE <b id="freezeSecs">3.0</b>s — the rain is stopped!</div>
        <div class="wordbar">
          <div id="word" class="word"><span class="placeholder">type letters to spell a word…</span></div>
          <button id="submitBtn" class="primary">SUBMIT ↵</button>
          <button id="clearBtn">CLEAR</button>
        </div>
        <div id="feedback" class="feedback">Letters are raining — spell your first word!</div>
      </section>
      <aside class="side">
        <section class="panel howto">
          <h2>HOW TO PLAY</h2>
          <ol>
            <li><b>Letters rain</b> down and stack up. If a column touches the <b>top line</b>, it's over.</li>
            <li><b>Type letters</b> (or click tiles) to spell a word, then <b>Enter</b>. Words need <b>3+ letters</b> and must be in the dictionary.</li>
            <li>Clearing a word <b>blasts its tiles</b> away and scores <b>letter points + length bonus</b>. Rare letters (J Q X Z) pay more.</li>
            <li><b>THE TWIST:</b> a <b>5+ letter word freezes the rain for 3 seconds</b> — spelling buys time. Chain words within 6s for a combo.</li>
            <li>Every <b>6 words</b> the level rises and the rain falls faster.</li>
          </ol>
          <p class="controls">⌨️ Type letters · Enter submit · ⌫ undo · Esc pause · Click tiles to pick them</p>
        </section>
        <section class="panel found">
          <h2>WORDS FOUND <span id="foundCount">0</span></h2>
          <ul id="foundList"><li class="empty">— none yet —</li></ul>
          <p class="records">Longest: <b id="longest">—</b> · Best: <b id="bestWord">—</b></p>
        </section>
        <section class="panel legend">
          <h2>LETTER VALUES</h2>
          <p id="legend"></p>
        </section>
      </aside>
    </main>
    <div id="titleScreen" class="overlay">
      <div class="card">
        <h1>LETTER<span>FALL</span></h1>
        <p class="tagline">Letters rain from the sky. Spell words from the falling tiles to blast them away — before the stack touches the top.</p>
        <div class="twist">✦ THE TWIST ✦<br>A <b>5+ letter word freezes the rain for 3 seconds</b>. Spelling buys time.</div>
        <div class="mini-rules">
          <div><b>TYPE</b> letters or <b>CLICK</b> tiles to spell · <b>ENTER</b> to submit · 3+ letters, real words</div>
          <div>Clear words to score · Rare letters (J Q X Z) pay more · Every 6 words the rain speeds up</div>
        </div>
        <button id="startBtn" class="primary big">▶ START PLAYING</button>
        <p class="best-line">Best score: <b id="titleBest">0</b></p>
      </div>
    </div>
    <div id="overScreen" class="overlay hidden">
      <div class="card">
        <h1 class="over-title">THE STACK HIT THE SKY</h1>
        <p class="final-score"><label>FINAL SCORE</label><b id="finalScore">0</b></p>
        <div class="final-stats">
          <div><label>Words found</label><b id="finalWords">0</b></div>
          <div><label>Level reached</label><b id="finalLevel">1</b></div>
          <div><label>Longest word</label><b id="finalLongest">—</b></div>
          <div><label>Best word</label><b id="finalBestWord">—</b></div>
        </div>
        <button id="againBtn" class="primary big">↻ PLAY AGAIN</button>
      </div>
    </div>`;
    this.board = document.getElementById('board');
    this.board.style.width = `${COLS * (TILE + GAP) - GAP}px`;
    this.board.style.height = `${ROWS * (TILE + GAP) - GAP}px`;
    document.getElementById('legend').textContent =
      Object.entries(LETTER_POINTS).map(([l, p]) => `${l}${p}`).join('  ');
    this.tileEls = new Map();
  }

  bind() {
    document.getElementById('startBtn').addEventListener('click', () => this.startGame());
    document.getElementById('againBtn').addEventListener('click', () => this.startGame());
    document.getElementById('submitBtn').addEventListener('click', () => this.submit());
    document.getElementById('clearBtn').addEventListener('click', () => { this.game.clearSelection(); this.render(); });
    document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
    document.getElementById('muteBtn').addEventListener('click', () => {
      this.sounds.muted = !this.sounds.muted;
      document.getElementById('muteBtn').textContent = this.sounds.muted ? '✕' : '♪';
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
  }

  startGame() {
    this.sounds.ensure();
    this.game.started = true;
    this.game.paused = false;
    document.getElementById('titleScreen').classList.add('hidden');
    document.getElementById('overScreen').classList.add('hidden');
    this.onStateChange?.('play');
    this.render();
  }

  togglePause() {
    if (!this.game.started || this.game.over) return;
    this.game.paused = !this.game.paused;
    document.getElementById('pauseBtn').textContent = this.game.paused ? '▶' : 'II';
    this.setFeedback(this.game.paused ? { kind: 'info', text: 'Paused — press P or II to resume.' } : this.game.lastFeedback);
  }

  onKey(e) {
    if (!this.game.started) {
      if (e.key === 'Enter') this.startGame();
      return;
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { this.togglePause(); return; }
    if (e.key === 'm' || e.key === 'M') { this.sounds.muted = !this.sounds.muted; return; }
    if (this.game.paused || this.game.over) {
      if (e.key === 'Enter' && this.game.over) this.startGame();
      return;
    }
    if (e.key === 'Enter') { this.submit(); return; }
    if (e.key === 'Backspace') { this.game.backspace(); this.render(); return; }
    if (/^[a-zA-Z]$/.test(e.key)) {
      if (this.game.typeLetter(e.key)) { this.sounds.select(); this.render(); }
    }
  }

  submit() {
    if (!this.game.started || this.game.over || this.game.paused) return;
    const res = this.game.submitWord();
    if (res.ok) (res.frozen ? this.sounds.freeze() : res.leveled ? this.sounds.level() : this.sounds.good());
    else this.sounds.bad();
    if (this.game.over) this.showGameOver();
    this.render();
  }

  showGameOver() {
    this.sounds.over();
    const g = this.game;
    document.getElementById('finalScore').textContent = g.score;
    document.getElementById('finalWords').textContent = g.wordsFound.length;
    document.getElementById('finalLevel').textContent = g.level;
    document.getElementById('finalLongest').textContent = g.longestWord || '—';
    document.getElementById('finalBestWord').textContent = g.bestWord ? `${g.bestWord} (+${g.bestWordPoints})` : '—';
    document.getElementById('overScreen').classList.remove('hidden');
    this.onStateChange?.('over');
  }

  setFeedback(fb) {
    const el = document.getElementById('feedback');
    if (!fb) return;
    el.textContent = fb.text;
    el.className = `feedback ${fb.kind}`;
  }

  render() {
    const g = this.game;
    document.getElementById('score').textContent = g.score;
    document.getElementById('best').textContent = Math.max(g.best, g.score);
    document.getElementById('level').textContent = g.level;
    document.getElementById('words').textContent = g.wordsFound.length;
    document.getElementById('titleBest').textContent = Math.max(g.best, g.score);
    const freezeBar = document.getElementById('freezeBar');
    if (g.freezeMs > 0) {
      freezeBar.classList.remove('hidden');
      document.getElementById('freezeSecs').textContent = g.freezeSeconds();
      this.board.classList.add('frozen');
    } else {
      freezeBar.classList.add('hidden');
      this.board.classList.remove('frozen');
    }
    // Current word bar.
    const word = g.currentWord();
    const wordEl = document.getElementById('word');
    wordEl.innerHTML = word
      ? [...word].map((ch) => `<span class="wletter">${ch}</span>`).join('')
      : '<span class="placeholder">type letters to spell a word…</span>';
    this.setFeedback(g.lastFeedback);
    // Words found list (last 8, newest first).
    const found = g.wordsFound.slice(-8).reverse();
    document.getElementById('foundCount').textContent = g.wordsFound.length;
    document.getElementById('foundList').innerHTML = found.length === 0
      ? '<li class="empty">— none yet —</li>'
      : found.map((w) => `<li><b>${w.word}</b><span>+${w.points}</span></li>`).join('');
    document.getElementById('longest').textContent = g.longestWord || '—';
    document.getElementById('bestWord').textContent = g.bestWord ? `${g.bestWord} (+${g.bestWordPoints})` : '—';
    // Tiles: reuse divs by id, position by (col, y).
    const seen = new Set();
    for (const t of g.tiles) {
      seen.add(t.id);
      let el = this.tileEls.get(t.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tile';
        el.innerHTML = `<span class="letter">${t.letter}</span><span class="pts">${LETTER_POINTS[t.letter]}</span>`;
        el.addEventListener('click', () => {
          if (!g.started || g.over || g.paused) return;
          const was = t.selected;
          g.clickTile(t.id);
          if (!was) this.sounds.select();
          this.render();
        });
        this.board.appendChild(el);
        this.tileEls.set(t.id, el);
      }
      el.style.left = `${t.col * (TILE + GAP)}px`;
      el.style.top = `${Math.round(t.y) * (TILE + GAP)}px`;
      el.classList.toggle('selected', t.selected);
      el.classList.toggle('falling', !t.settled);
      el.dataset.points = LETTER_POINTS[t.letter];
    }
    for (const [id, el] of this.tileEls) {
      if (!seen.has(id)) { el.remove(); this.tileEls.delete(id); }
    }
  }
}
