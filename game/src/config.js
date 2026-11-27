// Aurora Strait — Dawn Patrol: shared constants for the whole game.
// The world is a fictional archipelago at dawn. Units are metres, speeds are
// metres per second in the physics and knots on the instruments.

export const VIEW = { width: 1280, height: 720, focal: 620, horizon: 330 };
export const STEP = 1 / 60;

export const PLANE = {
  startSpeed: 0,
  stallSpeed: 28,
  liftSpeed: 34,
  cruiseSpeed: 62,
  maxSpeed: 96,
  maxThrottleAccel: 14,
  drag: 0.055,
  turnRate: 0.85,
  pitchRate: 0.75,
  rollRate: 1.9,
  startAlt: 2,
  startX: 0,
  startZ: 420,
  startHeading: 0,
};

export const RUNWAY = {
  x: 0, zFrom: 460, zTo: -260, width: 34, alt: 2,
  landAltMax: 7, landSpeedMax: 52, landSpeedMin: 24,
};

// Six target rings flown in order, then home to land. Each ring faces the
// direction of travel so a pilot on course meets it square-on.
export const RINGS = [
  { x: 0, z: -620, alt: 95, r: 42, heading: 0 },
  { x: 210, z: -1250, alt: 130, r: 44, heading: 0.35 },
  { x: 620, z: -1680, alt: 165, r: 46, heading: 0.85 },
  { x: 420, z: -2350, alt: 150, r: 46, heading: 2.6 },
  { x: -260, z: -2180, alt: 125, r: 44, heading: 3.6 },
  { x: -330, z: -1420, alt: 105, r: 42, heading: 4.4 },
];

export const ISLANDS = [
  { name: 'Home Field Isle', x: 0, z: 120, r: 560, peak: 26 },
  { name: 'Lantern Rock', x: 520, z: -760, r: 300, peak: 120 },
  { name: 'Kelp Shoal', x: -560, z: -880, r: 260, peak: 54 },
  { name: 'Aurora Peak Isle', x: 640, z: -1780, r: 430, peak: 210 },
  { name: 'Mistral Cay', x: -120, z: -1980, r: 340, peak: 88 },
  { name: 'Farlight Atoll', x: 180, z: -2720, r: 380, peak: 64 },
  { name: 'Gullwing Isle', x: -760, z: -1880, r: 300, peak: 130 },
  { name: 'South Reef', x: 260, z: 760, r: 300, peak: 30 },
];

export const SCORE = { ring: 1000, ringCentreBonus: 500, landing: 1500, smoothBonus: 800 };

export const KEYS_HINT = 'W/S or Up/Down pitch · A/D or Left/Right bank · Shift/Ctrl throttle · V view · M chart · Enter start · R restart';
