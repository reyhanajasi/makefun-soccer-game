// Bend It — staged scenes for screenshots (?shot=cover|buildup|curl|goal).
// Each scene sets the world deterministically (seeded), paints twice, and sets
// window.__shotReady so a screenshot tool knows the frame is complete.
// These are renders of the real game code, not composited images.

import { GOAL, PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, placeForKickoff } from './world.js';

/** The cover: kickoff, full pitch, both teams, 0-0, clock 3:00. */
function stageCover(world) {
  placeForKickoff(world, 0);
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = 0.9;
  world.score = [0, 0];
  world.clock = 180;
  // Stand the kicker off the ball and leave the ball free on the centre spot:
  // at the dribble offset the ball hid behind the kicker (found by the
  // screenshot review), and the cover must show the ball clearly.
  const kicker = world.players[3];
  kicker.x = 640 - 42;
  kicker.y = 360;
  world.ball.owner = -1;
  world.ball.x = 640;
  world.ball.y = 360;
}

/** Build-up: a pass lane opens, the passer sprinted and their stamina shows. */
function stageBuildup(world) {
  placeForKickoff(world, 0);
  world.phase = PHASE_PLAY;
  world.clock = 152;
  world.score = [0, 0];
  // Home forward 3 carries the ball high on the left; a lane opens to the
  // other forward, who has peeled wide on the right.
  const carrier = world.players[3];
  carrier.x = 560; carrier.y = 300;
  carrier.faceX = 1; carrier.faceY = 0.2;
  carrier.stamina = 62; carrier.sprinting = true;
  const mate = world.players[4];
  mate.x = 880; mate.y = 470;
  mate.faceX = -1; mate.faceY = -0.3;
  world.ball.owner = 3;
  world.ball.x = carrier.x + 22; world.ball.y = carrier.y + 4;
  // Harbour press: one defender closes in, the keeper watches the angle.
  const presser = world.players[6];
  presser.x = 620; presser.y = 330;
  const keeper = world.players[5];
  keeper.x = PITCH.right - 40; keeper.y = 372;
  world.controlled = 3;
}

/** The curl shot: the ball bends on a visible trail, the keeper dives. */
function stageCurl(world) {
  placeForKickoff(world, 0);
  world.phase = PHASE_PLAY;
  world.clock = 74;
  world.score = [1, 0];
  const shooter = world.players[4];
  shooter.x = 980; shooter.y = 250;
  shooter.faceX = 1; shooter.faceY = 0.2;
  world.ball.owner = -1;
  world.ball.shot = true;
  world.ball.curlTime = 0.45;
  world.ball.x = 1090; world.ball.y = 305;
  world.ball.vx = 620; world.ball.vy = 150;
  world.ball.vz = 160; world.ball.z = 42;
  // A bent trail: the ball started low and wide, then curved toward goal.
  world.ball.trail = [
    { x: 980, y: 252 }, { x: 1002, y: 268 }, { x: 1024, y: 288 },
    { x: 1046, y: 300 }, { x: 1068, y: 306 }, { x: 1090, y: 305 },
  ];
  // The keeper dives the wrong way — the curl beat them.
  const keeper = world.players[5];
  keeper.x = PITCH.right - 60; keeper.y = 330;
  keeper.dive = 0.45;
  keeper.faceX = -1; keeper.faceY = -0.4;
  // A defender lunges too late; the scorer's mate watches from the edge.
  const defender = world.players[7];
  defender.x = 1080; defender.y = 430;
  const mate = world.players[3];
  mate.x = 940; mate.y = 470;
  world.controlled = 4;
}

/** The goal / full-time frame: crowd reacting, score 2-1, FULL TIME on screen. */
function stageGoal(world) {
  placeForKickoff(world, 0);
  world.phase = PHASE_FULLTIME;
  world.clock = 0;
  world.score = [2, 1];
  world.goalScorer = 0;
  world.goalText = 'GOAL! BEND CITY';
  world.excitement = 1;
  // Players scattered after the whistle, arms in the air of the frame.
  const scorer = world.players[4];
  scorer.x = 1050; scorer.y = 300;
  const mate = world.players[3];
  mate.x = 900; mate.y = 420;
  const keeper = world.players[5];
  keeper.x = PITCH.right - 40; keeper.y = 400;
  keeper.dive = 0.3;
  world.ball.x = 1160; world.ball.y = 360;
  world.ball.owner = -1;
  world.ball.z = 0;
  world.controlled = 4;
}

export const SHOTS = { cover: stageCover, buildup: stageBuildup, curl: stageCurl, goal: stageGoal };

export function stageShot(world, name) {
  const stage = SHOTS[name];
  if (!stage) return false;
  stage(world);
  return true;
}

export { GOAL, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY };
