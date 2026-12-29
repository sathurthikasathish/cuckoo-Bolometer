const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

// Pre-render static vintage attic background
initAtticBackground(WIDTH, HEIGHT);

// Playable attic boundaries (relative to player's feet center)
const BOUNDS = {
  minX: 44,
  maxX: WIDTH - 44,
  minY: 112,
  maxY: HEIGHT - 48,
};

// Create the clockmaker player character
const player = createPlayer(WIDTH / 2, HEIGHT - 76);

// Input state
const keys = new Set();

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

// Clear stuck keys when tab/window loses focus
window.addEventListener("blur", () => {
  keys.clear();
});

function update(dt) {
  updatePlayer(player, keys, dt, BOUNDS);
}

function render(timeSec) {
  // Draw animated vintage clockmaker attic background
  drawAtticBackground(ctx, timeSec);

  // Draw animated player character
  drawPlayer(ctx, player, timeSec);
}

// Main game loop
let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05); // clamp delta time
  lastTime = now;

  update(dt);
  render(now / 1000);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
