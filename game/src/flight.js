// Flight model and game state: an arcade model that still feels like flying.
// Take off from the runway, climb through the six rings in order, then come
// home and land gently on the same strip. Score rewards centred rings and a
// smooth touchdown; the sea and the hills are unforgiving.

import { PLANE, RINGS, RUNWAY, SCORE } from './config.js';
import { terrainHeight } from './world.js';

export const PHASE = { TITLE: 'title', FLYING: 'flying', DONE: 'done', CRASHED: 'crashed', CHART: 'chart' };

export function createState() {
  return {
    phase: PHASE.TITLE,
    x: PLANE.startX, z: PLANE.startZ, alt: PLANE.startAlt,
    heading: PLANE.startHeading, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vertical: 0,
    airborne: false, gearDown: true,
    nextRing: 0, ringsHit: 0, score: 0, bestCombo: 0, combo: 0, maxAlt: PLANE.startAlt, airTime: 0,
    time: 0, message: 'Throttle up and take off into the dawn.',
    lastRingCentre: 0, touchdownRate: 0, propSpin: 0,
  };
}

export function resetFlight(state) {
  Object.assign(state, createState(), { phase: PHASE.FLYING });
  return state;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Advance the flight by dt seconds. input: {pitch:-1..1, bank:-1..1, throttle:-1..1} */
export function stepFlight(state, input, dt) {
  if (state.phase !== PHASE.FLYING) return state;
  state.time += dt;
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.7, 0, 1);
  const accel = state.throttle * PLANE.maxThrottleAccel - PLANE.drag * state.speed * 0.12 - Math.sin(state.pitch) * 9.5;
  state.speed = clamp(state.speed + accel * dt, 0, PLANE.maxSpeed + 20);

  const onGround = !state.airborne;
  if (onGround) {
    state.pitch = input.pitch > 0.25 && state.speed > PLANE.liftSpeed ? 0.14 : 0;
    if (state.speed > PLANE.liftSpeed && input.pitch > 0.25) {
      state.airborne = true;
      state.alt = PLANE.startAlt + 3;
      state.vertical = 4;
      state.message = 'Airborne! Follow the glowing rings.';
    }
    if (state.z < RUNWAY.zTo - 60 && !state.airborne) {
      state.phase = PHASE.CRASHED; state.message = 'Ran out of runway. Press R and try a fuller throttle.';
      return state;
    }
  } else {
    const authority = clamp(state.speed / PLANE.cruiseSpeed, 0.25, 1.15);
    state.pitch = clamp(state.pitch + input.pitch * PLANE.pitchRate * authority * dt - state.pitch * 0.55 * dt, -0.5, 0.55);
    const targetRoll = input.bank * 0.95;
    state.roll += (targetRoll - state.roll) * Math.min(1, PLANE.rollRate * dt);
    state.heading += -Math.sin(state.roll) * PLANE.turnRate * authority * dt * -1;
  }

  const fx = Math.sin(state.heading), fz = -Math.cos(state.heading);
  state.x += fx * state.speed * dt;
  state.z += fz * state.speed * dt;
  if (state.airborne) {
    const lift = state.speed > PLANE.stallSpeed ? 1 : state.speed / PLANE.stallSpeed;
    state.vertical = Math.sin(state.pitch) * state.speed * lift - (state.speed < PLANE.stallSpeed ? 7 : 0);
    state.alt += state.vertical * dt;
    state.propSpin += dt * (4 + state.throttle * 40);
  }

  // Ring capture: crossing the plane of the next ring near its centre.
  if (state.airborne && state.nextRing < RINGS.length) {
    const ring = RINGS[state.nextRing];
    const d = Math.hypot(state.x - ring.x, state.z - ring.z, (state.alt - ring.alt) * 1.4);
    const along = (state.x - ring.x) * Math.sin(ring.heading) + (state.z - ring.z) * -Math.cos(ring.heading);
    if (Math.abs(along) < 14 && d < ring.r + 26) {
      const centre = clamp(1 - d / (ring.r + 26), 0, 1);
      const gained = SCORE.ring + Math.round(centre * SCORE.ringCentreBonus);
      state.score += gained; state.ringsHit += 1; state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.lastRingCentre = centre;
      state.message = centre > 0.6 ? 'Right through the middle! Lovely flying.' : 'Ring clear! On to the next one.';
      state.nextRing += 1;
      if (state.nextRing >= RINGS.length) state.message = 'All rings flown! Come home and land on the runway.';
    }
  }

  if (state.airborne) {
    state.airTime += dt;
    state.maxAlt = Math.max(state.maxAlt, state.alt);
  }
  // Ground and sea contact, only once the flight has really left the ground:
  // without this guard the first climbing frame still counts as a landing.
  const ground = Math.max(terrainHeight(state.x, state.z), 0);
  if (state.airborne && state.maxAlt > 20 && state.airTime > 3 && state.alt <= ground + 2.2) {
    const onRunway = Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2 + 6 && state.z < RUNWAY.zFrom && state.z > RUNWAY.zTo;
    const gentle = state.vertical > -6.5 && state.speed >= RUNWAY.landSpeedMin && state.speed <= RUNWAY.landSpeedMax;
    if (onRunway && gentle && state.ringsHit > 0) {
      state.touchdownRate = state.vertical;
      state.score += SCORE.landing + (state.vertical > -3 ? SCORE.smoothBonus : 0);
      state.phase = PHASE.DONE;
      state.message = 'Touchdown. Welcome home, pilot.';
    } else if (onRunway && state.ringsHit === 0 && state.speed < RUNWAY.landSpeedMax) {
      state.airborne = false; state.alt = PLANE.startAlt;
      state.message = 'Back on the strip. Take off again when you are ready.';
    } else {
      state.phase = PHASE.CRASHED;
      state.message = onRunway ? 'Too fast, too slow or too steep on touchdown. Press R to fly again.' : 'Down in the strait. Press R to fly again.';
    }
  }
  if (state.alt < 2) state.alt = 2;
  return state;
}

export function headingDeg(state) {
  const d = (state.heading * 180 / Math.PI) % 360;
  return (d + 360) % 360;
}
export function speedKt(state) { return Math.round(state.speed * 1.944); }
export function altFt(state) { return Math.round(state.alt * 3.281); }
