// Copies the game's static files into www/ for the Android (Capacitor) build.
// The game has no build step; this only gathers the files the app ships.
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
const SHIP = ['index.html', 'manifest.webmanifest', 'sw.js', 'assets', 'js', 'styles'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const item of SHIP) {
  const from = join(root, item);
  if (!existsSync(from)) throw new Error(`missing ${item}`);
  cpSync(from, join(out, item), { recursive: true });
}
console.log(`www/ ready (${SHIP.join(', ')})`);
