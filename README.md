# word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ltaobo75-sketch/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ltaobo75-sketch/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letterfall** — letters rain from the sky and stack up in 8 columns. Spell words from the falling tiles to blast them away before the stack touches the top line. A 5+ letter word freezes the rain for 3 seconds: spelling buys time.

## Rules

1. Letters rain down and stack up. If any column touches the top line, the game is over.
2. Type letters (or click tiles) to spell a word, then press Enter. Words need 3+ letters and must be in the dictionary (2,500+ common English words built in).
3. Clearing a word blasts its tiles away and scores letter points + a length bonus. Rare letters (J, Q, X, Z) pay more.
4. **The twist:** a 5+ letter word **freezes the rain for 3 seconds**. Chain words within 6 seconds for a combo bonus.
5. Every 6 words the level rises and the rain falls faster.

## Controls

- Type letters to pick tiles · Enter to submit · Backspace to undo a letter
- Click a tile to pick it (click a picked tile to unpick it and everything after it)
- P or Esc to pause · M to mute · Start button / Enter to begin

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No install, no network: static files only (`game/`), plus synthesized WebAudio blips. Screenshots in `screenshots/` are real renders of the game in desktop Chrome (`?shot=start|play|freeze|end&seed=N` stages each scene deterministically).

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
