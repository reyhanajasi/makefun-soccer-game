// Bend It — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle, inside the crowd stands. Goals sit on its left/right edges. */
export const PITCH = { left: 40, right: 1240, top: 64, bottom: 656 };

/** Goal mouth (vertical span) and how deep the net reads on screen. */
export const GOAL = { mouthTop: 298, mouthBottom: 422, depth: 26 };

/** A match lasts three minutes of play; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 180;

/** Fixed-step simulation: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Original team names — no commercial club names anywhere in the game. */
export const TEAM_HOME = {
  name: 'BEND CITY', short: 'BEN', jersey: '#f7c948', trim: '#8a6d00',
  shorts: '#1d2b53', text: '#1d2b53', attackDir: 1,
};
export const TEAM_AWAY = {
  name: 'HARBOUR', short: 'HAR', jersey: '#2b4acb', trim: '#dfe6ff',
  shorts: '#dfe6ff', text: '#ffffff', attackDir: -1,
};

export const PLAYER = {
  radius: 16,
  walkSpeed: 215,
  sprintSpeed: 325,
  accel: 2400,
  /** How long an opponent must stay tight on the carrier to win the ball. */
  stealTime: 0.35,
  stealRadius: 22,
};

export const BALL = {
  radius: 9,
  /** A pass travels flat and quick; a shot is faster still. */
  passSpeed: 560,
  shotSpeed: 820,
  /** Free ball friction (per second, exponential) and shot friction. */
  friction: 0.85,
  shotFriction: 0.22,
  /** Aftertouch window after a shot: holding a direction bends the ball. */
  curlWindow: 0.9,
  curlAccel: 560,
  wallBounce: 0.55,
};

export const STAMINA = {
  max: 100,
  drainPerSecond: 30,
  regenPerSecond: 16,
  /** Below this, sprint does nothing until stamina recovers past the floor. */
  exhaustedFloor: 18,
};

export const AI = {
  /** Away carrier shoots from inside this distance to the goal. */
  shootRange: 270,
  /** A presser closer than this makes the away carrier look for a pass. */
  pressPanic: 46,
  /** Goalkeeper burst speed when a shot is flying at their goal. */
  keeperDiveSpeed: 430,
  /** How far out a keeper steps from the goal line to cut the angle. */
  keeperStepOut: 46,
};

export const CROWD = { rowsTop: 2, rowsBottom: 2, cols: 64 };

export const PALETTE = {
  backdrop: '#0d1f14',
  pitchA: '#2e8b47',
  pitchB: '#2a8142',
  line: '#eaf6ec',
  goalFrame: '#f4f6f4',
  net: 'rgba(255,255,255,0.55)',
  ball: '#ffffff',
  ballTrail: 'rgba(255,255,255,0.85)',
  panel: 'rgba(10, 26, 16, 0.92)',
  panelEdge: '#f7c948',
  text: '#f4f6f4',
  muted: '#b9cdbd',
  banner: '#f7c948',
  stamina: '#37d67a',
  staminaLow: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
