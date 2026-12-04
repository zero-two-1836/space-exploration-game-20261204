// The survey ship: position, velocity, fuel, hull, cargo and upgrades.
// Physics is plain thrust + drag; the ship always faces its velocity, so a
// turn reads as a banking drift instead of a tank pivot.

import { SHIP, ECONOMY, SCAN, STATION_DOCK_RANGE } from './config.js';
import { clamp, distance } from './random.js';

export function createShip(sector) {
  const gate = sector.stations[0];
  return {
    x: gate.x + 130,
    y: gate.y + 60,
    vx: 0,
    vy: 0,
    angle: -0.5,
    fuel: SHIP.fuelMax,
    fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax,
    hullMax: SHIP.hullMax,
    minerals: 12,
    data: 0,
    credits: 15,
    tankLevel: 0,
    scannerLevel: 0,
    hullLevel: 0,
    surveyed: 0,
    relics: 0,
    // autopilot target set by a mouse click; null when flying by hand
    target: null,
    docked: null,
    scan: null, // { kind: 'planet'|'relic', ref, progress }
    thrusting: false,
  };
}

export function scanRange(ship) {
  return SCAN.range + ship.scannerLevel * SCAN.rangeUpgrade;
}

export function nearestStation(ship, sector) {
  let best = null;
  let bestD = Infinity;
  for (const s of sector.stations) {
    const d = distance(ship.x, ship.y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { station: best, distance: bestD };
}

export function nearestScannable(ship, sector) {
  const range = scanRange(ship);
  let best = null;
  let bestD = Infinity;
  for (const p of sector.planets) {
    if (p.scanned) continue;
    const d = distance(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < range && d < bestD) {
      bestD = d;
      best = { kind: 'planet', ref: p, distance: d };
    }
  }
  for (const r of sector.relics) {
    if (r.recovered) continue;
    const d = distance(ship.x, ship.y, r.x, r.y) - r.radius;
    if (d < range && d < bestD) {
      bestD = d;
      best = { kind: 'relic', ref: r, distance: d };
    }
  }
  return best;
}

export function updateShip(ship, sector, input, dt, events) {
  // Docking: slow near a station and the ship counts as docked.
  const { station, distance: stationDist } = nearestStation(ship, sector);
  ship.docked = stationDist < STATION_DOCK_RANGE ? station : null;
  if (ship.docked) {
    ship.vx *= Math.max(0, 1 - 3 * dt);
    ship.vy *= Math.max(0, 1 - 3 * dt);
  }

  let ax = 0;
  let ay = 0;
  ship.thrusting = false;
  if (!ship.docked && ship.fuel > 0) {
    const tx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ty = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (tx !== 0 || ty !== 0) {
      const len = Math.hypot(tx, ty);
      ax = (tx / len) * SHIP.thrust;
      ay = (ty / len) * SHIP.thrust;
      ship.target = null;
      ship.thrusting = true;
    } else if (ship.target) {
      const dx = ship.target.x - ship.x;
      const dy = ship.target.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 24) {
        ship.target = null;
      } else {
        const speed = Math.hypot(ship.vx, ship.vy);
        const want = Math.min(SHIP.autoThrust, d * 1.4);
        ax = (dx / d) * want;
        ay = (dy / d) * want;
        if (speed < SHIP.maxSpeed) ship.thrusting = true;
      }
    }
  }
  if (ship.thrusting) {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
    events.thrust = true;
  }
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 40, 7160);
  ship.y = clamp(ship.y + ship.vy * dt, 40, 5360);
  if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);

  // Asteroid collisions: a bounce, hull damage and a spark burst.
  for (const field of sector.asteroidFields) {
    for (const rock of field.rocks) {
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + SHIP.radius) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 160 + rock.vx;
        ship.vy = ny * 160 + rock.vy;
        ship.x = rock.x + nx * (rock.r + SHIP.radius + 2);
        ship.y = rock.y + ny * (rock.r + SHIP.radius + 2);
        events.damage = (events.damage ?? 0) + 9;
        events.hitAt = { x: ship.x, y: ship.y };
        rock.vx -= nx * 30;
        rock.vy -= ny * 30;
      }
    }
  }
  return ship;
}

export function startScan(ship, target) {
  if (ship.scan || ship.fuel < SCAN.scanFuelCost) return false;
  ship.scan = { kind: target.kind, ref: target.ref, progress: 0 };
  ship.fuel = Math.max(0, ship.fuel - SCAN.scanFuelCost);
  return true;
}

export function updateScan(ship, dt, events) {
  if (!ship.scan) return;
  ship.scan.progress += dt / SCAN.duration;
  if (ship.scan.progress >= 1) {
    const done = ship.scan;
    ship.scan = null;
    if (done.kind === 'planet') {
      done.ref.scanned = true;
      ship.minerals += done.ref.minerals;
      ship.data += done.ref.data;
      ship.surveyed += 1;
      events.discovered = {
        title: `${done.ref.name} charted`,
        text: `${done.ref.kind} · +${done.ref.minerals}⛏ +${done.ref.data}▣`,
      };
    } else {
      done.ref.recovered = true;
      ship.relics += 1;
      ship.data += 12;
      events.discovered = {
        title: `${done.ref.name} recovered`,
        text: 'Ancient beacon decoded · +12▣',
      };
    }
  }
}

export function refuelAtStation(ship, dt, events) {
  if (!ship.docked) return;
  const want = Math.min(ship.fuelMax - ship.fuel, 26 * dt);
  const cost = want / ECONOMY.fuelPerMineral;
  if (want > 0.01 && ship.minerals >= cost) {
    ship.fuel += want;
    ship.minerals -= cost;
    events.refuelling = true;
  }
}

export function sellData(ship, events) {
  if (!ship.docked || ship.data <= 0) return false;
  const earned = ship.data * ECONOMY.dataCreditValue;
  ship.credits += earned;
  events.sold = { data: ship.data, credits: earned };
  ship.data = 0;
  return true;
}

export function buyUpgrade(ship, which, events) {
  if (!ship.docked) return false;
  if (which === 'tank' && ship.tankLevel < 3 && ship.credits >= ECONOMY.tankPrice) {
    ship.credits -= ECONOMY.tankPrice;
    ship.tankLevel += 1;
    ship.fuelMax += ECONOMY.tankBonus;
    ship.fuel = ship.fuelMax;
    events.bought = 'Expanded fuel tank fitted';
    return true;
  }
  if (which === 'scanner' && ship.scannerLevel < 3 && ship.credits >= ECONOMY.scannerPrice) {
    ship.credits -= ECONOMY.scannerPrice;
    ship.scannerLevel += 1;
    events.bought = 'Long-range scanner fitted';
    return true;
  }
  if (which === 'hull' && ship.hullLevel < 3 && ship.credits >= ECONOMY.hullPrice) {
    ship.credits -= ECONOMY.hullPrice;
    ship.hullLevel += 1;
    ship.hullMax += ECONOMY.hullBonus;
    ship.hull = ship.hullMax;
    events.bought = 'Reinforced hull plating fitted';
    return true;
  }
  return false;
}
