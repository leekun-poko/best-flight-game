// Aurora Strait — Dawn Patrol: the game loop and screens.
// Title -> take-off -> six rings -> home to land -> chart of the flight.
// Views: cockpit (instruments in front of you) and chase (the aircraft in
// frame), plus a top-down chart you can open at any time with M.

import { KEYS_HINT, STEP } from './config.js';
import { PHASE, createState, resetFlight, stepFlight } from './flight.js';
import { createInput } from './input.js';
import { drawChart, drawScene, drawTitle } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const state = createState();
state.view = 'cockpit';
const input = createInput();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot, state);
if (params.get('view')) state.view = params.get('view');

let last = performance.now(), acc = 0, elapsed = 0;

function banner(text, sub) {
  ctx.fillStyle = 'rgba(12,26,40,0.72)'; ctx.fillRect(340, 250, 600, 130);
  ctx.strokeStyle = '#ffd76a'; ctx.strokeRect(340, 250, 600, 130);
  ctx.fillStyle = '#fff6da'; ctx.font = '800 34px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(text, 640, 302);
  ctx.fillStyle = '#eaf7ff'; ctx.font = '18px system-ui'; ctx.fillText(sub, 640, 340);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; elapsed += dt;
  for (const code of input.takeTaps()) {
    if (code === 'Enter' && state.phase === PHASE.TITLE) resetFlight(state);
    else if (code === 'KeyR' && (state.phase === PHASE.DONE || state.phase === PHASE.CRASHED || state.phase === PHASE.FLYING)) resetFlight(state);
    else if (code === 'KeyV') state.view = state.view === 'cockpit' ? 'chase' : 'cockpit';
    else if (code === 'KeyM') state.chartOpen = !state.chartOpen;
    else if (code === 'Escape') state.chartOpen = false;
  }
  acc += dt;
  while (acc >= STEP) { stepFlight(state, input.read(), STEP); acc -= STEP; }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.phase === PHASE.TITLE && !shot) drawTitle(ctx, state, elapsed);
  else if (shot === 'title') drawTitle(ctx, state, elapsed);
  else if (shot === 'chart' || state.chartOpen) drawChart(ctx, state);
  else {
    drawScene(ctx, state, state.view, elapsed);
    if (state.phase === PHASE.DONE) banner('TOUCHDOWN — WELL FLOWN', `Score ${state.score} · press R to fly again · M for the flight chart`);
    if (state.phase === PHASE.CRASHED) banner('DOWN IN THE STRAIT', `${state.message}`);
    if (state.phase === PHASE.FLYING && state.view === 'chase') {
      ctx.fillStyle = 'rgba(12,26,40,0.55)'; ctx.fillRect(340, 660, 600, 34);
      ctx.fillStyle = '#eaf7ff'; ctx.font = '16px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(state.message, 640, 683);
    }
  }
  statusEl.textContent = `phase=${state.phase} view=${state.view} alt=${Math.round(state.alt)} speed=${Math.round(state.speed)} rings=${state.ringsHit} score=${state.score} hint=${KEYS_HINT}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
