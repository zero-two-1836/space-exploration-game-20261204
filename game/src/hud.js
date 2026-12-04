// HUD and screens for The Meridian Survey: the top resource bar, the
// objective tracker, the discovery log, the minimap, dock menu, toasts, and
// the title / pause / win / lose screens. All drawn on the same canvas.

import { VIEW_W, VIEW_H, ECONOMY, WIN, HAZARDS } from './config.js';
import { nearestScannable, scanRange } from './ship.js';

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(0, w * Math.min(1, frac)), h, 4);
  ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x, y - 8);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 8);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4, 10, 22, 0.78)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Shorten a line with an ellipsis so it never runs past its panel.
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text.length;
  while (cut > 0 && ctx.measureText(text.slice(0, cut) + '…').width > maxWidth) cut -= 1;
  return text.slice(0, Math.max(0, cut)) + '…';
}

export function drawHud(ctx, game) {
  const { ship, sector, time } = game;
  // Top bar.
  panel(ctx, 12, 10, VIEW_W - 24, 64);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('◈ THE MERIDIAN SURVEY', 26, 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('Sector chart — Meridian Prime', 26, 54);

  bar(ctx, 330, 30, 150, 12, ship.fuel / ship.fuelMax, ship.fuel < 25 ? '#ff5a4d' : '#ffb03d', 'FUEL', `${Math.round(ship.fuel)} / ${ship.fuelMax}`);
  bar(ctx, 510, 30, 150, 12, ship.hull / ship.hullMax, ship.hull < 30 ? '#ff5a4d' : '#6ad06a', 'HULL', `${Math.round(ship.hull)} / ${ship.hullMax}`);
  const stats = [
    ['⛏ MINERALS', ship.minerals],
    ['▣ DATA', ship.data],
    ['◉ CREDITS', ship.credits],
    ['✦ TIME', fmtTime(game.elapsed)],
  ];
  let sx = 700;
  for (const [label, value] of stats) {
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'left';
    ctx.fillText(label, sx, 26);
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(value), sx, 52);
    sx += label === '✦ TIME' ? 130 : 120;
  }

  // Objective tracker, top-left under the bar.
  panel(ctx, 12, 84, 268, 92);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'left';
  ctx.fillText('OBJECTIVE — COMPLETE THE SURVEY', 24, 104);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = ship.surveyed >= WIN.planetsToChart ? '#8fe6a0' : '#ffffff';
  ctx.fillText(`${ship.surveyed >= WIN.planetsToChart ? '✓' : '○'} Chart worlds: ${ship.surveyed} / ${WIN.planetsToChart}`, 24, 128);
  ctx.fillStyle = ship.relics >= WIN.relicsToRecover ? '#8fe6a0' : '#ffffff';
  ctx.fillText(`${ship.relics >= WIN.relicsToRecover ? '✓' : '○'} Recover relics: ${ship.relics} / ${WIN.relicsToRecover}`, 24, 152);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Scan with E near a world or signal', 24, 170);

  // Discovery log, right side.
  panel(ctx, VIEW_W - 312, 84, 300, 218);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#8fd0ff';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', VIEW_W - 300, 104);
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(VIEW_W - 300, 112);
  ctx.lineTo(VIEW_W - 24, 112);
  ctx.stroke();
  ctx.font = '13px system-ui, sans-serif';
  let ly = 132;
  const entries = game.log.slice(-7);
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText('Nothing found yet. Fly to a world', VIEW_W - 300, ly);
    ctx.fillText('and press E to scan it.', VIEW_W - 300, ly + 18);
  }
  for (const e of entries) {
    ctx.fillStyle = e.kind === 'danger' ? '#ff9a8a' : e.kind === 'good' ? '#8fe6a0' : '#ffffff';
    ctx.fillText(fitText(ctx, `[${fmtTime(e.t)}] ${e.text}`, 276), VIEW_W - 300, ly);
    ly += 19;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · click to set course · E scan', VIEW_W - 300, 292);

  // Context hint near the bottom centre.
  const hint = contextHint(game);
  if (hint) {
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(hint).width + 28;
    panel(ctx, (VIEW_W - w) / 2, VIEW_H - 52, w, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 30);
  }

  // Scan progress ring label.
  if (ship.scan) {
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText(`SCANNING ${ship.scan.ref.name.toUpperCase()}… ${Math.round(ship.scan.progress * 100)}%`, VIEW_W / 2, 108);
  }

  // Flare warning.
  if (game.flareWarn > 0) {
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a5a';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(game.flareWarn)}s — SHELTER AT A STATION ⚠`, VIEW_W / 2, 132);
  }

  drawMinimap(ctx, game);
  drawToasts(ctx, game, time);
  if (ship.docked) drawDockMenu(ctx, game);
}

function contextHint(game) {
  const { ship, sector } = game;
  if (ship.scan) return null;
  if (ship.docked) return 'Docked — hold E to refuel (1 mineral = 4 fuel) · Q sell data · 1 tank · 2 scanner · 3 hull';
  const target = nearestScannable(ship, sector);
  if (target) return `Press E to scan ${target.ref.name} — in range (${Math.round(scanRange(ship))} px)`;
  if (ship.fuel <= 0) return 'OUT OF FUEL — drifting…';
  if (ship.fuel < 25) return 'Fuel low — head for a station (blue ring on the minimap)';
  return null;
}

function drawMinimap(ctx, game) {
  const { sector, ship } = game;
  const mw = 200;
  const mh = 150;
  const mx = VIEW_W - mw - 12;
  const my = VIEW_H - mh - 12;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / 7200;
  const sy = mh / 5400;
  // Star.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(mx + sector.star.x * sx, my + sector.star.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of sector.planets) {
    ctx.fillStyle = p.scanned ? '#8fe6a0' : '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.scanned ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of sector.stations) {
    ctx.strokeStyle = '#5aa8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx + s.x * sx, my + s.y * sy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const r of sector.relics) {
    if (r.recovered) continue;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(mx + r.x * sx, my + r.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', mx + 8, my + 14);
}

function drawToasts(ctx, game, time) {
  let y = 200;
  for (const toast of game.toasts) {
    const age = time - toast.at;
    if (age > 4) continue;
    const alpha = age < 0.3 ? age / 0.3 : age > 3.2 ? Math.max(0, (4 - age) / 0.8) : 1;
    ctx.globalAlpha = alpha;
    const w = Math.max(ctx.measureText(toast.title).width, ctx.measureText(toast.text).width) + 36;
    panel(ctx, (VIEW_W - w) / 2, y, w, 52);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = '#8fe6a0';
    ctx.textAlign = 'center';
    ctx.fillText(toast.title, VIEW_W / 2, y + 21);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(toast.text, VIEW_W / 2, y + 41);
    ctx.globalAlpha = 1;
    y += 60;
  }
}

function drawDockMenu(ctx, game) {
  const { ship } = game;
  const w = 420;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 228;
  panel(ctx, x, y, w, 150);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#bfe0ff';
  ctx.textAlign = 'left';
  ctx.fillText(`${ship.docked.name.toUpperCase()} — DOCK SERVICES`, x + 16, y + 24);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`[E hold] Refuel — 1 mineral = ${ECONOMY.fuelPerMineral} fuel (have ${Math.floor(ship.minerals)})`, x + 16, y + 48);
  ctx.fillText(`[Q] Sell ${ship.data} survey data → ${ship.data * ECONOMY.dataCreditValue} credits`, x + 16, y + 70);
  ctx.fillText(`[1] Fuel tank +${ECONOMY.tankBonus} — ${ECONOMY.tankPrice} cr (Lv ${ship.tankLevel}/3)`, x + 16, y + 92);
  ctx.fillText(`[2] Scanner +${130} range — ${ECONOMY.scannerPrice} cr (Lv ${ship.scannerLevel}/3)`, x + 16, y + 114);
  ctx.fillText(`[3] Hull +${ECONOMY.hullBonus} & repair — ${ECONOMY.hullPrice} cr (Lv ${ship.hullLevel}/3)`, x + 16, y + 136);
}

export function drawTitle(ctx, game, time) {
  dim(ctx);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('THE MERIDIAN SURVEY', cx, 210);
  ctx.fillStyle = '#8fd0ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Chart seven worlds. Recover three relic signals. Come home.', cx, 252);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Fly with WASD or arrow keys — or click anywhere to set an autopilot course.', cx, 320);
  ctx.fillText('Press E near a world or a golden signal to scan it. Dock at a station to refuel,', cx, 346);
  ctx.fillText('sell survey data and fit upgrades. Mind your fuel — and the asteroids.', cx, 372);
  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#8fe6a0';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO LAUNCH', cx, 450);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('P pause · M mute · R restart · a survey game by zero-two-1836', cx, 520);
}

export function drawPaused(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 360);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Press P or click to keep flying · R restarts the survey', VIEW_W / 2, 400);
}

export function drawEnd(ctx, game, won) {
  dim(ctx);
  const cx = VIEW_W / 2;
  const { ship } = game;
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#8fe6a0';
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.fillText('SURVEY COMPLETE', cx, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Every world charted. Every relic recovered. Meridian Prime is mapped.', cx, 262);
  } else {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.fillText(game.loseReason === 'stranded' ? 'STRANDED IN THE DARK' : 'SHIP LOST', cx, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      game.loseReason === 'stranded'
        ? 'Out of fuel, far from any station. The survey ends here.'
        : 'Hull integrity reached zero. The Meridian Survey is over.',
      cx, 262,
    );
  }
  panel(ctx, cx - 260, 300, 520, 190);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'left';
  ctx.fillText('MISSION REPORT', cx - 240, 330);
  const rows = [
    ['Worlds charted', `${ship.surveyed} / ${WIN.planetsToChart}`],
    ['Relics recovered', `${ship.relics} / ${WIN.relicsToRecover}`],
    ['Minerals gathered', String(Math.floor(ship.minerals))],
    ['Survey data', String(ship.data)],
    ['Credits earned', String(ship.credits)],
    ['Mission time', fmtTime(game.elapsed)],
  ];
  ctx.font = '15px system-ui, sans-serif';
  let y = 358;
  for (const [k, v] of rows) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(k, cx - 240, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(v, cx + 240, y);
    ctx.textAlign = 'left';
    y += 22;
  }
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#8fe6a0';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', cx, 540);
  ctx.globalAlpha = 1;
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export { HAZARDS };
