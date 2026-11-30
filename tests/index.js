// `npm test` runs `node --test tests/`. Node 22 resolves a directory argument to this file,
// so it simply pulls in every *.test.js next to it.
import { readdirSync } from 'node:fs';
const here = new URL('.', import.meta.url);
for (const f of readdirSync(here).filter(f => f.endsWith('.test.js')).sort()) await import(new URL(f, here));
