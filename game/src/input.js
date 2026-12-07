// Bend It — keyboard and mouse: movement, sprint, pass and shoot as edge
// actions, plus the held direction the shot keeps reading for aftertouch curl.

export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_RESTART = 'restart';
export const ACTION_PAUSE = 'pause';

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const state = {
    moveX: 0, moveY: 0, sprint: false,
    mouseX: 640, mouseY: 360, mouseDown: false,
    consume(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    pressKey(code) { keys.add(code); },
    releaseKey(code) { keys.delete(code); },
  };

  function refresh() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const v = MOVE_KEYS[code];
      if (v) { x += v[0]; y += v[1]; }
    }
    const len = Math.hypot(x, y) || 1;
    state.moveX = x / len;
    state.moveY = y / len;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') pressed.add(ACTION_PASS);
    if (e.code === 'KeyK') pressed.add(ACTION_SHOOT);
    if (e.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (e.code === 'KeyP' || e.code === 'Escape') pressed.add(ACTION_PAUSE);
    refresh();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    refresh();
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    state.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    state.mouseDown = true;
    pressed.add(ACTION_SHOOT);
  }
  function onMouseUp() { state.mouseDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return state;
}
