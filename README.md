# Emberfall Duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) [![rank](https://make.fun/badge/best-card-game-20261218-0000/qsc985/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) [![reward](https://make.fun/badge/best-card-game-20261218-0000/qsc985/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A three-lane card duel against Mira, the Ash Warden — whose hand is face up.
Out-read her, rally your factions, and break her 24 life before she breaks yours.

![Mid-duel table](screenshots/1-play.jpg)

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no dependencies.

- **Play cards:** each round your energy grows (3◆ up to 8◆) and refills.
  Click a card in your hand, then click a lane to play it there (max 3 per lane).
  Keyboard: `1`–`8` selects a card, `Q`/`W`/`E` plays it into a lane,
  `Space` ends the turn, `Esc` deselects, `M` mutes.
- **Strike across:** when you end your turn, each of your cards hits the first
  enemy card in its lane — or Mira herself if that lane is open. Then Mira
  plays from her face-up hand (her intent is announced above it) and strikes back.
- **Factions:** Ember (orange flame), Tide (blue wave), Thorn (green leaf) and
  Star (violet star, wild). A card in its home lane — Ember Rise, Tide Hollow,
  Thorn Vale — strikes for +1⚔, and two or more kin in one lane rally each
  other for another +1⚔.
- **Abilities:** Shield blocks the first hit, Splash wounds the whole lane,
  Insight draws, Mend heals your hero 3, Thorns punishes attackers, Spark zaps
  a lane on arrival.
- **Win:** reduce Mira from 24♥ to 0. After 12 rounds the healthier hero wins.

## Layout

- `game/index.html` + `game/styles.css` — the table
- `game/src/cards.js` — factions and the 20-card pool
- `game/src/engine.js` — match state, combat, rallies
- `game/src/ai.js` — Mira's readable, greedy lane play
- `game/src/render.js` — cards, lanes, hands, title/end screens
- `game/src/sound.js` — synthesized WebAudio bleeps (no audio files)
- `game/src/main.js` — input, turn flow, `?shot=` screenshot scenes
- `main.ts` — copies `game/` + `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Deterministic scenes for screenshots: `game/index.html?shot=play|title|win|lose&seed=7`.

## License

MIT — see [LICENSE](LICENSE).
