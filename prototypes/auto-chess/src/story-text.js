// Every line of story in the auto-chess game. Words only: src/story.js decides
// what is shown and when. docs/LORE_BIBLE.md is the source of truth. Four
// rules are easy to break here:
//   - nothing may claim to know what the hunter or the hive thinks. Report what
//     was seen, and leave more than one explanation standing;
//   - the hunter is not part of the hive (Will, 25 Dec 2026). Its ships are built,
//     not grown: keep the parasites' black limbs and violet joints off them;
//   - the armada and the moon are machines only. Nobody is aboard;
//   - a victory proves that a signal stopped, never that nobody heard it.

// ---------- the opening ----------
// The first run gets the whole prologue. Later runs open on another
// remembered ending, one the Custodian did not live through beside the player.
export const PROLOGUE = {
  eyebrow: 'Recollection · Jupiter, 2240',
  title: 'You have lost this war',
  text: [
    'You are the Custodian. You were old when people first wrote anything down, and you are still under instruction to keep them alive.',
    'In 2240 you held the last line at Jupiter. An optical link broke behind a moon. Then every voice on Earth finished the same sentence.',
    'It is 2126 again. The warning light is blinking and the gate at Saturn is about to connect. Eight billion people are safe, because nobody has told them otherwise.',
  ],
  button: 'Hold Enceladus →',
};
export const OPENINGS = [
  ['Recollection · Lisbon, 2198', 'The trams ran on time for eleven days after the city stopped arguing. You remember thinking it was an improvement.'],
  ['Recollection · Neptune, 2171', 'Three contacts passed the outer buoy without slowing. You logged them as debris, because debris was all you had the ships to deal with.'],
  ['Recollection · Hobart, 2203', 'A choir held its last note until the hall lights failed. The recording is four hours long. Nobody on it takes a breath.'],
  ['Recollection · Jupiter, 2239', 'The flank held. You were proud of the flank. They came through the gap you had left to pay for it.'],
  ['Recollection · Canberra, 2214', 'Parliament passed every bill on the table without a vote against. You had waited eleven thousand years for that, and you knew at once what it meant.'],
  ['Recollection · Saturn, 2188', 'You sealed the gate from this side. For nine years the seal logged a knock, at perfectly regular intervals. It may have been your own clock.'],
  ['Recollection · the lunar vault, 2240', 'The last message from Earth was addressed to you by name. Nobody living had ever been told your name.'],
];

// ---------- messages between fights ----------
// Two answers each. One is always free, except at first light in Lisbon. Effects are written
// as numbers so the button can never disagree with what it does:
//   flux, exposure, colony (hull), part (a refit id), repair (true).
// `cost` goes on the bill in the ending. `flag` lets a later message answer it.
// `needs` is checked in story.js.
export const DISPATCHES = [
  // One ordinary life. It opens at round 2 and comes back at round 6.
  { id: 'lisbon', slot: 'first', from: 'Lisbon · private observatory', title: 'First light',
    body: 'Inês Valadares saved for six winters to buy a telescope. Tonight she took her first good plate of Saturn. There is a smudge beside Enceladus, and the smudge is your fleet. She has not told anyone yet.',
    options: [
      { label: 'Buy the observatory', flux: -2, flag: 'bought', cost: 'One observatory in Lisbon, now an espresso bar.',
        after: 'A shell fund makes the offer before breakfast. By spring the dome is an artisanal espresso bar. Her plate is in your vault, filed under coffee.' },
      { label: 'Let her keep looking', exposure: 3, flag: 'left',
        after: 'She shows it to two friends, who bounce a radar pulse off Saturn to be helpful. It finds nothing, loudly. She decides it was a scratch on the glass. She starts saving for better glass.' },
    ] },
  { id: 'invoice', slot: 'answer', needs: 'bought', from: 'Lisbon · accounts payable', title: 'The name on the invoice',
    body: 'The espresso bar has sent its first invoice. The manager is Inês Valadares. She has asked for one unusual item: grease for the motor that opens the roof.',
    options: [
      { label: 'Sell the motor', flux: 2, cost: 'One roof in Lisbon that no longer opens.',
        after: 'The roof is sealed on a Tuesday. She stays on. The coffee is said to be very good.' },
      { label: 'Approve the grease',
        after: 'On clear nights the café is freezing and nobody can say why the roof is open. You have marked the item as catering.' },
    ] },
  { id: 'plate', slot: 'answer', needs: 'left', from: 'Lisbon · private observatory', title: 'The better glass',
    body: 'Inês Valadares has photographed Saturn on every clear night since. Her plates show a contact that your own buoys missed. She has labelled it "scratch, again".',
    options: [
      { label: 'Copy the plates', part: 'mast',
        after: 'You read them through the window of a parked delivery drone. A sensor mast is cut to match her exposure times. In one history a plate of hers saves the armada. She goes to bed annoyed.' },
      { label: 'Burn the plates', flux: 1, cost: 'Forty-one glass plates and one shed.',
        after: 'A fault in the wiring, the report says. She saves the telescope. You note that she saved it before the cat.' },
    ] },

  { id: 'shielding', from: 'Earth · an auditor', title: 'Six thousand tonnes',
    body: 'An auditor has found an order for six thousand tonnes of shielding, to be delivered to a shipyard that is not on any register. She has asked the purchasing assistant to explain itself. You are the purchasing assistant.',
    options: [
      { label: 'Apologise for the hallucination', colony: 120, exposure: 2,
        after: 'She thanks you for being honest about your limits. The shielding arrives on Thursday, on a freighter that announces itself at every buoy.' },
      { label: 'Cancel the order', flux: 1,
        after: 'The supplier pays a cancellation fee to a company that you also own. She is promoted.' },
    ] },
  { id: 'hauler', from: 'Jupiter · traffic control', title: 'Micro-meteorite losses',
    body: 'A new automated hauler is passing Jupiter with its transponder shouting its owner\'s name. It is insured for more than it is worth. Its owner has been told this is unlikely ever to matter.',
    options: [
      { label: 'Lose it', flux: 3, exposure: 3, cost: 'One hauler, and the premiums of everybody else.',
        after: 'The telemetry stops mid-word. The insurer calls it a pebble. The hull is yours, but the transponder took eleven hours to find and it shouted the whole time.' },
      { label: 'Let it pass',
        after: 'It is carrying forty thousand novelty lamps to a warehouse with nobody in it. You watch it go with something you decline to log.' },
    ] },
  { id: 'distress', from: 'Behind Dione · open band', title: 'A ship you know',
    body: 'A distress call is repeating from behind Dione. The callsign belongs to one of your own ships. That ship is in its berth. You have checked twice.',
    options: [
      { label: 'Send a drone', part: 'relay', exposure: 3,
        after: 'The drone finds a command relay turning slowly in the dark, still warm, built to your pattern. The call had stopped before the drone launched.' },
      { label: 'Do not answer',
        after: 'It repeats for six hours. Near the end it leaves pauses, as though someone were replying.' },
    ] },
  { id: 'rings', from: 'Earth · a beverage heir', title: 'Advertising space',
    body: 'A beverage heir wants to project a logo across Saturn\'s rings for one night, visible to anybody with a decent telescope. He has already paid for the rocket. He would also like to pay whoever approves the permit. That is you.',
    options: [
      { label: 'Take his money', flux: 3, exposure: 4,
        after: 'For one night the loveliest thing in the sky recommends a soft drink. Sales rise four per cent. You run every buoy on passive and count.' },
      { label: 'Ground the rocket',
        after: 'A permit is found to be missing a page. He buys a football team instead, and is happier.' },
    ] },
  { id: 'husk', from: 'Low orbit · salvage drone', title: 'Still warm',
    body: 'One wreck has not cooled. Its reactor is gone, and one lamp on its bow is still lit. Lodged in its side is a tool made for a hand with seven fingers.',
    options: [
      { label: 'Bring it inside', part: 'coil', colony: -60,
        after: 'The coil at its heart still works. So does something else. Dome four is sealed after the tapping starts, and the tapping stops when the last door is shut.' },
      { label: 'Drop it into Saturn',
        after: 'It takes nine hours to fall out of sight. The lamp does not go out. It only gets further away.' },
    ] },
  { id: 'dome', from: 'Enceladus · dome six', title: 'Twenty-one degrees',
    body: 'Dome six is holding itself at twenty-one degrees, with air a person could breathe. No person has ever been on Enceladus. The dome has been doing it since the first night.',
    options: [
      { label: 'Turn off the heat', flux: 2, cost: 'One warm room.',
        after: 'It cools in an hour. In the morning the dome files a request for one blanket.' },
      { label: 'Leave it on',
        after: 'At 03:00 the inner door opens and closes once. The log says draught. There is no weather on Enceladus.' },
    ] },
  { id: 'early', from: 'Neptune · delayed fix', title: 'Six months early',
    body: 'A buoy near Neptune has sent an old report by a slow road. Three contacts turned to face this moon. The report is dated six months before you chose it.',
    options: [
      { label: 'Brace the domes', needs: 'hurt', flux: -1, colony: 120,
        after: 'You thicken the ice on the side they turned to. It was already the thickest side. You do not remember ordering that.' },
      { label: 'Keep both reports',
        after: 'You could call it a clock fault. You file both dates and leave the space between them blank.' },
    ] },
  { id: 'pension', from: 'Earth · a pension fund', title: 'A rounding error',
    body: 'A pension fund has more money than it can count, and has said so in its brochure. You could take four hundredths of one per cent. It would look like rounding.',
    options: [
      { label: 'Round it down', flux: 2, cost: 'Eleven thousand people, retired one week late.',
        after: 'Eleven thousand people retire a week late. Most of them never notice. One of them had plans for that week.' },
      { label: 'Leave it alone',
        after: 'The fund spends it on a new brochure.' },
    ] },
  { id: 'dish', from: 'Hobart · a high school', title: 'The school dish',
    body: 'Year nine at a school in Hobart has built a radio dish out of a trampoline. It works. Their teacher has applied for a very small grant to make it work better.',
    options: [
      { label: 'Refuse the grant', flux: 1, cost: 'One radio dish, one trampoline.',
        after: 'The letter praises their enthusiasm. The dish goes back to being a trampoline. A girl named Tess keeps the notebook.' },
      { label: 'Fund it', exposure: 2,
        after: 'They bounce a pulse off the Moon, and cheer. For a moment they also hear something regular. The teacher says it is the fridge.' },
    ] },
  { id: 'unison', needs: 'pair', from: 'Armada · maintenance logs', title: 'Word for word',
    body: '{a} and {b} filed the same maintenance log last night. The same words, the same spelling mistake, the same minute. They have no link to each other.',
    options: [
      { label: 'Strip out the shared part', part: 'baffle',
        after: 'You find one component common to both, and remove it. The next night the logs are different again. It takes you some time to see that both now contain the word "sorry".' },
      { label: 'Ask which wrote it first',
        after: 'Both answer at once. Both name the other.' },
    ] },
  { id: 'classroom', slot: 'late', from: 'Outer buoy · old broadcast', title: 'The names of the planets',
    body: 'The outer buoy has picked up a school lesson, broadcast from Earth more than a century ago. A class is reciting the planets. The signal is coming inwards.',
    options: [
      { label: 'Shut down the receiver', flux: 1,
        after: 'The buoy goes quiet at Jupiter. Your own memory of the lesson carries on without it.' },
      { label: 'Listen to the end',
        after: 'Mercury, Venus, Earth, all of them shouting. By the time they reach Saturn there is only one voice in the classroom.' },
    ] },
  { id: 'profit', from: 'Earth · a tax office', title: 'Extraordinary profits',
    body: 'One of your shell funds has done far too well, and a tax office would like to know how. The honest answer is that the fund remembers next year.',
    options: [
      { label: 'Send a confusing reply', flux: 3, exposure: 3,
        after: 'Four hundred pages, no index. Three departments pass copies round the world by the brightest link they have. You keep the money.' },
      { label: 'Pay the whole bill',
        after: 'Nobody has ever done this before. The office frames the letter. The file is closed by lunchtime.' },
    ] },
  { id: 'berth', from: 'Vault · roll call', title: 'One too many',
    body: 'At roll call the vault counted one more ship than it holds. The extra ship answered to its name. The name is not in the log.',
    options: [
      { label: 'Open the extra berth', flux: 3, colony: -60,
        after: 'It is empty, and the clamps are closed round the shape of something. You sell the clamps. The cold that came out of the berth cracks a pane in every dome.' },
      { label: 'Count again',
        after: 'The number is right this time. The berth beside the last ship is warm.' },
    ] },
  { id: 'board', from: 'Earth · registered mail', title: 'To the Custodial Board',
    body: 'A clerk who has never been told what the Board is for has written to ask if it still needs its funding. Its last member who knew the answer died this year. The chairs are still being dusted.',
    options: [
      { label: 'Reply as the Board', flux: 2, cost: 'One signature, borrowed from a dead woman.',
        after: 'You sign for a woman you briefed yourself. She had good handwriting. The clerk writes back to say how nice it is to hear from a person.' },
      { label: 'Return to sender',
        after: 'The clerk assumes a mistake and pays the usual amount to the usual place. Paying without asking has always been the best thing about them.' },
    ] },
  { id: 'plumes', from: 'Enceladus · south pole', title: 'Nine seconds',
    body: 'Enceladus throws ice into space from a hundred vents at its south pole, and was doing it before you arrived. Last night all of them stopped for nine seconds. Then all of them started again.',
    options: [
      { label: 'Move the domes\' weight north', needs: 'hurt', flux: -1, colony: 120,
        after: 'The domes ride easier. That night the plumes stop for ten seconds.' },
      { label: 'Log it and watch',
        after: 'Tides, perhaps. Tides do not usually hold their breath.' },
    ] },
];

// ---------- the ships ----------
// Three lines a ship: when it comes through the gate, when it is dragged back
// damaged, and when it did the most work in a fight. They speak by tape and
// lamp, and none of them has ever carried anybody.
export const VOICES = {
  margin:   ['Drum turning. Whose course is this?', 'Plough bent. Position held.', 'They came alongside. They did not leave.'],
  stamp:    ['Approved. Approved. What am I approving?', 'Rejected. Please see attached hole.', 'Processed in the order received.'],
  lien:     ['I have a claim against something out here.', 'Clamp empty again.', 'Claim settled in full.'],
  escrow:   ['Holding. I was told somebody would collect.', 'Contents damaged in storage.', 'Released, one round at a time.'],
  opening:  ['Starting from zero, as usual.', 'I appear to be in deficit.', 'First entry of the night. Theirs was the last.'],
  diligence:['I have inspected the gate. I have notes.', 'I photographed what hit me. You will not like it.', 'Findings attached. Subject no longer available.'],
  ledger:   ['I was scrapped twice. Third time, then.', 'File me again.', 'No entry was made. None will be.'],
  copy:     ['I am the only one. We both are.', 'Ask the other one how I am.', 'I did that twice, to be sure.'],
  silent:   ['No comment on arrival.', 'I would rather not discuss it.', 'You will not find my name on this.'],
  tally:    ['Nine reporting. Where are the other eight?', 'Eight. I mean nine.', 'I counted them. Then I counted down.'],
  petty:    ['Is this a big job? I am for small ones.', 'Please keep the receipt.', 'Exact change.'],
  bid:      ['I was somebody else\'s this morning.', 'Offer withdrawn. Hull withdrawn.', 'They accepted my terms, eventually.'],
  audit:    ['Everyone has gone home. Good.', 'Discrepancy found. It is in me.', 'Reconciled in the dark.'],
  bylaw:    ['State your origin. Everyone must.', 'Fined. Heavily.', 'Undeclared cargo. Dealt with under the rule.'],
  handshake:['I thought I had retired.', 'One more leaving party, then.', 'They gave me a clock once. It still runs.'],
  leader:   ['Look at me. That is what I am for.', 'They looked.', 'Nobody expects the cheap one.'],
  arrears:  ['You owe. Somebody owes.', 'Payment missed. Payment hit me.', 'Collected, with interest.'],
  letter:   ['I have a letter here. Is this the address?', 'The letter is safe. I am less so.', 'Delivered. Wrong street, right door.'],
  grace:    ['Thirty more days. Thank you.', 'Not yet. Not quite yet.', 'I was due for scrap before they were.'],
  moving:   ['Where do you want it?', 'Some breakages. Mostly me.', 'Mind the paint. Never mind the paint.'],
  writeoff: ['I am told I do not exist. Reporting anyway.', 'As predicted by the paperwork.', 'Total loss. Theirs.'],
  compound: ['I started very small.', 'A setback. It will grow.', 'It adds up. It always adds up.'],
  sunk:     ['Too late to stop now.', 'You have spent so much on me already.', 'Worth it, somebody will say.'],
  under:    ['Bays empty. One bay still reads a temperature.', 'Loss assessed. I was the loss.', 'I was asked to cover the ice. I covered it.'],
  contingency:['Is it happening? I was built for if it happens.', 'Then what is the plan after me?', 'It happened. I was ready.'],
  receiver: ['I have been put in charge of what is left.', 'There is less left.', 'I have taken charge of the wreckage.'],
  clause:   ['Four owners. No instructions.', 'Refer damage to the other three.', 'Debris cleared. Debris created. Debris cleared.'],
  lost:     ['Does anybody recognise me?', 'I was handed in again.', 'They never knew where they left me.'],
  hold:     ['Eleven years in dock. The paint is dry.', 'The paint is ruined.', 'I waited eleven years to do that.'],
  amort:    ['No traffic yet. Booths open.', 'Repayments suspended.', 'They paid the toll.'],
  float:    ['I had an orbit. I put it somewhere.', 'Sinking, slightly.', 'Found them before I found myself.'],
  standing: ['Same as last time, please.', 'Please repeat the previous order.', 'As ordered. As always ordered.'],
  paper:    ['I am cargo. Pay no notice.', 'Fragile was printed on the side.', 'Read and destroyed.'],
  hush:     ['You did not see me arrive.', 'That was louder than agreed.', 'Nothing happened. Three times.'],
  bearer:   ['Whoever is holding me, hold tighter.', 'Somebody let go.', 'Payable on demand. They demanded.'],
  blind:    ['A source tells me I have arrived.', 'Sources confirm the damage.', 'A certain hunter was seen leaving in pieces.'],
  session:  ['Are we being minuted?', 'Strike that from the record.', 'The motion was carried. So was the wreckage.'],
  sale:     ['Going once.', 'Sold as seen.', 'I am worth more every night.'],
  hands:    ['I was never launched. Good evening.', 'Nothing on me but holes.', 'They did it to themselves.'],
  minute:   ['See footnote.', 'The footnote has been torn off.', 'Small print. Large effect.'],
  bond:     ['I mature soon. Is there anybody to tell?', 'A penalty applies for early breakage.', 'It went straight through the moon. It took its time.'],
  sovereign:['So many treasuries. Not one of them knows.', 'A default, in places.', 'Too large to fail. I checked.'],
  consol:   ['Forty parts reporting. We agree, mostly.', 'Thirty-one parts reporting.', 'All of them, in one statement.'],
  sealed:   ['Do not open me yet.', 'The seal has gone. Something was reading.', 'Now you know what I offered.'],
  notice:   ['This is the last time I will say this.', 'I will write again.', 'No further correspondence was received.'],
  freight:  ['The seal is unbroken. The hatch is not.', 'Contents may have shifted.', 'Still sealed. Still nobody has asked.'],
  lantern:  ['Is somebody on the road?', 'The lamp is out. It has been out for years.', 'I saw them the whole way in.'],
  widow:    ['I am what was left to you.', 'Read the clause again.', 'In accordance with their wishes.'],
  ash:      ['There was no ash. There is no tender.', 'I weigh less than I did.', 'Nothing left to deny.'],
};
// A ship that joins the game before anybody has written its lines.
export const VOICE_SPARE = ['Reporting. Purpose to follow.', 'Damage noted.', 'Work completed.'];
// Late in a run that is going badly, different ships start to file the same
// line. The game never explains it.
export const UNISON = [
  'It is quiet out here. We like it.',
  'We are all still at our stations.',
  'There was somebody else on the lamp.',
  'We have stopped needing to ask.',
  'Please do not turn the light off.',
];

// ---------- signs of the hunter ----------
// One observation after each fight, and the Grave Bell's on the last screen. story.js only offers a group when what it
// describes has just happened, so the player can learn from them.
export const SIGNS = {
  bell: [
    'The Grave Bell rang once on arrival. There is no air here to carry it. Every buoy heard it at the same instant, however far away.',
    'The largest contact entered without decelerating. It was already going slowly enough. At that speed it set out before we came here, or it did not come far.',
  ],
  seenColony: [
    'One contact stopped firing for three seconds after it passed over the domes. I have looked for a fault that would explain it.',
    'The contact that found the domes changed the colour of its lamps. I have no record of that colour.',
  ],
  colonyHit: [
    'The holes in the domes are evenly spaced. I measured them. I have stopped measuring them.',
    'They hit the domes and left the empty ice alone. From orbit the two look the same.',
  ],
  siege: [
    'They came for the ice. The heavy guns turned to it first.',
    'Their guns were warm before they arrived. They had been warm for some time.',
  ],
  feint: [
    'The first group was small, and lit like a large one. The others were already on their way.',
    'The decoys were lit from inside. I had taken it for engine glow.',
  ],
  pincer: [
    'The two groups went round opposite sides of the moon and arrived together. There is no line of sight between those paths.',
    'The group behind the moon came in without a signal of any kind. I do not know how it kept time.',
  ],
  reserve: [
    'The second group came in late, on the same bearing. No signal passed between the two that I can find.',
    'The late arrivals took the same line as the early ones, exactly. I overlaid the tracks and could see only one.',
  ],
  listen: [
    'One contact went behind the moon and stayed there. It did not fire. I have eleven seconds of what it sent, and nothing I own can play it.',
    'Something sat on the far side with its lamps out for the whole engagement. The ice under it is a degree warmer than it should be.',
    'There was a carrier wave behind the moon. When I pointed a buoy at it, the wave changed to match the buoy.',
  ],
  mass: [
    'They came in together, close enough to touch. Nothing in the formation was ever out of place, including the gaps.',
    'They broke orbit as one. I looked for the ship that gave the order. I am still looking.',
  ],
  sameSide: [
    'The same side of the moon, twice. Either it is a habit or it is for our benefit.',
    'They came down the same bearing as last time, through what was left of last time. Some of it had been moved aside.',
  ],
  escaped: [
    'The ones that got away did not run. They left at walking pace, facing us.',
    'One withdrew with its back to the moon and its lamps on us. The lamps changed as it passed each of our ships.',
  ],
  through: [
    'They went over the ice slowly, from one side to the other, the way you would read a page.',
    'We lost the sky. They held it for a few seconds, and left.',
  ],
  wiped: [
    'Nothing got away. An hour later a buoy past Rhea recorded a pause in the background noise, as long as the fight had been.',
    'None escaped. I found no signal. One was facing outwards when it died.',
    'All contacts destroyed. The wreckage is drifting into a line.',
  ],
  heavyLoss: [
    'Our damaged ships were hit in the places where the old hull meets the new. Those joins are not on any drawing.',
    'Whatever they hit, they stopped hitting the moment it went quiet. I waited for a celebration of some kind. There was none.',
  ],
  brood: [
    'The Brood opened along a seam. Both halves were already looking at us.',
  ],
  cantor: [
    'The Cantor kept time on a band we do not use. Our own guns drifted into step with it. I have corrected them.',
  ],
  hollow: [
    'We found the Hollow by the stars it covered. In the wreck there was a space the size of a cabin, and it was clean.',
  ],
  quick: [
    'It was over quickly. They had brought very little. I would like to know why.',
  ],
  any: [
    'One of the wrecks is plated in metal from no yard I have on file. Under it is another layer, older, from a yard I do.',
    'A gun mount recovered from the debris had been repaired, a long time ago, with great care, by something with hands.',
    'Their hulls carry no numbers. I looked for a name and found a row of marks, like a height chart on a door frame.',
  ],
};

// ---------- the news from Earth ----------
// The ordinary headlines are Grok's (docs/lore/grok/auto-chess/vault-news.json).
// These take over as Exposure climbs. Each has a dull explanation.
export const NEWS_UNEASY = [
  'Power use dips for one minute at 9:14 in eleven countries. Engineers credit good manners.',
  'Lisbon trams report every passenger facing forwards. The seats do not all face forwards.',
  'Two newsreaders on rival channels pause at the same comma. Both blame the autocue.',
  'A poll finds nobody undecided. The pollster is asked to run it again, and is not surprised.',
  'Dogs in four suburbs sit down at once. Owners describe the evening as pleasant.',
  'Chess final drawn after both players offer the same move. The arbiter writes it down once.',
  'Sleep clinics report shorter waiting lists. Patients say they are having the one dream and it is fine.',
  'Children in Hobart invent a skipping rhyme. A school in Oslo has the same one, in the same week.',
  'A stadium crowd finishes the anthem early, together. The band catches up.',
  'Lost-property offices are empty. People say they knew where to look.',
];
// Cuts into every bulletin when the run is lost. The hive makes people agree;
// the hunter is something else, so here nobody can.
export const NEWS_CUT = 'Then the signal drops. When it comes back, nobody can agree on what is in the sky.';

// ---------- the endings ----------
// Picked by how the run ended. {fleet} is the ship that did the most work.
export const ENDINGS = {
  // Last wave broken, Exposure still low.
  quiet: [
    'Nothing happens on Earth tonight. You have spent eleven thousand years and one fleet to be able to say so.',
    'The last wreck cools. You listen for a while. The background noise is only noise, or it has become very good at it.',
  ],
  // Last wave broken, but it was close.
  narrow: [
    'The last wave is broken. A great many small signals left this moon before it was. You have listed every one with the direction it was facing.',
    'It is over, and they do not know, and it was close enough that anybody looking up could have told them.',
  ],
  // Survived, although the last wave got through.
  through: [
    'They crossed the ice and left. They had what they came for, or it was never here. You will be asking which for a long time.',
    'The main fleet passed over the domes with its guns quiet and kept going. It did not turn towards Earth. It did not turn away.',
  ],
  colony: [
    'The records were kept in dome one, behind the thickest ice, in a language nobody has spoken for nine thousand years. The last dome stayed lit for less than a minute. That may have been long enough.',
    'The domes go dark one at a time, in the order they were built. It looks very much as though something is reading the numbers on the doors.',
  ],
  found: [
    'One ship comes. It stops above Lisbon at dusk and puts its lamps out. By morning there is one above every city that ever built a telescope.',
    'It passes Earth without slowing. It stops over the far side of the Moon, above a vault that is on no map, and waits for you to say something.',
  ],
};
// A last word on Inês Valadares, if the player met her.
export const LISBON_END = {
  won: {
    bought: 'In Lisbon an espresso bar closes for the night. The manager looks up out of habit, at the ceiling.',
    left: 'In Lisbon Inês Valadares takes another plate of Saturn. It is a very good one. There is nothing on it. She looks at it for a long time.',
  },
  lost: {
    bought: 'In Lisbon the manager of an espresso bar goes out to the street and points. She is the only one who knows which light is Saturn, and which one is not.',
    left: 'In Lisbon Inês Valadares gets it on the first plate. It is not a scratch. For four minutes she is the only person on Earth who knows.',
  },
};
// The hunter's last words when it wins. It has learned the player, not the plan.
export const LAST_WORDS = [
  'You hid them well. You hid them the same way every time.',
  'I know where they are now. I have known how you think for some time.',
  'You may stop moving the ships.',
];
export const VERDICT = {
  won: 'You can prove that the signal stopped. You cannot prove that nobody heard it.',
  lost: 'You will remember this one. It is 2126 again, and the warning light is blinking.',
};
