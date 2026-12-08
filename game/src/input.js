// Keyboard and pointer input, read once a frame. WASD or the arrow keys move the
// controlled player, Shift sprints, Space shoots at goal, a click passes toward the
// pointer, P pauses, and Enter or Space starts the match from a menu screen.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

/** Directions are normalised so a diagonal is no faster than a straight run. */
function normalise(x, y) {
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false, clickX: 0, clickY: 0 };
  let hadPointer = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions.bits |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions.bits |= ACTION_PAUSE;
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerMove(event) {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    hadPointer = true;
  }

  function onPointerDown(event) {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.down = true;
    pointer.clicked = true;
    pointer.clickX = point.x;
    pointer.clickY = point.y;
    hadPointer = true;
    event.preventDefault();
  }

  function onPointerUp() {
    pointer.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** The movement direction this frame, from the keys held down. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      return normalise(x, y);
    },
    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    /** Space was pressed this frame: shoot at goal. */
    shootPressed() {
      return keys.has('Space');
    },
    /** Where the pointer is, in pitch coordinates; null until it has moved. */
    pointer() {
      return hadPointer ? { x: pointer.x, y: pointer.y } : null;
    },
    /** A click this frame, as a pitch point the pass is aimed at; null otherwise. */
    takeClick() {
      if (!pointer.clicked) return null;
      pointer.clicked = false;
      return { x: pointer.clickX, y: pointer.clickY };
    },
    /** One-shot actions (confirm / pause) queued since the last read. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
  };
}
