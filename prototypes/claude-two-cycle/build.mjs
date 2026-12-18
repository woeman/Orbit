// Inlines campaign.js into index.src.html to make one self-contained page that
// opens on a phone with no network: prototypes/orbit-campaign.html
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const sim = readFileSync(join(here, 'campaign.js'), 'utf8');
const src = readFileSync(join(here, 'index.src.html'), 'utf8');
const out = src.replace('/*@@SIM@@*/', () => sim);
writeFileSync(join(here, '..', 'orbit-campaign.html'), out);
console.log('wrote prototypes/orbit-campaign.html', out.length, 'bytes');
