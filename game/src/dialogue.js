// KEPLER DRIFT — dialogue. Every radio exchange in the game beyond the
// core event lines: mission briefings and debriefs, ambient banter that
// rotates while the player flies, depot greetings, storm talk, and the
// decode sequence. Four named voices; nothing generic, everything tied to
// a place, a number, or a decision the player just made.
//
// The radio is the game's narrator: it turns a checklist into a crew.

import { CREW } from './data.js';

/** Mission briefings: Vera opens each mission, one crew member answers. */
export const MISSION_BRIEFINGS = {
  m01: [
    { who: 'vera', text: 'Aurora, this is Vera. First light on Kepler-442b. Thrust over, scan it, and tell me what the riverbeds remember.' },
    { who: 'ilya', text: 'Course is laid in. Two minutes, gentle burn. The rock is not going anywhere — unlike the storm.' },
  ],
  m02: [
    { who: 'vera', text: 'The belt is honest work. Forty units of titanium, and the scanner upgrade is ours.' },
    { who: 'maro', text: 'Drill is warm, bit is new. Point me at a rock and try not to hit the expensive ones.' },
  ],
  m03: [
    { who: 'vera', text: 'Blue Reach next: survey 442c, then dock at Luna-9 and sell what we mined.' },
    { who: 'ilya', text: 'Ocean world, then the company store. I have already spent the profit twice in my head.' },
  ],
  m04: [
    { who: 'vera', text: 'Rover down on 442d. Thirty units of silicate, and stay clear of the buried pylon.' },
    { who: 'ada', text: 'The pylon is listening, Captain. I mean that literally. It hums at forty-seven seconds.' },
  ],
  m05: [
    { who: 'vera', text: 'Anomaly A-01, the Choir. Three tones, repeating. Ada calls it a chord. Find out why.' },
    { who: 'ada', text: 'If it is music, someone wrote it. If it is a warning, someone survived writing it.' },
  ],
  m06: [
    { who: 'vera', text: 'Lifepod beacon in Sector 4, nine days old. We do not fly past lifepods. Alter course, now.' },
    { who: 'ilya', text: 'Plotting the intercept. Two souls aboard by the manifest. Nine days is a long time to wait.' },
  ],
  m07: [
    { who: 'vera', text: 'Ring Runner: skim 442f for sixty units of helium-3. Fly the lane, miss the rocks.' },
    { who: 'maro', text: 'The tanks will glow faintly afterwards. That is normal. Probably. I checked twice.' },
  ],
  m08: [
    { who: 'vera', text: 'The Mirror hull, derelict in the rings. Its log ends mid-sentence, forty-seven seconds in.' },
    { who: 'ada', text: 'A log that ends mid-sentence is not an accident. Something interrupted the writer.' },
  ],
  m09: [
    { who: 'vera', text: 'Frost Harvest: land on 442e, drill forty units of water ice. The vents exhale on schedule.' },
    { who: 'maro', text: 'Cryo vents and a warm drill. I love a contradiction I can bill for.' },
  ],
  m10: [
    { who: 'vera', text: 'Insertion at HD-40307g. Burn the fuel and be sure — or slingshot and be clever.' },
    { who: 'ilya', text: 'Slingshot saves twenty delta-v and costs sixteen seconds. The storm does not care either way.' },
  ],
  m11: [
    { who: 'vera', text: 'The Heart of the signal, Sector 6. The pulse is loudest here. So is the fear.' },
    { who: 'ada', text: 'It is counting down to something, Captain. I want to know what — before it gets there.' },
  ],
  m12: [
    { who: 'vera', text: 'Twelve missions. One answer. Decode the signal and bring it home.' },
    { who: 'ada', text: 'Coordinates, and a warning. I have waited my whole life for a sentence like that.' },
  ],
};

/** Mission debriefs: what the crew says when each mission lands. */
export const MISSION_DEBRIEFS = {
  m01: [
    { who: 'ada', text: '442b charted. The riverbeds are older than the signal — water ran here before anything spoke.' },
    { who: 'maro', text: 'First scan clean. The dish is happy. I am happy. Let us do eleven more.' },
  ],
  m02: [
    { who: 'ilya', text: 'Forty units in the hold. The belt pays honest wages to patient pilots.' },
    { who: 'vera', text: 'Good. Titanium is the difference between a survey and a salvage job.' },
  ],
  m03: [
    { who: 'maro', text: 'Docked, sold, refuelled. Luna-9 pays over the odds for titanium — remember that.' },
    { who: 'vera', text: 'Dinner is on the company tonight. On credit. The company is us.' },
  ],
  m04: [
    { who: 'ada', text: 'Silicate drilled. The pylon hummed back once, at forty-seven seconds. I recorded it.' },
    { who: 'ilya', text: 'Rover is filthy and happy. The dust here gets everywhere, including the coffee.' },
  ],
  m05: [
    { who: 'ada', text: 'The Choir is a chord in three tones. I have not slept since hearing it. I do not want to.' },
    { who: 'vera', text: 'Then we keep listening. Nobody leaves this system with half an answer.' },
  ],
  m06: [
    { who: 'vera', text: 'Two souls aboard, safe. They had been waiting nine days. Nine days.' },
    { who: 'ada', text: 'They kept a log the whole time. The last entry says: "We heard the signal too."' },
  ],
  m07: [
    { who: 'maro', text: 'Sixty units of helium-3. The tanks glow faintly. I checked three times. It is fine.' },
    { who: 'ilya', text: 'The ring lane is flown. Ninety rocks, one lane, no second chances — and we took none.' },
  ],
  m08: [
    { who: 'ada', text: 'The Mirror hull\'s log ends mid-sentence. The sentence is a warning. I am still reading it.' },
    { who: 'vera', text: 'Log it, seal it, and keep flying. The dead can wait. The living cannot.' },
  ],
  m09: [
    { who: 'maro', text: 'Water ice secured. The vents exhaled on schedule. We counted. Forty-seven seconds, every time.' },
    { who: 'ada', text: 'The rhythm is the message. Everything else is just the envelope.' },
  ],
  m10: [
    { who: 'vera', text: 'Insertion complete. The signal is loud here. It knows we are here.' },
    { who: 'ilya', text: 'Orbit is stable, fuel is honest, and the planet is watching us back. Probably.' },
  ],
  m11: [
    { who: 'ada', text: 'The Heart is a countdown. Forty-seven seconds, over and over, for a century.' },
    { who: 'vera', text: 'Then we answer it before it finishes counting. That is the whole job now.' },
  ],
  m12: [
    { who: 'ada', text: 'Decoded. Coordinates, and a warning. The signal has been broadcasting both for a century.' },
    { who: 'vera', text: 'Then we write the answer down, and we bring it home. Aurora, take us out.' },
  ],
};

/** Ambient banter: rotates while the player flies between objectives. Each
 *  line is tied to a place, a number, or a crew habit. */
export const AMBIENT_BANTER = [
  { who: 'maro', text: 'I once fixed a fusion torch with tape and a prayer. The tape held. The prayer is still pending.' },
  { who: 'ilya', text: 'I have flown this arm for eleven years. The stars have not moved. The prices have, twice a day.' },
  { who: 'ada', text: 'Every dead language I have read starts the same way: someone, somewhere, saying "listen".' },
  { who: 'vera', text: 'Twenty years in the arm. I have never lost a ship, or a crew member. I intend to keep it that way.' },
  { who: 'maro', text: 'The coffee machine is the most complex system aboard. It has broken twice. The engine has not.' },
  { who: 'ilya', text: 'Fuel is honest, the clock is not. I plan routes like the storm is already here.' },
  { who: 'ada', text: 'The signal repeats every forty-seven seconds. Prime numbers do not repeat by accident.' },
  { who: 'vera', text: 'If the survey wanted easy, it would have hired someone else. It hired us.' },
  { who: 'maro', text: 'Helium-3 is worth more than gold out here, and it glows less. Mostly.' },
  { who: 'ilya', text: 'Luna-9 pays over the odds for titanium. Helix-1 is thirsty for water ice. Drift Market wants xenocrystal.' },
  { who: 'ada', text: 'The pylon on 442d predates every colony record. Someone built it, left, and kept the light on.' },
  { who: 'vera', text: 'Storm front in four minutes. That is not a deadline, it is a dare. We take dares.' },
  { who: 'maro', text: 'Rover MULE-2 has six wheels and one opinion: forward. I agree with the rover.' },
  { who: 'ilya', text: 'The belt has ninety rocks and one lane. Fly the lane. The rocks do not negotiate.' },
  { who: 'ada', text: 'HD-40307g is the only world in the arm with an atmosphere that reads as structured. Structured.' },
  { who: 'vera', text: 'Nine feats, twelve missions, seven sectors. Count them when you doubt the plan.' },
  { who: 'maro', text: 'Shield at full, hull at full, coffee at full. This is the best the ship ever feels.' },
  { who: 'ilya', text: 'A slingshot saves fuel and costs time. A burn costs fuel and buys certainty. Choose like it matters.' },
  { who: 'ada', text: 'The Choir is three tones. The Heart is a countdown. The Mirror is a warning. Someone is talking.' },
  { who: 'vera', text: 'We are the last survey ship in the Helix Arm. Act like it.' },
];

/** Depot greetings: each depot's keeper has a voice. */
export const DEPOT_GREETINGS = {
  luna9: [
    { who: 'vera', text: 'Luna-9 Depot. Company store, company prices — but they pay over the odds for titanium.' },
    { who: 'maro', text: 'Docked. The keeper knows my name and my tab. Both are longer than I would like.' },
  ],
  helix1: [
    { who: 'vera', text: 'Helix-1 Outpost. Frontier prices, frontier coffee, frontier honesty.' },
    { who: 'ilya', text: 'They are thirsty for water ice here. Sell it here, not at Luna-9.' },
  ],
  drift: [
    { who: 'vera', text: 'Drift Market. No questions asked — and no answers given, either.' },
    { who: 'maro', text: 'They pay a fortune for xenocrystal. I did not ask why. I asked how much.' },
  ],
};

/** Storm talk: escalating as the front closes. */
export const STORM_LINES = {
  warning: [
    { who: 'ilya', text: 'Front is moving faster than the forecast. Burn window is closing — decide soon.' },
    { who: 'maro', text: 'I can feel it in the hull. Static on every panel. The storm is not weather, it is a wall.' },
  ],
  critical: [
    { who: 'maro', text: 'Hull is singing in the static. One more minute of this and I start losing panels.' },
    { who: 'vera', text: 'All hands: finish what you are doing. We are leaving, one way or another.' },
  ],
  arrived: [
    { who: 'ilya', text: 'The front is here. The survey window is closed. Whatever we have is what we bring home.' },
    { who: 'vera', text: 'Then we bring home what we have, and we make it count.' },
  ],
};

/** The decode sequence: Ada reads the signal aloud, cycle by cycle. */
export const DECODE_LINES = [
  { who: 'ada', text: 'Cycle one: "We are the keepers of the quiet road." A road. Not a border — a road.' },
  { who: 'ada', text: 'Cycle two: "The road runs through Kepler-442. Follow the rings." The rings of 442f.' },
  { who: 'ada', text: 'Cycle three: "Do not wake the storm. It is not weather. It is a door." A door.' },
  { who: 'ada', text: 'Cycle four: "We left the light on. Come and see." Captain — they left the light on.' },
];

/** Feat callouts: what the crew says when a feat lands. */
export const FEAT_LINES = {
  f01: { who: 'maro', text: 'First footfall! The rover\'s wheels are dirty and I have never been prouder of dirt.' },
  f02: { who: 'ilya', text: 'Cartographer! All six planets charted. The map is ours now.' },
  f03: { who: 'vera', text: 'Ore Baron! Four hundred units in the hold. That is not cargo, that is a retirement plan.' },
  f04: { who: 'ada', text: 'Signal Hunter! Choir, Mirror, Heart — all three read. The signal has nowhere left to hide.' },
  f05: { who: 'vera', text: 'Lifesaver. Two souls, nine days, one beacon answered. That is the whole job, really.' },
  f06: { who: 'maro', text: 'Storm Rider! We outran the weather with hull to spare. The storm can keep the sky.' },
  f07: { who: 'ilya', text: 'Deal Maker! Two thousand credits of profit in one run. The market blinked first.' },
  f08: { who: 'vera', text: 'Speed of light! Three minutes to spare. Fast routes, no detours, no regrets.' },
  f09: { who: 'ada', text: 'The Answer. Decoded. I have waited my whole life for a sentence like that.' },
};

/** Look up a crew member by id; falls back to Vera. */
export function crewById(id) {
  return CREW.find((c) => c.id === id) || CREW[0];
}

/** Pick the next ambient banter line by index, wrapping around. */
export function ambientLine(index) {
  return AMBIENT_BANTER[index % AMBIENT_BANTER.length];
}

/** Planet banter: what the crew says when a scan lands on each world. */
export const PLANET_BANTER = {
  kepler442b: [
    { who: 'ada', text: '442b charted. The riverbeds are older than the signal — water ran here before anything spoke.' },
    { who: 'ilya', text: 'Closest world, and the driest. Two billion years without rain. It shows.' },
  ],
  kepler442c: [
    { who: 'vera', text: 'Blue Reach, charted. The only blue marble in the arm — and Vera wants a swim.' },
    { who: 'ada', text: 'Algal blooms in the shallows. If there is life here, it is patient, and green.' },
  ],
  kepler442d: [
    { who: 'ada', text: 'The pylon hummed back once, at forty-seven seconds. I recorded it. Obviously.' },
    { who: 'maro', text: 'Dune world, charted. The glass fields cut lenses — and boots, if you are careless.' },
  ],
  kepler442e: [
    { who: 'maro', text: 'Frost world, charted. The vents exhaled on schedule. We counted. Forty-seven seconds.' },
    { who: 'ilya', text: 'Cold enough to freeze a fuel line mid-burn. We will not be landing twice.' },
  ],
  kepler442f: [
    { who: 'ilya', text: 'Ring giant, charted. The rings are young — something broke a moon here, recently.' },
    { who: 'maro', text: 'Helium-3, skimmed clean. The tanks glow faintly. I checked three times. It is fine.' },
  ],
  hd40307g: [
    { who: 'ada', text: 'The signal world, charted. Its atmosphere reads as structured. Structured.' },
    { who: 'vera', text: 'HD-40307g. The countdown lives here. So do we, for now.' },
  ],
};

/** Depot banter: what the crew says when the prices move at each depot. */
export const DEPOT_BANTER = {
  luna9: [
    { who: 'maro', text: 'Luna-9 again. The keeper knows my name, my tab, and my weaknesses. In that order.' },
    { who: 'ilya', text: 'Titanium is up here. Sell it here, keep the helium for the long burn.' },
  ],
  helix1: [
    { who: 'vera', text: 'Helix-1. Hot coffee, honest prices, and a mechanic who does not ask questions.' },
    { who: 'ilya', text: 'Water ice is worth thirty percent more here. The outpost is thirsty and it pays.' },
  ],
  drift: [
    { who: 'maro', text: 'Drift Market. They pay a fortune for xenocrystal and ask nothing. I like the first part.' },
    { who: 'vera', text: 'Sixty credits fee, no questions. The market is honest about being dishonest.' },
  ],
};

/** Storm banter: the crew, talking through the weather. */
export const STORM_BANTER = [
  { who: 'maro', text: 'The hull is singing in the static. I know every note of that song. It ends with overtime.' },
  { who: 'ilya', text: 'The front is a wall with a countdown. I have flown walls before. They do not negotiate, but they do have gaps.' },
  { who: 'ada', text: 'The signal says the storm is not weather. It is a door. I do not know what is on the other side. I intend to find out.' },
  { who: 'vera', text: 'Storms end. Surveys end. Crews endure. Keep flying, keep scanning, keep the coffee hot.' },
  { who: 'maro', text: 'If the shield holds and the hull holds, we hold. Two out of three is not enough. All three, or we dock.' },
  { who: 'ilya', text: 'Four minutes, twelve seconds. That was the forecast. The forecast was written by someone on the ground.' },
];
