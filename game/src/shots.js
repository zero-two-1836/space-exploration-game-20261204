// Deterministic screenshot poses for The Meridian Survey. A pose is chosen
// with ?shot=start|play|discovery|end&seed=1 and sets the game to a fixed,
// readable frame of the real game — no staged mockups, no edited images.
// The sector is always rebuilt from the same seed, so a pose renders the
// same frame every time.

import { WIN } from './config.js';
import { scanRange } from './ship.js';

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '1') || 1;
  return { shot, seed };
}

function nearestUnscannedPlanet(game) {
  return game.sector.planets.find((p) => !p.scanned) || game.sector.planets[0];
}

function placeShipNear(game, target, dist) {
  const ship = game.ship;
  ship.x = target.x - target.radius - dist;
  ship.y = target.y - 40;
  ship.vx = 40;
  ship.vy = 10;
  ship.angle = 0.2;
  ship.target = null;
  ship.thrusting = true;
}

function snapCameraToShip(game) {
  // Poses frame instantly: no lerp lag, the same frame every run.
  game.camera.x = Math.max(-80, Math.min(7200 - 1280 + 80, game.ship.x - 640));
  game.camera.y = Math.max(-80, Math.min(5400 - 800 + 80, game.ship.y - 400));
}

function seedLog(game) {
  const t = game.elapsed;
  const vireo = game.sector.planets[0];
  const relic = game.sector.relics[0];
  game.log.push(
    { t: t - 42, kind: 'good', text: `${vireo.name} charted · +${vireo.minerals}⛏ +${vireo.data}▣` },
    { t: t - 25, kind: 'good', text: `${relic.name} recovered · +12▣` },
    { t: t - 9, kind: 'info', text: 'Entered orbit of Kestrel — scan range OK' },
  );
}

export function applyShot(game, name) {
  const ship = game.ship;
  if (name === 'start') {
    game.state = 'title';
    // Frame the station low-left, clear of the centred title text.
    game.cameraHold = { x: 780, y: 110 };
    return;
  }
  if (name === 'play') {
    game.state = 'playing';
    game.elapsed = 284;
    ship.minerals = 64;
    ship.data = 21;
    ship.credits = 47;
    ship.fuel = 71;
    ship.hull = 88;
    const first = game.sector.planets[0];
    first.scanned = true;
    ship.surveyed = 1;
    const relic = game.sector.relics[0];
    relic.recovered = true;
    ship.relics = 1;
    ship.data += 12;
    const target = nearestUnscannedPlanet(game);
    placeShipNear(game, target, 260);
    // Autopilot on: the ship visibly burns toward the world, flame and all,
    // and stops well short of the planet's edge.
    ship.target = { x: target.x - target.radius - 140, y: target.y - 40 };
    ship.thrusting = true;
    game.spawnThrustParticles(6);
    seedLog(game);
    snapCameraToShip(game);
    return;
  }
  if (name === 'discovery') {
    game.state = 'playing';
    game.elapsed = 431;
    ship.minerals = 58;
    ship.data = 17;
    ship.credits = 39;
    ship.fuel = 63;
    ship.hull = 92;
    const first = game.sector.planets[0];
    first.scanned = true;
    ship.surveyed = 1;
    const target = nearestUnscannedPlanet(game);
    placeShipNear(game, target, 120);
    ship.scan = { kind: 'planet', ref: target, progress: 0.35 };
    ship.thrusting = false;
    game.toasts.push({
      title: 'SCANNING ' + target.name.toUpperCase() + '…',
      text: 'Reading surface composition — hold steady',
      at: game.time,
    });
    game.log.push(
      { t: game.elapsed - 58, kind: 'good', text: `${first.name} charted · +${first.minerals}⛏ +${first.data}▣` },
      { t: game.elapsed - 12, kind: 'info', text: `Scan started on ${target.name} — ${target.kind}` },
    );
    snapCameraToShip(game);
    return;
  }
  if (name === 'end') {
    game.state = 'won';
    game.elapsed = 912;
    ship.minerals = 148;
    ship.data = 64;
    ship.credits = 122;
    ship.fuel = 54;
    ship.hull = 76;
    for (const p of game.sector.planets) p.scanned = true;
    for (const r of game.sector.relics) r.recovered = true;
    ship.surveyed = WIN.planetsToChart;
    ship.relics = WIN.relicsToRecover;
    const gate = game.sector.stations[0];
    ship.x = gate.x + 130;
    ship.y = gate.y + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -0.5;
    game.log.push(
      { t: game.elapsed - 30, kind: 'good', text: 'Ashenmoor charted — final world, survey done' },
      { t: game.elapsed - 8, kind: 'good', text: 'Relic Signal Gamma recovered — all signals found' },
    );
    snapCameraToShip(game);
    return;
  }
}
