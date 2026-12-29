const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

// Pre-render static vintage attic background
initAtticBackground(WIDTH, HEIGHT);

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

// Starter player token styled to match the vintage brass attic palette
const player = {
  x: WIDTH / 2,
  y: HEIGHT - 84,
  size: 26,
  speed: 240, // pixels per second
};

function update(dt) {
  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;

  // Normalize diagonal movement
  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Keep player inside canvas bounds
  const half = player.size / 2;
  player.x = Math.max(half, Math.min(WIDTH - half, player.x));
  player.y = Math.max(half, Math.min(HEIGHT - half, player.y));
}

function render(timeSec) {
  // Draw animated vintage clockmaker attic background
  drawAtticBackground(ctx, timeSec);

  // Draw brass-rimmed placeholder token
  const half = player.size / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#c9963e";
  ctx.fillRect(player.x - half, player.y - half, player.size, player.size);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#f2d68a";
  ctx.lineWidth = 2;
  ctx.strokeRect(player.x - half + 1, player.y - half + 1, player.size - 2, player.size - 2);
  ctx.restore();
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
