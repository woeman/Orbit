# Auto-chess: look and sound pass

Built 25 Dec 2026 on `claude/look-and-sound`. No rules, numbers or balance changed.

Each screen was captured at 390 × 844 and judged on what the strongest mobile games do well: Teamfight Tactics for the shop and the fight, Marvel Snap for payoff. This was one reviewer's judgement from knowledge of those games, not a side-by-side test. Weakest first:

| Weak spot | Now |
|---|---|
| With a shield up, the colony figure ran into the clock and the ship count | every reading in the fight bar has its own space |
| Ship labels had letters about 6 px high | role disc for your ships, diamond for the hunter's, beside a hull bar. Faint when the ship is behind the moon |
| The shop showed one and a half ships, and never their role | three ships side by side on a phone, with role discs. A ring marks a role that builds on your fleet, and ships you can't afford are dimmed |
| You could not see how hard a shot landed | damage numbers, added up per ship. Violet for ambushes. They can be turned off in Settings |
| The moon's night side was flat grey and space was black | cold slate night, fractures that glow, a visible nebula |
| Nothing on screen felt worse as things got worse | fractures and sky turn from teal and violet to red as Exposure climbs. The screen edge warns when the colony or Exposure is in danger |
| The boss arrived like any other wave | letterbox opening |
| Reports appeared all at once | they arrive in beats, the headline numbers count up, and salvage has pictures |

Card text is cut to four lines on a phone. The full sentence is one tap away, as before.

## Sound

Measured on a rendered mix, the share of energy between 220 Hz and 1 kHz, where phone speakers are strong:

| | Before | After |
|---|---|---|
| Title music | 11% | 67% |
| Busy fight | 7% | 36% |

- The deepest bass is held back, and its overtones are added so a small speaker can suggest it.
- A wordless choir on three slow chords, a pulse when things go badly, and music that dips under the biggest blasts.
- Hunter weapons have a hollow ring that yours do not.
- New sounds for tabs and for the report's count-up.

## Smoothness

- `src/pace.js` now chooses the sharpness: it steps down when frames run late, climbs back slowly, and never retries a level that failed.
- In the same round 6 fight, drawn in software, a frame took 91 to 92 ms both before and after, with slightly fewer draw calls (175 to 177, was 181).

## Not checked

Nobody has heard the sound or measured the frame rate on a real phone.

## Files

New: `src/look.js` (light, sky, tags), `src/juice.js` (numbers, cards, reports, warnings), `src/pace.js`, `src/look.css`, `test-look.mjs`. `build.mjs` adds `look.css` after the page's own styles, so its rules win. Hooks in `main.js` are one or two lines each.
