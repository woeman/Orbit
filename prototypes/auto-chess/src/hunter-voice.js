// What the hunter says: one line a round. Everything it says must be true of
// the fleet it last fought, so each group of lines has a test of its own.
import GROK from '../../../docs/lore/grok/auto-chess/hunter-lines.json' with { type: 'json' };
import { RULES } from './data.js';
import { BEARINGS, LOW, dot } from './geo.js';
import { rng, hashStr } from './sim.js';

// {ship} is a real ship from its record.
const NEW = {
  met: ['You are not new to me.', 'You again. The moon is the same. So are you.', 'I kept my notes from last time.'],
  metShip: ['I remember {ship}. I have been expecting it.', 'Last time it was {ship}. I made room for it in the record.'],
  ranged: ['{ship} has not moved. I have finished measuring.', 'I no longer aim at {ship}. I aim at where it stays.', 'Leave {ship} where it is. It saves me the search.', 'The same cell again. I know the distance to {ship} now.'],
  grudge: ['{ship} broke more of mine than the rest. I would like to see it closely.', 'I have told the others about {ship}.', 'The rest of your fleet can wait. {ship} cannot.', 'I built this one with {ship} in mind.'],
  spoiled: ['You moved. I had been so sure of you.', 'You moved {ship}. So you do read what I say.', 'The cell was empty when I fired on it. I am learning that too.'],
  nest: ['You keep them close to the light. It makes the light easy to find.', 'Everything you have is in one place. I only need one place.', 'You guard the ice so closely that I can hear it through you.', 'Nobody watches the other side of the moon. I have left something there before.'],
  turn: ['That did not work. I have stopped doing it.', 'I was hunting you the wrong way.', 'You have been teaching me. I would like to show you.'],
  heard: ['It had time to listen. It told me a little.', 'I left one behind to hear you. It heard enough.'],
};
// Players read this one as nonsense.
const DROP = /sentence I can finish later/;
// Lines about Shades and Lances by name need those ships; the others only need
// the habit.
const NAMES_SHADE = /Shade|loak|Dark hulls/, NAMES_LANCE = /Lance|long guns|long shots|High guns/;
const STILL = /Same fleet|returned every ship|Repetition|does not change|spent no Energy|arrangement twice|Unmoved hulls/;

// Lines that promise something must match the wave that is coming.
function kept(l, w, last, colonyDir, fleet) {
  const sends = k => w.ships.some(x => x.pattern === k);
  if (/Warden|Pickets there/.test(l)) return sends('warden');
  if (/Seekers/.test(l)) return sends('seeker');
  if (/already measured/.test(l)) return w.ranged.some(c => c.shell === LOW && fleet.some(f => f.uid === c.uid && f.roles.includes('picket')));
  if (/masts/.test(l)) return w.ships.some(x => x.refits.includes('mast'));
  if (/longer guns/.test(l)) return w.ships.some(x => x.roles.includes('lance'));
  if (/goes round|both faces/.test(l)) return w.plan === 'pincer' && !!last && last.ambushed > 0;
  if (/from the far side|behind the moon/.test(l)) return !!last && last.ambushed > 0;
  if (/come from its side/.test(l)) return dot(BEARINGS[w.approach].dir, colonyDir) > 0.5;
  if (/keep a reserve/.test(l)) return w.plan === 'reserve';
  if (/I come from there/.test(l)) return w.plan !== 'feint';
  return true;
}
export function pickVoice(s, h, colonyDir) {
  const last = s.memory[s.memory.length - 1], w = s.wave, r = rng(hashStr(s.seed + ':' + s.round + ':voice'));
  const subjects = [], add = (name, all, ship) => { const lines = all.filter(l => kept(l, w, last, colonyDir, s.fleet)); if (lines.length) subjects.push({ name, lines, ship }); };
  const has = role => !!last && (last.had ? last.had[role] : last.roles[role]) >= 1, d = s.dossier;
  // The most particular things first: they are the ones that unsettle.
  if (!last && d) { if (d.foe) add('metShip', NEW.metShip, d.foe); add('met', NEW.met); }
  const was = s.lastRanged || [], moved = last && was.find(c => { const now = last.cells && last.cells.find(o => o.uid === c.uid); return now && (now.cell !== c.cell || now.shell !== c.shell); });
  if (moved) add('spoiled', NEW.spoiled, moved.name);
  if (w.ranged.length) add('ranged', NEW.ranged, w.ranged[0].name);
  if (w.grudge) add('grudge', NEW.grudge, w.grudge.name);
  const e = s.history[s.history.length - 1];
  if (e && e.heard > 0) add('heard', NEW.heard);
  // It may only claim to have changed if the wave that is coming shows it.
  if (e && e.result === 'win' && s.lastMind && s.lastMind !== w.mind && e.plan !== w.plan) { if (h.fights > 1) add('turn', NEW.turn); } // one fight is too few to have been wrong about
  if (last && last.nest >= 0.7 && last.seen >= 2 && h.fights >= 2) add('nest', NEW.nest.filter(l => !/left something there/.test(l) || s.planLog.includes('listen')));
  if (s.colony.known) {
    const hit = s.history.some(x => x.colonyDamage > 0);
    add('colony', GROK.colony.filter(l => !DROP.test(l) && (/bearing now|did not know where/.test(l) ? !!(e && e.colonyFound) && (s.defences.length > 0 || !/Your defence/.test(l)) : /scar|page I keep/.test(l) ? hit : /patched/.test(l) ? !!s.colonyPatched : true)));
  }
  if (has('shade') && h.shade >= 1) add('shade', GROK.shade);
  else if (last && last.ambushed && h.hidden >= 0.34) add('shade', GROK.shade.filter(l => !NAMES_SHADE.test(l)));
  if (has('lance') && h.lance >= 1.6) add('lance', GROK.lance);
  else if (last && last.highFrac >= 0.5 && h.high >= 0.6) add('lance', GROK.lance.filter(l => !NAMES_LANCE.test(l)));
  if (has('picket') && h.picket >= 1.6) add('picket', GROK.picket);
  if (has('harrier') && h.harrier >= 1.6) add('harrier', GROK.harrier);
  if (s.lastScanned) add('scans', GROK.scans);
  const f = s.formations || [], repeated = f.length >= 2 && f[f.length - 1] === f[f.length - 2];
  if (h.fights) add('positions', GROK.positions.filter(l => !STILL.test(l) || repeated));
  if (s.round >= 6 && h.fights) add('late', GROK.late.filter(l => !/Grave Bell|main fleet/.test(l) || w.boss));
  if (!subjects.length) return null;
  // Never the same subject twice running, then one it has not used, then the first.
  const fresh = subjects.filter(x => x.name !== s.hunterSubject), pool = fresh.length ? fresh : subjects;
  const used = new Set(s.hunterSubjects || []), unused = pool.filter(x => !used.has(x.name));
  const pick = (unused.length ? unused : pool)[0];
  // Lines nobody has heard, in this run or the last few; then lines not said in this run.
  const said = new Set(s.hunterSaid || []), before = new Set((d && d.said) || []);
  const now = pick.lines.filter(l => !said.has(l)), never = now.filter(l => !before.has(l));
  const from = never.length ? never : now.length ? now : pick.lines;
  const line = from[Math.floor(r() * from.length)];
  s.hunterSaid = (s.hunterSaid || []).concat(line);
  s.hunterSubject = pick.name;
  s.hunterSubjects = (s.hunterSubjects || []).concat(pick.name);
  return line.replace('{ship}', pick.ship || '');
}
export const VOICE_LINES = Object.values(NEW).flat();
