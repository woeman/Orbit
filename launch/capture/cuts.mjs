// What to film. Change words, order or lengths here, then run: node make.mjs trailer
//   seeds: runs to try, first that reaches the moment wins    run: round and extras (a boss to force)
//   at + from: the moment, and seconds before (-) or after it  zoom: below 1 is closer, two numbers move
//   clean: no buttons or bars    say: [second, a line the hunter has recorded]    radio: keep what is said in the fight
//   score: what the music does as the cut starts
const boss = id => ({ round: 8, x: { b: 1, boss: id } });
const BELL = { round: 8, x: { b: 1 } };
const field = (round, id) => ({ round, x: { f: 1, fields: { [round]: id } } }); // a battlefield to force
const IAPETUS = (round, o) => ({ camp: 1, round, ...o }), LAMP = IAPETUS(6);
const seeds = (...a) => [...a, 12, 14, 17, 19, 23, 29];

// The phone pictures inside the wide trailer. Filmed upright, shown side by side.
export const PHONE = { w: 414, h: 896, dpr: 1 };
export const phones = [
  { id: 'ph-vault', seeds: seeds(3), run: { round: 6, prep: false }, len: 6.6, do: [{ t: 0, tap: '#tabs [data-tab=vault]' }, { t: 1.1, tap: '#cards .card:not(.locked)' }] },
  { id: 'ph-place', seeds: seeds(21), run: { round: 5, prep: false }, len: 4.6, do: [{ t: 0, eval: 'orbit.G.scan(orbit.app.s);orbit.app.s.fleet.forEach(f=>{if(f.placed)orbit.G.unplace(orbit.app.s,f.uid)});orbit.refresh()' }, { t: 0.7, tap: '#formBtn' }] },
  { id: 'ph-fight', seeds: seeds(3), run: { round: 6 }, at: 'launch', from: 2.4, len: 2.6 },
  { id: 'ph-route', seeds: seeds(5), run: IAPETUS(2, { route: true, path: ['depot'] }), len: 6.6, do: [{ t: 1.4, tap: '#war .site.can:not(.sel)' }] },
  { id: 'ph-storm', seeds: seeds(5), run: IAPETUS(3, { path: ['depot', 'shelf'] }), at: 'launch', from: 4.2, len: 4.6 },
  { id: 'ph-rivals', title: 1, do: [{ t: 0, eval: 'orbit.Rivals.debug.list().met=1;orbit.Rivals.open()' }, { t: 1.2, tap: '.rv-row.climb' }], len: 2.6 },
];

export const WIDE = { w: 960, h: 540, dpr: 2, words: 40 };
export const trailer = [
  { id: 'w-quiet', seeds: [5, 6], run: { round: 1, prep: false }, len: 3.8, clean: 1, zoom: [0.95, 0.78], orbit: 0.09, fadeIn: 1, words: { text: 'Eight billion people are safe', in: 0.9 }, score: { mood: 'title' } },
  { id: 'w-fleet', seeds: seeds(11), run: { round: 7 }, len: 3.2, clean: 1, zoom: [0.72, 0.62], orbit: 0.14, words: { text: 'Nobody has told them otherwise', in: 0.2 } },
  { id: 'w-contact', seeds: seeds(11), run: { round: 7 }, at: 'launch', from: 0, len: 5, clean: 1, nobanner: 1, zoom: [0.8, 0.68], words: { text: 'Something is hunting for Earth', in: 0.4, out: 2.5 }, say: [[2.8, 'You are not new to me.']], score: { mood: 'fight', heat: 0.5 } },
  { id: 'phones', len: 6.6, phones: [['ph-vault', 0, 'Pull ships from the vault'], ['ph-place', 2, 'Set them round the moon'], ['ph-fight', 4, 'Then let them fight']], score: { heat: 0.35 } },
  { id: 'w-fight', seeds: seeds(21), run: { round: 6 }, at: 'launch', from: 3.4, len: 2.4, clean: 1, zoom: 0.68, words: { text: 'It learns from every ship it sees', in: 0.15, out: 9 }, score: { heat: 0.9 } },
  { id: 'w-kill', seeds: seeds(8, 11), run: { round: 7 }, at: 'bigKill', from: -1.1, len: 2.4, clean: 1, zoom: 0.7, words: { text: 'It learns from every ship it sees', in: -1, out: 1.9 } },
  { id: 'w-vents', seeds: seeds(7), run: field(4, 'geysers'), at: 'launch', from: 4.3, len: 2.6, clean: 1, zoom: 0.72, words: { text: 'The moon joins the fight', in: 0.1, out: 9 }, score: { heat: 0.8 } },
  { id: 'w-station', seeds: seeds(3), run: field(6, 'station'), at: 'launch', from: 16.9, len: 2.6, clean: 1, zoom: 0.72, words: { text: 'The moon joins the fight', in: -1, out: 1.2 } },
  { id: 'w-iapetus', seeds: seeds(4), run: IAPETUS(5), at: 'launch', from: 0, len: 3.8, clean: 1, nobanner: 1, zoom: [0.8, 0.66], words: { text: 'Take the war to Iapetus', in: 0.3 }, score: { moon: 'iapetus', mood: 'fight', heat: 0.5 } },
  { id: 'phones-2', len: 6.6, phones: [['ph-route', 0, 'Choose your way'], ['ph-storm', 2, 'What you lose stays lost'], ['ph-rivals', 4, 'Thirteen rivals study you']] },
  { id: 'w-bell', seeds: seeds(3), run: BELL, at: 'launch', from: 0, len: 4.5, clean: 1, zoom: 0.86, say: [[0.35, 'I bring the Grave Bell because the earlier answers were incomplete.']], score: { boss: 'bell', wait: 3 } },
  { id: 'w-choir', seeds: seeds(4), run: boss('choir'), at: 'launch', from: 1.5, len: 2.1, clean: 1, zoom: 0.86 },
  { id: 'w-door', seeds: seeds(5), run: boss('door'), at: 'launch', from: 1.4, len: 2.1, clean: 1, zoom: 0.86 },
  { id: 'w-returned', seeds: seeds(7), run: boss('returned'), at: 'launch', from: 1.6, len: 2, clean: 1, zoom: 0.86 },
  { id: 'w-quietboss', seeds: seeds(6), run: boss('quiet'), at: 'launch', from: 1.7, len: 2, clean: 1, zoom: 0.86 },
  { id: 'w-lamp', seeds: seeds(3), run: LAMP, at: 'launch', from: 1.6, len: 2.1, clean: 1, zoom: 0.86 },
  { id: 'w-faster', seeds: seeds(3), run: BELL, at: 'act2', from: -0.3, len: 2.2, clean: 1, zoom: 0.74, score: { act: 2, heat: 1 } },
  { id: 'w-found', seeds: seeds(7), run: boss('returned'), at: 'act2', from: 1.2, len: 2.3, clean: 1, nobanner: 1, zoom: 0.78 },
  { id: 'w-broken', seeds: seeds(3), run: BELL, at: 'titanDown', from: -1.7, len: 5.6, clean: 1, nobanner: 1, zoom: [0.76, 0.68], fadeOut: 0.5, say: [[2.5, 'Good. That was the part I was missing.']], score: { calmAt: 1.7 } },
  { id: 'w-title', title: 1, len: 5, fadeIn: 0.7, fadeOut: 0.9, bare: 1, score: { toll: 0.5 } },
];

// Apple's app preview: 886 x 1920, 15 to 30 s, and only pictures of the app itself.
export const TALL = { w: 443, h: 960, dpr: 2, words: 34 };
const top = (text, o) => ({ text, at: 'top', ...o });
export const preview = [
  { id: 'p-vault', seeds: seeds(3), run: { round: 6, prep: false }, len: 3.4, do: [{ t: 0, tap: '#tabs [data-tab=vault]' }, { t: 1.6, tap: '#cards .card:not(.locked)' }], words: top('Every ship is one of a kind'), score: { mood: 'prep' } },
  { id: 'p-place', seeds: seeds(21), run: { round: 5, prep: false }, len: 2.6, do: [{ t: 0, eval: 'orbit.G.scan(orbit.app.s);orbit.app.s.fleet.forEach(f=>{if(f.placed)orbit.G.unplace(orbit.app.s,f.uid)});orbit.refresh()' }, { t: 0.4, tap: '#formBtn' }], words: top('Set them round the moon') },
  { id: 'p-contact', seeds: seeds(11), run: { round: 7 }, at: 'launch', from: 0, len: 3.9, words: top('Then let them fight', { in: 1.8 }), score: { mood: 'fight', heat: 0.7 } },
  { id: 'p-kill', seeds: seeds(8, 11), run: { round: 7 }, at: 'bigKill', from: -1.2, len: 2.8, words: top('The hunter learns from every ship it sees') },
  { id: 'p-storm', seeds: seeds(5), run: IAPETUS(3, { path: ['depot', 'shelf'] }), at: 'launch', from: 4.4, len: 2.8, words: top('Cross the ice of Iapetus'), score: { moon: 'iapetus' } },
  { id: 'p-bell', seeds: seeds(3), run: BELL, at: 'launch', from: 0, len: 4.6, say: [[0.35, 'I bring the Grave Bell because the earlier answers were incomplete.']], score: { boss: 'bell', wait: 3 } },
  { id: 'p-lamp', seeds: seeds(3), run: LAMP, at: 'launch', from: 1.6, len: 1.9 },
  { id: 'p-broken', seeds: seeds(3), run: BELL, at: 'titanDown', from: -1, len: 4.5, say: [[1.5, 'Good. That was the part I was missing.']], score: { act: 2, heat: 1, calmAt: 1 } },
  { id: 'p-title', title: 1, len: 3.2, fadeIn: 0.4, score: { toll: 0.2 } },
];

// Store screenshots, in the order the stores show them. Google takes eight, so the last two are Apple's alone.
export const shots = [
  { id: '01-hold', seeds: seeds(3), run: BELL, at: 'launch', from: 6, eyebrow: 'Auto-battler · hold the ice', words: 'Hold the moon. Keep Earth hidden.' },
  { id: '02-vault', seeds: seeds(3), run: { round: 6, prep: false }, do: [{ tap: '#tabs [data-tab=vault]' }], eyebrow: 'The vault', words: 'Every ship is one of a kind' },
  { id: '03-fight', seeds: seeds(11), run: { round: 7 }, at: 'launch', from: 3.1, eyebrow: 'The fight', words: 'Set your fleet, then watch it fight' },
  { id: '04-hunter', seeds: seeds(21), run: { round: 6, prep: false }, do: [{ tap: '#scanBtn', wait: 1800 }], eyebrow: 'The hunter', words: 'It learns from every ship it sees' },
  { id: '05-boss', seeds: seeds(3), run: BELL, at: 'launch', from: 2.2, eyebrow: 'The last wave', words: 'Six bosses, each with its own rule' },
  { id: '06-iapetus', k: { 'google-phone': 2 }, seeds: seeds(5), run: IAPETUS(2, { route: true, path: ['depot'] }), eyebrow: 'The war for Saturn · Iapetus', words: 'Choose your way. What you lose stays lost.' },
  { id: '07-storm', seeds: seeds(5), run: IAPETUS(3, { path: ['depot', 'shelf'] }), at: 'launch', from: 5.4, eyebrow: 'Living battlefields', words: 'The moon joins the fight' },
  { id: '08-rivals', title: 1, do: [{ eval: 'orbit.Rivals.debug.list().met=1;orbit.Rivals.open()', wait: 900 }], eyebrow: 'Rivals', words: 'Thirteen rivals study how you beat them' },
  { id: '09-ship', apple: 1, seeds: seeds(3), run: { round: 6 }, do: [{ eval: "orbit.openSheet({uid:orbit.app.s.fleet.filter(f=>f.placed).sort((a,b)=>b.refits.length-a.refits.length)[0].uid})", wait: 900 }], eyebrow: 'Refits', words: 'Rebuild your ships between waves' },
  { id: '10-title', apple: 1, title: 1, eyebrow: 'Play offline · no ads · no tracking', words: 'Eight waves. One secret.' },
];
export const STORES = {
  'apple-iphone-6.9': { W: 1320, H: 2868, k: 3, phone: true },
  'apple-ipad-13': { W: 2064, H: 2752, k: 2 },
  'google-phone': { W: 1080, H: 1920, k: 2.5, phone: true },
  'google-tablet': { W: 1440, H: 2560, k: 2 },
};
