// The words for both store pages. `node listing.mjs` checks every length against the stores' limits.
const about = `Your colony lives in the ice of one small moon of Saturn. Something has worked out that people live out here, and it is following the trail back to Earth. Hold the moon. Keep Earth hidden.

Orbit is a single-player auto-battler set on a sphere. You choose the ships, place them and refit them. Then the fight runs on its own, all the way round the moon.

A MOON, NOT A BOARD
Ships fly in low and high orbit and pass out of sight behind the moon. Strike from the far side and your first shots hit harder. Your enemy can do the same to you.

A HUNTER THAT TAKES NOTES
One hunter leads every wave. It remembers the ships it has seen, leans on the plans that hurt you, and carries what it learnt into your next run. You can make it forget. It is never told what you are about to do.

A VAULT OF 45 SHIPS
Each ship is one of a kind, from corvettes to titans, and each has its own power. Fit them with 12 refits you can see on the hull, and build four kinds of defence on the ice.

EIGHT ROUNDS TO HOLD
The last wave brings one of five bosses, each with its own rule, entrance and music. A run fits in a break, and it saves itself after every round.

REASONS TO COME BACK
• A daily challenge with a new twist
• Strange sectors that change the rules for both sides
• Charters that start your run differently
• Three levels: Calm, Standard and Relentless
• Watch mode, if you would rather see the fleet fight for itself

PLAYS ANYWHERE
No account. No ads. No purchases inside the game. No internet needed. Your saves stay on your device.

You can hold the moon and still give Earth away. Watch your Exposure.`;
export const listing = {
  apple: {
    name: ['Orbit: Enceladus', 30],
    subtitle: ['Hold the moon. Hide Earth.', 30],
    promo: ['Something is hunting for Earth, and it learns how you fight. Build a fleet round a frozen moon of Saturn, then watch the battle wrap all the way around it.', 170],
    keywords: ['auto battler,autochess,strategy,space,fleet,ships,cosmic horror,sci-fi,saturn,roguelike,offline', 100],
    description: [about, 4000],
    reviewNotes: [`Orbit is a complete single-player strategy game. It needs no account and no internet connection. All of the game, its art and its sound are inside the app.

To see the main parts quickly: open the app, start a run on Calm, follow the tips to pull a ship from the vault and place it, then press Launch. Fights can be sped up or skipped. Settings has the privacy policy and a button that wipes what the hunter has learnt.

The hunter that learns is a set of plain rules and saved counts on the device. The app does not use or contact any AI service.`, 4000],
  },
  google: {
    name: ['Orbit: Enceladus', 30],
    short: ['Build a fleet round a frozen moon. Beat a hunter that learns. Keep Earth hidden.', 80],
    full: [about, 4000],
  },
};
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0;
  for (const [store, parts] of Object.entries(listing)) for (const [k, [text, max]] of Object.entries(parts)) { const n = Buffer.byteLength(k === 'keywords' ? text : '') || [...text].length; if (n > max) bad++; console.log(`${n > max ? 'TOO LONG' : 'ok'}  ${store} ${k}: ${n} of ${max}`); }
  process.exit(bad ? 1 : 0);
}
