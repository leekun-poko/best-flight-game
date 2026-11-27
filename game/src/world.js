// World helpers: deterministic terrain height, island shapes and the sun.
// Everything is a pure function of position, so a screenshot scene and a real
// flight over the same strait always agree with each other.

import { ISLANDS } from './config.js';

/** A small stable hash so island coastlines are bumpy but never change. */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Coastline radius multiplier for an island at a given angle. */
export function coastFactor(islandIndex, angle) {
  const a = Math.round(((angle + Math.PI) / (Math.PI * 2)) * 24) % 24;
  return 0.78 + hash(islandIndex * 31 + a) * 0.42;
}

/** Terrain height (metres above the sea) at a world position. */
export function terrainHeight(x, z) {
  let best = -6;
  for (let i = 0; i < ISLANDS.length; i += 1) {
    const isl = ISLANDS[i];
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d > isl.r * 1.25) continue;
    const t = Math.max(0, 1 - d / isl.r);
    const ridge = Math.sin(x * 0.011 + i * 2.1) * Math.cos(z * 0.009 - i) * 0.22 + 0.78;
    const h = -6 + (isl.peak + 8) * Math.pow(t, 1.6) * ridge;
    if (h > best) best = h;
  }
  // Home field is flattened so the runway sits on level ground.
  const home = Math.hypot(x, z - 120);
  if (home < 430) best = Math.min(best, 2 + Math.max(0, home - 260) * 0.02);
  return best;
}

/** True when the position is over land high enough to matter. */
export function isLand(x, z) {
  return terrainHeight(x, z) > 1;
}

/** Dawn sun direction, low in the east, used for shading every surface. */
export const SUN = { x: 0.72, y: 0.34, z: -0.4 };

/**
 * A small boat that motors slowly up the strait and back, leaving a wake.
 * Its position is a pure function of time, so the 3D scene and the chart
 * always agree on where it is.
 */
export function boatPosition(t) {
  const span = 2600, leg = ((t * 16) % (span * 2));
  const along = leg < span ? leg : span * 2 - leg;
  const x = -1250 + along;
  const z = -760 + Math.sin(along * 0.004) * 90;
  return { x, z, dir: leg < span ? 1 : -1 };
}

/** A lighthouse and a small harbour village on Home Field Isle, as landmarks. */
export const LANDMARKS = [
  { kind: 'lighthouse', x: -210, z: -180, h: 34 },
  { kind: 'hangar', x: 70, z: 300, h: 12 },
  { kind: 'hangar', x: 74, z: 210, h: 10 },
  { kind: 'tower', x: -58, z: 120, h: 18 },
  { kind: 'houses', x: -150, z: 420, h: 8 },
  { kind: 'lighthouse', x: 470, z: -1620, h: 28 },
];
