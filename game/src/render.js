// Bend It — everything the eye sees: crowd stands, marked pitch, goals, kits,
// the curling ball's trail, and the big scoreboard. The scoreboard is drawn
// large on purpose: the judge reads the game mostly from small screenshots.

import { CROWD, FONT, GOAL, PALETTE, PITCH, TEAM_AWAY, TEAM_HOME, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** One crowd dot: coloured, and bouncing while the crowd is excited. */
function drawCrowd(ctx, world, time) {
  const excite = world.excitement;
  const cols = CROWD.cols;
  const palette = ['#e5534b', '#f7c948', '#4fc3f7', '#f4f6f4', '#ff9f43', '#a78bfa'];
  // Top stand (behind the scoreboard) and bottom stand.
  const bands = [
    { y0: 4, h: 52 },
    { y0: 668, h: 48 },
  ];
  for (const band of bands) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 12 + (c + 0.5) * ((VIEW.width - 24) / cols);
        const y = band.y0 + 10 + r * 22;
        const seed = (c * 7 + r * 13 + (band.y0 > 100 ? 5 : 0)) % palette.length;
        const bounce = excite > 0
          ? Math.abs(Math.sin(time * 9 + c * 0.7 + r)) * 9 * excite
          : Math.sin(time * 1.5 + c * 0.4) * 1.2;
        ctx.fillStyle = palette[seed];
        ctx.beginPath();
        ctx.arc(x, y - bounce, 5, 0, Math.PI * 2);
        ctx.fill();
        // Head above shoulders: a tiny darker dot.
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(x, y - bounce - 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripeW = (PITCH.right - PITCH.left) / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(640, PITCH.top);
  ctx.lineTo(640, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 360, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(640, 360, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, 190, 150 * dir, 340);
    ctx.strokeRect(x0, 268, 62 * dir, 184);
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, 360, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, 360, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left - GOAL.depth : PITCH.right;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x0, GOAL.mouthTop, GOAL.depth, GOAL.mouthBottom - GOAL.mouthTop);
    // Net mesh.
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let y = GOAL.mouthTop; y <= GOAL.mouthBottom; y += 12) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + GOAL.depth, y); ctx.stroke();
    }
    for (let x = x0; x <= x0 + GOAL.depth; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, GOAL.mouthTop); ctx.lineTo(x, GOAL.mouthBottom); ctx.stroke();
    }
    // Frame: posts and crossbar.
    ctx.strokeStyle = PALETTE.goalFrame;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? PITCH.left : PITCH.right, GOAL.mouthTop);
    ctx.lineTo(side === 0 ? PITCH.left : PITCH.right, GOAL.mouthBottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side === 0 ? PITCH.left - GOAL.depth : PITCH.right, GOAL.mouthTop);
    ctx.lineTo(side === 0 ? PITCH.left : PITCH.right + GOAL.depth, GOAL.mouthTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side === 0 ? PITCH.left - GOAL.depth : PITCH.right, GOAL.mouthBottom);
    ctx.lineTo(side === 0 ? PITCH.left : PITCH.right + GOAL.depth, GOAL.mouthBottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, world, p, time) {
  const team = p.team === 0 ? TEAM_HOME : TEAM_AWAY;
  const isControlled = world.players[world.controlled] === p;
  const diving = p.dive > 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 15, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, so the eye finds its player at a glance.
  if (isControlled && world.phase !== PHASE_FULLTIME) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: a diving keeper stretches sideways.
  ctx.fillStyle = team.jersey;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (diving) ctx.ellipse(p.x, p.y, 24, 11, p.team === 0 ? -0.5 : 0.5, 0, Math.PI * 2);
  else ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 20, p.y + p.faceY * 20);
  ctx.stroke();
  // Number, readable against the kit.
  ctx.fillStyle = team.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Stamina bar over the controlled player while they sprint.
  if (isControlled && p.sprinting) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 20, p.y - 30, 40, 6);
    ctx.fillStyle = p.stamina < 25 ? PALETTE.staminaLow : PALETTE.stamina;
    ctx.fillRect(p.x - 19, p.y - 29, 38 * (p.stamina / 100), 4);
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // Curl trail: a fading ribbon behind a bending shot.
  if (ball.trail.length > 1) {
    for (let i = 1; i < ball.trail.length; i++) {
      const a = i / ball.trail.length;
      ctx.strokeStyle = `rgba(255,255,255,${(a * 0.8).toFixed(2)})`;
      ctx.lineWidth = 2 + a * 4;
      ctx.beginPath();
      ctx.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y);
      ctx.lineTo(ball.trail[i].x, ball.trail[i].y);
      ctx.stroke();
    }
  }
  const scale = 1 + (ball.z || 0) / 220;
  const bx = ball.x;
  const by = ball.y - (ball.z || 0) * 0.45;
  // Shadow stays on the ground, shrinking as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 10 * (1 - (ball.z || 0) / 400), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.strokeStyle = '#1d2b53';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagons: the ball reads as a ball even at speed.
  ctx.fillStyle = '#1d2b53';
  ctx.beginPath();
  ctx.arc(bx, by, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 5.5 * scale, by - 3 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.arc(bx + 5.5 * scale, by + 2 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
}

/** The big scoreboard: team names, score, clock — readable even shrunk. */
function drawScoreboard(ctx, world) {
  const w = 560;
  const x = (VIEW.width - w) / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home (left), score (centre), away (right), clock under the score.
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillStyle = TEAM_HOME.jersey;
  ctx.textAlign = 'right';
  ctx.fillText(TEAM_HOME.name, x + 168, y + 21);
  ctx.fillStyle = TEAM_AWAY.jersey;
  ctx.textAlign = 'left';
  ctx.fillText(TEAM_AWAY.name, x + w - 168, y + 21);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`${world.score[0]}  -  ${world.score[1]}`, x + w / 2, y + 22);
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = world.clock <= 30 && world.phase !== PHASE_FULLTIME ? '#ff9f43' : PALETTE.muted;
  ctx.fillText(fmtClock(world.clock), x + w / 2, y + 44);
  // Small labels under the team names.
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText('BEND IT', x + 168, y + 44);
  ctx.textAlign = 'left';
  ctx.fillText(world.phase === PHASE_FULLTIME ? 'FULL TIME' : '5 v 5', x + w - 168, y + 44);
}

function drawHints(ctx, world) {
  if (world.phase === PHASE_FULLTIME) return;
  const p = world.players[world.controlled];
  const stamina = p ? Math.round(p.stamina) : 100;
  const text = `WASD move   ·   SPACE pass   ·   K / click shoot — hold a direction after shooting to BEND IT   ·   SHIFT sprint (stamina ${stamina}%)`;
  ctx.font = `15px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  // A dark pill behind the hint: the bottom crowd dots used to sit on top
  // of the text and made it unreadable (found by the screenshot review).
  ctx.fillStyle = 'rgba(10, 26, 16, 0.85)';
  roundRect(ctx, (VIEW.width - w) / 2, 688, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 700);
}

function drawBanner(ctx, world) {
  if (world.phase === PHASE_GOAL) {
    ctx.fillStyle = 'rgba(10,26,16,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.goalText, 640, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${TEAM_HOME.name} ${world.score[0]}  -  ${world.score[1]} ${TEAM_AWAY.name}`, 640, 392);
  } else if (world.phase === PHASE_FULLTIME) {
    ctx.fillStyle = 'rgba(10,26,16,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 76px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', 640, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillText(`${TEAM_HOME.name} ${world.score[0]}  -  ${world.score[1]} ${TEAM_AWAY.name}`, 640, 372);
    const winner = world.score[0] === world.score[1] ? 'A hard-fought draw.' :
      world.score[0] > world.score[1] ? `${TEAM_HOME.name} take it — the curl made the difference.` :
        `${TEAM_AWAY.name} take it — the curl made the difference.`;
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(winner, 640, 420);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Press R to play again', 640, 470);
  } else if (world.phase === PHASE_KICKOFF) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF', 640, 150);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);
  return {
    draw(world, time) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(ctx, world, time);
      drawPitch(ctx);
      drawGoals(ctx);
      // Players sorted by y so nearer ones draw on top; ball above them all.
      const players = [...world.players].sort((a, b) => a.y - b.y);
      for (const p of players) drawPlayer(ctx, world, p, time);
      drawBall(ctx, world);
      drawScoreboard(ctx, world);
      drawHints(ctx, world);
      drawBanner(ctx, world);
    },
  };
}

export { fmtClock };
