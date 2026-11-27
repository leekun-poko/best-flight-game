// Rendering: a hand-drawn pseudo-3D dawn over the strait, on one canvas.
// No images and no libraries: sky, sea, islands, runway, rings, the aircraft
// and every instrument are drawn here from the same world the physics uses.

import { ISLANDS, RINGS, RUNWAY, VIEW } from './config.js';
import { LANDMARKS as LM, coastFactor, terrainHeight } from './world.js';
import { altFt, headingDeg, speedKt } from './flight.js';

const W = VIEW.width, H = VIEW.height;

function project(state, view, x, y, z) {
  const dx = x - state.x, dz = z - state.z;
  const fx = Math.sin(state.heading), fz = -Math.cos(state.heading);
  const rx = Math.cos(state.heading), rz = Math.sin(state.heading);
  const cz = dx * fx + dz * fz;
  const cx = dx * rx + dz * rz;
  if (cz < 4) return null;
  const pitchDrop = Math.tan(view === 'cockpit' ? state.pitch : state.pitch * 0.6) * VIEW.focal;
  const sx = W / 2 + (cx / cz) * VIEW.focal - state.roll * 60 * (view === 'cockpit' ? 1 : 0.3);
  const sy = VIEW.horizon - ((y - state.alt) / cz) * VIEW.focal + pitchDrop * 0.4;
  return { x: sx, y: sy, z: cz, scale: VIEW.focal / cz };
}

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 90);
  g.addColorStop(0, '#2c4a7c'); g.addColorStop(0.45, '#7fa8c9');
  g.addColorStop(0.78, '#f7c489'); g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, VIEW.horizon + 90);
  // Sun, low in the east, with a soft halo.
  const sunX = W * 0.72, sunY = VIEW.horizon - 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)'); halo.addColorStop(0.25, 'rgba(255,205,120,0.55)'); halo.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, 7); ctx.fill();
  // Dawn clouds, long and thin.
  ctx.fillStyle = 'rgba(255,225,200,0.5)';
  for (let i = 0; i < 7; i += 1) {
    const y = 40 + i * 34 + Math.sin(t * 0.05 + i) * 3, x = ((i * 211 + t * 2) % (W + 260)) - 130;
    ctx.beginPath(); ctx.ellipse(x, y, 120 + i * 9, 9 + (i % 3) * 3, 0, 0, 7); ctx.fill();
  }
  // Far mountain silhouettes.
  ctx.fillStyle = 'rgba(64,90,130,0.55)';
  ctx.beginPath(); ctx.moveTo(0, VIEW.horizon);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, VIEW.horizon - 46 - Math.abs(Math.sin(x * 0.008)) * 74 - Math.sin(x * 0.021) * 18);
  ctx.lineTo(W, VIEW.horizon); ctx.closePath(); ctx.fill();
}

function sea(ctx, state, view) {
  const g = ctx.createLinearGradient(0, VIEW.horizon, 0, H);
  g.addColorStop(0, '#7db3c8'); g.addColorStop(0.25, '#3f7ea6'); g.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = g; ctx.fillRect(0, VIEW.horizon - 2, W, H - VIEW.horizon + 2);
  // Sun glitter path.
  ctx.fillStyle = 'rgba(255,220,150,0.20)';
  ctx.beginPath(); ctx.moveTo(W * 0.66, VIEW.horizon); ctx.lineTo(W * 0.79, VIEW.horizon); ctx.lineTo(W * 0.88, H); ctx.lineTo(W * 0.55, H); ctx.closePath(); ctx.fill();
  // Moving wave sparkles tied to the world, so motion reads as speed.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i += 1) {
    const wz = state.z - ((i * 173 + Math.floor(state.z)) % 900) - 40;
    const wx = state.x + ((i * 389) % 900) - 450;
    const p = project(state, view, wx, 0, wz);
    if (p && p.y > VIEW.horizon && p.y < H) { ctx.fillRect(p.x, p.y, Math.max(1, p.scale * 6), 1.4); }
  }
}

function drawIsland(ctx, state, view, isl, idx) {
  const pts = [];
  for (let a = 0; a <= 20; a += 1) {
    const ang = (a / 20) * Math.PI * 2;
    const r = isl.r * coastFactor(idx, ang);
    const x = isl.x + Math.cos(ang) * r, z = isl.z + Math.sin(ang) * r;
    const p = project(state, view, x, Math.max(terrainHeight(x, z), 1), z);
    if (p) pts.push(p);
  }
  if (pts.length < 3) return;
  const base = project(state, view, isl.x, 0, isl.z);
  if (!base) return;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
  ctx.fillStyle = idx % 2 ? '#5d8a52' : '#6f9a58'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,230,180,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  // Peak: a shaded triangle rising from the middle.
  const peak = project(state, view, isl.x, isl.peak, isl.z);
  const left = project(state, view, isl.x - isl.r * 0.42, 4, isl.z + isl.r * 0.2);
  const right = project(state, view, isl.x + isl.r * 0.42, 4, isl.z + isl.r * 0.2);
  if (peak && left && right && isl.peak > 40) {
    ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(peak.x, peak.y); ctx.lineTo(right.x, right.y); ctx.closePath();
    ctx.fillStyle = '#7d8b74'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(peak.x, peak.y); ctx.lineTo(peak.x - 12 * peak.scale * 0.4, peak.y + 16 * peak.scale * 0.4); ctx.lineTo(peak.x + 12 * peak.scale * 0.4, peak.y + 16 * peak.scale * 0.4); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  }
}

function drawRunway(ctx, state, view) {
  const corners = [
    project(state, view, RUNWAY.x - RUNWAY.width / 2, 2.4, RUNWAY.zFrom),
    project(state, view, RUNWAY.x + RUNWAY.width / 2, 2.4, RUNWAY.zFrom),
    project(state, view, RUNWAY.x + RUNWAY.width / 2, 2.4, RUNWAY.zTo),
    project(state, view, RUNWAY.x - RUNWAY.width / 2, 2.4, RUNWAY.zTo),
  ];
  if (corners.some((p) => !p)) return;
  ctx.beginPath(); corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
  ctx.fillStyle = '#4b4f55'; ctx.fill();
  ctx.strokeStyle = '#f5f2df'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, corners[0].scale * 1.6); ctx.setLineDash([18, 16]);
  const a = project(state, view, 0, 2.5, RUNWAY.zFrom), b = project(state, view, 0, 2.5, RUNWAY.zTo);
  if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.setLineDash([]);
  // Edge lights.
  ctx.fillStyle = '#ffd76a';
  for (let z = RUNWAY.zFrom; z > RUNWAY.zTo; z -= 60) {
    for (const sx of [-RUNWAY.width / 2 - 3, RUNWAY.width / 2 + 3]) {
      const p = project(state, view, sx, 3, z); if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.scale * 2), 0, 7); ctx.fill(); }
    }
  }
}

function drawRing(ctx, state, view, ring, isNext, t) {
  const p = project(state, view, ring.x, ring.alt, ring.z);
  if (!p) return;
  const r = ring.r * p.scale;
  if (r < 3 || r > 900) return;
  const pulse = isNext ? 1 + Math.sin(t * 4) * 0.045 : 1;
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.92); 
  ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, 7);
  ctx.strokeStyle = isNext ? '#ffb52e' : 'rgba(120,220,255,0.75)';
  ctx.lineWidth = Math.max(3, p.scale * 5); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * pulse * 0.86, 0, 7);
  ctx.strokeStyle = isNext ? 'rgba(255,240,190,0.9)' : 'rgba(200,245,255,0.4)';
  ctx.lineWidth = Math.max(1, p.scale * 1.6); ctx.stroke();
  ctx.restore();
  if (isNext) {
    ctx.fillStyle = '#fff2c0'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('NEXT RING', p.x, p.y - r - 12);
  }
}

function drawLandmarks(ctx, state, view) {
  for (const lm of LM) {
    const base = project(state, view, lm.x, 2, lm.z); if (!base) continue;
    const top = project(state, view, lm.x, 2 + lm.h, lm.z); if (!top) continue;
    const wpx = Math.max(2, base.scale * 9);
    if (lm.kind === 'lighthouse') {
      ctx.fillStyle = '#f3ede0'; ctx.fillRect(top.x - wpx / 2, top.y, wpx, base.y - top.y);
      ctx.fillStyle = '#d9534f'; ctx.fillRect(top.x - wpx / 2, top.y + (base.y - top.y) * 0.35, wpx, (base.y - top.y) * 0.18);
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(top.x, top.y - 3, Math.max(2, wpx * 0.4), 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = lm.kind === 'tower' ? '#8a6f4d' : '#a4553f';
      ctx.fillRect(top.x - wpx, top.y, wpx * 2, base.y - top.y);
      ctx.fillStyle = '#5d4632'; ctx.beginPath(); ctx.moveTo(top.x - wpx * 1.2, top.y); ctx.lineTo(top.x, top.y - wpx * 0.7); ctx.lineTo(top.x + wpx * 1.2, top.y); ctx.closePath(); ctx.fill();
    }
  }
}

export function drawPlaneChase(ctx, state, t) {
  const cx = W / 2, cy = H * 0.62 + Math.sin(t * 2) * 3, s = 1.15;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.roll * 0.55); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0, 74, 88, 10, 0, 0, 7); ctx.fill();
  // Rear view of a small high-wing tourer in cream and red: you see the back
  // of the fuselage, both wings, the tail fin above and the tailplane below.
  ctx.fillStyle = '#c8402f';
  ctx.beginPath(); ctx.moveTo(-126, -2); ctx.lineTo(-18, -16); ctx.lineTo(-14, 2); ctx.lineTo(-104, 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(126, -2); ctx.lineTo(18, -16); ctx.lineTo(14, 2); ctx.lineTo(104, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3ead8'; ctx.beginPath(); ctx.ellipse(0, 8, 25, 42, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8402f'; ctx.beginPath(); ctx.moveTo(-7, -58); ctx.lineTo(7, -58); ctx.lineTo(11, -22); ctx.lineTo(-11, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b3a4a'; ctx.beginPath(); ctx.ellipse(0, -14, 16, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8402f'; ctx.fillRect(-46, 34, 92, 9);
  ctx.fillStyle = '#f3ead8'; ctx.fillRect(-4, 40, 8, 22);
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(-120, 4, 4, 0, 7); ctx.arc(120, 4, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function gauge(ctx, x, y, r, label, valueText, frac, colour) {
  ctx.save();
  ctx.fillStyle = '#17222e'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8fa8bd'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + i * (Math.PI * 1.5) / 10;
    ctx.strokeStyle = '#cfe2ef'; ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); ctx.stroke();
  ctx.fillStyle = '#eaf4fb'; ctx.font = `700 ${Math.round(r * 0.32)}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText(valueText, x, y + r * 0.48);
  ctx.fillStyle = '#9db8ca'; ctx.font = `${Math.round(r * 0.21)}px system-ui`; ctx.fillText(label, x, y + r + 17);
  ctx.restore();
}

export function drawCockpit(ctx, state, t) {
  // Window pillars and dashboard, with every instrument lit and alive.
  ctx.fillStyle = '#232a31';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(330, 330); ctx.lineTo(300, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 330, 330); ctx.lineTo(W - 300, H); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, H - 218, W, 218);
  ctx.fillStyle = '#2e3942'; ctx.fillRect(0, H - 218, W, 10);
  gauge(ctx, 205, H - 108, 62, 'AIRSPEED KT', String(speedKt(state)), state.speed / 110, '#ffd76a');
  gauge(ctx, 370, H - 108, 62, 'ALTITUDE FT', String(altFt(state)), state.alt / 320, '#7fe0a8');
  // Artificial horizon.
  ctx.save(); ctx.beginPath(); ctx.arc(535, H - 108, 62, 0, 7); ctx.clip();
  ctx.fillStyle = '#3d7ab5'; ctx.fillRect(473, H - 170, 124, 124);
  ctx.save(); ctx.translate(535, H - 108); ctx.rotate(-state.roll); ctx.translate(0, state.pitch * 90);
  ctx.fillStyle = '#8a6844'; ctx.fillRect(-70, 0, 140, 70); ctx.fillStyle = '#fff'; ctx.fillRect(-34, -1.5, 68, 3);
  ctx.restore(); ctx.restore();
  ctx.strokeStyle = '#8fa8bd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(535, H - 108, 62, 0, 7); ctx.stroke();
  ctx.fillStyle = '#9db8ca'; ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('ATTITUDE', 535, H - 31);
  gauge(ctx, 700, H - 108, 62, 'HEADING', String(Math.round(headingDeg(state))).padStart(3, '0') + '°', headingDeg(state) / 360, '#8fd0ff');
  gauge(ctx, 865, H - 108, 62, 'VERT FT/M', String(Math.round(state.vertical * 197)), (state.vertical + 15) / 30, '#ffb0a0');
  // Throttle quadrant and ring counter on the right of the panel.
  ctx.fillStyle = '#17222e'; ctx.fillRect(990, H - 190, 210, 150);
  ctx.strokeStyle = '#8fa8bd'; ctx.strokeRect(990, H - 190, 210, 150);
  ctx.fillStyle = '#eaf4fb'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`THROTTLE  ${Math.round(state.throttle * 100)}%`, 1008, H - 158);
  ctx.fillStyle = '#39434c'; ctx.fillRect(1008, H - 146, 174, 14);
  ctx.fillStyle = '#ffb52e'; ctx.fillRect(1008, H - 146, 174 * state.throttle, 14);
  ctx.fillStyle = '#eaf4fb'; ctx.fillText(`RINGS  ${state.ringsHit} / ${RINGS.length}`, 1008, H - 108);
  ctx.fillStyle = state.airborne ? '#7fe0a8' : '#ffd76a';
  ctx.fillText(state.airborne ? 'GEAR UP · FLYING' : 'ON GROUND · GEAR DOWN', 1008, H - 74);
  // Yoke, tucked under the attitude gauge.
  ctx.strokeStyle = '#11161b'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(535, H - 6, 30, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
}

export function drawHUD(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,36,0.62)'; ctx.fillRect(18, 16, 342, 104);
  ctx.strokeStyle = 'rgba(160,210,240,0.6)'; ctx.strokeRect(18, 16, 342, 104);
  ctx.fillStyle = '#eaf7ff'; ctx.font = '700 21px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`ALT ${altFt(state)} ft`, 34, 48);
  ctx.fillText(`SPD ${speedKt(state)} kt`, 34, 78);
  ctx.fillText(`HDG ${String(Math.round(headingDeg(state))).padStart(3, '0')}°`, 34, 108);
  ctx.fillStyle = '#ffd76a'; ctx.font = '700 20px system-ui'; ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${state.score}`, W - 26, 44);
  ctx.fillStyle = '#eaf7ff'; ctx.font = '16px system-ui';
  ctx.fillText(`Ring ${Math.min(state.nextRing + 1, RINGS.length)} of ${RINGS.length} · Time ${state.time.toFixed(0)}s`, W - 26, 70);
  // Centre marker.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.42, 13, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 - 24, H * 0.42); ctx.lineTo(W / 2 - 14, H * 0.42); ctx.moveTo(W / 2 + 14, H * 0.42); ctx.lineTo(W / 2 + 24, H * 0.42); ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, state, view, t, hideHUD = false) {
  sky(ctx, t); sea(ctx, state, view);
  const order = ISLANDS.map((isl, i) => ({ isl, i, d: Math.hypot(isl.x - state.x, isl.z - state.z) })).sort((a, b) => b.d - a.d);
  for (const { isl, i } of order) drawIsland(ctx, state, view, isl, i);
  drawRunway(ctx, state, view);
  drawLandmarks(ctx, state, view);
  RINGS.forEach((ring, i) => { if (i >= state.nextRing) drawRing(ctx, state, view, ring, i === state.nextRing, t); });
  if (view === 'chase') drawPlaneChase(ctx, state, t);
  if (view === 'cockpit') drawCockpit(ctx, state, t);
  if (!hideHUD) drawHUD(ctx, state);
}

export function drawTitle(ctx, state, t) {
  drawScene(ctx, { ...state, alt: 16, x: 0, z: 640, heading: 0, speed: 0, score: 0 }, 'chase', t, true);
  ctx.fillStyle = 'rgba(16,30,48,0.42)'; ctx.fillRect(44, 40, 560, 178);
  ctx.fillStyle = '#fff6da'; ctx.font = '800 54px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('AURORA STRAIT', 68, 108);
  ctx.fillStyle = '#ffd76a'; ctx.font = '800 34px system-ui'; ctx.fillText('— DAWN PATROL —', 68, 152);
  ctx.fillStyle = '#eaf7ff'; ctx.font = '19px system-ui';
  ctx.fillText('Take off at dawn · thread six rings over the islands · come home and land.', 68, 188);
  ctx.fillStyle = 'rgba(16,30,48,0.55)'; ctx.fillRect(44, H - 64, 760, 40);
  ctx.fillStyle = '#fff'; ctx.font = '17px system-ui';
  ctx.fillText('Press ENTER to fly · V changes view · M opens the chart', 60, H - 38);
}

export function drawChart(ctx, state) {
  ctx.fillStyle = '#17384f'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(140,200,230,0.18)';
  for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  const mx = (x) => 90 + (x + 950) * 0.30, mz = (z) => 60 + (z + 2950) * 0.185;
  // Islands, top-down.
  ISLANDS.forEach((isl, i) => {
    ctx.beginPath();
    for (let a = 0; a <= 20; a += 1) {
      const ang = (a / 20) * Math.PI * 2, r = isl.r * coastFactor(i, ang);
      const px = mx(isl.x + Math.cos(ang) * r), py = mz(isl.z + Math.sin(ang) * r);
      a ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = '#5d8a52'; ctx.fill(); ctx.strokeStyle = '#e8dfae'; ctx.stroke();
    ctx.fillStyle = '#eef6df'; ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(isl.name, mx(isl.x), mz(isl.z));
  });
  // Runway and route.
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(mx(0), mz(RUNWAY.zFrom)); ctx.lineTo(mx(0), mz(RUNWAY.zTo)); ctx.stroke();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 7]); ctx.beginPath();
  ctx.moveTo(mx(0), mz(120));
  RINGS.forEach((r) => ctx.lineTo(mx(r.x), mz(r.z))); ctx.lineTo(mx(0), mz(120)); ctx.stroke(); ctx.setLineDash([]);
  RINGS.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(mx(r.x), mz(r.z), 13, 0, 7);
    ctx.strokeStyle = i < state.ringsHit ? '#7fe0a8' : '#ffb52e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), mx(r.x), mz(r.z) + 4);
  });
  // Plane marker.
  ctx.fillStyle = '#ff6b57'; ctx.beginPath(); ctx.arc(mx(state.x), mz(state.z), 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.stroke();
  // Results / flight-data panel: the chart itself stays visible behind it.
  ctx.fillStyle = 'rgba(10,24,36,0.88)'; ctx.fillRect(W - 372, 36, 336, 478);
  ctx.strokeStyle = '#8fd0ff'; ctx.strokeRect(W - 372, 36, 336, 478);
  ctx.fillStyle = '#fff6da'; ctx.font = '800 27px system-ui'; ctx.textAlign = 'left'; ctx.fillText('FLIGHT CHART', W - 348, 82);
  ctx.fillStyle = '#eaf7ff'; ctx.font = '19px system-ui';
  const rows = [
    `Rings flown      ${state.ringsHit} / ${RINGS.length}`,
    `Score            ${state.score}`,
    `Best streak      ${state.bestCombo} rings`,
    `Flight time      ${state.time.toFixed(0)} s`,
    `Altitude         ${altFt(state)} ft`,
    `Speed            ${speedKt(state)} kt`,
    `Heading          ${Math.round(headingDeg(state))}°`,
    state.phase === 'done' ? 'Landing          HOME · SAFE' : state.phase === 'crashed' ? 'Landing          NOT YET' : 'Status           IN FLIGHT',
  ];
  rows.forEach((row, i) => { if (row) ctx.fillText(row, W - 348, 126 + i * 30); });
  ctx.fillStyle = '#cfe2ef'; ctx.font = '17px system-ui';
  if (state.phase === 'done') {
    ctx.fillText('All rings flown and home safe.', W - 348, 392);
    ctx.fillText('Press R to fly the strait again.', W - 348, 420);
  } else {
    ctx.fillText('Next: fly the gold ring,', W - 348, 392);
    ctx.fillText('then land on the lit runway', W - 348, 420);
    ctx.fillText('at Home Field Isle.', W - 348, 448);
  }
  ctx.fillStyle = '#ffd76a'; ctx.font = '17px system-ui';
  ctx.fillText('M or Esc returns to the flight', W - 348, 486);
}
