// Iapetus: the first moon of the war. Six rounds across a map of sites, black
// on the left, white on the right. Data only; run.js holds how a site works.
//
// A site: face  where its wave comes in ('soot', 'snow', or 'any' if unknown)
//         prize what stopping the wave there pays
//         wave  multiplies the size of the wave
//         field a battlefield hazard, by id (src/field/, if the build has it)
//         rest  no fight: the round passes, and the last wave grows
export const IAPETUS = {
  rounds: 6,
  // Wave sizes in hull points, and how many ships may fight, round by round.
  waves: [3, 5, 9, 13, 16, 21],
  caps: [3, 3, 4, 5, 5, 6],
  late: 3, // points added to the last wave by a rest
  early: 1, // the vault opens up a round sooner: there are fewer rounds
  boss: 'lamp',
  start: 'slope',
  colony: 'Long Ear',
  sites: {
    slope: { row: 1, x: 55, name: 'The Long Slope', face: 'snow', prize: { flux: 2 }, next: ['plain', 'depot'],
      text: 'The first of them come down over the snow, in good order, as though they had an appointment.' },

    plain: { row: 2, x: 27, name: 'The Soot Plain', face: 'soot', prize: { part: 'veil' }, next: ['wreck', 'berth'],
      text: 'Dust from Phoebe has been falling here for longer than there have been people to dust.' },
    depot: { row: 2, x: 71, name: 'Snowline Depot', face: 'snow', prize: { flux: 4 }, next: ['berth', 'shelf'],
      text: 'Forty years of spare parts, ordered by a department that was abolished in its first week.' },

    wreck: { row: 3, x: 20, name: 'The Old Wreck', face: 'soot', wave: 1.1, field: 'debris', prize: { derelict: 1 }, next: ['yard'],
      text: 'A ship of ours, by its lines. It is older than our oldest yard. The lamps are on.' },
    berth: { row: 3, x: 50, name: 'Cold Berth', rest: true, next: ['yard', 'dish'],
      text: 'A quiet dock on the line between the black and the white. You could wait here. So could they.' },
    shelf: { row: 3, x: 79, name: 'The White Shelf', face: 'snow', wave: 1.1, field: 'storm', prize: { stripe: 1 }, next: ['dish'],
      text: 'Open ice to the horizon, and nowhere on it to be mistaken for anything else.' },

    yard: { row: 4, x: 32, name: 'The Buried Yard', face: 'soot', wave: 1.15, prize: { cruiser: 1 }, next: ['gap', 'farm'],
      text: 'A Cruiser is still on the slip, finished and never collected. The order to stop work was sent to the wrong moon.' },
    dish: { row: 4, x: 68, name: 'Dish Nine', face: 'any', prize: { energy: 1 }, next: ['gap', 'farm'],
      text: 'It has pointed at the same empty patch of sky since it was built. Nobody can find who chose the patch.' },

    gap: { row: 5, x: 26, name: 'Ridge Gap', face: 'soot', wave: 1.1, field: 'debris', prize: { stripe: 1 }, next: ['lamp'],
      text: 'A mountain range runs along the equator like a seam. This is where the stitching gave.' },
    farm: { row: 5, x: 74, name: 'The Dish Farm', face: 'snow', prize: { mend: 150 }, next: ['lamp'],
      text: 'Sixteen dishes, all of them turning. You did not ask them to turn.' },

    lamp: { row: 6, x: 50, name: 'Long Ear', face: 'any', last: true, prize: {}, next: [],
      text: 'The station itself. A light has come over the ridge, and it is looking for something.' },
  },
};
