// Screenshot scenes behind ?shot=title|cockpit|chase|chart.
// Each scene sets a real flight state by hand (position, speed, rings flown),
// so every screenshot is the game's own code rendering a moment that can
// really happen in play, and the four scenes are four different places.

import { PHASE } from './flight.js';
import { RINGS } from './config.js';

export function stageShot(name, state) {
  if (name === 'cockpit') {
    Object.assign(state, {
      phase: PHASE.FLYING, airborne: true, view: 'cockpit',
      x: -20, z: -240, alt: 92, heading: 0.04, pitch: 0.03, roll: -0.08,
      speed: 58, throttle: 0.72, vertical: 2.1, time: 38, nextRing: 0, ringsHit: 0, score: 0,
      message: 'First ring ahead — fly straight through the gold.',
    });
    return 'cockpit';
  }
  if (name === 'chase') {
    Object.assign(state, {
      phase: PHASE.FLYING, airborne: true, view: 'chase',
      x: 330, z: -1330, alt: 150, heading: 0.55, pitch: 0.05, roll: 0.22,
      speed: 66, throttle: 0.8, vertical: 1.2, time: 96, nextRing: 2, ringsHit: 2, score: 2350, combo: 2, bestCombo: 2,
      message: 'Two rings down — banking toward Aurora Peak Isle.',
    });
    return 'chase';
  }
  if (name === 'chart') {
    Object.assign(state, {
      phase: PHASE.DONE, airborne: false, view: 'chart',
      x: 0, z: 180, alt: 2, heading: 0, pitch: 0, roll: 0,
      speed: 0, throttle: 0, vertical: -2.2, time: 214, nextRing: RINGS.length, ringsHit: RINGS.length, score: 9150, combo: 0, bestCombo: 4,
    });
    return 'chart';
  }
  // Default: the title scene, on the runway at dawn.
  Object.assign(state, {
    phase: PHASE.TITLE, airborne: false, view: 'chase',
    x: 0, z: 420, alt: 2, heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0.25, time: 0,
  });
  return 'title';
}
