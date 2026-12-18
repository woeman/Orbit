// Inlines sim.js into index.src.html to make one self-contained page that
// opens on a phone with no network: prototypes/orbit-two-cycle.html
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const sim = readFileSync(join(here, 'sim.js'), 'utf8');
const src = readFileSync(join(here, 'index.src.html'), 'utf8');
const out = src.replace('/*@@SIM@@*/', () => sim);
writeFileSync(join(here, '..', 'orbit-two-cycle.html'), out);
console.log('wrote prototypes/orbit-two-cycle.html', out.length, 'bytes');
