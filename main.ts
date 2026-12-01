// Emberwood — the entrypoint (Node 22, standard library only). It hands the game
// in: copy game/ and screenshots/ from beside this file to /output, then write
// /output/dossier.json with the kit's vendored buildDossier, the summary the
// judge reads. Run it locally with MAKEFUN_OUTPUT_DIR=out node main.ts; the
// grader runs it twice and both runs must write the same bytes.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    for (const line of listProblems(out)) console.error(`  ${line}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// ---- local pre-flight: the problems buildDossier would refuse on, in plain words ----
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function walkGame(dir: string, rel: string, found: { files: number; bytes: number; paths: string[] }): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) {
      found.paths.push(path);
      walkGame(join(dir, entry.name), path, found);
    } else if (entry.isFile()) {
      found.files += 1;
      found.bytes += lstatSync(join(dir, entry.name)).size;
      found.paths.push(path);
    } else {
      found.paths.push(`${path} (not a plain file)`);
    }
  }
}

function listProblems(outDir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(outDir, 'game');
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
    return problems;
  }
  const tree = { files: 0, bytes: 0, paths: [] as string[] };
  walkGame(gameDir, '', tree);
  const entries = tree.paths.length;
  if (entries > 993) problems.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (tree.bytes > 50331648) problems.push(`dossier cap: game/ files total ${tree.bytes} bytes (max 50331648)`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) problems.push('dossier: game/index.html is missing');
  else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) problems.push('dossier cap: game/index.html is over 1 MiB');
  const long = tree.paths.filter((p) => Buffer.byteLength(p) > 1000);
  if (long.length > 0) problems.push(`dossier cap: ${long.length} path(s) under game/ over 1000 bytes`);

  const shotsDir = join(outDir, 'screenshots');
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
  if (shots.length > Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
    problems.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
  }
  const maxShot = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name} has an illegal name`);
    }
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > maxShot) problems.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${maxShot})`);
  }
  return problems;
}
