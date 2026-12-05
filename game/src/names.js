// KEPLER DRIFT — names. The survey names what it finds: newly charted
// asteroids, crystal fields, and derelict contacts get procedural names
// from seeded parts, so every expedition's map reads a little differently
// while the same seed always names the same rock. The six planets, the
// depots and the anomalies keep their fixed names — those are history.
// Everything else is named here, deterministically.

import { streamFor, pick } from './random.js';

/** Name parts: surveyor surnames, old Earth places, and sky words. */
export const NAME_PARTS = {
  surnames: [
    'Okonkwo', 'Sorensen', 'Okafor', 'Lindqvist', 'Tanaka', 'Novak', 'Reyes',
    'Kowalski', 'Haddad', 'Nakamura', 'Petrov', 'Silva', 'Moreau', 'Kim',
    'Adeyemi', 'Bergstrom', 'Costa', 'Dubois', 'Ivanov', 'Nguyen',
  ],
  places: [
    'Ha Long', 'Atacama', 'Svalbard', 'Mombasa', 'Tromso', 'Ushuaia', 'Dakar',
    'Reykjavik', 'Perth', 'Quito', 'Bergen', 'Suva', 'Windhoek', 'Tbilisi',
  ],
  skyWords: [
    'Ember', 'Violet', 'Quiet', 'Hollow', 'Bright', 'Patient', 'Last', 'Low',
    'High', 'Cold', 'Warm', 'Distant', 'Second', 'Ninth', 'Amber', 'Iron',
  ],
  rockWords: [
    'Shard', 'Crag', 'Maw', 'Tooth', 'Anvil', 'Spire', 'Keel', 'Ridge',
    'Hollow', 'Gate', 'Eye', 'Fist', 'Crown', 'Anchor', 'Bell', 'Lantern',
  ],
  fieldWords: [
    'Garden', 'Choir', 'Field', 'Bed', 'Bloom', 'Veil', 'Mirror', 'Hearth',
    'Loom', 'Harbour', 'Orchard', 'Cathedral', 'Market', 'Archive',
  ],
};

/** Name one asteroid in the belt: "OKONKWO'S ANVIL", "EMBER CRAG 12". */
export function asteroidName(seed, index) {
  const rng = streamFor(seed, `asteroid-${index}`);
  const surname = pick(rng, NAME_PARTS.surnames).toUpperCase();
  const rock = pick(rng, NAME_PARTS.rockWords).toUpperCase();
  const style = rng();
  if (style < 0.45) return `${surname}'S ${rock}`;
  if (style < 0.8) return `${pick(rng, NAME_PARTS.skyWords).toUpperCase()} ${rock} ${index + 1}`;
  return `${rock}-${String(index + 1).padStart(2, '0')}`;
}

/** Name a crystal field on a planet: "THE QUIET GARDEN", "LINDQVIST'S CHOIR". */
export function crystalFieldName(seed, planetId, index) {
  const rng = streamFor(seed, `field-${planetId}-${index}`);
  const sky = pick(rng, NAME_PARTS.skyWords);
  const field = pick(rng, NAME_PARTS.fieldWords);
  if (rng() < 0.5) return `THE ${sky.toUpperCase()} ${field.toUpperCase()}`;
  const surname = pick(rng, NAME_PARTS.surnames);
  return `${surname.toUpperCase()}'S ${field.toUpperCase()}`;
}

/** Name a derelict contact: "WRECK OF THE HA LONG", "THE SILENT REYES". */
export function wreckName(seed, index) {
  const rng = streamFor(seed, `wreck-${index}`);
  if (rng() < 0.5) return `WRECK OF THE ${pick(rng, NAME_PARTS.places).toUpperCase()}`;
  return `THE SILENT ${pick(rng, NAME_PARTS.surnames).toUpperCase()}`;
}

/** Name a new sector waypoint: "WAYPOINT AMBER 7", "GATE 12". */
export function waypointName(seed, index) {
  const rng = streamFor(seed, `waypoint-${index}`);
  const sky = pick(rng, NAME_PARTS.skyWords).toUpperCase();
  return `WAYPOINT ${sky} ${index + 1}`;
}

/** Name a trade run: "THE LUNA-9 CIRCUIT", for the log. */
export function tradeRunName(fromDepot, toDepot) {
  const from = fromDepot.replace(' DEPOT', '').replace(' OUTPOST', '').replace(' MARKET', '');
  const to = toDepot.replace(' DEPOT', '').replace(' OUTPOST', '').replace(' MARKET', '');
  return `THE ${from} → ${to} CIRCUIT`;
}

/** Name a storm cell: "CELL VERA", "CELL NINE". */
export function stormCellName(seed, index) {
  const rng = streamFor(seed, `storm-${index}`);
  const names = ['VERA', 'ILYA', 'MARO', 'ADA', 'NINE', 'FORTY-SEVEN', 'QUIET', 'EMBER'];
  return `CELL ${pick(rng, names)}-${index + 1}`;
}

/** Name a discovery for the log: combines kind and place. */
export function discoveryName(seed, kind, index) {
  switch (kind) {
    case 'asteroid':
      return asteroidName(seed, index);
    case 'crystal':
      return crystalFieldName(seed, 'kepler442d', index);
    case 'wreck':
      return wreckName(seed, index);
    case 'waypoint':
      return waypointName(seed, index);
    default:
      return `CONTACT ${index + 1}`;
  }
}

/** The ship's log header for a sector entry: "SECTOR 3 — DUNE BELT, 04:12". */
export function sectorLogHeader(sectorIndex, clock) {
  return `SECTOR ${sectorIndex + 1} — ${clock}`;
}

/** Survey ship names: the registry's other hulls, for the logbook. */
export const SHIP_NAMES = [
  'ISV AURORA', 'ISV MERIDIAN', 'ISV HALCYON', 'ISV PERIGEE', 'ISV ZENITH',
  'ISV CARTOGRAPHER', 'ISV WAYFARER', 'ISV LODESTAR', 'ISV TEMPORAL', 'ISV VIGIL',
];

/** Crew callsigns: what the radio actually calls them. */
export const CREW_CALLSIGNS = {
  vera: 'VERA-ONE',
  ilya: 'NAV-TWO',
  maro: 'SPANNER',
  ada: 'LISTENER',
};

/** Name a new survey ship from the registry by index. */
export function shipName(index) {
  return SHIP_NAMES[index % SHIP_NAMES.length];
}

/** The callsign for a crew member id. */
export function callsignFor(crewId) {
  return CREW_CALLSIGNS[crewId] || crewId.toUpperCase();
}
