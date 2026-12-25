// The war for Saturn: nine moons, the road between them, and what each one
// leaves behind. Data only. `mods` are the same small rule changes charters use
// (replay/mods.js), so what a moon says it does is what it does.
//
// A war is five moons long. At each fork you hold one and give up the other, and
// both choices last. Only moons with a `play` entry can be fought over yet.
import { IAPETUS } from './iapetus.js';

export const MOONS = {
  phoebe: { name: 'Phoebe', place: 'The far edge', lost: true,
    text: 'Phoebe goes round Saturn the wrong way. It went quiet in the spring. The last buoy there reported clear skies on every channel, including the broken ones.' },
  iapetus: { name: 'Iapetus', place: 'The outer watch', step: 1, play: IAPETUS,
    text: 'One half of Iapetus is black and the other is white. Long Ear, your oldest listening station, sits on the line between them.',
    rule: { name: 'Soot and snow', text: 'Over the black half, every ship dodges 15% more. Over the white half, every ship fires 15% faster. It is the same for both sides.' },
    boss: 'The Lamplighter',
    held: { name: 'Long Ear', text: 'The station hears them coming. +1 Energy every round, on every moon after this.', mods: { energy: 1 } },
    scarred: { name: 'Half an ear', text: 'Half the dishes still turn. +2 Flux at the start of each moon after this.', mods: { flux: 2 } },
    fell: { name: 'It listens from Iapetus', text: 'The station is still transmitting, and not to you. The hunter knows where every colony is from the first round.', mods: { known: true } } },

  titan: { name: 'Titan', place: 'The orange sea', step: 2, fork: 'hyperion', hazard: 'A dying station',
    text: 'The only moon with weather. The largest yard you own is under a sea on Titan, and nobody on Earth has asked why that sea is warm.',
    rule: { name: 'Haze', text: 'Every ship sees half as far, and ships in low orbit push through thick air at half speed. Fights are close, late and sudden.' },
    boss: 'The Undertow',
    held: { name: 'The drowned yard', text: 'Bigger ships arrive a round sooner on every moon after this.', mods: { early: 1 } },
    left: { name: 'It builds at Titan', text: 'The hunter has a yard. Waves are 6% bigger on every moon after this.', mods: { wave: 1.06 } } },
  hyperion: { name: 'Hyperion', place: 'The tumbling rock', step: 2, fork: 'titan', hazard: 'Debris ring',
    text: 'Hyperion is full of holes and has never settled on which way is up. Eleven years of your missing cargo turned out to be inside it.',
    rule: { name: 'It tumbles', text: 'After every fight the moon rolls over. Each ship you leave in place wakes up one cell away, and the map shows you which.' },
    boss: 'The Passenger',
    held: { name: 'Lost cargo', text: 'You start each moon after this with a salvaged derelict.', mods: { gift: 'derelict' } },
    left: { name: 'Wreckage on the wind', text: 'The holes empty. Every telescope on Earth can see the glitter. +6 Exposure at the start of each moon after this.', mods: { exposure: 6 } } },

  rhea: { name: 'Rhea', place: 'The broken ring', step: 3, fork: 'dione', hazard: 'Lightning',
    text: 'Rhea may once have had a ring of its own. You have been paying to keep that question open.',
    rule: { name: 'The ring', text: 'A band of rubble circles the equator. No shot can cross it. Ships can, and take damage on the way through.' },
    boss: 'The Toll Keeper',
    held: { name: 'The toll', text: '+1 Flux for every wave you stop on the moons after this.', mods: { winFlux: 1 } },
    left: { name: 'The road is shut', text: 'Your freighters go the long way round. 3 less Flux at the start of each moon after this.', mods: { flux: -3 } } },
  dione: { name: 'Dione', place: 'The bright cliffs', step: 3, fork: 'rhea', hazard: 'Ice storm',
    text: 'Dione shares its road with two tiny moons, one ahead and one behind. Neither has ever caught up. Your gunners find this encouraging.',
    rule: { name: 'Two small moons', text: 'Two rocks hang in high orbit on opposite sides. They block shots, and a ship beside one cannot be seen from far away.' },
    boss: 'The Understudy',
    held: { name: 'The cliff works', text: 'A shield dome is already standing on every moon after this.', mods: { build: ['shield'] } },
    left: { name: 'The cliffs come down', text: 'Ice reaches the inner moons before you do. 100 less colony hull at the start of each moon after this.', mods: { colony: -100 } } },

  tethys: { name: 'Tethys', place: 'The long canyon', step: 4, fork: 'mimas', hazard: 'Geysers',
    text: 'A canyon runs most of the way round Tethys. Something as long as a city could lie in it and never be seen from above.',
    rule: { name: 'The canyon', text: 'A lane of low-orbit cells follows the canyon. Ships in it can be seen only by other ships in it.' },
    boss: 'The Long Cut',
    held: { name: 'A fleet in the canyon', text: 'You can place one more ship in every round at Enceladus.', mods: { cap: 1 } },
    left: { name: 'It came by the canyon', text: 'The hunter knows where Enceladus keeps its colony from the first round.', mods: { known: true } } },
  mimas: { name: 'Mimas', place: 'The great crater', step: 4, fork: 'tethys', hazard: 'A drifting mountain',
    text: 'One crater covers a third of Mimas. Whatever made it nearly finished the job. You have three theories and no wish to test them.',
    rule: { name: 'The lens', text: 'A ship over the great crater fires half as hard again. There is room for one ship in each orbit, and the hunter wants it too.' },
    boss: 'The Second Blow',
    held: { name: 'The lens', text: '+2 Energy every round at Enceladus.', mods: { energy: 2 } },
    left: { name: 'It looks through Mimas', text: 'Waves at Enceladus are 8% bigger.', mods: { wave: 1.08 } } },

  enceladus: { name: 'Enceladus', place: 'The last ice', step: 5, hazard: 'Everything you let through',
    text: 'The dock, the gate and the records that lead to Earth are all here. Every moon you held sends its garrison back for the last fight.',
    rule: { name: 'Home', text: 'Eight rounds, the full length. Ships you left on guard return for the last one.' },
    boss: 'The Grave Bell' },
};
export const ORDER = ['iapetus', 'titan', 'hyperion', 'rhea', 'dione', 'tethys', 'mimas', 'enceladus'];
export const STEPS = [1, 2, 3, 4, 5].map(n => ORDER.filter(id => MOONS[id].step === n));
