// Emberwood — keyboard and mouse. The game listens on the window and keeps one
// small state object the loop reads each frame; nothing here knows about the
// simulation, so the self-test can drive the same state synthetically.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, // canvas pixels
    clicked: false, // set on mousedown, consumed by the loop
    pressed: new Set(), // keys pressed since the last frame, consumed by the loop
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, hooks) {
  window.addEventListener('keydown', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) {
      input[dir] = true;
      event.preventDefault();
    }
    if (!event.repeat) {
      input.pressed.add(event.code);
      if (hooks.onKey) hooks.onKey(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) input[dir] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clicked = true;
    if (hooks.onClick) hooks.onClick(event);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** A key pressed this frame (and not yet consumed). */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}

/** Clear the per-frame edges after the loop has read them. */
export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
