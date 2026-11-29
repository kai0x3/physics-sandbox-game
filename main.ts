// Topple Lab — hand-in program for the physics sandbox bounty (Node 22, standard library only).
//
// The game itself is the static site in game/ (game/index.html and the ES modules under
// game/src/); it plays offline in a desktop browser with no network request. This program
// hands it in: it copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json there, built by the vendored make.fun library in
// vendor/makefun-game.ts, exactly as the bounty's rules describe.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces for this bounty: the dossier's source text, the number and
// size of the screenshots, and the game tree's file count, total bytes and path length.
// Topple Lab sits far under every one of them.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: game, screenshots and dossier.json (${dossier.length} bytes) written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    // The grader keeps a failed run's output from the entrant, so this local run is where
    // a refusal has to be read: name it and fail loudly instead of handing in nothing.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
