# Bend It — curl your shots around the keeper

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/reyhanajasi/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/reyhanajasi/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that plays offline in a desktop browser.
One twist: after you shoot, hold a direction to bend the ball around the
keeper (aftertouch curl). Passing, sprint stamina, pressing AI teammates and
opponents, diving keepers, a reacting crowd, and a 3:00 match clock that runs
to full time.

Controls: WASD / arrows to move, Space to pass, K or click to shoot, Shift
to sprint. Hold a direction after shooting to bend it.

## Run it

Open `game/index.html` in a desktop browser and play. No build step, no
network requests, no external files — everything the game needs is under
`game/`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `dossier.json`.

## Layout

- `game/index.html` — page shell that loads the game
- `game/src/config.js` — tuning constants (pitch, clock, stamina, curl)
- `game/src/world.js` — match state: teams, score, clock, kickoff/restart
- `game/src/input.js` — keyboard and mouse controls
- `game/src/physics.js` — ball movement, collisions, curl
- `game/src/ai.js` — teammate runs, opponent pressing, keeper diving
- `game/src/render.js` — pitch, players, ball trail, scoreboard, crowd
- `game/src/shots.js` — shooting and aftertouch curl
- `game/src/audio.js` — WebAudio whistles, kicks, and crowd reactions
- `game/src/main.js` — game loop and wiring
- `main.ts` — submission builder (copies game + screenshots, writes dossier)
- `vendor/makefun-game.ts` — make.fun kit file, unmodified

## Screenshots

![Kickoff — full pitch, scoreboard 0-0, clock 3:00](screenshots/1-cover.jpg)
![Build-up — passing lane with sprint stamina](screenshots/2-buildup.jpg)
![Curl shot — ball bending toward goal, keeper diving](screenshots/3-curl.jpg)
![Goal — crowd reacting at full time](screenshots/4-goal.jpg)

## License

MIT — see LICENSE.
