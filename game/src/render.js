// Canvas rendering for The Meridian Survey: parallax starfield, the central
// star, hand-drawn planets (craters, bands, rings), stations, relic beacons,
// drifting asteroids, the survey ship with engine glow and thrust particles,
// scan pulses and the autopilot course line. Pure canvas, no images.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';

export function createCamera() {
  return { x: 0, y: 0, shake: 0, zoom: 1 };
}

export function updateCamera(camera, ship, dt) {
  const tx = ship.x - VIEW_W / 2;
  const ty = ship.y - VIEW_H / 2;
  camera.x += (tx - camera.x) * Math.min(1, 5 * dt);
  camera.y += (ty - camera.y) * Math.min(1, 5 * dt);
  camera.x = Math.max(-80, Math.min(WORLD_W - VIEW_W + 80, camera.x));
  camera.y = Math.max(-80, Math.min(WORLD_H - VIEW_H + 80, camera.y));
  camera.shake = Math.max(0, camera.shake - dt * 26);
}

export function drawWorld(ctx, game, time) {
  const { sector, ship, camera } = game;
  ctx.save();
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Parallax starfield: three layers drift at different rates against the camera.
  const layers = [0.12, 0.3, 0.55];
  for (const star of sector.stars) {
    const f = layers[star.layer];
    let sx = (star.x - camera.x * f) % (VIEW_W + 80);
    let sy = (star.y - camera.y * f) % (VIEW_H + 80);
    if (sx < -40) sx += VIEW_W + 80;
    if (sy < -40) sy += VIEW_H + 80;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw * (0.35 + star.layer * 0.3);
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Camera transform (with shake) for everything in world space.
  const shx = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  const shy = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  ctx.translate(-camera.x + shx, -camera.y + shy);

  drawStar(ctx, sector.star, time);
  for (const p of sector.planets) drawPlanet(ctx, p, time, camera);
  for (const s of sector.stations) drawStation(ctx, s, time, camera);
  for (const r of sector.relics) drawRelic(ctx, r, time, camera);
  for (const field of sector.asteroidFields) {
    for (const rock of field.rocks) drawRock(ctx, rock);
  }
  drawScanRange(ctx, game);
  drawAutopilot(ctx, ship);
  drawParticles(ctx, game.particles);
  drawShip(ctx, ship, time);
  ctx.restore();
}

function drawStar(ctx, star, time) {
  const pulse = 1 + 0.02 * Math.sin(time * 0.8);
  const g = ctx.createRadialGradient(star.x, star.y, 10, star.x, star.y, star.radius * 2.4);
  g.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 190, 90, 0.55)');
  g.addColorStop(0.6, 'rgba(255, 120, 40, 0.16)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(star.x, star.y, 4, star.x, star.y, star.radius * pulse);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 130, 0.9)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN PRIME', star.x, star.y + star.radius + 26);
}

function drawPlanet(ctx, p, time, camera) {
  p.angle += p.spin * 0.016;
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, p.radius * 0.9, p.x, p.y, p.radius * 1.35);
  halo.addColorStop(0, hexA(p.atmo, 0.28));
  halo.addColorStop(1, hexA(p.atmo, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 1.35, 0, Math.PI * 2);
  ctx.fill();
  // Body with a day-side gradient.
  const body = ctx.createRadialGradient(p.x - p.radius * 0.4, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
  body.addColorStop(0, p.base);
  body.addColorStop(0.7, p.base);
  body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface markings: craters and bands, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = hexA(p.dark, 0.55);
  for (const c of p.craters) {
    const cx = p.x + Math.cos(c.a + p.angle) * c.d * p.radius;
    const cy = p.y + Math.sin(c.a + p.angle) * c.d * p.radius;
    ctx.beginPath();
    ctx.arc(cx, cy, c.r * p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = hexA(p.accent, 0.35);
  ctx.fillRect(p.x - p.radius, p.y - p.radius * 0.12, p.radius * 2, p.radius * 0.1);
  ctx.fillRect(p.x - p.radius, p.y + p.radius * 0.3, p.radius * 2, p.radius * 0.07);
  // Night side shading.
  const night = ctx.createLinearGradient(p.x - p.radius, p.y - p.radius, p.x + p.radius, p.y + p.radius);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0,0,10,0.42)');
  ctx.fillStyle = night;
  ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
  ctx.restore();
  // Rings for the ringed giant.
  if (p.kind === 'Ringed giant') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(240, 216, 160, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 216, 160, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.95, p.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Label + survey state — skipped while the planet sits under the HUD bar.
  if (p.y - camera.y - p.radius - 14 > 92) {
    ctx.textAlign = 'center';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = p.scanned ? '#8fe6a0' : '#ffffff';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y - p.radius - 14);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = p.scanned ? '#8fe6a0' : 'rgba(255,255,255,0.65)';
    ctx.fillText(p.scanned ? `✓ CHARTED — ${p.kind}` : p.kind, p.x, p.y + p.radius + 22);
    if (!p.scanned) {
      ctx.fillStyle = 'rgba(255, 214, 120, 0.9)';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText('UNSCANNED', p.x, p.y + p.radius + 40);
    }
  }
}

function drawStation(ctx, s, time, camera) {
  const bob = Math.sin(time * 1.2 + s.id * 2) * 3;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(time * 0.15 + s.id);
  ctx.strokeStyle = '#9fd0ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#16243d';
  ctx.beginPath();
  ctx.arc(0, 0, s.radius - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5aa8e8';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (s.radius - 6), Math.sin(a) * (s.radius - 6));
    ctx.lineTo(Math.cos(a) * (s.radius + 12), Math.sin(a) * (s.radius + 12));
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#cfe6ff';
  ctx.beginPath();
  ctx.arc(s.x, s.y + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  if (s.y - camera.y - s.radius - 30 > 92) {
    ctx.textAlign = 'center';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#bfe0ff';
    ctx.fillText(s.name.toUpperCase(), s.x, s.y + s.radius + 30);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190, 224, 255, 0.75)';
    ctx.fillText('STATION — dock to refuel, sell data, buy upgrades', s.x, s.y + s.radius + 48);
  }
}

function drawRelic(ctx, r, time, camera) {
  if (r.recovered) {
    if (r.y - camera.y - 30 > 92) {
      ctx.textAlign = 'center';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(143, 230, 160, 0.8)';
      ctx.fillText('✓ ' + r.name.toUpperCase(), r.x, r.y - 30);
    }
    return;
  }
  r.pulse += 0.05;
  const pr = 26 + Math.sin(r.pulse) * 8;
  ctx.strokeStyle = 'rgba(255, 190, 90, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(r.x, r.y, pr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 190, 90, 0.25)';
  ctx.beginPath();
  ctx.arc(r.x, r.y, pr + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(r.x, r.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a08';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('?', r.x, r.y + 4);
  if (r.y - camera.y - 34 > 92) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(r.name.toUpperCase(), r.x, r.y - 34);
  }
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#6a6258';
  ctx.beginPath();
  ctx.moveTo(-rock.r, -rock.r * 0.4);
  ctx.lineTo(-rock.r * 0.3, -rock.r);
  ctx.lineTo(rock.r * 0.8, -rock.r * 0.5);
  ctx.lineTo(rock.r, rock.r * 0.5);
  ctx.lineTo(rock.r * 0.2, rock.r);
  ctx.lineTo(-rock.r * 0.7, rock.r * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(-rock.r * 0.2, -rock.r * 0.1, rock.r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScanRange(ctx, game) {
  const { ship, sector } = game;
  if (ship.scan) {
    const t = ship.scan.ref;
    const prog = ship.scan.progress;
    ctx.strokeStyle = `rgba(120, 220, 255, ${0.9 - prog * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 14 + prog * 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 6, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    ctx.stroke();
    return;
  }
  // Faint ring showing what is in scan range right now.
  const range = 260 + ship.scannerLevel * 130;
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, range, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAutopilot(ctx, ship) {
  if (!ship.target) return;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(140, 230, 160, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.target.x, ship.target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8fe6a0';
  ctx.beginPath();
  ctx.arc(ship.target.x, ship.target.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, time) {
  const glow = ctx.createRadialGradient(ship.x, ship.y, 4, ship.x, ship.y, 46);
  glow.addColorStop(0, 'rgba(120, 200, 255, 0.30)');
  glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Thrust flame.
  if (ship.thrusting) {
    const flick = 16 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick - 14, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flick - 10, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey ship silhouette.
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#2c3e55';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-16, 6);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(6, -5);
  ctx.lineTo(6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd0ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Docked indicator.
  if (ship.docked) {
    ctx.textAlign = 'center';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = '#bfe0ff';
    ctx.fillText('⬢ DOCKED — ' + ship.docked.name.toUpperCase(), ship.x, ship.y - 34);
  }
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
