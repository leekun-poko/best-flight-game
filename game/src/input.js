// Keyboard and mouse input, gathered in one place so the flight model never
// touches the DOM. Held keys give a continuous input; taps are queued events.

export function createInput() {
  const held = new Set();
  const taps = [];
  const input = { pitch: 0, bank: 0, throttle: 0 };

  function down(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) taps.push(e.code);
    held.add(e.code);
  }
  function up(e) { held.delete(e.code); }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => held.clear());
  // Mouse: hold the upper / lower half of the screen to pitch, left / right to bank.
  let mouse = null;
  window.addEventListener('pointerdown', (e) => { mouse = { x: e.clientX, y: e.clientY }; taps.push('Pointer'); });
  window.addEventListener('pointerup', () => { mouse = null; });

  return {
    /** Continuous control input for one step, each axis in -1..1. */
    read() {
      input.pitch = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) + (held.has('KeyW') || held.has('ArrowUp') ? -1 : 0);
      // Pitch convention in the flight model: positive pitch input raises the nose on take-off roll,
      // so W (nose up for a player) maps to positive here.
      input.pitch = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) + (held.has('KeyS') || held.has('ArrowDown') ? -1 : 0);
      input.bank = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) + (held.has('KeyA') || held.has('ArrowLeft') ? -1 : 0);
      input.throttle = (held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyE') ? 1 : 0) + (held.has('ControlLeft') || held.has('KeyQ') ? -1 : 0);
      if (mouse) {
        const r = window.innerWidth / 2;
        input.bank = Math.max(-1, Math.min(1, (mouse.x - r) / r));
        input.pitch = mouse.y < window.innerHeight / 2 ? 0.7 : -0.7;
      }
      return input;
    },
    /** Queued one-shot key codes since the last call. */
    takeTaps() { return taps.splice(0, taps.length); },
  };
}
