// Bend It — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The match moves between four phases:
// kickoff, play, goal and full time, and R restarts after the whistle.
//
// ?seed=N fixes the AI jitter. ?shot=cover|buildup|curl|goal stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
// ?clock=N starts the match clock at N seconds (for play-testing the ending).

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_PASS, ACTION_SHOOT, ACTION_RESTART } from './input.js';
import { createRenderer } from './render.js';
import { createWorld, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY } from './world.js';
import { moveControlled, passBall, shootBall, updateBall, updateClock, updateTackles } from './physics.js';
import { updateAI } from './ai.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261207;
const clockParam = Number.parseFloat(params.get('clock') ?? '');
const startClock = Number.isFinite(clockParam) ? clockParam : null;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
if (startClock !== null) world.clock = startClock;
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let lastGoalCount = 0;
let lastPhase = world.phase;

function noteEventSounds() {
  const goals = world.events.filter((e) => e.type === 'goal').length;
  if (goals > lastGoalCount) {
    lastGoalCount = goals;
    audio.cheer();
    audio.whistle(false);
  }
  if (world.phase === PHASE_FULLTIME && lastPhase !== PHASE_FULLTIME) {
    audio.whistle(true);
  }
  if (world.phase === PHASE_KICKOFF && lastPhase === PHASE_GOAL) {
    audio.whistle(false);
  }
  lastPhase = world.phase;
}

function step(dt) {
  // Restart after full time.
  if (input.consume(ACTION_RESTART) && world.phase === PHASE_FULLTIME) {
    const fresh = createWorld(seed + 1);
    Object.assign(world, fresh);
    world.events = [];
    lastGoalCount = 0;
    return;
  }
  if (world.phase === PHASE_PLAY) {
    if (input.consume(ACTION_PASS)) {
      if (passBall(world, world.controlled)) audio.pass();
    }
    if (input.consume(ACTION_SHOOT)) {
      if (world.ball.owner === world.controlled) {
        const aimX = input.moveX;
        const aimY = input.moveY;
        if (shootBall(world, world.controlled, aimX, aimY)) audio.kick();
      }
    }
    moveControlled(world, input, dt);
    updateAI(world, dt);
  }
  updateBall(world, input, dt);
  updateTackles(world, dt);
  updateClock(world, dt);
  noteEventSounds();
}

let last = performance.now();
let time = 0;
function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  time += elapsed;
  let acc = elapsed;
  while (acc >= STEP) {
    step(STEP);
    acc -= STEP;
  }
  renderer.draw(world, time);
  status.textContent = world.phase === PHASE_FULLTIME
    ? `Full time: Bend City ${world.score[0]}, Harbour ${world.score[1]}. Press R to play again.`
    : `Bend City ${world.score[0]}, Harbour ${world.score[1]}. ${Math.ceil(world.clock)} seconds left.`;
  requestAnimationFrame(frame);
}

if (shot && stageShot(world, shot)) {
  // Staged scene: paint twice (fonts and layout settle) and signal readiness.
  renderer.draw(world, 1.2);
  renderer.draw(world, 1.2);
  window.__shotReady = true;
  window.__bendIt = { world, input, step, renderer };
} else {
  window.__bendIt = { world, input, step, renderer };
  requestAnimationFrame(frame);
}
