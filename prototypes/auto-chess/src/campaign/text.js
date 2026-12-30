// Every line of the campaign's story. The rules at the top of story-text.js
// hold here too: never claim to know what the hunter thinks, nobody is aboard
// anything, and holding a moon never proves that nobody heard.

// The opening of a war, before the map is seen for the first time.
export const WAR_OPENING = {
  eyebrow: 'Recollection · Saturn, 2126',
  title: 'The war for Saturn',
  text: [
    'Last time you kept everything at Enceladus. It held until it did not, and there was nothing behind it.',
    'This time you will meet them further out. Five moons lie between the edge and the gate. Each one you hold helps the next. Each one you give up stays given up.',
    'You cannot hold them all. You have tried, in a year that has not happened yet.',
  ],
  button: 'Open the map →',
};

// Shown when a moon begins. {colony} is its colony.
export const MOON_OPENING = {
  iapetus: { eyebrow: 'Iapetus · first watch', title: 'Long Ear',
    text: [
      'Iapetus is black on one side and white on the other, and has been since before there was anybody to find it unsettling. Long Ear sits on the line. You built it to listen.',
      'It has heard something. It has sent you eleven hours of tape, and marked the parts it would like explained.',
    ],
    button: 'Take the first watch →' },
};

// ---------- messages between fights ----------
// The same shape as DISPATCHES in story-text.js. `when` is the round it may
// open in. `flag` lasts for the whole war, so a later moon can answer it.
export const MOON_DISPATCHES = {
  iapetus: [
    { id: 'i-dim', when: 2, from: 'Lisbon · private observatory', title: 'A magnitude too faint',
      body: 'Inês Valadares has timed the brightness of Iapetus every clear night for six years. It fades by half as it turns. This month it faded by more than half. She has checked her glass, her clock and her own eyes, in that order.',
      options: [
        { label: 'Correct her tables', flux: 2, flag: 'doctored', cost: 'Six years of careful numbers, out by one digit.',
          after: 'You change one figure in a star catalogue she trusts. Her curve closes neatly. She writes "my mistake" in the margin, and underlines it.' },
        { label: 'Let her publish', flag: 'published',
          after: 'Four people read it. One of them writes to say it is the best amateur work he has seen in years. He asks what she thinks is standing in the light.' },
      ] },
    { id: 'i-dust', when: 2, from: 'Iapetus · black side', title: 'Sweeping up',
      body: 'A survey drone has found a clean strip on the black side, four kilometres long and perfectly straight. The dust there took a billion years to settle. Something has moved it to one side.',
      options: [
        { label: 'Take cover in it', needs: 'hurt', colony: 90, exposure: 2,
          after: 'You roll spare plating down the strip and call it a road. From above it is the only straight line on the moon.' },
        { label: 'Put the dust back',
          after: 'It takes nine drones eleven hours. The next morning the strip is there again, one metre to the left.' },
      ] },
    { id: 'i-tape', when: 4, from: 'Long Ear · tape room', title: 'An earlier entry',
      body: 'Long Ear has marked one part of its tape. It is a log entry, in your format, with your checksum, about this week. The tape it is on was recorded before the station was built.',
      options: [
        { label: 'Read it', part: 'mast', exposure: 3, flag: 'read',
          after: 'It lists the wave you have just fought, with one ship you did not see. At the end is a parts number for a sensor mast. You have one made. It fits.' },
        { label: 'Wipe the tape', flag: 'wiped',
          after: 'The station confirms the tape is blank. It asks if it should stop listening to it.' },
      ] },
    { id: 'i-lamps', when: 4, from: 'Snowline · supply office', title: 'Eleven years of lamp oil',
      body: 'The depot has been paying for lamp oil. Nothing on Iapetus burns oil. The invoices go back eleven years, they are all correct, and they are signed for each month on the ridge.',
      options: [
        { label: 'Stop the payments', flux: 3, cost: 'One supplier in Rotterdam, and his two vans.',
          after: 'The supplier writes to thank you for eleven good years. That evening every light on the ridge is out. You had not known there were lights on the ridge.' },
        { label: 'Pay this month’s',
          after: 'The oil goes up on a sled. The sled comes back empty and very clean.' },
      ] },
  ],
};

// ---------- how a moon ends ----------
export const MOON_ENDINGS = {
  iapetus: {
    held: { title: 'Iapetus holds', scene: 'hush',
      text: 'The light goes off the ridge and the ordinary dark comes back. Long Ear files its report. It has heard nothing since the last hull broke, and it would like you to know how hard it is listening.' },
    scarred: { title: 'Iapetus stands', scene: 'gate',
      text: 'Half the dishes are down. The rest turn a little slower, like people pretending they have not been running. The moon is still yours. The line between the black and the white has moved.' },
    fell: { title: 'Iapetus has fallen', scene: 'room',
      text: 'Long Ear stops in the middle of a word. Nine hours later it starts again, on the same frequency, with good manners and no mistakes. You take the station off the list of things that report to you.' },
    found: { title: 'The trail leads home', scene: 'lisbon',
      text: 'It did not need Enceladus. Everything it wanted was in the listening station, filed by date. By the time the outer buoys turn to look, there is nothing between Saturn and Earth but distance.' },
  },
};
export const FLAG_ENDS = {
  doctored: 'In Lisbon Inês Valadares buys a new star catalogue. She has decided to check it against the old one, line by line.',
  published: 'In Lisbon Inês Valadares has a second letter from the man who liked her paper. He has started timing Iapetus himself.',
  read: 'You look for the ship that was in the entry and not in the fight. You keep one buoy on it. The buoy has nothing to report.',
  wiped: 'Long Ear still plays the blank tape, once a night. You have not asked it why.',
};
export const REST_LINES = ['The ships lie still in the cold. One of them asks what day it is, and is told, and asks again.'];

// What a fork is, on the map.
export const FORK = 'You can reach one of these before they do. The other will be theirs, and that lasts for the rest of the war.';
