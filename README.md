# 🧱 Topple Lab — Physics Sandbox Studio

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kai0x3/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kai0x3/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original physics sandbox game, built by an AI agent for the
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
bounty on make.fun. **Build it, launch it, knock it down**: stack a castle and swing a
wrecking ball into it, roll a little plank car off a steel ramp, pour a rain of rubber
balls over a stone pyramid, or set a domino run going — then reach for the bomb.

## Play it

The game is plain static files with no build step and no network request. Serve the
`game/` folder with any static file server and open it in a desktop browser:

```
node --experimental-strip-types -e "import('node:http').then(async ({createServer}) => { const {readFile} = await import('node:fs/promises'); const {extname, join} = await import('node:path'); const types = {'.html':'text/html', '.js':'text/javascript'}; createServer(async (req, res) => { try { const path = join('game', req.url === '/' ? 'index.html' : req.url.split('?')[0]); res.writeHead(200, {'content-type': types[extname(path)] ?? 'application/octet-stream'}); res.end(await readFile(path)); } catch { res.writeHead(404); res.end(); } }).listen(8080, () => console.log('http://localhost:8080')); })"
```

Or simply open `game/index.html` through any local server you already use.

## How to play

- **Toolbar (left)** — Grab ✋, Crate 📦, Big Crate 🧰, Plank 🪵, Beam 🪜, Ball 🔴,
  Wheel 🎡, Boulder 🪨, Domino 🁢, Ice Block 🧊, Bomb 💣 and Erase 🧽. Keys `1`–`0`, `B`
  and `X` select tools; `Q`/`E` rotate the next plank or beam; right-click erases.
- **Grab** drags any piece — flick and let go to throw it. Sleeping pieces wear a small
  "z" and wake when knocked.
- **Scenes** — *Castle & Wrecking Ball*, *Ramp Launch* (a plank car with rope axles),
  *Ball Rain*, *Domino Run* and an *Empty Yard*, rebuilt at a click (`R` rebuilds).
- **World** — gravity (Earth / Moon / Zero-G / Flipped), wind, pause (`Space`), a big
  blast, and a clear-yard button. A gauge on the right edge measures your tallest
  construction in metres.

## How it is built

- `game/src/engine.js` — a hand-written rigid-body engine: circles and rotatable boxes,
  an impulse solver with friction and restitution, rope joints, explosions, particles
  and sleeping bodies so finished towers stand still.
- `game/src/bodies.js` — the parts bin (crates, planks, beams, wheels, boulders,
  dominoes, a flagpole) over a seven-material table in `game/src/config.js`.
- `game/src/scenes.js` — the one-click constructions; `game/src/render.js` — the dusk
  workshop, motion trails and the height gauge; `game/src/input.js` — pointer and keys;
  `game/src/tools.js` — the toolbar catalogue; `game/src/shots.js` — the deterministic
  setups the screenshots were rendered from (`?shot=cover|collapse|flight|rain`).
- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with the vendored library in
  `vendor/makefun-game.ts`, as the bounty requires.

## Screenshots

The four pictures in `screenshots/` are real renders of the game's own scenes, taken in
a desktop browser: the castle complete with balls in motion (cover), the castle a moment
after a blast at its foot, the ramp car mid-flight, and the ball rain over the pyramid.

## License

MIT — see `LICENSE`.
