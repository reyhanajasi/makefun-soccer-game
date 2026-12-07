// Bend It — decisions for everyone the human does not control: teammates who
// open space and ask for the ball, opponents who press and hold their shape,
// the away carrier who builds a move, and keepers who dive at shots.
// Teammates never chase the ball blindly; each one has a job and a spot.

import { AI, GOAL, PITCH, PLAYER } from './config.js';
import { attackGoal, nearestPlayerToBall, PHASE_PLAY, teamOf } from './world.js';
import { passBall, shootBall, stepPlayer } from './physics.js';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/** Steer a player toward a target point at a given speed. */
export function steerTo(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const k = Math.min(1, (PLAYER.accel * dt) / speed);
  p.vx += ((dx / d) * speed - p.vx) * k;
  p.vy += ((dy / d) * speed - p.vy) * k;
  p.faceX = dx / d;
  p.faceY = dy / d;
  stepPlayer(p, dt);
}

/** Where a player stands when their team has the ball: anchor, shifted upfield. */
function supportSpot(world, p) {
  const w = PITCH.right - PITCH.left;
  const h = PITCH.bottom - PITCH.top;
  const dir = p.team === 0 ? 1 : -1;
  const ballX = world.ball.x;
  const shift = (ballX - 640) * 0.22 * dir;
  const x = PITCH.left + (p.team === 0 ? p.anchorX * w : w - p.anchorX * w) + shift;
  // Spread vertically away from the ball carrier so a pass lane stays open.
  const carrier = world.ball.owner >= 0 ? world.players[world.ball.owner] : null;
  let y = PITCH.top + p.anchorY * h;
  if (carrier && carrier !== p) {
    const away = y < carrier.y ? -1 : 1;
    y = clamp(y + away * 26, PITCH.top + 30, PITCH.bottom - 30);
  }
  return { x: clamp(x, PITCH.left + 20, PITCH.right - 20), y };
}

/** A keeper reads the ball: step out to cut the angle, dive when a shot flies. */
function updateKeeper(world, p, dt) {
  const ball = world.ball;
  const goalX = p.team === 0 ? PITCH.left + 30 : PITCH.right - 30;
  const goalY = (GOAL.mouthTop + GOAL.mouthBottom) / 2;
  const shotAtMe = ball.shot && ball.owner < 0 &&
    ((p.team === 0 && ball.vx < -300) || (p.team === 1 && ball.vx > 300));
  if (shotAtMe) {
    // Dive at where the ball will cross the goal line.
    const t = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const interceptY = clamp(ball.y + ball.vy * t, GOAL.mouthTop - 10, GOAL.mouthBottom + 10);
    p.dive = 0.45;
    steerTo(p, goalX, interceptY, AI.keeperDiveSpeed, dt);
    return;
  }
  p.dive = Math.max(0, p.dive - dt);
  // Stand on the line between the ball and the goal's centre, a step out.
  const t = 0.12;
  const lx = goalX + (ball.x - goalX) * t * (p.team === 0 ? 1 : 1);
  const ly = goalY + (ball.y - goalY) * t;
  const outX = goalX + (p.team === 0 ? AI.keeperStepOut * 0.4 : -AI.keeperStepOut * 0.4);
  steerTo(p, clamp(outX + (lx - goalX) * 0.3, PITCH.left + 18, PITCH.right - 18), clamp(ly, GOAL.mouthTop - 26, GOAL.mouthBottom + 26), PLAYER.walkSpeed * 0.9, dt);
}

/** The away carrier: dribble upfield, pass when pressed, shoot when in range. */
function updateAwayCarrier(world, p, dt) {
  const ball = world.ball;
  const goal = attackGoal(1);
  const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  // Pressed hard? Lay it off to a teammate instead of losing it.
  const presser = nearestPlayerToBall(world, 0);
  const pressD = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
  if (pressD < AI.pressPanic && world.random() < dt * 3) {
    p.faceX = -1; p.faceY = (world.random() - 0.5) * 1.2;
    passBall(world, p.team * 5 + p.index);
    return;
  }
  if (dGoal < AI.shootRange) {
    // Aim low or high with a little error, then let the shot fly.
    const aimY = (world.random() - 0.5) * 0.9;
    shootBall(world, p.team * 5 + p.index, 0, aimY);
    return;
  }
  // Dribble toward goal, veering away from the nearest defender.
  let tx = goal.x;
  let ty = goal.y + (world.random() - 0.5) * 60;
  if (presser) {
    const dx = p.x - presser.x;
    const dy = p.y - presser.y;
    const d = Math.hypot(dx, dy) || 1;
    tx += (dx / d) * 90;
    ty += (dy / d) * 90;
  }
  steerTo(p, tx, ty, PLAYER.walkSpeed * 0.95, dt);
}

/** One AI tick for every player the human does not control. */
export function updateAI(world, dt) {
  if (world.phase !== PHASE_PLAY) return;
  const ball = world.ball;
  const carrierTeam = ball.owner >= 0 ? teamOf(ball.owner) : -1;
  const nearestHome = nearestPlayerToBall(world, 0);
  const nearestAway = nearestPlayerToBall(world, 1);
  for (const p of world.players) {
    const id = p.team * 5 + p.index;
    if (id === world.controlled && p.team === 0) continue;
    if (p.role === 'keeper') { updateKeeper(world, p, dt); continue; }
    if (ball.owner === id) {
      if (p.team === 1) updateAwayCarrier(world, p, dt);
      continue;
    }
    // The intended receiver of a pass runs onto it: meet the ball at the
    // point it will reach, instead of holding a support spot and letting
    // the pass sail past (found by the headless play-test).
    if (ball.owner < 0 && ball.passTargetId === id && ball.passTeam === p.team) {
      const bx = ball.x + ball.vx * 0.25;
      const by = ball.y + ball.vy * 0.25;
      steerTo(p, bx, by, PLAYER.sprintSpeed * 0.9, dt);
      continue;
    }
    if (ball.owner < 0) {
      // Loose ball: only the nearest player on each side chases it.
      const nearest = p.team === 0 ? nearestHome : nearestAway;
      if (nearest === p) steerTo(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.9, dt);
      else { const s = supportSpot(world, p); steerTo(p, s.x, s.y, PLAYER.walkSpeed, dt); }
      continue;
    }
    if (carrierTeam === p.team) {
      // Our team has it: open space, stay available for a pass.
      const s = supportSpot(world, p);
      steerTo(p, s.x, s.y, PLAYER.walkSpeed, dt);
    } else {
      // They have it: nearest presses the carrier, the rest hold the shape
      // between the ball and our goal (a line, not a crowd around the ball).
      const carrier = world.players[ball.owner];
      const nearest = p.team === 0 ? nearestHome : nearestAway;
      if (nearest === p) {
        steerTo(p, carrier.x, carrier.y, PLAYER.sprintSpeed * 0.92, dt);
      } else {
        const gx = p.team === 0 ? PITCH.left : PITCH.right;
        const gy = (GOAL.mouthTop + GOAL.mouthBottom) / 2;
        const t = 0.35 + p.anchorX * 0.3;
        const tx = carrier.x + (gx - carrier.x) * t;
        const ty = carrier.y + (gy - carrier.y) * t;
        steerTo(p, clamp(tx, PITCH.left + 20, PITCH.right - 20), clamp(ty, PITCH.top + 30, PITCH.bottom - 30), PLAYER.walkSpeed * 1.05, dt);
      }
    }
  }
}
