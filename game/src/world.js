// Bend It — the match state: players, ball, score, clock and phase.
// This file owns shape only: it builds a fresh world, places teams for kickoff,
// and records goals and the end of the match. Movement lives in physics.js,
// decisions in ai.js, drawing in render.js.

import { GOAL, MATCH_SECONDS, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** 5v5 formation anchors, as fractions of the pitch (x: 0 = own goal, 1 = enemy goal). */
const FORMATION = [
  { x: 0.06, y: 0.50, role: 'keeper' },
  { x: 0.28, y: 0.28, role: 'defender' },
  { x: 0.28, y: 0.72, role: 'defender' },
  { x: 0.58, y: 0.32, role: 'forward' },
  { x: 0.58, y: 0.68, role: 'forward' },
];

/** A tiny deterministic RNG (mulberry32) so staged scenes and AI jitter repeat. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One player: team 0 = home (Bend City), team 1 = away (Harbour). */
function makePlayer(team, index, anchor) {
  return {
    team, index, role: anchor.role, number: index + 1,
    x: 0, y: 0, vx: 0, vy: 0,
    faceX: team === 0 ? 1 : -1, faceY: 0,
    anchorX: anchor.x, anchorY: anchor.y,
    stamina: 100, sprinting: false, exhausted: false,
    stealClock: 0, dive: 0,
  };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) players.push(makePlayer(team, i, FORMATION[i]));
  }
  const world = {
    random,
    players,
    ball: { x: 640, y: 360, vx: 0, vy: 0, z: 0, vz: 0, owner: -1, passTeam: -1, passFromId: -1, passFromX: 0, passFromY: 0, passTargetId: -1, trail: [], curlX: 0, curlY: 0, curlTime: 0, shot: false },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseTimer: 0.9,
    controlled: 3,
    goalScorer: -1,
    goalText: '',
    excitement: 0,
    graceTimer: 1.2,
    kickoffTeam: 0,
    events: [],
    best: 0,
  };
  placeForKickoff(world, 0);
  return world;
}

/** Put both teams on their formation anchors; the kicking team crowds the centre. */
export function placeForKickoff(world, kickingTeam) {
  const { left, right, top, bottom } = PITCH;
  const w = right - left;
  const h = bottom - top;
  world.kickoffTeam = kickingTeam;
  for (const p of world.players) {
    const dir = p.team === 0 ? 1 : -1;
    const ax = p.anchorX * w;
    p.x = left + (p.team === 0 ? ax : w - ax);
    p.y = top + p.anchorY * h;
    p.vx = 0; p.vy = 0;
    p.faceX = dir; p.faceY = 0;
    p.stamina = 100; p.exhausted = false; p.sprinting = false;
    p.stealClock = 0; p.dive = 0;
  }
  // The kicking team's forward 4 stands on the ball; the other forward waits wide.
  const kicker = world.players[kickingTeam * 5 + 3];
  kicker.x = 640 - (kickingTeam === 0 ? 22 : -22);
  kicker.y = 360;
  world.ball.x = 640; world.ball.y = 360;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  world.ball.owner = kickingTeam * 5 + 3;
  world.ball.passTeam = -1;
  world.ball.passFromId = -1;
  world.ball.passTargetId = -1;
  world.graceTimer = 1.2;
  world.ball.trail = []; world.ball.curlX = 0; world.ball.curlY = 0;
  world.ball.curlTime = 0; world.ball.shot = false;
  world.controlled = kickingTeam === 0 ? kickingTeam * 5 + 3 : 3;
  world.goalScorer = -1;
}

/** The team that conceded kicks off again; the crowd stays loud for a while. */
export function restartAfterGoal(world, scoringTeam) {
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = 1.4;
  world.excitement = 1;
  placeForKickoff(world, 1 - scoringTeam);
}

/** Record a goal, stop the clock, and let the crowd react before the restart. */
export function recordGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.goalScorer = scoringTeam;
  const team = scoringTeam === 0 ? TEAM_HOME : TEAM_AWAY;
  world.goalText = `GOAL! ${team.name}`;
  world.phase = PHASE_GOAL;
  world.phaseTimer = 2.6;
  world.excitement = 1;
  // Freeze the ball where it crossed the line: a live ball past the line
  // would score again on the next frame (see updateBall's guard).
  world.ball.owner = -1;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.trail = [];
  world.events.push({ type: 'goal', team: scoringTeam, at: world.clock });
}

export function endMatch(world) {
  world.phase = PHASE_FULLTIME;
  world.phaseTimer = 0;
  world.ball.owner = -1;
  world.ball.vx = 0; world.ball.vy = 0;
  world.events.push({ type: 'fulltime', score: [...world.score] });
}

/** The goal the given team attacks, and the centre of its mouth. */
export function attackGoal(team) {
  const x = team === 0 ? PITCH.right : PITCH.left;
  return { x, y: (GOAL.mouthTop + GOAL.mouthBottom) / 2 };
}

export function teamOf(playerIndex) {
  return playerIndex < 5 ? 0 : 1;
}

export function nearestPlayerToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (team !== undefined && p.team !== team) continue;
    const dx = p.x - world.ball.x;
    const dy = p.y - world.ball.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
