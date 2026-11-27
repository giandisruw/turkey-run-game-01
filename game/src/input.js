// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (start, restart, pause, jump, dash, mute) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. The mouse
// steers too: hold the left or right third of the canvas to run that way, tap the middle
// to jump, and click anywhere to start or restart.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_DASH = 8;
export const ACTION_MUTE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const HIDE = new Set(['ArrowDown', 'KeyS']);
const DASH = new Set(['ShiftLeft', 'ShiftRight']);
// Space starts/restarts the game as well as jumping: the panel promises it.
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let hide = false;
  let actions = 0;
  let pointerZone = 0; // -1 left third, 0 middle, 1 right third, while held
  let pointerDown = false;

  function zoneOf(clientX) {
    const rect = target.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    if (x < 0.34) return -1;
    if (x > 0.66) return 1;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (HIDE.has(event.code)) hide = true;
    else if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (JUMP.has(event.code) || CONFIRM.has(event.code)) {
      // Space is in both sets: it starts the game and jumps once play begins.
      if (!event.repeat) {
        if (JUMP.has(event.code)) actions |= ACTION_JUMP;
        if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      }
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (HIDE.has(event.code)) hide = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    hide = false;
    pointerDown = false;
    pointerZone = 0;
  });

  target.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    pointerZone = zoneOf(event.clientX);
    // A click always confirms (start / restart / resume); the middle third also jumps.
    actions |= ACTION_CONFIRM;
    if (pointerZone === 0) actions |= ACTION_JUMP;
    event.preventDefault();
  });
  target.addEventListener('pointermove', (event) => {
    if (pointerDown) pointerZone = zoneOf(event.clientX);
  });
  target.addEventListener('pointerup', () => {
    pointerDown = false;
    pointerZone = 0;
  });
  target.addEventListener('pointercancel', () => {
    pointerDown = false;
    pointerZone = 0;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      if (pointerDown && pointerZone !== 0) return pointerZone;
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while the player holds the hide key. */
    hiding() {
      return hide;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
