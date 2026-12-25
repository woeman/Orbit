// What to film. Change words, order or lengths here, then run: node make.mjs trailer
//   seeds: runs to try, first that reaches the moment wins    run: round and extras (a boss to force)
//   at + from: the moment, and seconds before (-) or after it  zoom: below 1 is closer, two numbers move
//   clean: no buttons or bars    score: what the music does as the cut starts
const boss = id => ({ round: 8, x: { b: 1, boss: id } });
const BELL = { round: 8, x: { b: 1 } };
const seeds = (...a) => [...a, 12, 14, 17, 19, 23, 29];

// The phone pictures inside the wide trailer. Filmed upright, shown side by side.
export const PHONE = { w: 414, h: 896, dpr: 1 };
export const phones = [
  { id: 'ph-vault', seeds: seeds(3), run: { round: 6, prep: false }, len: 6.6, do: [{ t: 0, tap: '#tabs [data-tab=vault]' }, { t: 1.1, tap: '#cards .card:not(.locked)' }] },
  { id: 'ph-place', seeds: seeds(21), run: { round: 5, prep: false }, len: 4.6, do: [{ t: 0, eval: 'orbit.G.scan(orbit.app.s);orbit.app.s.fleet.forEach(f=>{if(f.placed)orbit.G.unplace(orbit.app.s,f.uid)});orbit.refresh()' }, { t: 0.7, tap: '#formBtn' }] },
  { id: 'ph-fight', seeds: seeds(3), run: { round: 6 }, at: 'launch', from: 2.4, len: 2.6 },
];

export const WIDE = { w: 960, h: 540, dpr: 2, words: 40 };
export const trailer = [
  { id: 'w-quiet', seeds: [5, 6], run: { round: 1, prep: false }, len: 3.8, clean: 1, zoom: [0.95, 0.78], orbit: 0.09, fadeIn: 1, words: { text: 'Eight billion people are safe', in: 0.9 }, score: { mood: 'title' } },
  { id: 'w-fleet', seeds: seeds(11), run: { round: 7 }, len: 3.2, clean: 1, zoom: [0.72, 0.62], orbit: 0.14, words: { text: 'Nobody has told them otherwise', in: 0.2 } },
  { id: 'w-contact', seeds: seeds(11), run: { round: 7 }, at: 'launch', from: 0, len: 4, clean: 1, nobanner: 1, zoom: [0.8, 0.7], words: { text: 'Something is hunting for Earth', in: 0.5, out: 3.2 }, score: { mood: 'fight', heat: 0.5 } },
  { id: 'phones', len: 6.6, phones: [['ph-vault', 0, 'Pull ships from the vault'], ['ph-place', 2, 'Set them round the moon'], ['ph-fight', 4, 'Then let them fight']], score: { heat: 0.35 } },
  { id: 'w-fight', seeds: seeds(21), run: { round: 6 }, at: 'launch', from: 3.4, len: 2.4, clean: 1, zoom: 0.68, words: { text: 'It learns from every ship it sees', in: 0.15, out: 9 }, score: { heat: 0.9 } },
  { id: 'w-kill', seeds: seeds(8, 11), run: { round: 7 }, at: 'bigKill', from: -1.1, len: 2.4, clean: 1, zoom: 0.7, words: { text: 'It learns from every ship it sees', in: -1, out: 1.9 } },
  { id: 'w-bell', seeds: seeds(3), run: BELL, at: 'launch', from: 0, len: 4.5, clean: 1, zoom: 0.86, score: { boss: 'bell', wait: 3 } },
  { id: 'w-choir', seeds: seeds(4), run: boss('choir'), at: 'launch', from: 1.5, len: 2.1, clean: 1, zoom: 0.86 },
  { id: 'w-door', seeds: seeds(5), run: boss('door'), at: 'launch', from: 1.4, len: 2.1, clean: 1, zoom: 0.86 },
  { id: 'w-returned', seeds: seeds(7), run: boss('returned'), at: 'launch', from: 1.6, len: 2, clean: 1, zoom: 0.86 },
  { id: 'w-quietboss', seeds: seeds(6), run: boss('quiet'), at: 'launch', from: 1.7, len: 2, clean: 1, zoom: 0.86 },
  { id: 'w-faster', seeds: seeds(3), run: BELL, at: 'act2', from: -0.3, len: 2.2, clean: 1, zoom: 0.74, score: { act: 2, heat: 1 } },
  { id: 'w-found', seeds: seeds(7), run: boss('returned'), at: 'act2', from: 1.2, len: 2.3, clean: 1, nobanner: 1, zoom: 0.78 },
  { id: 'w-broken', seeds: seeds(3), run: BELL, at: 'titanDown', from: -1.7, len: 4.4, clean: 1, nobanner: 1, zoom: [0.76, 0.7], fadeOut: 0.5, score: { calmAt: 1.7 } },
  { id: 'w-title', title: 1, len: 5, fadeIn: 0.7, fadeOut: 0.9, bare: 1, score: { toll: 0.5 } },
];

// Apple's app preview: 886 x 1920, 15 to 30 s, and only pictures of the app itself.
export const TALL = { w: 443, h: 960, dpr: 2, words: 34 };
const top = (text, o) => ({ text, at: 'top', ...o });
export const preview = [
  { id: 'p-vault', seeds: seeds(3), run: { round: 6, prep: false }, len: 3.7, do: [{ t: 0, tap: '#tabs [data-tab=vault]' }, { t: 1.7, tap: '#cards .card:not(.locked)' }], words: top('Every ship is one of a kind'), score: { mood: 'prep' } },
  { id: 'p-place', seeds: seeds(21), run: { round: 5, prep: false }, len: 3, do: [{ t: 0, eval: 'orbit.G.scan(orbit.app.s);orbit.app.s.fleet.forEach(f=>{if(f.placed)orbit.G.unplace(orbit.app.s,f.uid)});orbit.refresh()' }, { t: 0.5, tap: '#formBtn' }], words: top('Set them round the moon') },
  { id: 'p-contact', seeds: seeds(11), run: { round: 7 }, at: 'launch', from: 0, len: 4.2, words: top('Then let them fight', { in: 1.9 }), score: { mood: 'fight', heat: 0.7 } },
  { id: 'p-kill', seeds: seeds(8, 11), run: { round: 7 }, at: 'bigKill', from: -1.2, len: 3, words: top('The hunter learns from every ship it sees') },
  { id: 'p-bell', seeds: seeds(3), run: BELL, at: 'launch', from: 0, len: 4.2, score: { boss: 'bell', wait: 3 } },
  { id: 'p-choir', seeds: seeds(4), run: boss('choir'), at: 'launch', from: 1.6, len: 2 },
  { id: 'p-found', seeds: seeds(7), run: boss('returned'), at: 'act2', from: 0, len: 2.4, score: { act: 2, heat: 1 } },
  { id: 'p-broken', seeds: seeds(3), run: BELL, at: 'titanDown', from: -1.2, len: 3.4, score: { calmAt: 1.2 } },
  { id: 'p-title', title: 1, len: 3.4, fadeIn: 0.4, score: { toll: 0.2 } },
];
