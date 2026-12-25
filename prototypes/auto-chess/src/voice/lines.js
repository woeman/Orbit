// What is said aloud. The hunter's round lines and each ship's own three lines
// are written elsewhere (../hunter-voice.js, ../story-text.js); this adds the radio
// calls ships make during a fight and the few words the hunter says in one.
// Every recorded line is found by its words, so if you edit one, run
// tools/voices.py again. Until then it is shown but not heard.
// The rules in story-text.js apply here too: nobody is aboard any ship, a call
// may only state what has just happened, and only the hunter speaks for the hunter.

// Ships sound like their hull. Small ones are quick, big ones are slow and sparing.
export const CALLS = {
  // The wave has come in.
  contact: {
    corvette: ['Contacts. They all look large from here.', 'I see them. They can probably see me.', 'Contact. I am already moving.'],
    destroyer: ['Contact, on the bearing. Opening a file.', 'Contacts logged. Guns warm.', 'They have arrived. They did not call ahead.'],
    cruiser: ['Contact. All tubes loaded.', 'They are here. Take your time, everyone.', 'I have them. Holding until they are worth it.'],
    battleship: ['Here they come, then.', 'Contact. I was comfortable.', 'Turning to face. This takes a moment.'],
    titan: ['I see them.', 'Contact. Stand behind me.', 'So. Again.'],
  },
  // The last wave.
  boss: {
    corvette: ['That one is not a ship. Tell me it is a ship.'],
    destroyer: ['Large contact. There is no form for this.'],
    cruiser: ['Main fleet. That is what it was all for.'],
    battleship: ['Now that is a size I respect.'],
    titan: ['At last. Something my own height.'],
  },
  // This ship made the first kill.
  first: {
    corvette: ['Got one. Did everyone see?', 'One down. That was me.'],
    destroyer: ['One contact closed.', 'First one filed.'],
    cruiser: ['Hit. Broken up. Next.', 'One gone. Reloading.'],
    battleship: ['That is one.', 'Down. It took the whole broadside.'],
    titan: ['One.', 'It was in the way.'],
  },
  // This ship is badly hurt.
  hurt: {
    corvette: ['Holes. I have holes.', 'I cannot take another of those.'],
    destroyer: ['Damage report. It is quite long.', 'I am losing pressure in rooms I never use.'],
    cruiser: ['Hull failing. Still firing.', 'I am coming apart in an orderly way.'],
    battleship: ['They have found the old welds.', 'I have had worse. Not often.'],
    titan: ['That one reached me.', 'I am burning. Carry on.'],
  },
  // Another of ours has just been knocked out.
  down: {
    corvette: ['We lost one. There is a gap. There is a gap.', 'Someone has stopped answering.'],
    destroyer: ['One of ours is off the air.', 'Ship down. Noting the time.'],
    cruiser: ['We have lost a ship. Close the line.', 'One of ours has gone dark.'],
    battleship: ['They got one of us. I will remember where.', 'Ship down. Move up.'],
    titan: ['One light fewer.', 'I will stand there instead.'],
  },
  // The domes have been hit.
  colony: {
    corvette: ['The domes. They are hitting the domes.'],
    destroyer: ['Fire on the ice. The domes are hit.'],
    cruiser: ['Domes taking damage. Get between them.'],
    battleship: ['They are past me. Watch the ice.'],
    titan: ['Not the ice.'],
  },
  // More of the wave has dropped in.
  second: {
    corvette: ['More of them. Of course there are more.'],
    destroyer: ['Second group. The count was wrong.'],
    cruiser: ['New contacts. Save something for them.'],
    battleship: ['There is the other half.'],
    titan: ['More. Good.'],
  },
  // A Listener is transmitting.
  listen: {
    corvette: ['Something is talking behind the moon.'],
    destroyer: ['Unlisted transmission, far side. Someone stop it.'],
    cruiser: ['There is a signal going out. It is not ours.'],
    battleship: ['It is behind the moon and it will not shut up.'],
    titan: ['It is telling someone.'],
  },
  // This is our last ship flying.
  last: {
    corvette: ['Hello? Is it only me?'],
    destroyer: ['Roll call. One present.'],
    cruiser: ['I am the line now.'],
    battleship: ['Just me, then. Come on.'],
    titan: ['Alone. I was built alone.'],
  },
  // The wave is stopped.
  won: {
    corvette: ['Is that all of them? I think that is all of them.', 'Clear. I would like to sit down.'],
    destroyer: ['Wave stopped. Closing the file.', 'Nothing left on the bearing.'],
    cruiser: ['Clear. Count the tubes, count the ships.', 'That is the last of them, for tonight.'],
    battleship: ['Quiet again. Good.', 'Finished. I will need paint.'],
    titan: ['It is done.', 'Silence. Keep it.'],
  },
  // It got through.
  lost: {
    corvette: ['They went past. They just went past.'],
    destroyer: ['We did not hold. I have written it down.'],
    cruiser: ['They are through. I am sorry.'],
    battleship: ['We were not enough of a wall.'],
    titan: ['I let them by.'],
  },
};

// The hunter, during a fight. {ship} is a real ship.
export const HUNTER_CALLS = {
  // The ship it built this wave to kill is out of the fight.
  taken: ['{ship}. There you are.', 'I have finished with {ship}.'],
  // Its guns have found the domes for the first time this run.
  domes: ['There. That is where you keep it.', 'So this is what you stand in front of.'],
  // Its whole wave is destroyed.
  broken: ['Good. That was the part I was missing.', 'Thank you. I have it written down.', 'Yes. Like that. Do it like that again.'],
  // It got past.
  through: ['There was a gap. There is always a gap.', 'I only came to look. I have looked.'],
};

// Who speaks, and how the subtitle names them.
export const HULL_VOICES = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan'];

const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
// The name of a recording: who says it, and the words.
export const clipKey = (who, text) => who[0] + '.' + hash(text);
// A line that names a ship is recorded in pieces, and the names on their own.
export function pieces(line, ship) {
  const i = line.indexOf('{ship}');
  return i < 0 ? [line] : [line.slice(0, i).trim(), ship, line.slice(i + 6).replace(/^[.,\s]+/, '').trim()].filter(t => /[a-z]/i.test(t));
}
