// The words over the opening shots. The rules at the top of story-text.js hold
// here: say what is seen, never what the hunter thinks, and nobody is aboard.
import { MOONS } from '../campaign/moons.js';

// Each line: { at: seconds into the film, life, text }. len: seconds per shot.
export function filmWords(s, first, len) {
  const id = s.moon ? s.moon.id || s.moon : 'enceladus', M = MOONS[id], moon = M ? M.name : 'Enceladus', g = len.galaxy, a = g + len.arrive;
  if (!first) return [{ at: g + 0.2, life: len.arrive - 0.6, text: moon + ', 2126.' }];
  return [
    { at: 0.7, life: 2.7, text: 'Two hundred billion stars.' },
    { at: 3.7, life: 2.5, text: 'One of them has people. Eight billion, in 2126.' },
    { at: 6.5, life: 2.3, text: 'Nobody has told them what is coming.' },
    { at: g + 0.4, life: len.arrive - 0.7, text: moon + (id === 'enceladus' ? '. If they get past here, they find Earth.' : '. The first moon in their way.') },
    { at: a + 0.3, life: 2.4, text: 'Scouts. They came through ahead of the rest.' },
    { at: a + 2.9, life: 2.4, text: 'One of them has found your colony.' },
  ];
}
export function battleWords() { return ['Scouts over the moon', 'Go dark']; }
