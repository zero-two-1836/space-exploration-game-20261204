// The sector: one star, seven worlds, two stations, three relic signals and
// three asteroid fields, all placed by the seeded generator so seed 1 always
// builds the same map. Nothing here is copied from any other game.

import { WORLD_W, WORLD_H, MINERAL_YIELD } from './config.js';
import { makeRng } from './random.js';

const PLANET_TYPES = [
  { kind: 'Desert world', base: '#c98a4b', dark: '#8a5a2e', accent: '#e8c07a', atmo: '#e8b06a' },
  { kind: 'Ice world', base: '#bcd8e8', dark: '#7ba3bd', accent: '#ffffff', atmo: '#9fd0e8' },
  { kind: 'Jungle world', base: '#4d8a4f', dark: '#2c5a33', accent: '#8fc46a', atmo: '#7fd08a' },
  { kind: 'Volcanic world', base: '#7a3b2e', dark: '#4a211a', accent: '#ff8a3d', atmo: '#ff6a3d' },
  { kind: 'Ocean world', base: '#2e6db0', dark: '#1c4470', accent: '#7fd0e8', atmo: '#6ab8e8' },
  { kind: 'Ringed giant', base: '#d8b078', dark: '#9a7a4a', accent: '#f0d8a0', atmo: '#e8c888' },
  { kind: 'Barren world', base: '#8a8a86', dark: '#55554f', accent: '#c8c8c0', atmo: '#b8b8b0' },
];

const PLANET_NAMES = ['Vireo', 'Kestrel', 'Halcyon', 'Emberfall', 'Tidewater', 'Gilded Crown', 'Ashenmoor'];
const RELIC_NAMES = ['Relic Signal Alpha', 'Relic Signal Beta', 'Relic Signal Gamma'];

export function buildSector(seed) {
  const rng = makeRng(seed);
  const star = { x: WORLD_W / 2, y: WORLD_H / 2, radius: 150 };

  const planets = [];
  const placed = [{ x: star.x, y: star.y, r: 420 }];
  for (let i = 0; i < 7; i++) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 200 && !ok; tries++) {
      x = rng.range(500, WORLD_W - 500);
      y = rng.range(500, WORLD_H - 500);
      ok = placed.every((p) => Math.hypot(x - p.x, y - p.y) > p.r + 620);
    }
    const radius = rng.range(58, 108);
    placed.push({ x, y, r: radius + 320 });
    const type = PLANET_TYPES[i];
    planets.push({
      id: i,
      name: PLANET_NAMES[i],
      kind: type.kind,
      x,
      y,
      radius,
      base: type.base,
      dark: type.dark,
      accent: type.accent,
      atmo: type.atmo,
      minerals: MINERAL_YIELD[i % 3],
      data: rng.int(4, 9),
      scanned: false,
      angle: rng.range(0, Math.PI * 2),
      spin: rng.range(0.02, 0.08),
      craters: Array.from({ length: 6 }, () => ({
        a: rng.range(0, Math.PI * 2),
        d: rng.range(0.15, 0.75),
        r: rng.range(0.06, 0.16),
      })),
    });
  }

  const stations = [
    { id: 0, name: 'Meridian Gate', x: 900, y: 700, radius: 46 },
    { id: 1, name: 'Hollow Anchorage', x: WORLD_W - 900, y: WORLD_H - 700, radius: 46 },
  ];

  const relics = RELIC_NAMES.map((name, i) => {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 200 && !ok; tries++) {
      x = rng.range(600, WORLD_W - 600);
      y = rng.range(600, WORLD_H - 600);
      ok = placed.every((p) => Math.hypot(x - p.x, y - p.y) > p.r + 260);
    }
    placed.push({ x, y, r: 220 });
    return { id: i, name, x, y, radius: 20, recovered: false, pulse: rng.range(0, Math.PI * 2) };
  });

  const asteroidFields = [];
  for (let f = 0; f < 3; f++) {
    const cx = rng.range(900, WORLD_W - 900);
    const cy = rng.range(900, WORLD_H - 900);
    const rocks = [];
    for (let i = 0; i < 26; i++) {
      rocks.push({
        x: cx + rng.range(-320, 320),
        y: cy + rng.range(-240, 240),
        r: rng.range(10, 30),
        vx: rng.range(-14, 14),
        vy: rng.range(-14, 14),
        rot: rng.range(0, Math.PI * 2),
        vr: rng.range(-0.4, 0.4),
      });
    }
    asteroidFields.push({ x: cx, y: cy, rocks });
  }

  // Background stars for the parallax layers, in world space.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng.range(0, WORLD_W),
      y: rng.range(0, WORLD_H),
      layer: rng.int(0, 2),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }

  return { seed, star, planets, stations, relics, asteroidFields, stars };
}

export function sectorSummary(sector) {
  return `${sector.planets.length} worlds, ${sector.stations.length} stations, ${sector.relics.length} relic signals`;
}
