[![Harbour Derby](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Harbour Derby — 5-a-side soccer

A complete 5-a-side soccer match in the browser: two teams of five (keeper, two
defenders, two forwards), a striped pitch with two goals, a two-minute clock, a
scoreboard, and a match that ends at full time. Harbour Blues defend the left
goal and attack the right; Market Reds do the opposite.

## How to play

- **WASD / arrow keys** — move the Blue player nearest the ball (control switches
  automatically to whoever is closest).
- **Shift** — sprint. Sprinting drains stamina; a tired player runs slower, so
  spend it on the break, not on the walk back.
- **Click** — pass toward the pointer. The ball leads the teammate nearest your
  click.
- **Space** — shoot at the far post of the goal you are attacking.
- **P** — pause.

The other nine players think for themselves: teammates hold their shape and
push up when you have the ball, the two nearest opponents press the carrier,
and the keepers guard their lines and catch anything they can reach. A defender
who gets tight will lunge for the ball — a missed lunge leaves them stumbling,
so pass early when you are pressed, or step past them. The crowd in the stands jumps when a goal goes in, and confetti falls on the
scorer's end.

## Running it

Serve the game locally (Node 22, no build step, no network):

```sh
node serve.ts
# open http://localhost:8080
```

Hand it in (the program copies `game/` and `screenshots/` to the output
directory and writes the dossier the judge reads):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged by the game itself: `?shot=start|play|goal|end&seed=1`
plays the real rules forward with an autopilot and paints a deterministic
frame, so every screenshot is a real moment from a real match. The title
screen plays a live demo match behind the menu.

## Structure

- `game/index.html` — the page: one canvas, one status line for screen readers.
- `game/src/config.js` — every tuning number and colour in one place.
- `game/src/random.js` — a seeded generator, so a seed replays the same match.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/formation.js` — where each side stands, leaning toward the ball.
- `game/src/world.js` — the match: physics, dribbling, passing, shooting,
  tackling, keepers, goals, the clock, stamina and the crowd.
- `game/src/render.js` — stands, pitch, players, ball, scoreboard and screens.
- `game/src/audio.js` — kicks, whistles and crowd noise, synthesised in code.
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — boot and the one loop; title, play, pause, full time.
- `main.ts` — copies the game and screenshots out and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the four screenshot scenes and their query strings.
- `vendor/makefun-game.ts` — the kit's own dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
