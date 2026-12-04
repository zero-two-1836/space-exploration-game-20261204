// The Meridian Survey — game loop, state machine and event wiring.
// States: title → playing ⇄ paused → won | lost. Everything the other
// modules expose is driven from here, once per frame.

import { VIEW_W, VIEW_H, HAZARDS, WIN, SCAN } from './config.js';
import { buildSector } from './world.js';
import { createShip, updateShip, startScan, updateScan, refuelAtStation, sellData, buyUpgrade, nearestScannable } from './ship.js';
import { createInput, bindInput, consumePressed, clearFrameInput } from './input.js';
import { createCamera, updateCamera, drawWorld, drawParticles } from './render.js';
import { drawHud, drawTitle, drawPaused, drawEnd } from './hud.js';
import { createAudio, unlockAudio, sfx, setThrustSound } from './audio.js';
import { shotFromUrl, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function newGame(seed) {
  const sector = buildSector(seed);
  const ship = createShip(sector);
  const game = {
    seed,
    sector,
    ship,
    camera: createCamera(),
    input: createInput(),
    audio: createAudio(),
    state: 'title',
    time: 0,
    elapsed: 0,
    log: [],
    toasts: [],
    particles: [],
    flareTimer: HAZARDS.flarePeriod,
    flareWarn: 0,
    strandedTimer: 0,
    loseReason: null,
  };
  // Thrust exhaust particles, spawned at the ship's tail.
  game.spawnThrustParticles = function (n) {
    const s = game.ship;
    for (let i = 0; i < n; i++) {
      const bx = s.x - Math.cos(s.angle) * 16;
      const by = s.y - Math.sin(s.angle) * 16;
      game.particles.push({
        x: bx + (Math.random() - 0.5) * 8,
        y: by + (Math.random() - 0.5) * 8,
        vx: -Math.cos(s.angle) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(s.angle) * 90 + (Math.random() - 0.5) * 30,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? '#ffb03d' : '#ff7a3d',
      });
    }
  };
  return game;
}

let game = newGame(1);

function addLog(game, kind, text) {
  game.log.push({ t: game.elapsed, kind, text });
  if (game.log.length > 40) game.log.shift();
}

function addToast(game, title, text) {
  game.toasts.push({ title, text, at: game.time });
  if (game.toasts.length > 3) game.toasts.shift();
}

function burst(game, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const toast of game.toasts) {
    if (game.time - toast.at > 4.2) game.toasts.shift();
    else break;
  }
}

function updateAsteroids(game, dt) {
  for (const field of game.sector.asteroidFields) {
    for (const rock of field.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < field.x - 340 || rock.x > field.x + 340) rock.vx *= -1;
      if (rock.y < field.y - 260 || rock.y > field.y + 260) rock.vy *= -1;
    }
  }
  for (const p of game.sector.planets) p.angle += p.spin * dt * 0.05;
}

function handleEvents(game, events) {
  const ship = game.ship;
  if (events.thrust) {
    game.spawnThrustParticles(2);
    setThrustSound(game.audio, true);
  } else {
    setThrustSound(game.audio, false);
  }
  if (events.damage) {
    ship.hull = Math.max(0, ship.hull - events.damage);
    game.camera.shake = 14;
    if (events.hitAt) burst(game, events.hitAt.x, events.hitAt.y, '#ffb03d', 14, 180);
    sfx.damage(game.audio);
    addLog(game, 'danger', `Hull hit — asteroid impact, -${events.damage} hull`);
    addToast(game, 'HULL HIT', `Asteroid impact — hull ${Math.round(ship.hull)}`);
    if (ship.hull <= 0) endGame(game, 'lost', 'hull');
  }
  if (events.discovered) {
    sfx.discovered(game.audio);
    addLog(game, 'good', events.discovered.title + ' — ' + events.discovered.text);
    addToast(game, '✦ ' + events.discovered.title.toUpperCase(), events.discovered.text);
    burst(game, ship.x, ship.y, '#8fe6a0', 18, 140);
    if (ship.surveyed >= WIN.planetsToChart && ship.relics >= WIN.relicsToRecover) {
      endGame(game, 'won');
    }
  }
  if (events.refuelling) {
    if (Math.random() < 0.1) addLog(game, 'info', 'Refuelling from station reserves…');
  }
  if (events.sold) {
    sfx.buy(game.audio);
    addLog(game, 'good', `Sold ${events.sold.data} survey data — +${events.sold.credits} credits`);
    addToast(game, 'DATA SOLD', `+${events.sold.credits} credits banked at the station`);
  }
  if (events.bought) {
    sfx.buy(game.audio);
    addLog(game, 'good', events.bought);
    addToast(game, 'UPGRADE FITTED', events.bought);
  }
}

function endGame(game, state, reason) {
  game.state = state;
  game.loseReason = reason || null;
  setThrustSound(game.audio, false);
  if (state === 'won') {
    sfx.win(game.audio);
    addLog(game, 'good', 'SURVEY COMPLETE — all worlds charted, all relics recovered');
  } else {
    sfx.lose(game.audio);
    addLog(game, 'danger', reason === 'stranded' ? 'Ship stranded — out of fuel' : 'Ship lost — hull destroyed');
  }
}

function updateFlare(game, dt) {
  if (game.state !== 'playing') return;
  if (game.flareWarn > 0) {
    game.flareWarn -= dt;
    if (game.flareWarn <= 0) {
      // Flare hits: sheltered only near a station.
      const nearStation = game.sector.stations.some(
        (s) => Math.hypot(game.ship.x - s.x, game.ship.y - s.y) < HAZARDS.flareShelter,
      );
      if (!nearStation) {
        game.ship.hull = Math.max(0, game.ship.hull - HAZARDS.flareDamage);
        game.camera.shake = 16;
        sfx.flare(game.audio);
        addLog(game, 'danger', `Solar flare — hull -${HAZARDS.flareDamage} (no station shelter)`);
        addToast(game, 'SOLAR FLARE', `Radiation surge — hull ${Math.round(game.ship.hull)}`);
        if (game.ship.hull <= 0) endGame(game, 'lost', 'hull');
      } else {
        addLog(game, 'info', 'Solar flare weathered inside station shelter');
      }
      game.flareTimer = HAZARDS.flarePeriod;
    }
    return;
  }
  game.flareTimer -= dt;
  if (game.flareTimer <= HAZARDS.flareWarn && game.flareTimer > 0 && game.flareWarn <= 0) {
    game.flareWarn = HAZARDS.flareWarn;
    sfx.flare(game.audio);
    addLog(game, 'danger', 'Solar flare warning — find station shelter');
  }
}

function updatePlaying(game, dt) {
  const ship = game.ship;
  const input = game.input;
  game.elapsed += dt;

  // Scan request.
  if (consumePressed(input, 'KeyE')) {
    if (ship.docked) {
      // Docked: E is refuel, handled below by holding the key.
    } else if (!ship.scan) {
      const target = nearestScannable(ship, game.sector);
      if (target) {
        if (startScan(ship, target)) {
          sfx.scanStart(game.audio);
          addLog(game, 'info', `Scan started on ${target.ref.name}`);
        }
      } else {
        addLog(game, 'info', 'Nothing in scan range — fly closer to a world');
      }
    }
  }
  // Docked refuel: hold E.
  if (ship.docked && input.held.has('KeyE')) {
    const before = ship.fuel;
    refuelAtStation(ship, dt, {});
    if (ship.fuel > before && Math.random() < 0.05) {
      game.particles.push({
        x: ship.x, y: ship.y, vx: 0, vy: -20, life: 0.4, maxLife: 0.4, size: 2, color: '#8fd0ff',
      });
    }
  }
  if (consumePressed(input, 'KeyQ') && ship.docked) {
    const events = {};
    if (!sellData(ship, events)) sfx.denied(game.audio);
    else handleEvents(game, events);
  }
  for (const [code, which] of [['Digit1', 'tank'], ['Digit2', 'scanner'], ['Digit3', 'hull']]) {
    if (consumePressed(input, code) && ship.docked) {
      const events = {};
      if (!buyUpgrade(ship, which, events)) sfx.denied(game.audio);
      else handleEvents(game, events);
    }
  }

  // Mouse click: scan a nearby target, or set an autopilot course.
  if (input.click) {
    unlockAudio(game.audio);
    const wx = input.click.x + game.camera.x;
    const wy = input.click.y + game.camera.y;
    const target = nearestScannable(ship, game.sector);
    const clickedScannable = game.sector.planets.concat(game.sector.relics).find(
      (t) => Math.hypot(wx - t.x, wy - t.y) < t.radius + 30,
    );
    if (clickedScannable && target && target.ref === clickedScannable && !ship.scan) {
      if (startScan(ship, target)) {
        sfx.scanStart(game.audio);
        addLog(game, 'info', `Scan started on ${clickedScannable.name}`);
      }
    } else {
      ship.target = { x: wx, y: wy };
    }
  }

  const events = {};
  updateShip(ship, game.sector, input, dt, events);
  updateScan(ship, dt, events);
  handleEvents(game, events);
  updateFlare(game, dt);
  updateAsteroids(game, dt);
  updateParticles(game, dt);
  updateCamera(game.camera, ship, dt);

  // Stranded: no fuel, not docked, drifting.
  if (ship.fuel <= 0 && !ship.docked && game.state === 'playing') {
    game.strandedTimer += dt;
    if (game.strandedTimer > 1 && Math.floor(game.strandedTimer) !== Math.floor(game.strandedTimer - dt)) {
      addLog(game, 'danger', `No fuel — stranded in ${Math.ceil(HAZARDS.strandedSeconds - game.strandedTimer)}s`);
    }
    if (game.strandedTimer >= HAZARDS.strandedSeconds) endGame(game, 'lost', 'stranded');
  } else {
    game.strandedTimer = 0;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  game.time += dt;
  const input = game.input;

  if (consumePressed(input, 'KeyP') && (game.state === 'playing' || game.state === 'paused')) {
    game.state = game.state === 'playing' ? 'paused' : 'playing';
    setThrustSound(game.audio, false);
  }
  if (consumePressed(input, 'KeyM')) {
    game.audio.muted = !game.audio.muted;
    if (game.audio.muted) setThrustSound(game.audio, false);
  }
  if (consumePressed(input, 'KeyR') && game.state !== 'title') {
    const seed = game.seed;
    game = newGame(seed);
    bindGameInput();
    applyShotIfAny(true);
  }

  if (game.state === 'title') {
    if (game.cameraHold) {
      game.camera.x = game.cameraHold.x;
      game.camera.y = game.cameraHold.y;
    } else {
      updateCamera(game.camera, game.ship, dt);
    }
    updateAsteroids(game, dt);
    updateParticles(game, dt);
    if (consumePressed(input, 'Enter') || consumePressed(input, 'Space') || input.click) {
      unlockAudio(game.audio);
      game.state = 'playing';
      addLog(game, 'info', 'Survey launched from Meridian Gate');
      addLog(game, 'info', 'Objective: chart 7 worlds, recover 3 relic signals');
    }
  } else if (game.state === 'playing') {
    updatePlaying(game, dt);
  } else if (game.state === 'paused') {
    if (input.click) game.state = 'playing';
  } else if (game.state === 'won' || game.state === 'lost') {
    updateParticles(game, dt);
    if (consumePressed(input, 'KeyR') || consumePressed(input, 'Enter') || input.click) {
      const seed = game.seed;
      game = newGame(seed);
      bindGameInput();
      applyShotIfAny(true);
    }
  }

  drawWorld(ctx, game, game.time);
  if (game.state === 'playing' || game.state === 'paused') drawHud(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game, game.time);
  if (game.state === 'paused') drawPaused(ctx);
  if (game.state === 'won') drawEnd(ctx, game, true);
  if (game.state === 'lost') drawEnd(ctx, game, false);

  clearFrameInput(input);
}

function bindGameInput() {
  bindInput(game.input, canvas, (code) => {
    if (code === 'Enter' || code === 'Space') unlockAudio(game.audio);
  });
}

function applyShotIfAny(afterRestart) {
  const { shot } = shotFromUrl();
  if (shot && !afterRestart) applyShot(game, shot);
}

// Boot.
bindGameInput();
const { seed } = shotFromUrl();
game = newGame(seed);
bindGameInput();
applyShotIfAny(false);
requestAnimationFrame(frame);
