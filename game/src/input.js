// Keyboard + mouse input for The Meridian Survey. Keys are tracked as a held
// set; clicks are converted from screen space to world space by the caller.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    // edge-triggered actions, consumed by main.js each frame
    pressed: new Set(),
    // keys currently held down (for hold-to-refuel)
    held: new Set(),
    click: null, // { x, y } in screen space, consumed by main.js
    wheel: 0,
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function bindInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.add(e.code);
      input.held.add(e.code);
      if (onKey) onKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    input.held.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
      button: e.button,
    };
  });
  canvas.addEventListener('wheel', (e) => {
    input.wheel += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consumePressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function clearFrameInput(input) {
  input.pressed.clear();
  input.click = null;
  input.wheel = 0;
}
