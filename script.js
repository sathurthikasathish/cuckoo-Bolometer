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

// Create the attic temperature expansion & contraction cycle
const thermalCycle = createThermalCycle({
  minTempC: 10,
  maxTempC: 44,
  period: 10.5,
});

// Create multiple swinging attic pendulums at different speeds
const pendulums = [
  createMainPendulum({
    pivotX: 320,
    pivotY: 16,
    length: 148,
    bobRadius: 17,
    maxAngle: 0.42,
    period: 1.5, // fast
  }),
  createMainPendulum({
    pivotX: 405,
    pivotY: 16,
    length: 198,
    bobRadius: 24,
    maxAngle: 0.46,
    period: 2.2, // medium
  }),
  createMainPendulum({
    pivotX: 490,
    pivotY: 16,
    length: 166,
    bobRadius: 19,
    maxAngle: 0.38,
    period: 3.1, // slow
  }),
];
const mainPendulum = pendulums[1];

// Create two independently controllable radiant heat sensors on the workbench
const bolometers = [
  createBolometer({
    id: "S1",
    x: 290,
    y: 432,
    startAngle: -Math.PI / 2 - 0.25,
    ccwKeys: ["q"],
    cwKeys: ["e"],
  }),
  createBolometer({
    id: "S2",
    x: 520,
    y: 432,
    startAngle: -Math.PI / 2 + 0.25,
    ccwKeys: ["j", "["],
    cwKeys: ["l", "]"],
  }),
];

// Create hidden radiant heat sources revealed by sweeping the bolometer beam across them
const hiddenHeatSources = createHiddenHeatSources();

// Create two remote bolometer sensor nodes flanking the workbench
const bolometerNodes = createBolometerNodes();

// Visible attic radiant heat sources detected by the bolometer and sensor nodes
const baseHeatSources = [
  { name: "LAMP", x: 526, y: 98, intensity: 1.55, radius: 22 },
  { name: "CANDLE", x: 469, y: 270, intensity: 0.85, radius: 12 },
  { name: "WINDOW", x: 405, y: 175, intensity: 0.6, radius: 42 },
  { name: "PENDULUM", x: mainPendulum.bobX, y: mainPendulum.bobY, intensity: 0.65, radius: 22 },
];

// Combined list passed to the bolometer and sensor nodes each frame
const allHeatSources = [...baseHeatSources, ...hiddenHeatSources];

// Create Level 1 audio synthesizer
const gameAudio = createGameAudio();

// Create Level 1 game state (score, 60s timer, win/lose conditions)
const gameState = createGameState({
  level: 1,
  timeLimit: 60,
});

// Create the clockmaker player character beside the bolometer
const player = createPlayer(255, HEIGHT - 56);

// Input state
const keys = new Set();

function advanceOrRestartLevel() {
  const nextLevel = gameState.status === "won" && gameState.level === 1 ? 2 : 1;
  resetHiddenHeatSources(hiddenHeatSources);
  resetGameState(gameState, nextLevel);
  thermalCycle.omega = (Math.PI * 2) / (nextLevel >= 2 ? 8.5 : 10.5);
  player.vx = 0;
  player.vy = 0;
  player.hitFlash = 0;
  player.dust.length = 0;
  for (const b of bolometers) {
    b.peakReading = 0;
    b.targetAngle = null;
    b.angularVelocity = 0;
  }
  gameAudio.lastWarningSec = -1;
}

window.addEventListener("keydown", (event) => {
  unlockAudio(gameAudio);
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  if (key === "r" && !event.repeat) {
    advanceOrRestartLevel();
  }
  if (key === "m" && !event.repeat) {
    toggleMute(gameAudio);
  }
  if (key === "t" && !event.repeat) {
    thermalCycle.paused = !thermalCycle.paused;
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

// Clear stuck keys and drag state when tab/window loses focus
window.addEventListener("blur", () => {
  keys.clear();
  activeDragSensor = null;
});

// Optional pointer drag controls for aiming the nearest bolometer sensor
let activeDragSensor = null;

function getCanvasPointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  unlockAudio(gameAudio);
  if (gameState.status !== "playing") {
    advanceOrRestartLevel();
    return;
  }
  const pos = getCanvasPointerPos(event);
  activeDragSensor = pos.x < WIDTH / 2 ? bolometers[0] : bolometers[1];
  aimBolometerAt(activeDragSensor, pos.x, pos.y);
});

window.addEventListener("pointermove", (event) => {
  if (!activeDragSensor) return;
  const pos = getCanvasPointerPos(event);
  aimBolometerAt(activeDragSensor, pos.x, pos.y);
});

window.addEventListener("pointerup", () => {
  activeDragSensor = null;
});

function update(dt) {
  updateThermalCycle(thermalCycle, dt);
  for (const p of pendulums) {
    updateMainPendulum(p, dt, thermalCycle);
  }

  // Play subtle escapement tick-tock as centerpiece pendulum crosses center
  const sign = mainPendulum.angle >= 0 ? 1 : -1;
  if (gameAudio.lastPendulumSign !== 0 && sign !== gameAudio.lastPendulumSign) {
    playTickTock(gameAudio, sign > 0);
  }
  gameAudio.lastPendulumSign = sign;

  // Sync moving pendulum heat signature
  const pendulumSrc = baseHeatSources[3];
  pendulumSrc.x = mainPendulum.bobX;
  pendulumSrc.y = mainPendulum.bobY;

  if (gameState.status === "playing") {
    updateHiddenHeatSources(hiddenHeatSources, dt, bolometers, bolometerNodes);
    for (const b of bolometers) {
      updateBolometer(b, keys, dt, allHeatSources, thermalCycle);
    }
    updatePlayer(player, keys, dt, BOUNDS, thermalCycle);
    const cuckooWeights = getCuckooWeights(228, 186, performance.now() / 1000);
    resolveWeightCollisions(player, cuckooWeights, dt, gameAudio);
    updateBolometerNodes(bolometerNodes, dt, allHeatSources, player, bolometers, thermalCycle);
    updateGameState(gameState, dt, hiddenHeatSources, gameAudio);
  }
}

function render(timeSec) {
  // Draw animated vintage clockmaker attic background
  drawAtticBackground(ctx, timeSec);

  // Draw swinging brass pendulums
  for (const p of pendulums) {
    drawMainPendulum(ctx, p);
  }

  // Draw hidden heat sources as they are revealed by the sensor
  drawHiddenHeatSources(ctx, hiddenHeatSources, timeSec, thermalCycle);

  // Draw the remote bolometer sensor nodes behind the player
  drawBolometerNodes(ctx, bolometerNodes, timeSec);

  // Draw animated player character
  drawPlayer(ctx, player, timeSec);

  // Draw both radiant heat sensors and top-left analog gauge (showing strongest reading)
  for (const b of bolometers) {
    drawBolometer(ctx, b, timeSec);
  }
  const primaryGaugeBolo = bolometers[0].reading >= bolometers[1].reading ? bolometers[0] : bolometers[1];
  drawBolometerGauge(ctx, 72, 66, 36, primaryGaugeBolo);

  // Draw thermal expansion/contraction atmosphere overlay & left-wall mercury thermometer
  drawThermalAtmosphere(ctx, thermalCycle, timeSec, WIDTH, HEIGHT);
  drawThermalThermometer(ctx, thermalCycle);

  // Draw compact top-right dual-node telemetry plaque, score/timer HUD, and workbench counter
  drawBolometerNodesHUD(ctx, bolometerNodes);
  drawScoreTimerHUD(ctx, gameState, timeSec);
  drawHiddenSourcesCounter(ctx, hiddenHeatSources, timeSec);

  // Draw Level 1 / Level 2 Win or Game Over overlay when round ends
  drawEndOverlay(ctx, gameState, WIDTH, HEIGHT, timeSec);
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
