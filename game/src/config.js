// The Meridian Survey — tuning constants. One place holds every number the
// game balances on, so a balance pass touches this file and nothing else.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The sector is one big map; the camera follows the ship inside it.
export const WORLD_W = 7200;
export const WORLD_H = 5400;

export const SHIP = {
  radius: 14,
  thrust: 260,          // px/s^2 while a thruster is held
  autoThrust: 220,      // px/s^2 while autopilot flies to a clicked point
  turnRate: 0,          // the ship faces its velocity; no separate turning
  drag: 0.35,           // per-second velocity damping
  maxSpeed: 340,
  fuelPerSecond: 5.5,   // fuel burned while thrusting
  scanFuelCost: 4,      // fuel spent to run one scan
  hullMax: 100,
  fuelMax: 100,
};

export const SCAN = {
  range: 260,           // base scan range in px from a planet's edge
  rangeUpgrade: 130,    // extra range per scanner upgrade level
  duration: 1.6,        // seconds a scan takes to complete
};

export const ECONOMY = {
  fuelPerMineral: 4,    // refuelling at a station: 1 mineral buys this much fuel
  dataCreditValue: 6,   // credits paid per unit of survey data sold
  tankPrice: 25,        // credits: +50 max fuel
  tankBonus: 50,
  scannerPrice: 30,     // credits: +130 scan range
  hullPrice: 20,        // credits: +40 max hull and full repair
  hullBonus: 40,
};

export const HAZARDS = {
  asteroidDamage: 9,
  asteroidBounce: 160,
  flarePeriod: 48,      // seconds between solar-flare warnings
  flareWarn: 4,         // seconds of warning before the flare hits
  flareDamage: 14,      // hull lost if caught outside a station's shelter
  flareShelter: 320,    // px from a station counts as sheltered
  strandedSeconds: 8,   // seconds adrift on empty fuel before the run is lost
};

export const WIN = {
  planetsToChart: 7,    // every world in the sector must be scanned
  relicsToRecover: 3,   // every relic signal must be scanned
};

export const STATION_DOCK_RANGE = 190;
export const MINERAL_YIELD = [18, 26, 34]; // per planet, by size class
