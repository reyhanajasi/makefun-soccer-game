// Bend It — movement and the ball: dribbling, passing, shooting with aftertouch
// curl, tackles, walls, and goal detection. No decisions here (see ai.js);
// this file only moves what the world already decided to do.

import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, STAMINA, STEP } from './config.js';
import { attackGoal, endMatch, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, placeForKickoff, recordGoal, teamOf } from './world.js';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/** Move the controlled player from the input vector; sprint drains stamina. */
export function moveControlled(world, input, dt) {
  const p = world.players[world.controlled];
  if (!p || world.phase !== PHASE_PLAY) return;
  const mx = input.moveX;
  const my = input.moveY;
  const len = Math.hypot(mx, my) || 1;
  const wantSprint = input.sprint && (mx !== 0 || my !== 0) && !p.exhausted && p.stamina > 0;
  p.sprinting = wantSprint;
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - STAMINA.drainPerSecond * dt);
    if (p.stamina <= 0) p.exhausted = true;
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regenPerSecond * dt);
    if (p.exhausted && p.stamina > STAMINA.exhaustedFloor) p.exhausted = false;
  }
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  p.vx += (mx / len * speed - p.vx) * Math.min(1, PLAYER.accel * dt / speed);
  p.vy += (my / len * speed - p.vy) * Math.min(1, PLAYER.accel * dt / speed);
  if (mx !== 0 || my !== 0) {
    p.faceX = mx / len;
    p.faceY = my / len;
  }
  stepPlayer(p, dt);
}

/** Integrate one player and keep them inside the pitch (keepers stay near goal). */
export function stepPlayer(p, dt) {
  p.x = clamp(p.x + p.vx * dt, PITCH.left + 14, PITCH.right - 14);
  p.y = clamp(p.y + p.vy * dt, PITCH.top + 14, PITCH.bottom - 14);
  if (p.role === 'keeper') {
    const goalX = p.team === 0 ? PITCH.left + 26 : PITCH.right - 26;
    p.x = clamp(p.x, goalX - 26, goalX + 26);
  }
}

/** Pass to the teammate best aligned with where the passer faces. */
export function passBall(world, passerIndex) {
  const passer = world.players[passerIndex];
  const ball = world.ball;
  if (ball.owner !== passerIndex || world.phase !== PHASE_PLAY) return false;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * passer.faceX + (dy / d) * passer.faceY;
    const score = align * 2 - d / 900 + (mate.role === 'forward' ? 0.25 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best) return false;
  // Lead the receiver slightly so the pass arrives at their feet, not behind them.
  const tx = best.x + best.vx * 0.35;
  const ty = best.y + best.vy * 0.35;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = -1;
  ball.shot = false;
  ball.passTeam = passer.team;
  // The intended receiver runs onto the pass (see ai.js): without a
  // designated receiver the ball sometimes sailed past a teammate who had
  // drifted off its line (found by the headless play-test — the pass only
  // completed on some runs).
  ball.passTargetId = best.team * 5 + best.index;
  // The passer must not re-trap their own pass on the next frame: the ball
  // starts at the dribble offset, inside the trap radius (found by the
  // headless play-test — passes never left the passer). Skip them until the
  // ball has travelled clear of the pass origin.
  ball.passFromId = passerIndex;
  ball.passFromX = passer.x;
  ball.passFromY = passer.y;
  ball.curlTime = 0;
  ball.vx = (dx / d) * BALL.passSpeed;
  ball.vy = (dy / d) * BALL.passSpeed;
  ball.vz = 0;
  world.events.push({ type: 'pass', from: passerIndex, to: best.index + best.team * 5 });
  return true;
}

/**
 * Shoot at the enemy goal. The aim leans with the shooter's held direction, and
 * the shot keeps bending while the shooter holds a direction afterwards
 * (aftertouch curl — the game's one twist).
 */
export function shootBall(world, shooterIndex, aimX, aimY) {
  const shooter = world.players[shooterIndex];
  const ball = world.ball;
  if (ball.owner !== shooterIndex || world.phase !== PHASE_PLAY) return false;
  const goal = attackGoal(shooter.team);
  const dx = goal.x - ball.x;
  const dy = goal.y - ball.y + aimY * 90;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = -1;
  ball.shot = true;
  ball.passTeam = -1;
  ball.passFromId = -1;
  ball.passTargetId = -1;
  ball.curlTime = 0;
  ball.curlX = aimX;
  ball.curlY = aimY;
  ball.vx = (dx / d) * BALL.shotSpeed;
  ball.vy = (dy / d) * BALL.shotSpeed;
  ball.vz = 260;
  ball.trail = [{ x: ball.x, y: ball.y }];
  world.events.push({ type: 'shot', by: shooterIndex });
  return true;
}

/** The ball's free flight: friction, curl, bounce, goals, and pickups. */
export function updateBall(world, input, dt) {
  const ball = world.ball;
  // Frozen while a goal is celebrated or the match is over: without this,
  // a ball sitting past the goal line scored again on every frame (the
  // headless play-test saw one shot become 886 goals).
  if (world.phase === PHASE_GOAL || world.phase === PHASE_FULLTIME) return;
  if (ball.owner >= 0) {
    const owner = world.players[ball.owner];
    ball.x = owner.x + owner.faceX * 28;
    ball.y = owner.y + owner.faceY * 28;
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    return;
  }
  // Aftertouch: while the shot is young, the shooter's held direction bends it.
  if (ball.shot && ball.curlTime < BALL.curlWindow) {
    ball.curlTime += dt;
    const cx = input.moveX;
    const cy = input.moveY;
    if (cx !== 0 || cy !== 0) {
      const len = Math.hypot(cx, cy);
      ball.vx += (cx / len) * BALL.curlAccel * dt;
      ball.vy += (cy / len) * BALL.curlAccel * dt;
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 26) ball.trail.shift();
    }
  }
  const friction = ball.shot ? BALL.shotFriction : BALL.friction;
  const decay = Math.exp(-friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // The ball rises on a shot and falls back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 900 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // Top and bottom walls always bounce.
  if (ball.y < PITCH.top + BALL.radius) { ball.y = PITCH.top + BALL.radius; ball.vy = Math.abs(ball.vy) * BALL.wallBounce; }
  if (ball.y > PITCH.bottom - BALL.radius) { ball.y = PITCH.bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * BALL.wallBounce; }
  // Goal lines: inside the mouth it is a goal; outside it, the line bounces.
  if (ball.x < PITCH.left + BALL.radius) {
    if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom && ball.vx < 0) {
      recordGoal(world, 1);
      return;
    }
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom && ball.vx > 0) {
      recordGoal(world, 0);
      return;
    }
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  // A pass is trapped by its own team at any speed: a fast pass used to zip
  // past its receiver because pickups were gated on the ball slowing down
  // first (found by the headless play-test). A slow loose ball can be taken
  // by anyone; a shot can only be caught once it has slowed.
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = PLAYER.radius + BALL.radius + 5;
  if (!ball.shot && ball.z < 26 && ball.passTeam !== -1) {
    for (const p of world.players) {
      if (p.team !== ball.passTeam) continue;
      // Not the passer, until the ball has travelled clear of the pass.
      if (p.team * 5 + p.index === ball.passFromId &&
        dist(ball.x, ball.y, ball.passFromX, ball.passFromY) < 80) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < reach) {
        takeBall(world, p);
        return;
      }
    }
  }
  if (speed < 420 && ball.z < 26) {
    for (const p of world.players) {
      if (dist(p.x, p.y, ball.x, ball.y) < reach) {
        takeBall(world, p);
        return;
      }
    }
  }
}

/** Give the ball to a player who just trapped or caught it. */
function takeBall(world, p) {
  const ball = world.ball;
  ball.owner = p.team * 5 + p.index;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  ball.shot = false; ball.passTeam = -1; ball.passFromId = -1; ball.passTargetId = -1; ball.curlTime = 0; ball.trail = [];
  if (p.team === 0) world.controlled = ball.owner;
}

/** An opponent glued to the carrier wins the ball after a short tussle. */
export function updateTackles(world, dt) {
  const ball = world.ball;
  // No tackles in the grace moment after a kickoff: the team kicking off
  // gets a beat to play the ball before the press arrives (the headless
  // play-test showed the away press stealing it ~1.5 s into the match
  // while the human was still reading the controls).
  if (world.graceTimer > 0) return;
  if (ball.owner < 0 || world.phase !== PHASE_PLAY) return;
  const carrier = world.players[ball.owner];
  for (const p of world.players) {
    if (p.team === carrier.team) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.stealRadius) {
      p.stealClock += dt;
      if (p.stealClock >= PLAYER.stealTime) {
        p.stealClock = 0;
        ball.owner = -1;
        ball.shot = false;
        ball.passTeam = -1;
        ball.passTargetId = -1;
        const a = world.random() * Math.PI * 2;
        ball.vx = Math.cos(a) * 190;
        ball.vy = Math.sin(a) * 190;
        world.events.push({ type: 'steal', by: p.team * 5 + p.index });
        if (p.team === 0) world.controlled = p.team * 5 + p.index;
        return;
      }
    } else {
      p.stealClock = Math.max(0, p.stealClock - dt * 2);
    }
  }
}

/** Advance the clock and the phase timers; the match ends at 0:00. */
export function updateClock(world, dt) {
  if (world.phase === PHASE_PLAY) {
    world.clock -= dt;
    if (world.graceTimer > 0) world.graceTimer -= dt;
    if (world.clock <= 0) {
      world.clock = 0;
      endMatch(world);
      return;
    }
  }
  if (world.phase === PHASE_KICKOFF || world.phase === PHASE_GOAL) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.phase === PHASE_KICKOFF) world.phase = PHASE_PLAY;
      else if (world.phase === PHASE_GOAL) {
        // The conceding team kicks off again.
        world.phase = PHASE_KICKOFF;
        world.phaseTimer = 1.2;
        placeForKickoff(world, 1 - world.goalScorer);
      }
    }
  }
  world.excitement = Math.max(0, world.excitement - dt * 0.25);
}

export { MATCH_SECONDS, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, STEP, teamOf };
