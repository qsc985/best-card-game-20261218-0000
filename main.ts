// Emberfall Duels — hand-in program for the make.fun card-game bounty.
//
// The playable game lives beside this file in game/ (plain static files,
// opened offline in a desktop browser) and its screenshots in screenshots/.
// This program copies both folders into the output directory and writes
// dossier.json there with the vendored make.fun library, which is what the
// judge reads. It runs on Node 22 with the standard library only.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes; the rest make this program refuse locally exactly what the scorer
// would refuse (a fifth screenshot, an oversized image, an overgrown game/).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const source = join(here, name);
  const target = join(outputDir, name);
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) {
    cpSync(source, target, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
copyIntoOutput('screenshots');

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('Emberfall Duels: game/index.html is missing beside main.ts');
  process.exitCode = 1;
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Emberfall Duels: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Emberfall Duels: dossier refused — ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
