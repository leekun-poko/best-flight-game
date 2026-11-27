// Rendering: a hand-drawn pseudo-3D dawn over the strait, on one canvas.
// No images and no libraries: sky, sea, islands, runway, rings, the aircraft
// and every instrument are drawn here from the same world the physics uses.

import { ISLANDS, RINGS, RUNWAY, VIEW } from './config.js';
import { LANDMARKS as LM, boatPosition, coastFactor, terrainHeight } from './world.js';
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
  g.addColorStop(0, '#1d3260'); g.addColorStop(0.3, '#3d6395'); g.addColorStop(0.55, '#7fa8c9');
  g.addColorStop(0.74, '#e8b083'); g.addColorStop(0.88, '#f7c489'); g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, VIEW.horizon + 90);
  // Last stars fading near the top of the sky.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 26; i += 1) {
    const sx = (i * 173) % W, sy = (i * 67) % 110;
    ctx.globalAlpha = Math.max(0, 0.6 - sy / 160);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // A pink dawn band just above the horizon line.
  const band = ctx.createLinearGradient(0, VIEW.horizon - 60, 0, VIEW.horizon + 30);
  band.addColorStop(0, 'rgba(255,170,150,0)'); band.addColorStop(1, 'rgba(255,170,150,0.35)');
  ctx.fillStyle = band; ctx.fillRect(0, VIEW.horizon - 60, W, 90);
  // Sun, low in the east, with a soft halo.
  const sunX = W * 0.72, sunY = VIEW.horizon - 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)'); halo.addColorStop(0.25, 'rgba(255,205,120,0.55)'); halo.addColorStop(1, 'rgba(255,205,120,0)');
  const glow = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 430);
  glow.addColorStop(0, 'rgba(255,214,140,0.34)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 440, sunY - 440, 880, 880);
  ctx.fillStyle = halo; ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, 7); ctx.fill();
  // Dawn clouds, long and thin, each with a shaded underside and a lit top.
  for (let i = 0; i < 7; i += 1) {
    const y = 40 + i * 34 + Math.sin(t * 0.05 + i) * 3, x = ((i * 211 + t * 2) % (W + 260)) - 130;
    const rx = 120 + i * 9, ry = 9 + (i % 3) * 3;
    ctx.fillStyle = 'rgba(96,116,148,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + ry * 0.45, rx, ry, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,228,205,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,230,0.5)';
    ctx.beginPath(); ctx.ellipse(x - rx * 0.15, y - ry * 0.4, rx * 0.6, ry * 0.5, 0, 0, 7); ctx.fill();
  }
  // Far mountain silhouettes, in two hazed layers for depth.
  const ridge = (base, amp, tone) => {
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.moveTo(0, VIEW.horizon);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, VIEW.horizon - base - Math.abs(Math.sin(x * 0.008 + base)) * amp - Math.sin(x * 0.021) * 18);
    ctx.lineTo(W, VIEW.horizon); ctx.closePath(); ctx.fill();
  };
  ridge(70, 60, 'rgba(110,140,180,0.35)');
  ridge(40, 74, 'rgba(64,90,130,0.55)');
  // A band of morning haze sitting on the horizon.
  const haze = ctx.createLinearGradient(0, VIEW.horizon - 46, 0, VIEW.horizon + 14);
  haze.addColorStop(0, 'rgba(230,238,248,0)'); haze.addColorStop(1, 'rgba(230,238,248,0.38)');
  ctx.fillStyle = haze; ctx.fillRect(0, VIEW.horizon - 46, W, 60);
}

function sea(ctx, state, view) {
  const g = ctx.createLinearGradient(0, VIEW.horizon, 0, H);
  g.addColorStop(0, '#7db3c8'); g.addColorStop(0.25, '#3f7ea6'); g.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = g; ctx.fillRect(0, VIEW.horizon - 2, W, H - VIEW.horizon + 2);
  // Sun glitter path: a bright road of light with broken sparkles on it.
  ctx.fillStyle = 'rgba(255,220,150,0.20)';
  ctx.beginPath(); ctx.moveTo(W * 0.66, VIEW.horizon); ctx.lineTo(W * 0.79, VIEW.horizon); ctx.lineTo(W * 0.88, H); ctx.lineTo(W * 0.55, H); ctx.closePath(); ctx.fill();
  for (let row = 0; row < 22; row += 1) {
    const fy = VIEW.horizon + 8 + row * row * 1.05;
    if (fy > H) break;
    const spread = 14 + row * 9, centre = W * 0.725 + Math.sin(row * 1.7 + state.z * 0.01) * 6;
    ctx.fillStyle = `rgba(255,232,170,${0.5 - row * 0.016})`;
    for (let k = 0; k < 4; k += 1) {
      const off = Math.sin(row * 12.9 + k * 40.3 + Math.floor(state.z / 30)) * spread;
      ctx.fillRect(centre + off - (4 + row * 0.7), fy, 8 + row * 1.4, 1.6);
    }
  }
  // Deep-water patches, so the sea is not one flat colour.
  ctx.fillStyle = 'rgba(10,40,66,0.16)';
  for (let i = 0; i < 6; i += 1) {
    const wz = state.z - ((i * 431 + Math.floor(state.z / 2)) % 1200) - 100;
    const wx = state.x + ((i * 613) % 1400) - 700;
    const p = project(state, view, wx, 0, wz);
    if (p && p.y > VIEW.horizon + 20 && p.scale < 1.1) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.scale * 130, p.scale * 26, 0, 0, 7); ctx.fill(); }
  }
  // Moving wave sparkles tied to the world, so motion reads as speed.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i += 1) {
    const wz = state.z - ((i * 173 + Math.floor(state.z)) % 900) - 40;
    const wx = state.x + ((i * 389) % 900) - 450;
    const p = project(state, view, wx, 0, wz);
    if (p && p.y > VIEW.horizon && p.y < H) { ctx.fillRect(p.x, p.y, Math.max(1, p.scale * 6), 1.4); }
  }
}

function islandOutline(state, view, isl, idx, scaleR, lift) {
  const pts = [];
  for (let a = 0; a <= 20; a += 1) {
    const ang = (a / 20) * Math.PI * 2;
    const r = isl.r * coastFactor(idx, ang) * scaleR;
    const x = isl.x + Math.cos(ang) * r, z = isl.z + Math.sin(ang) * r;
    const p = project(state, view, x, Math.max(terrainHeight(x, z), 1) + lift, z);
    if (p) pts.push(p);
  }
  return pts;
}

function tracePts(ctx, pts) {
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
}

function drawIsland(ctx, state, view, isl, idx) {
  const dist = Math.hypot(isl.x - state.x, isl.z - state.z);
  // Foamy shallows and a sandy beach ring under the green, with a broken
  // surf line where the water meets the sand.
  const foam = islandOutline(state, view, isl, idx, 1.13, 0);
  if (foam.length >= 3 && dist > isl.r * 0.9) { tracePts(ctx, foam); ctx.fillStyle = 'rgba(190,225,225,0.5)'; ctx.fill(); }
  const surf = islandOutline(state, view, isl, idx, 1.09, 0);
  if (surf.length >= 3 && dist > isl.r * 0.9) {
    tracePts(ctx, surf); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([9, 7]); ctx.stroke(); ctx.setLineDash([]);
  }
  const sand = islandOutline(state, view, isl, idx, 1.05, 0.4);
  if (sand.length >= 3) { tracePts(ctx, sand); ctx.fillStyle = '#e3d29a'; ctx.fill(); }
  const pts = islandOutline(state, view, isl, idx, 1, 1);
  if (pts.length < 3) return;
  tracePts(ctx, pts);
  const grad = ctx.createLinearGradient(0, Math.min(...pts.map((p) => p.y)), 0, Math.max(...pts.map((p) => p.y)));
  grad.addColorStop(0, idx % 2 ? '#67945a' : '#77a661'); grad.addColorStop(1, idx % 2 ? '#4c7443' : '#557f49');
  ctx.fillStyle = grad; ctx.fill();
  // Cliff shade along the southern rim and a bright rim light on the beach.
  ctx.strokeStyle = 'rgba(60,50,35,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  tracePts(ctx, pts); ctx.strokeStyle = 'rgba(255,246,200,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Cliff band: a darker face along the island's lower rim, clipped to the
  // island shape, so the land reads as raised ground and not a flat disc.
  ctx.save(); tracePts(ctx, pts); ctx.clip();
  const yTop = Math.min(...pts.map((p) => p.y)), yBot = Math.max(...pts.map((p) => p.y));
  const cliff = ctx.createLinearGradient(0, yTop, 0, yBot);
  cliff.addColorStop(0.55, 'rgba(0,0,0,0)'); cliff.addColorStop(1, 'rgba(43,36,24,0.42)');
  ctx.fillStyle = cliff; ctx.fillRect(0, yTop, W, yBot - yTop);
  ctx.restore();
  // Meadow, scrub and forest mottling inside the island: bigger patches,
  // then a speckle of small two-tone dots so the green is never one colour.
  for (let i = 0; i < 12; i += 1) {
    const px = isl.x + Math.sin(idx * 9 + i * 2.4) * isl.r * 0.6, pz = isl.z + Math.cos(idx * 7 + i * 1.9) * isl.r * 0.55;
    const p = project(state, view, px, terrainHeight(px, pz) + 1.5, pz);
    if (p && p.scale > 0.22 && p.scale < 1.0) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(150,180,95,0.5)' : i % 3 === 1 ? 'rgba(90,120,70,0.45)' : 'rgba(52,86,48,0.4)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.scale * (34 + (i % 4) * 12), p.scale * 13, 0.4, 0, 7); ctx.fill();
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const px = isl.x + Math.sin(idx * 13 + i * 3.7) * isl.r * 0.78, pz = isl.z + Math.cos(idx * 11 + i * 2.9) * isl.r * 0.72;
    const p = project(state, view, px, terrainHeight(px, pz) + 1.2, pz);
    if (p && p.scale > 0.3 && p.scale < 1.2) {
      ctx.fillStyle = i % 2 ? 'rgba(38,74,40,0.55)' : 'rgba(158,186,102,0.5)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.scale * 4.5), 0, 7); ctx.fill();
    }
  }
  // Peaks with a sunlit face, a shadow face and snow on top.
  const peakAt = (ox, oz, h, wdt, seed) => {
    // A natural ridge, not a clean cone: an asymmetric silhouette with a
    // gentle shoulder on one side and a steep face on the other, split into
    // a sunlit face and a shadow face along the ridge line.
    const prof = [
      [-1.0, 0.0], [-0.78, 0.20], [-0.55, 0.34], [-0.38, 0.58], [-0.20, 0.72],
      [-0.06, 1.0], [0.10, 0.86], [0.24, 0.80], [0.42, 0.55], [0.62, 0.38], [0.82, 0.16], [1.0, 0.0],
    ];
    const pts = [];
    for (const [fx, fy] of prof) {
      const wx = isl.x + ox + fx * wdt, wz = isl.z + oz + Math.abs(fx) * wdt * 0.34;
      const wy = 3 + fy * (h - 3) + Math.sin(seed * 7 + fx * 9) * h * 0.02;
      const p = project(state, view, wx, wy, wz);
      if (!p) return;
      pts.push(p);
    }
    const baseMid = project(state, view, isl.x + ox + wdt * 0.05, 3, isl.z + oz + wdt * 0.1);
    if (!baseMid) return;
    const summit = pts[5];
    // Sunlit face (left of the ridge) and shadow face (right of it).
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= 5; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(baseMid.x, baseMid.y); ctx.closePath();
    ctx.fillStyle = '#8fa07e'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(baseMid.x, baseMid.y);
    ctx.lineTo(summit.x, summit.y);
    for (let i = 6; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = '#5f7052'; ctx.fill();
    // A rocky band across the shadow face, so it reads as rock, not lawn.
    ctx.beginPath(); ctx.moveTo(pts[7].x, pts[7].y); ctx.lineTo(pts[8].x, pts[8].y); ctx.lineTo(pts[9].x, pts[9].y); ctx.lineTo(pts[8].x, pts[8].y + (baseMid.y - summit.y) * 0.16); ctx.lineTo(pts[7].x, pts[7].y + (baseMid.y - summit.y) * 0.13); ctx.closePath();
    ctx.fillStyle = 'rgba(90,88,80,0.5)'; ctx.fill();
    // Snow following the jagged top of the ridge.
    ctx.beginPath(); ctx.moveTo(pts[3].x, pts[3].y); ctx.lineTo(pts[4].x, pts[4].y); ctx.lineTo(pts[5].x, pts[5].y); ctx.lineTo(pts[6].x, pts[6].y); ctx.lineTo(pts[7].x, pts[7].y);
    ctx.lineTo(pts[6].x, pts[6].y + (baseMid.y - summit.y) * 0.14); ctx.lineTo(pts[5].x, pts[5].y + (baseMid.y - summit.y) * 0.17); ctx.lineTo(pts[4].x, pts[4].y + (baseMid.y - summit.y) * 0.13); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
    // Pine clusters clinging to the lower slopes.
    for (let i = 0; i < 7; i += 1) {
      const fx = -0.72 + i * 0.23 + Math.sin(seed * 13 + i * 3.1) * 0.05;
      const fy = 0.10 + ((i * 29 + seed * 7) % 22) / 100;
      const wx = isl.x + ox + fx * wdt, wz = isl.z + oz + Math.abs(fx) * wdt * 0.34 + 6;
      const p = project(state, view, wx, 3 + fy * (h - 3), wz);
      if (!p || p.scale < 0.2) continue;
      const th = Math.max(3, p.scale * 11);
      ctx.fillStyle = '#2c4c2c';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - th); ctx.lineTo(p.x - th * 0.34, p.y); ctx.lineTo(p.x + th * 0.34, p.y); ctx.closePath(); ctx.fill();
    }
  };
  if (isl.peak > 40) {
    peakAt(0, 0, isl.peak, isl.r * 0.42, idx + 1);
    if (isl.peak > 90) peakAt(isl.r * 0.34, isl.r * 0.2, isl.peak * 0.55, isl.r * 0.26, idx + 5);
  }
  // Tree clusters: little dark pines, denser on the bigger islands.
  const trees = Math.round(isl.r / 26);
  for (let i = 0; i < trees; i += 1) {
    const a = Math.sin(idx * 31 + i * 12.9) * 1, rr = 0.25 + ((i * 37 + idx * 11) % 60) / 100;
    const tx = isl.x + Math.cos(i * 2.39 + idx) * isl.r * rr, tz = isl.z + Math.sin(i * 2.39 + idx) * isl.r * rr;
    if (Math.hypot(tx, tz - 120) < 300 && idx === 0) continue; // keep the airfield clear
    const p = project(state, view, tx, terrainHeight(tx, tz) + 3, tz);
    if (!p || p.scale < 0.18) continue;
    const th = Math.max(3, p.scale * 13);
    ctx.fillStyle = '#2f5230';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - th); ctx.lineTo(p.x - th * 0.36, p.y); ctx.lineTo(p.x + th * 0.36, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3c6a3e';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - th * 1.25); ctx.lineTo(p.x - th * 0.27, p.y - th * 0.4); ctx.lineTo(p.x + th * 0.27, p.y - th * 0.4); ctx.closePath(); ctx.fill();
  }
  // Distance haze: far islands soften into the dawn.
  if (dist > 1300) {
    tracePts(ctx, pts);
    ctx.fillStyle = `rgba(196,216,236,${Math.min(0.42, (dist - 1300) / 2600)})`; ctx.fill();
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
    const dist = Math.hypot(ring.x - state.x, ring.z - state.z, ring.alt - state.alt);
    ctx.fillStyle = 'rgba(255,246,220,0.85)'; ctx.font = '600 14px system-ui';
    ctx.fillText(`${Math.round(dist / 10) * 10} m`, p.x, p.y - r + 22);
  }
}

function drawLandmarks(ctx, state, view, t) {
  LM.forEach((lm, li) => {
    const base = project(state, view, lm.x, 2, lm.z); if (!base) return;
    const top = project(state, view, lm.x, 2 + lm.h, lm.z); if (!top) return;
    const wpx = Math.max(2, base.scale * 9);
    if (lm.kind === 'lighthouse') {
      ctx.fillStyle = '#f3ede0'; ctx.fillRect(top.x - wpx / 2, top.y, wpx, base.y - top.y);
      ctx.fillStyle = '#d9534f'; ctx.fillRect(top.x - wpx / 2, top.y + (base.y - top.y) * 0.35, wpx, (base.y - top.y) * 0.18);
      // The lamp blinks, and its beam sweeps slowly around the strait.
      const sweep = Math.sin(t * 0.7 + li * 2.1);
      const beamLen = Math.max(30, base.scale * 300);
      ctx.fillStyle = 'rgba(255,224,140,0.16)';
      ctx.beginPath(); ctx.moveTo(top.x, top.y - 3);
      ctx.lineTo(top.x + sweep * beamLen, top.y - 3 - beamLen * 0.10);
      ctx.lineTo(top.x + sweep * beamLen, top.y - 3 + beamLen * 0.16);
      ctx.closePath(); ctx.fill();
      const blink = 0.55 + 0.45 * Math.sin(t * 2.2 + li * 1.7);
      const haloR = Math.max(3, wpx * (0.9 + blink * 0.8));
      const lg = ctx.createRadialGradient(top.x, top.y - 3, 1, top.x, top.y - 3, haloR * 2.2);
      lg.addColorStop(0, `rgba(255,230,150,${0.75 * blink})`); lg.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(top.x, top.y - 3, haloR * 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(top.x, top.y - 3, Math.max(2, wpx * 0.4), 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = lm.kind === 'tower' ? '#8a6f4d' : '#b06044';
      ctx.fillRect(top.x - wpx, top.y, wpx * 2, base.y - top.y);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(top.x, top.y, wpx, base.y - top.y);
      ctx.fillStyle = '#5d4632'; ctx.beginPath(); ctx.moveTo(top.x - wpx * 1.2, top.y); ctx.lineTo(top.x, top.y - wpx * 0.7); ctx.lineTo(top.x + wpx * 1.2, top.y); ctx.closePath(); ctx.fill();
      // Lit windows, warm in the dawn.
      ctx.fillStyle = '#ffd76a';
      const wh = Math.max(1.4, wpx * 0.22);
      ctx.fillRect(top.x - wpx * 0.55, top.y + (base.y - top.y) * 0.45, wh, wh);
      ctx.fillRect(top.x + wpx * 0.3, top.y + (base.y - top.y) * 0.55, wh, wh);
    }
  });
  // A wooden pier reaching into the strait from the home shore, with posts.
  const pierA = project(state, view, -320, 2, -60), pierB = project(state, view, -430, 1, -130);
  if (pierA && pierB) {
    ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = Math.max(2, pierA.scale * 5);
    ctx.beginPath(); ctx.moveTo(pierA.x, pierA.y); ctx.lineTo(pierB.x, pierB.y); ctx.stroke();
    ctx.strokeStyle = '#5d4632'; ctx.lineWidth = Math.max(1, pierA.scale * 1.6);
    for (let i = 0; i <= 4; i += 1) {
      const px = pierA.x + (pierB.x - pierA.x) * i / 4, py = pierA.y + (pierB.y - pierA.y) * i / 4;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + Math.max(3, pierA.scale * 7)); ctx.stroke();
    }
    // A small boat tied at the end.
    ctx.fillStyle = '#c8402f'; ctx.beginPath(); ctx.ellipse(pierB.x, pierB.y + 4, Math.max(4, pierB.scale * 13), Math.max(2, pierB.scale * 4), 0.3, 0, 7); ctx.fill();
  }
}

export function drawPlaneChase(ctx, state, t) {
  const cx = W / 2, cy = H * 0.62 + Math.sin(t * 2) * 3, s = 1.15;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.roll * 0.55); ctx.scale(s, s);
  // Ground shadow falls to the lower-left, away from the eastern sun, the
  // same direction as every other shadow in the scene.
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(-16, 76, 88, 10, -0.06, 0, 7); ctx.fill();
  // Rear view of a small high-wing tourer in cream and red: you see the back
  // of the fuselage, both wings, the tail fin above and the tailplane below.
  const wingGrad = ctx.createLinearGradient(-126, 0, 126, 0);
  wingGrad.addColorStop(0, '#a93427'); wingGrad.addColorStop(0.5, '#d84c38'); wingGrad.addColorStop(1, '#a93427');
  ctx.fillStyle = wingGrad;
  ctx.beginPath(); ctx.moveTo(-126, -2); ctx.lineTo(-18, -16); ctx.lineTo(-14, 2); ctx.lineTo(-104, 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(126, -2); ctx.lineTo(18, -16); ctx.lineTo(14, 2); ctx.lineTo(104, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.moveTo(-120, -1); ctx.lineTo(-20, -14); ctx.lineTo(-18, -8); ctx.lineTo(-108, 4); ctx.closePath(); ctx.fill();
  const bodyGrad = ctx.createLinearGradient(-25, 0, 25, 0);
  bodyGrad.addColorStop(0, '#d9cdb2'); bodyGrad.addColorStop(0.42, '#fdf6e3'); bodyGrad.addColorStop(1, '#cfc0a0');
  ctx.fillStyle = bodyGrad; ctx.beginPath(); ctx.ellipse(0, 8, 25, 42, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8402f'; ctx.fillRect(-25, 16, 50, 7);
  // Panel lines and rivets: seams down the fuselage, joints across the
  // wings, and a row of rivet dots along each wing's leading edge.
  ctx.strokeStyle = 'rgba(70,50,35,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-25, -2); ctx.quadraticCurveTo(0, 3, 25, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-24, 30); ctx.quadraticCurveTo(0, 35, 24, 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-72, -8); ctx.lineTo(-70, 8); ctx.moveTo(72, -8); ctx.lineTo(70, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-104, 1); ctx.lineTo(-102, 13); ctx.moveTo(104, 1); ctx.lineTo(102, 13); ctx.stroke();
  ctx.fillStyle = 'rgba(60,40,30,0.5)';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath(); ctx.arc(-112 + i * 17, -3 + i * 0.8, 1.1, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(112 - i * 17, -3 + i * 0.8, 1.1, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#c8402f'; ctx.beginPath(); ctx.moveTo(-7, -58); ctx.lineTo(7, -58); ctx.lineTo(11, -22); ctx.lineTo(-11, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-7, -58, 5, 36);
  const domeGrad = ctx.createRadialGradient(-5, -19, 2, 0, -14, 17);
  domeGrad.addColorStop(0, '#7fa8c9'); domeGrad.addColorStop(1, '#22364c');
  ctx.fillStyle = domeGrad; ctx.beginPath(); ctx.ellipse(0, -14, 16, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8402f'; ctx.fillRect(-46, 34, 92, 9);
  ctx.fillStyle = '#e8dfc8'; ctx.fillRect(-4, 40, 8, 22);
  // Spinning prop: a translucent disc with two blade after-images, so the
  // rotation reads even in a still frame.
  const spin = state.propSpin * 7;
  ctx.fillStyle = 'rgba(240,240,240,0.13)';
  ctx.beginPath(); ctx.ellipse(0, 56, 20, 20, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,240,0.30)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, 56, 20, 20, 0, 0, 7); ctx.stroke();
  for (let b = 0; b < 3; b += 1) {
    const ba = spin + b * 0.55;
    ctx.fillStyle = `rgba(235,235,235,${0.34 - b * 0.09})`;
    ctx.beginPath(); ctx.ellipse(0, 56, 4.4, 18, Math.sin(ba) * 0.5, 0, 7); ctx.fill();
  }
  // Wingtip lights: red on the left, green on the right, white at the tail.
  ctx.fillStyle = '#ff5a4d'; ctx.beginPath(); ctx.arc(-120, 4, 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#5aff8a'; ctx.beginPath(); ctx.arc(120, 4, 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6da'; ctx.beginPath(); ctx.arc(0, 60, 3, 0, 7); ctx.fill();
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
  // Coloured operating arcs on the rim: green, then amber, then red.
  const arc = (f0, f1, c) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r * 0.86, Math.PI * 0.75 + f0 * Math.PI * 1.5, Math.PI * 0.75 + f1 * Math.PI * 1.5); ctx.stroke(); };
  arc(0, 0.62, 'rgba(110,220,150,0.8)'); arc(0.62, 0.85, 'rgba(255,200,90,0.8)'); arc(0.85, 1, 'rgba(255,100,90,0.85)');
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); ctx.stroke();
  ctx.fillStyle = '#0c141c'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  // Glass reflection across the top of the dial.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.45, r * 0.5, r * 0.2, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#eaf4fb'; ctx.font = `700 ${Math.round(r * 0.32)}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText(valueText, x, y + r * 0.48);
  ctx.fillStyle = '#9db8ca'; ctx.font = `${Math.round(r * 0.21)}px system-ui`; ctx.fillText(label, x, y + r + 17);
  ctx.restore();
}

export function drawCockpit(ctx, state, t) {
  // Window pillars and dashboard, with every instrument lit and alive. The
  // pillars carry a gradient, seams, rivets and a frame highlight, so they
  // read as built structure rather than flat boards.
  const pilL = ctx.createLinearGradient(0, 0, 330, 0);
  pilL.addColorStop(0, '#161c22'); pilL.addColorStop(1, '#2c353e');
  ctx.fillStyle = pilL;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(330, 330); ctx.lineTo(300, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  const pilR = ctx.createLinearGradient(W, 0, W - 330, 0);
  pilR.addColorStop(0, '#161c22'); pilR.addColorStop(1, '#2c353e');
  ctx.fillStyle = pilR;
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 330, 330); ctx.lineTo(W - 300, H); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(74, 6); ctx.lineTo(238, 300); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 74, 6); ctx.lineTo(W - 238, 300); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(146, 4); ctx.lineTo(326, 326); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 146, 4); ctx.lineTo(W - 326, 326); ctx.stroke();
  ctx.fillStyle = '#77848f';
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath(); ctx.arc(120 + i * 38, 26 + i * 62, 2.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 120 - i * 38, 26 + i * 62, 2.6, 0, 7); ctx.fill();
  }
  // A checklist card clipped to the left pillar, like real cockpits carry.
  ctx.save(); ctx.translate(120, 330); ctx.rotate(0.32);
  ctx.fillStyle = '#e9e4d2'; ctx.fillRect(-56, -40, 112, 80);
  ctx.fillStyle = '#31404d'; ctx.font = '800 10.5px system-ui'; ctx.textAlign = 'center'; ctx.fillText('BEFORE TAKE-OFF', 0, -22);
  ctx.fillStyle = '#5a6a76'; ctx.font = '9.5px system-ui'; ctx.textAlign = 'left';
  for (const [j, line] of ['THROTTLE .. FREE', 'TRIM ....... SET', 'RINGS .... 0 / 6', 'HOME ..... AHEAD'].entries()) ctx.fillText(line, -46, -2 + j * 14);
  ctx.fillStyle = '#8a2f24'; ctx.fillRect(-56, -50, 14, 12);
  ctx.restore();
  const panelGrad = ctx.createLinearGradient(0, H - 218, 0, H);
  panelGrad.addColorStop(0, '#2b3640'); panelGrad.addColorStop(0.5, '#232a31'); panelGrad.addColorStop(1, '#1a2129');
  ctx.fillStyle = panelGrad; ctx.fillRect(0, H - 218, W, 218);
  ctx.fillStyle = '#39434c'; ctx.fillRect(0, H - 218, W, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, H - 120, W, 2);
  // Panel screws, one near each corner and between the gauges.
  ctx.fillStyle = '#6d7c89';
  for (const [sx, sy] of [[24, H - 196], [W - 24, H - 196], [24, H - 24], [W - 24, H - 24], [462, H - 196], [790, H - 196]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#141a20'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(sx - 3.4, sy); ctx.lineTo(sx + 3.4, sy); ctx.stroke();
  }
  // A maker plate on the panel, like a real aircraft carries.
  ctx.fillStyle = '#10161c'; ctx.fillRect(36, H - 208, 300, 22);
  ctx.fillStyle = '#c8a44d'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('STRAITWORKS · MODEL DS-2 “DAWN SCOUT”', 186, H - 193);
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
  // Yoke: a handlebar under the attitude gauge, clear of its label.
  ctx.strokeStyle = '#11161b'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(498, H - 14); ctx.quadraticCurveTo(535, H - 30, 572, H - 14); ctx.stroke();
  ctx.lineCap = 'butt';
}

// Compass ribbon across the top centre: a moving tape of headings with a
// fixed marker, like a real heading indicator.
function drawCompass(ctx, state) {
  const hdg = headingDeg(state), cx = W / 2, y = 16, w = 360, pxDeg = 4.2;
  ctx.fillStyle = 'rgba(10,24,36,0.45)'; ctx.fillRect(cx - w / 2, y, w, 40);
  ctx.strokeStyle = 'rgba(190,225,250,0.4)'; ctx.strokeRect(cx - w / 2, y, w, 40);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - w / 2, y, w, 40); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (deg - hdg + (Math.abs(deg - hdg) > 180 ? (deg < hdg ? 360 : -360) : 0)) * pxDeg;
    if (x < cx - w / 2 || x > cx + w / 2) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = 'rgba(220,240,255,0.75)'; ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x, y + (major ? 28 : 33)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillStyle = names[deg] ? '#ffd76a' : 'rgba(235,247,255,0.9)';
      ctx.font = names[deg] ? '800 15px system-ui' : '600 12px system-ui';
      ctx.fillText(names[deg] || String(deg).padStart(3, '0'), x, y + 20);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffb52e';
  ctx.beginPath(); ctx.moveTo(cx, y + 46); ctx.lineTo(cx - 6, y + 56); ctx.lineTo(cx + 6, y + 56); ctx.closePath(); ctx.fill();
}

// Moving tapes at the screen edges: altitude on the right, speed on the
// left, each with instrument ticks and a boxed current value.
function drawTapes(ctx, state) {
  const tape = (x, value, step, span, fmt, label) => {
    const cy = H * 0.44, pxPer = 1.1;
    ctx.fillStyle = 'rgba(10,24,36,0.42)'; ctx.fillRect(x, cy - 108, 62, 216);
    ctx.strokeStyle = 'rgba(190,225,250,0.35)'; ctx.strokeRect(x, cy - 108, 62, 216);
    ctx.save(); ctx.beginPath(); ctx.rect(x, cy - 108, 62, 216); ctx.clip();
    ctx.font = '600 11.5px system-ui';
    const base = Math.round(value / step) * step;
    for (let v = base - span; v <= base + span; v += step) {
      if (v < 0) continue;
      const yy = cy + (value - v) * pxPer;
      ctx.strokeStyle = 'rgba(220,240,255,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + 46, yy); ctx.lineTo(x + 60, yy); ctx.stroke();
      ctx.fillStyle = 'rgba(235,247,255,0.9)'; ctx.textAlign = 'right'; ctx.fillText(fmt(v), x + 42, yy + 4);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(8,18,28,0.85)'; ctx.fillRect(x + 3, cy - 13, 56, 26);
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.4; ctx.strokeRect(x + 3, cy - 13, 56, 26);
    ctx.fillStyle = '#fff6da'; ctx.font = '800 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText(fmt(Math.round(value)), x + 31, cy + 5);
    ctx.fillStyle = 'rgba(200,230,250,0.8)'; ctx.font = '700 10.5px system-ui'; ctx.fillText(label, x + 31, cy + 128);
  };
  tape(14, speedKt(state), 10, 90, (v) => String(v), 'KT');
  tape(W - 76, altFt(state), 50, 450, (v) => String(v), 'FT');
}

// Small name-and-height labels floating over the islands, in the same
// wording as the chart, so the flight view and the chart read as one world.
function drawIslandLabels(ctx, state, view) {
  ctx.textAlign = 'center';
  for (const isl of ISLANDS) {
    const p = project(state, view, isl.x, isl.peak + 46, isl.z);
    if (!p || p.scale < 0.12 || p.scale > 1.1) continue;
    if (p.x < 60 || p.x > W - 60 || p.y < 70 || p.y > H - 240) continue;
    ctx.fillStyle = 'rgba(255,250,232,0.88)'; ctx.font = '600 13px system-ui';
    ctx.fillText(isl.name, p.x, p.y);
    ctx.fillStyle = 'rgba(255,250,232,0.62)'; ctx.font = '11px system-ui';
    ctx.fillText(`▲ ${isl.peak} m`, p.x, p.y + 15);
  }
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
  drawCompass(ctx, state);
  drawTapes(ctx, state);
  ctx.restore();
}

// A loose flock of gulls crossing the dawn sky, wings flapping.
function drawBirds(ctx, t) {
  ctx.strokeStyle = 'rgba(30,42,58,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const bx = ((t * 26 + i * 57) % (W + 240)) - 120;
    const by = 82 + Math.sin(i * 1.7) * 26 + (i % 3) * 17 + Math.sin(t * 1.3 + i) * 4;
    const flap = Math.sin(t * 7 + i * 1.3) * 5, s = 7 + (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - flap); ctx.quadraticCurveTo(bx - s * 0.3, by + 2, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.3, by + 2, bx + s, by - flap);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

// The strait boat in 3D: a small white-hulled motor boat with a wake that
// spreads and fades behind it.
function drawBoat(ctx, state, view, t) {
  const b = boatPosition(t);
  const p = project(state, view, b.x, 1, b.z); if (!p || p.scale > 1.4) return;
  const s = p.scale, dir = b.dir;
  // Wake: two diverging foam lines and a fading centre wash.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(1, s * 1.6);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(p.x - dir * s * 10, p.y);
    ctx.lineTo(p.x - dir * s * 66, p.y + side * s * 17 + s * 5); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(p.x - dir * s * 30, p.y + s * 3, s * 30, s * 4.5, 0, 0, 7); ctx.fill();
  // Hull, cabin and a red funnel.
  ctx.fillStyle = '#f3ede0';
  ctx.beginPath(); ctx.moveTo(p.x - s * 13, p.y); ctx.lineTo(p.x + s * 13, p.y); ctx.lineTo(p.x + s * 9, p.y + s * 5); ctx.lineTo(p.x - s * 9, p.y + s * 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#31404d'; ctx.fillRect(p.x - s * 6, p.y - s * 7, s * 11, s * 7);
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(p.x - s * 3.4, p.y - s * 5.4, s * 2.6, s * 3);
  ctx.fillStyle = '#c8402f'; ctx.fillRect(p.x + s * 6.4, p.y - s * 10, s * 2.6, s * 10);
}

// Soft cloud shadows drifting across the land and water, moving with the
// same wind as the clouds themselves.
function drawCloudShadows(ctx, state, view, t) {
  ctx.fillStyle = 'rgba(18,38,40,0.13)';
  for (let i = 0; i < 5; i += 1) {
    const wx = state.x - 800 + ((i * 613 + t * 30) % 1900);
    const wz = state.z - 420 - (i % 3) * 330;
    const p = project(state, view, wx, 3, wz);
    if (p && p.scale > 0.15 && p.scale < 1.1) {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.scale * 210, p.scale * 44, 0.1, 0, 7); ctx.fill();
    }
  }
}

export function drawScene(ctx, state, view, t, hideHUD = false) {
  sky(ctx, t); sea(ctx, state, view);
  drawBirds(ctx, t);
  const order = ISLANDS.map((isl, i) => ({ isl, i, d: Math.hypot(isl.x - state.x, isl.z - state.z) })).sort((a, b) => b.d - a.d);
  for (const { isl, i } of order) drawIsland(ctx, state, view, isl, i);
  drawRunway(ctx, state, view);
  drawBoat(ctx, state, view, t);
  drawCloudShadows(ctx, state, view, t);
  drawLandmarks(ctx, state, view, t);
  RINGS.forEach((ring, i) => { if (i >= state.nextRing) drawRing(ctx, state, view, ring, i === state.nextRing, t); });
  if (!hideHUD) drawIslandLabels(ctx, state, view);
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
  const traceIsland = (isl, i, scaleR) => {
    ctx.beginPath();
    for (let a = 0; a <= 20; a += 1) {
      const ang = (a / 20) * Math.PI * 2, r = isl.r * coastFactor(i, ang) * scaleR;
      const px = mx(isl.x + Math.cos(ang) * r), py = mz(isl.z + Math.sin(ang) * r);
      a ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  // Water depth colours and soundings: pale shoals around each island,
  // deeper blue further out, with little depth figures like a real chart.
  ISLANDS.forEach((isl, i) => {
    traceIsland(isl, i, 1.45); ctx.fillStyle = 'rgba(90,160,190,0.35)'; ctx.fill();
    traceIsland(isl, i, 1.22); ctx.fillStyle = 'rgba(120,185,205,0.35)'; ctx.fill();
    traceIsland(isl, i, 1.3); ctx.strokeStyle = 'rgba(160,215,235,0.4)'; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]);
  });
  ctx.fillStyle = 'rgba(190,225,245,0.65)'; ctx.font = 'italic 12px system-ui'; ctx.textAlign = 'center';
  for (const [dx, dz, d] of [[-500, -300, '18'], [760, -900, '42'], [-820, -1500, '27'], [420, -2500, '55'], [-80, 500, '12'], [880, -2300, '48']]) {
    ctx.fillText(d, mx(dx), mz(dz));
  }
  // Islands, top-down, with on-island contour rings and detail.
  ISLANDS.forEach((isl, i) => {
    traceIsland(isl, i, 1); ctx.fillStyle = '#5d8a52'; ctx.fill(); ctx.strokeStyle = '#e8dfae'; ctx.lineWidth = 1.6; ctx.stroke();
    traceIsland(isl, i, 0.68); ctx.strokeStyle = 'rgba(220,205,150,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    traceIsland(isl, i, 0.4); ctx.strokeStyle = 'rgba(220,205,150,0.45)'; ctx.stroke();
    if (isl.peak > 40) {
      const px = mx(isl.x), py = mz(isl.z);
      ctx.fillStyle = '#d8d2b8'; ctx.beginPath(); ctx.moveTo(px - 9, py + 6); ctx.lineTo(px, py - 9); ctx.lineTo(px + 9, py + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef6df'; ctx.font = '11px system-ui'; ctx.fillText(String(isl.peak), px, py + 20);
    }
    // Tree dots and a shore mark, so each island reads as a place.
    ctx.fillStyle = 'rgba(30,70,35,0.8)';
    for (let k = 0; k < 9; k += 1) {
      const a = k * 2.39 + i, rr = isl.r * (0.3 + (k % 4) * 0.14);
      ctx.beginPath(); ctx.arc(mx(isl.x + Math.cos(a) * rr), mz(isl.z + Math.sin(a) * rr), 2.2, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#eef6df'; ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(isl.name, mx(isl.x), mz(isl.z) - isl.r * 0.185 - 8);
  });
  // Compass rose, top-left, and a scale bar along the bottom.
  ctx.save(); ctx.translate(70, 92);
  ctx.strokeStyle = 'rgba(220,235,250,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke();
  for (let k = 0; k < 8; k += 1) {
    const a = k * Math.PI / 4, long = k % 2 === 0;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.lineTo(Math.cos(a) * (long ? 40 : 31), Math.sin(a) * (long ? 40 : 31)); ctx.stroke();
  }
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(7, -20); ctx.lineTo(-7, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#eef6ff'; ctx.font = '800 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', 0, -52);
  ctx.restore();
  ctx.fillStyle = 'rgba(230,242,250,0.85)'; ctx.fillRect(90, H - 34, 150, 5);
  ctx.fillRect(90, H - 38, 3, 12); ctx.fillRect(237, H - 38, 3, 12);
  ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('500 m', 165, H - 44);
  // Legend, so every mark on the chart explains itself.
  ctx.fillStyle = 'rgba(8,20,32,0.66)'; ctx.fillRect(688, 452, 196, 158);
  ctx.strokeStyle = 'rgba(150,200,235,0.45)'; ctx.lineWidth = 1.2; ctx.strokeRect(688, 452, 196, 158);
  ctx.textAlign = 'left'; ctx.fillStyle = '#cfe8fa'; ctx.font = '800 12.5px system-ui'; ctx.fillText('LEGEND', 704, 476);
  ctx.font = '12px system-ui'; ctx.fillStyle = '#e6f2fa';
  const legendRow = (y, drawMark, text) => { ctx.save(); ctx.translate(716, y - 4); drawMark(); ctx.restore(); ctx.fillText(text, 736, y); };
  legendRow(500, () => { ctx.strokeStyle = '#7be3a8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.stroke(); }, 'ring — flown');
  legendRow(524, () => { ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.stroke(); }, 'ring — next');
  legendRow(548, () => { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke(); ctx.setLineDash([]); }, 'planned route');
  legendRow(572, () => { ctx.fillStyle = '#d8d2b8'; ctx.beginPath(); ctx.moveTo(-7, 5); ctx.lineTo(0, -6); ctx.lineTo(7, 5); ctx.closePath(); ctx.fill(); }, 'peak · height in m');
  legendRow(596, () => { ctx.fillStyle = '#ff6b57'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fill(); }, 'your aircraft');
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
  // The strait boat, with its wake drawn as a fading dashed trail.
  const bp = boatPosition(state.time);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.moveTo(mx(bp.x - bp.dir * 190), mz(bp.z)); ctx.lineTo(mx(bp.x), mz(bp.z)); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#f3ede0';
  ctx.save(); ctx.translate(mx(bp.x), mz(bp.z)); ctx.rotate(bp.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4.4, 5); ctx.lineTo(-4.4, 5); ctx.closePath(); ctx.fill(); ctx.restore();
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
