const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const levelEndScreen = document.getElementById("levelEndScreen");
const gameShell = document.querySelector(".game-shell");
const playButton = document.getElementById("playButton");
const gameOverRestartButton = document.getElementById("gameOverRestartButton");
const levelEndButton = document.getElementById("levelEndButton");
const temperatureDisplay = document.getElementById("temperature");
const meterFill = document.getElementById("meterFill");
const signalText = document.getElementById("signalText");
const foundCount = document.getElementById("foundCount");
const scoreDisplay = document.getElementById("scoreCount");
const sourceList = document.getElementById("sourceList");
const sceneMessage = document.getElementById("sceneMessage");
const winMessage = document.getElementById("winMessage");
const obstacleWarning = document.getElementById("obstacleWarning");
const finalScore = document.getElementById("finalScore");
const finalFound = document.getElementById("finalFound");
const finalTotal = document.getElementById("finalTotal");
const gameOverCopy = document.getElementById("gameOverCopy");
const totalCount = document.getElementById("totalCount");
const levelLabel = document.getElementById("levelLabel");
const levelEndEyebrow = document.getElementById("levelEndEyebrow");
const levelEndTitle = document.getElementById("levelEndTitle");
const levelEndMessage = document.getElementById("levelEndMessage");
const levelEndScore = document.getElementById("levelEndScore");
const levelEndMetricLabel = document.getElementById("levelEndMetricLabel");
const levelEndMetric = document.getElementById("levelEndMetric");
const levelEndFootnote = document.getElementById("levelEndFootnote");
const scoreRate = document.getElementById("scoreRate");
const soundToggleButton = document.getElementById("soundToggleButton");
const AudioContextConstructor = window.AudioContext;

const room = { width: canvas.width, height: canvas.height };
const player = {
  x: 480,
  y: 515,
  speed: 210,
  velocityX: 0,
  velocityY: 0,
  jumpHeight: 0,
  jumpVelocity: 0,
  angle: -Math.PI / 2
};
const keys = new Set();
const sensorRange = 265;
const sensorHalfAngle = Math.PI / 5;
const sensorTurnSpeed = 5.5;
const pointsPerDiscovery = 100;
const collisionLimit = 3;

const sourceCatalog = {
  lantern: { x: 175, y: 365, radius: 25, name: "Old lantern" },
  cuckooClock: { x: 760, y: 182, radius: 22, name: "Cuckoo clock" },
  teaKettle: { x: 430, y: 205, radius: 24, name: "Tea kettle" },
  warmMug: { x: 825, y: 475, radius: 21, name: "Warm mug" },
  handWarmer: { x: 318, y: 365, radius: 22, name: "Brass hand-warmer" },
  brazier: { x: 615, y: 342, radius: 24, name: "Coal brazier" },
  pocketWatch: { x: 550, y: 445, radius: 20, name: "Pocket watch" },
  gildedGear: { x: 350, y: 478, radius: 19, name: "Gilded gear", points: 250 },
  windingKey: { x: 480, y: 450, radius: 18, name: "Silver winding key", points: 250 },
  rubyEscapement: { x: 710, y: 355, radius: 18, name: "Ruby escapement", points: 250 }
};

const levels = [
  { name: "Level 1", sourceIds: ["lantern", "teaKettle"], clockSpeed: 0.7 },
  { name: "Level 2", sourceIds: ["cuckooClock", "warmMug"], clockSpeed: 1 },
  { name: "Level 3", sourceIds: ["handWarmer", "brazier", "pocketWatch"], clockSpeed: 1.3 }
];
const bonusPhase = {
  name: "Phase 20",
  sourceIds: ["gildedGear", "windingKey", "rubyEscapement"],
  clockSpeed: 1.55,
  pointsPerObject: 250,
  bonus: true
};
const stages = [...levels, bonusPhase];
let currentStageIndex = 0;
let sources = levels[0].sourceIds.map((id) => ({ ...sourceCatalog[id], found: false }));

const clockObstacles = [
  { baseX: 260, x: 260, y: 290, baseTravel: 105, travel: 105, baseSpeed: 0.82, speed: 0.82, initialPhase: 0, phase: 0, radius: 22 },
  { baseX: 700, x: 700, y: 290, baseTravel: 120, travel: 120, baseSpeed: 0.64, speed: 0.64, initialPhase: Math.PI, phase: Math.PI, radius: 22 }
];

const clockContacts = new Set();
let pointer = { x: player.x, y: player.y - 100 };
let signal = null;
let lastFrame = 0;
let aimMode = "mouse";
let collisionWarningTimer = 0;
let collisionCount = 0;
let score = 0;
let gameStarted = false;
let audioContext = null;
let masterGain = null;
let soundEnabled = typeof AudioContextConstructor === "function";

if (!soundEnabled) {
  soundToggleButton.disabled = true;
  soundToggleButton.textContent = "Sound unavailable";
  soundToggleButton.setAttribute("aria-pressed", "false");
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return;

  const pixelRatio = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(bounds.width * pixelRatio);
  const pixelHeight = Math.round(bounds.height * pixelRatio);

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  context.setTransform(pixelWidth / room.width, 0, 0, pixelHeight / room.height, 0, 0);
  draw();
}

function initializeAudio() {
  if (!soundEnabled) return false;
  if (!audioContext) {
    audioContext = new AudioContextConstructor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.3;
    masterGain.connect(audioContext.destination);
  }
  if (audioContext.state === "suspended") {
    audioContext.resume().catch((error) => {
      console.error("Unable to resume game audio.", error);
    });
  }
  return true;
}

function playTone(startFrequency, endFrequency, duration, delay = 0, waveform = "sine") {
  if (!soundEnabled || !audioContext || !masterGain || audioContext.state === "closed") return;

  const startTime = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const noteGain = audioContext.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(startFrequency, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
  noteGain.gain.setValueAtTime(0.0001, startTime);
  noteGain.gain.exponentialRampToValueAtTime(0.16, startTime + 0.015);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(noteGain);
  noteGain.connect(masterGain);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.01);
}

function playSound(effect) {
  if (!soundEnabled || !audioContext) return;

  if (effect === "start") {
    playTone(440, 660, 0.14);
  } else if (effect === "click") {
    playTone(520, 680, 0.08, 0, "triangle");
  } else if (effect === "discovery") {
    playTone(620, 820, 0.13);
    playTone(820, 1100, 0.16, 0.1);
  } else if (effect === "collision") {
    playTone(190, 85, 0.24, 0, "triangle");
  } else if (effect === "levelComplete") {
    playTone(520, 650, 0.17);
    playTone(660, 830, 0.18, 0.13);
    playTone(790, 1040, 0.24, 0.27);
  } else if (effect === "victory") {
    playTone(520, 660, 0.18);
    playTone(660, 790, 0.18, 0.14);
    playTone(790, 980, 0.18, 0.28);
    playTone(980, 1320, 0.32, 0.42);
  } else if (effect === "gameOver") {
    playTone(300, 220, 0.22, 0, "triangle");
    playTone(200, 95, 0.38, 0.2, "triangle");
  }
}

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * room.width / bounds.width,
    y: (event.clientY - bounds.top) * room.height / bounds.height
  };
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function angleDifference(first, second) {
  let difference = first - second;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return Math.abs(difference);
}

function rotateToward(currentAngle, targetAngle, maxStep) {
  let difference = targetAngle - currentAngle;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return currentAngle + Math.max(-maxStep, Math.min(maxStep, difference));
}

function scanForWarmth() {
  signal = null;
  let strongestReading = 18;
  let nearbyReading = 18;
  const sensorPosition = { x: player.x, y: player.y - player.jumpHeight };

  sources.forEach((source) => {
    if (source.found) return;
    const distance = distanceBetween(sensorPosition, source);
    if (distance >= sensorRange) return;

    const strength = 1 - distance / sensorRange;
    const reading = 18 + strength * 30;
    nearbyReading = Math.max(nearbyReading, reading);
    const direction = Math.atan2(source.y - sensorPosition.y, source.x - sensorPosition.x);
    const insideBeam = angleDifference(direction, player.angle) < sensorHalfAngle;

    if (insideBeam && reading > strongestReading) {
      signal = source;
      strongestReading = reading;
    }
  });

  const reading = signal ? strongestReading : nearbyReading;
  let heatLevel = "COLD";
  if (signal) {
    heatLevel = reading >= 38 ? "HOT" : "WARM";
  }

  let signalMessage = "COLD · NO SIGNAL";
  let sceneStatusMessage = "The attic is quiet. Sweep the room for warmth.";
  if (nearbyReading > 20) {
    signalMessage = "COLD · HEAT OFF-AXIS";
    sceneStatusMessage = "The meter senses warmth nearby. Aim the sensor to find it.";
  }

  if (heatLevel === "HOT") {
    signalMessage = "HOT · STRONG SIGNAL";
  } else if (heatLevel === "WARM") {
    signalMessage = "WARM · SIGNAL DETECTED";
  }

  temperatureDisplay.textContent = `${reading.toFixed(1)}°C`;
  meterFill.style.width = `${Math.max(5, (reading - 18) / 30 * 100)}%`;
  signalText.textContent = signalMessage;
  signalText.classList.toggle("warm", heatLevel === "WARM");
  signalText.classList.toggle("hot", heatLevel === "HOT");
  sceneMessage.textContent = signal
    ? `${heatLevel === "HOT" ? "A strong" : "A warm"} signal is coming from the ${signal.name.toLowerCase()}.`
    : sceneStatusMessage;
}

function drawRoom() {
  context.fillStyle = "#281d15";
  context.fillRect(0, 0, 960, 600);

  const leftWall = context.createLinearGradient(0, 25, 460, 315);
  leftWall.addColorStop(0, "#65482e");
  leftWall.addColorStop(1, "#49301f");
  context.fillStyle = leftWall;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(480, 0);
  context.lineTo(480, 135);
  context.lineTo(0, 335);
  context.closePath();
  context.fill();

  const rightWall = context.createLinearGradient(960, 25, 500, 315);
  rightWall.addColorStop(0, "#63452c");
  rightWall.addColorStop(1, "#462d1e");
  context.fillStyle = rightWall;
  context.beginPath();
  context.moveTo(480, 0);
  context.lineTo(960, 0);
  context.lineTo(960, 335);
  context.lineTo(480, 135);
  context.closePath();
  context.fill();

  context.save();
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(480, 0);
  context.lineTo(480, 135);
  context.lineTo(0, 335);
  context.closePath();
  context.clip();
  context.strokeStyle = "rgba(218, 172, 111, 0.2)";
  context.lineWidth = 2;
  [88, 174, 260, 346, 432].forEach((x) => {
    context.beginPath();
    context.moveTo(x, -10);
    context.lineTo(x, 355);
    context.stroke();
  });
  context.strokeStyle = "rgba(34, 22, 14, 0.24)";
  context.lineWidth = 5;
  [150, 305, 455].forEach((x) => {
    context.beginPath();
    context.moveTo(x, -10);
    context.lineTo(x, 355);
    context.stroke();
  });
  context.restore();

  context.save();
  context.beginPath();
  context.moveTo(480, 0);
  context.lineTo(960, 0);
  context.lineTo(960, 335);
  context.lineTo(480, 135);
  context.closePath();
  context.clip();
  context.strokeStyle = "rgba(218, 172, 111, 0.18)";
  context.lineWidth = 2;
  [528, 614, 700, 786, 872, 958].forEach((x) => {
    context.beginPath();
    context.moveTo(x, -10);
    context.lineTo(x, 355);
    context.stroke();
  });
  context.strokeStyle = "rgba(34, 22, 14, 0.24)";
  context.lineWidth = 5;
  [570, 740, 910].forEach((x) => {
    context.beginPath();
    context.moveTo(x, -10);
    context.lineTo(x, 355);
    context.stroke();
  });
  context.restore();

  context.strokeStyle = "#9a744c";
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(0, 335);
  context.lineTo(480, 135);
  context.lineTo(960, 335);
  context.stroke();
  context.strokeStyle = "#382519";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(480, 0);
  context.lineTo(480, 135);
  context.moveTo(238, 100);
  context.lineTo(480, 0);
  context.lineTo(720, 100);
  context.stroke();
  context.strokeStyle = "rgba(223, 177, 115, 0.3)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(480, 8);
  context.lineTo(480, 132);
  context.moveTo(245, 100);
  context.lineTo(480, 5);
  context.lineTo(715, 100);
  context.stroke();

  const floor = context.createLinearGradient(0, 330, 0, 600);
  floor.addColorStop(0, "#856342");
  floor.addColorStop(0.45, "#735338");
  floor.addColorStop(1, "#503722");
  context.fillStyle = floor;
  context.beginPath();
  context.moveTo(0, 335);
  context.lineTo(480, 135);
  context.lineTo(960, 335);
  context.lineTo(960, 600);
  context.lineTo(0, 600);
  context.closePath();
  context.fill();

  context.strokeStyle = "rgba(35, 23, 15, 0.38)";
  context.lineWidth = 2;
  [370, 405, 448, 500, 560].forEach((y) => {
    context.beginPath();
    context.moveTo(0, y + 10);
    context.lineTo(960, y + 10);
    context.moveTo(0, y);
    context.lineTo(960, y);
    context.stroke();
  });
  context.strokeStyle = "rgba(222, 174, 111, 0.25)";
  context.lineWidth = 1;
  [95, 205, 325, 480, 635, 770, 885].forEach((x) => {
    context.beginPath();
    context.moveTo(480, 135);
    context.lineTo(x, 600);
    context.stroke();
  });

  const warmLight = context.createRadialGradient(475, 280, 15, 475, 280, 405);
  warmLight.addColorStop(0, "rgba(255, 202, 119, 0.14)");
  warmLight.addColorStop(0.55, "rgba(228, 163, 83, 0.045)");
  warmLight.addColorStop(1, "rgba(24, 14, 8, 0.24)");
  context.fillStyle = warmLight;
  context.fillRect(0, 0, 960, 600);

  const dust = [
    [68, 172], [292, 92], [370, 294], [560, 255],
    [625, 344], [915, 300], [320, 455], [890, 520]
  ];
  dust.forEach((point, index) => {
    context.globalAlpha = 0.1 + (Math.sin(Date.now() / 700 + index) + 1) * 0.08;
    context.fillStyle = "#ffe0a0";
    context.beginPath();
    context.arc(point[0], point[1], index % 3 === 0 ? 2 : 1.3, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;
}

function drawSmallClock(x, y, radius, handAngle) {
  context.save();
  context.fillStyle = "rgba(24, 15, 9, 0.45)";
  context.fillRect(x - radius - 7, y - radius - 8, radius * 2 + 14, radius * 2 + 27);
  context.fillStyle = "#352317";
  context.fillRect(x - radius - 5, y - radius - 10, radius * 2 + 10, radius * 2 + 25);
  context.strokeStyle = "#a77a45";
  context.lineWidth = 3;
  context.strokeRect(x - radius - 2, y - radius - 7, radius * 2 + 4, radius * 2 + 18);
  context.fillStyle = "#e3c88e";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#75532f";
  context.lineWidth = 2;
  context.stroke();

  for (let mark = 0; mark < 12; mark += 1) {
    const angle = mark * Math.PI / 6;
    context.beginPath();
    context.moveTo(x + Math.cos(angle) * radius * 0.77, y + Math.sin(angle) * radius * 0.77);
    context.lineTo(x + Math.cos(angle) * radius * 0.9, y + Math.sin(angle) * radius * 0.9);
    context.stroke();
  }

  context.strokeStyle = "#4a3421";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + Math.cos(handAngle) * radius * 0.58, y + Math.sin(handAngle) * radius * 0.58);
  context.moveTo(x, y);
  context.lineTo(x + Math.cos(handAngle + 1.8) * radius * 0.8, y + Math.sin(handAngle + 1.8) * radius * 0.8);
  context.stroke();
  context.fillStyle = "#754e2c";
  context.beginPath();
  context.arc(x, y, 2, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawClock() {
  drawSmallClock(315, 145, 17, -Math.PI / 2);
  drawSmallClock(640, 105, 13, Math.PI / 5);

  context.fillStyle = "rgba(21, 13, 8, 0.42)";
  context.fillRect(700, 121, 120, 171);
  context.fillStyle = "#51341f";
  context.fillRect(704, 118, 112, 171);
  context.fillStyle = "#a77b49";
  context.fillRect(710, 124, 100, 158);
  context.fillStyle = "#68462a";
  context.fillRect(717, 131, 86, 145);
  context.fillStyle = "#b68a53";
  context.beginPath();
  context.moveTo(710, 132);
  context.lineTo(760, 104);
  context.lineTo(810, 132);
  context.closePath();
  context.fill();
  context.fillStyle = "#3e2d21";
  context.beginPath();
  context.arc(760, 182, 35, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#d0a866";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#ead6a4";
  context.beginPath();
  context.arc(760, 182, 29, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#805d35";
  context.lineWidth = 1;
  for (let mark = 0; mark < 12; mark += 1) {
    const angle = mark * Math.PI / 6;
    context.beginPath();
    context.moveTo(760 + Math.cos(angle) * 23, 182 + Math.sin(angle) * 23);
    context.lineTo(760 + Math.cos(angle) * 27, 182 + Math.sin(angle) * 27);
    context.stroke();
  }
  context.strokeStyle = "#55402b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(760, 182);
  context.lineTo(760, 162);
  context.moveTo(760, 182);
  context.lineTo(775, 188);
  context.stroke();
  context.fillStyle = "#754c2a";
  context.beginPath();
  context.arc(760, 182, 3, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#302116";
  context.fillRect(740, 218, 40, 40);
  context.strokeStyle = "#a77b49";
  context.lineWidth = 2;
  context.strokeRect(740, 218, 40, 40);

  context.save();
  context.translate(760, 220);
  context.rotate(Math.sin(Date.now() / 450) * 0.32);
  context.strokeStyle = "#e0bc79";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(0, 23);
  context.stroke();
  context.fillStyle = "#bd965d";
  context.beginPath();
  context.ellipse(0, 25, 7, 9, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#f0cf88";
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = "#f3d48f";
  context.beginPath();
  context.arc(0, 25, 2.5, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.strokeStyle = "#9a7040";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(708, 264);
  context.lineTo(812, 264);
  context.stroke();
}

function drawFurniture() {
  const lanternGlow = context.createRadialGradient(175, 356, 3, 175, 356, 94);
  lanternGlow.addColorStop(0, "rgba(255, 201, 111, 0.3)");
  lanternGlow.addColorStop(1, "rgba(255, 169, 71, 0)");
  context.fillStyle = lanternGlow;
  context.beginPath();
  context.arc(175, 356, 94, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(24, 15, 9, 0.38)";
  context.fillRect(62, 237, 177, 91);
  context.fillStyle = "#54371f";
  context.fillRect(66, 234, 172, 91);
  context.fillStyle = "#a77b49";
  context.fillRect(59, 229, 187, 10);
  context.fillStyle = "#704c2d";
  context.fillRect(62, 239, 5, 85);
  context.fillRect(237, 239, 5, 85);
  context.fillStyle = "#8b623b";
  context.fillRect(59, 280, 187, 9);
  context.fillStyle = "#39291d";
  context.fillRect(67, 288, 171, 33);
  context.fillStyle = "#513a27";
  context.fillRect(79, 245, 35, 33);
  context.fillRect(121, 247, 47, 31);
  context.fillRect(177, 244, 46, 34);
  context.fillStyle = "#a17a4b";
  context.fillRect(84, 250, 25, 4);
  context.fillRect(126, 252, 36, 4);
  context.fillRect(182, 249, 35, 4);
  context.fillStyle = "#c29b63";
  context.fillRect(86, 257, 3, 18);
  context.fillRect(130, 258, 3, 17);
  context.fillRect(187, 255, 3, 20);

  context.fillStyle = "#b98a4e";
  context.beginPath();
  context.arc(199, 300, 12, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#4b3421";
  context.beginPath();
  context.arc(199, 300, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d9b574";
  context.beginPath();
  context.arc(199, 300, 2, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#382519";
  context.fillRect(55, 410, 179, 71);
  context.fillStyle = "#a77946";
  context.fillRect(45, 402, 201, 12);
  context.fillStyle = "#68472b";
  context.fillRect(51, 414, 189, 7);
  context.fillStyle = "#8a6038";
  context.fillRect(61, 481, 9, 64);
  context.fillRect(217, 481, 9, 64);
  context.fillStyle = "#4b321f";
  context.fillRect(78, 427, 139, 43);
  context.fillStyle = "#bd915c";
  context.fillRect(76, 424, 35, 46);
  context.fillRect(116, 432, 40, 37);
  context.fillStyle = "#60452e";
  context.fillRect(161, 423, 55, 47);
  context.fillStyle = "#d0a66d";
  context.beginPath();
  context.arc(131, 449, 2, 0, Math.PI * 2);
  context.arc(188, 447, 2, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#402b1d";
  context.fillRect(683, 389, 193, 91);
  context.fillStyle = "#b1834d";
  context.fillRect(674, 381, 211, 13);
  context.fillStyle = "#704c2d";
  context.fillRect(680, 394, 7, 81);
  context.fillRect(872, 394, 7, 81);
  context.fillStyle = "#8a633b";
  context.fillRect(694, 478, 10, 78);
  context.fillRect(856, 478, 10, 78);
  context.fillStyle = "#765331";
  context.fillRect(704, 407, 62, 57);
  context.fillStyle = "#9c7445";
  context.fillRect(776, 415, 81, 49);
  context.fillStyle = "#c29a62";
  context.fillRect(716, 417, 38, 4);
  context.fillStyle = "#d1a96c";
  context.beginPath();
  context.arc(779, 443, 2, 0, Math.PI * 2);
  context.arc(852, 441, 2, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#bd965d";
  context.beginPath();
  context.arc(430, 199, 13, Math.PI, 0);
  context.lineTo(443, 219);
  context.lineTo(417, 219);
  context.closePath();
  context.fill();
  context.fillStyle = "#705136";
  context.fillRect(417, 216, 26, 13);
  context.fillStyle = "#d9bc84";
  context.beginPath();
  context.arc(430, 199, 3, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#684a2c";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(430, 211, 17, Math.PI, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "rgba(255, 239, 197, 0.6)";
  context.lineWidth = 1.5;
  for (let wisp = 0; wisp < 2; wisp += 1) {
    const sway = Math.sin(Date.now() / 350 + wisp) * 3;
    context.beginPath();
    context.moveTo(425 + wisp * 8, 192);
    context.bezierCurveTo(419 + sway, 184, 435 - sway, 180, 428 + wisp * 7, 173);
    context.stroke();
  }

  context.fillStyle = "#47301f";
  context.fillRect(140, 338, 58, 52);
  context.fillStyle = "#bd965f";
  context.beginPath();
  context.moveTo(136, 340);
  context.lineTo(169, 318);
  context.lineTo(202, 340);
  context.closePath();
  context.fill();
  context.fillStyle = "#d7b777";
  context.beginPath();
  context.ellipse(175, 356, 11, 15, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff0bd";
  context.beginPath();
  context.ellipse(175, 356, 5, 9, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#80552e";
  context.fillRect(162, 379, 26, 5);
  context.fillRect(169, 324, 12, 4);

  context.fillStyle = "#3f2d20";
  context.fillRect(790, 499, 49, 31);
  context.fillStyle = "#a27a4d";
  context.fillRect(787, 495, 55, 6);
  context.fillStyle = "#c9a477";
  context.beginPath();
  context.arc(819, 492, 9, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#c9a477";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(841, 508, 8, -Math.PI / 2, Math.PI / 2);
  context.stroke();
  context.fillStyle = "#ffe3a2";
  context.beginPath();
  context.ellipse(819, 493, 6, 3, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#57391f";
  context.beginPath();
  context.ellipse(318, 365, 18, 12, -0.2, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#c69a5c";
  context.lineWidth = 3;
  context.stroke();
  context.strokeStyle = "#e0bd7d";
  context.lineWidth = 1;
  context.beginPath();
  context.ellipse(318, 365, 12, 7, -0.2, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = "#855a30";
  context.fillRect(333, 362, 18, 5);
  context.fillStyle = "#d1a96c";
  context.beginPath();
  context.arc(318, 365, 3, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#3e2a1c";
  context.beginPath();
  context.moveTo(598, 338);
  context.lineTo(604, 355);
  context.lineTo(626, 355);
  context.lineTo(632, 338);
  context.closePath();
  context.fill();
  context.strokeStyle = "#b17f45";
  context.lineWidth = 3;
  context.beginPath();
  context.ellipse(615, 340, 18, 7, 0, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = "#875537";
  context.beginPath();
  context.arc(608, 338, 4, 0, Math.PI * 2);
  context.arc(616, 336, 5, 0, Math.PI * 2);
  context.arc(623, 339, 3, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#8b623b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(604, 354);
  context.lineTo(601, 361);
  context.moveTo(626, 354);
  context.lineTo(629, 361);
  context.stroke();

  context.strokeStyle = "#9e7242";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(550, 432, 6, Math.PI, Math.PI * 2);
  context.stroke();
  context.fillStyle = "#553820";
  context.beginPath();
  context.arc(550, 445, 12, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#d6aa67";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#d8bd8a";
  context.beginPath();
  context.arc(550, 445, 8, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#6b4c2c";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(550, 445);
  context.lineTo(550, 440);
  context.moveTo(550, 445);
  context.lineTo(554, 447);
  context.stroke();
}

function updateMovingClocks(deltaTime) {
  clockObstacles.forEach((clock) => {
    clock.phase += clock.speed * deltaTime;
    clock.x = clock.baseX + Math.sin(clock.phase) * clock.travel;
  });
}

function resolveClockCollisions() {
  if (player.jumpHeight > 30) {
    clockContacts.clear();
    return { collided: false, newCollisions: 0 };
  }

  const playerRadius = 14;
  const currentContacts = new Set();
  let newCollisions = 0;
  clockObstacles.forEach((clock) => {
    let differenceX = player.x - clock.x;
    let differenceY = player.y - clock.y;
    let distance = Math.hypot(differenceX, differenceY);
    const minimumDistance = playerRadius + clock.radius;

    if (distance >= minimumDistance) return;
    currentContacts.add(clock);
    if (!clockContacts.has(clock)) newCollisions += 1;
    if (distance === 0) {
      differenceX = 1;
      distance = 1;
    }

    const normalX = differenceX / distance;
    const normalY = differenceY / distance;
    const overlap = minimumDistance - distance;
    player.x = Math.max(28, Math.min(room.width - 28, player.x + normalX * overlap));
    player.y = Math.max(165, Math.min(room.height - 28, player.y + normalY * overlap));

    const velocityIntoClock = player.velocityX * normalX + player.velocityY * normalY;
    if (velocityIntoClock < 0) {
      player.velocityX -= velocityIntoClock * normalX;
      player.velocityY -= velocityIntoClock * normalY;
    }
  });
  clockContacts.clear();
  currentContacts.forEach((clock) => clockContacts.add(clock));
  return { collided: currentContacts.size > 0, newCollisions };
}

function drawMovingClocks() {
  clockObstacles.forEach((clock, index) => {
    context.save();
    context.translate(clock.x, clock.y);

    context.fillStyle = "rgba(24, 15, 9, 0.38)";
    context.beginPath();
    context.ellipse(0, 22, 23, 6, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#39261a";
    context.fillRect(-15, -23, 30, 43);
    context.strokeStyle = "#b68b53";
    context.lineWidth = 2;
    context.strokeRect(-15, -23, 30, 43);
    context.fillStyle = "#805a33";
    context.beginPath();
    context.moveTo(-15, -23);
    context.lineTo(0, -31);
    context.lineTo(15, -23);
    context.closePath();
    context.fill();

    context.fillStyle = "#e2cb98";
    context.beginPath();
    context.arc(0, -10, 10, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#5b3e26";
    context.lineWidth = 2;
    context.stroke();
    context.strokeStyle = "#513721";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, -10);
    context.lineTo(0, -16);
    context.moveTo(0, -10);
    context.lineTo(5, -8);
    context.stroke();

    context.fillStyle = "#251a13";
    context.fillRect(-7, 3, 14, 15);
    context.save();
    context.translate(0, 4);
    context.rotate(Math.sin(Date.now() / 340 + index) * 0.36);
    context.strokeStyle = "#d7b16e";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, 10);
    context.stroke();
    context.fillStyle = "#cb9654";
    context.beginPath();
    context.arc(0, 12, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.fillStyle = "#251a13";
    context.beginPath();
    context.arc(-10, 20, 4, 0, Math.PI * 2);
    context.arc(10, 20, 4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#d3a562";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(-10, 20, 2, 0, Math.PI * 2);
    context.arc(10, 20, 2, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  });
}

function drawSensorBeam() {
  const originY = player.y - player.jumpHeight;
  const endX = player.x + Math.cos(player.angle) * sensorRange;
  const endY = originY + Math.sin(player.angle) * sensorRange;
  context.fillStyle = "rgba(255, 197, 104, 0.11)";
  context.beginPath();
  context.moveTo(player.x, originY);
  context.arc(player.x, originY, sensorRange, player.angle - sensorHalfAngle, player.angle + sensorHalfAngle);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(255, 207, 135, 0.28)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(player.x, originY);
  context.lineTo(endX, endY);
  context.stroke();

  if (signal) {
    const glow = context.createRadialGradient(signal.x, signal.y, 3, signal.x, signal.y, 40);
    glow.addColorStop(0, "rgba(255, 218, 125, 0.9)");
    glow.addColorStop(1, "rgba(255, 130, 55, 0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(signal.x, signal.y, 40, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#ffca76";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(signal.x, signal.y, 15 + Math.sin(Date.now() / 180) * 2, 0, Math.PI * 2);
    context.stroke();
  }
}

function drawPlayer() {
  context.fillStyle = "rgba(0, 0, 0, 0.3)";
  context.beginPath();
  context.ellipse(player.x, player.y + 18, 19, 7, 0, 0, Math.PI * 2);
  context.fill();

  context.save();
  context.translate(player.x, player.y - player.jumpHeight);

  context.fillStyle = "#3b281c";
  context.beginPath();
  context.ellipse(-6, 14, 5.5, 3.5, -0.15, 0, Math.PI * 2);
  context.ellipse(6, 14, 5.5, 3.5, 0.15, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#d5a96c";
  context.lineWidth = 1.5;
  context.beginPath();
  context.ellipse(-6, 14, 5.5, 3.5, -0.15, 0, Math.PI * 2);
  context.ellipse(6, 14, 5.5, 3.5, 0.15, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = "#294e54";
  context.strokeStyle = "#172f35";
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, 6, 10.5, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#497a77";
  context.beginPath();
  context.moveTo(-2, -4);
  context.lineTo(2, -4);
  context.lineTo(5, 13);
  context.lineTo(-5, 13);
  context.closePath();
  context.fill();

  context.fillStyle = "#b87545";
  context.beginPath();
  context.ellipse(-10, 5, 4, 6, -0.45, 0, Math.PI * 2);
  context.ellipse(10, 5, 4, 6, 0.45, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#e4bd83";
  context.beginPath();
  context.arc(-12, 9, 3, 0, Math.PI * 2);
  context.arc(12, 9, 3, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e2b96f";
  context.beginPath();
  context.moveTo(-7, -4);
  context.lineTo(0, 1);
  context.lineTo(7, -4);
  context.lineTo(5, -7);
  context.lineTo(-5, -7);
  context.closePath();
  context.fill();

  context.fillStyle = "#efc995";
  context.strokeStyle = "#70472e";
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(0, -9, 9, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#c17d54";
  context.beginPath();
  context.arc(-8, -9, 2.5, 0, Math.PI * 2);
  context.arc(8, -9, 2.5, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#3b2920";
  context.beginPath();
  context.arc(-3.2, -9, 1.25, 0, Math.PI * 2);
  context.arc(3.2, -9, 1.25, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff1d2";
  context.beginPath();
  context.arc(-3.5, -9.5, 0.45, 0, Math.PI * 2);
  context.arc(2.9, -9.5, 0.45, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#d98a70";
  context.beginPath();
  context.arc(-5.5, -5, 1.5, 0, Math.PI * 2);
  context.arc(5.5, -5, 1.5, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#9c5744";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(-2, -3.5);
  context.quadraticCurveTo(0, -1.5, 2, -3.5);
  context.stroke();

  context.fillStyle = "#315d67";
  context.beginPath();
  context.moveTo(-9, -12);
  context.quadraticCurveTo(-10, -22, 0, -23);
  context.quadraticCurveTo(10, -22, 9, -12);
  context.lineTo(11, -10);
  context.quadraticCurveTo(0, -7, -11, -10);
  context.closePath();
  context.fill();
  context.strokeStyle = "#17353b";
  context.lineWidth = 1.5;
  context.stroke();
  context.strokeStyle = "#e2b96f";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-9, -12);
  context.quadraticCurveTo(0, -9, 9, -12);
  context.stroke();
  context.fillStyle = "#f3ca79";
  context.beginPath();
  context.arc(0, -17, 2.2, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#d8aa67";
  context.beginPath();
  context.arc(0, 5, 1.6, 0, Math.PI * 2);
  context.arc(0, 10, 1.6, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

function drawHeatSensor() {
  const sensorY = player.y - player.jumpHeight;
  const lensColor = signal ? "#ff8958" : "#ffe1a0";

  context.save();
  context.translate(player.x + 4, sensorY - 7);
  context.fillStyle = "#26383a";
  context.strokeStyle = "#d8ae68";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, 0, 6, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.rotate(player.angle);
  context.fillStyle = "#49301d";
  context.strokeStyle = "#f0c779";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-3, -4);
  context.lineTo(14, -4);
  context.quadraticCurveTo(17, -4, 17, 0);
  context.quadraticCurveTo(17, 4, 14, 4);
  context.lineTo(-3, 4);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#c18a48";
  context.fillRect(2, -2, 9, 4);
  context.fillStyle = lensColor;
  context.shadowColor = signal ? "rgba(255, 112, 67, 0.95)" : "rgba(255, 205, 119, 0.85)";
  context.shadowBlur = signal ? 17 : 10;
  context.beginPath();
  context.arc(19, 0, 4, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.restore();
}

function drawHeatSourceEffects() {
  const pulse = (Math.sin(Date.now() / 190) + 1) / 2;
  sources.forEach((source) => {
    const isSignal = source === signal;
    if (!isSignal && !source.found) return;

    const outerRadius = source.radius + (isSignal ? 9 + pulse * 7 : 6);
    const glow = context.createRadialGradient(source.x, source.y, source.radius * 0.4, source.x, source.y, outerRadius);
    glow.addColorStop(0, isSignal ? "rgba(255, 170, 80, 0.28)" : "rgba(255, 218, 137, 0.2)");
    glow.addColorStop(1, "rgba(255, 184, 89, 0)");
    context.save();
    context.globalAlpha = isSignal ? 0.65 + pulse * 0.25 : 0.65;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(source.x, source.y, outerRadius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = isSignal ? "#ffb46b" : "#ffdf9a";
    context.lineWidth = isSignal ? 2 : 1.5;
    context.setLineDash(isSignal ? [4, 3] : []);
    context.beginPath();
    context.arc(source.x, source.y, source.radius + 3, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  });
}

function drawBonusChallengeObjects() {
  if (!stages[currentStageIndex].bonus) return;

  context.save();
  context.translate(350, 478);
  context.rotate(Date.now() / 2600);
  context.fillStyle = "#b98a4e";
  context.strokeStyle = "#f0ca7d";
  context.lineWidth = 2;
  context.beginPath();
  for (let point = 0; point < 24; point += 1) {
    const angle = point * Math.PI / 12;
    const radius = point % 2 === 0 ? 18 : 14;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = "#49321f";
  context.beginPath();
  context.arc(0, 0, 6, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.save();
  context.translate(480, 450);
  context.strokeStyle = "#c8d2cf";
  context.lineWidth = 4;
  context.beginPath();
  context.arc(-8, 0, 9, 0, Math.PI * 2);
  context.moveTo(1, 0);
  context.lineTo(22, 0);
  context.lineTo(22, 7);
  context.moveTo(14, 0);
  context.lineTo(14, 6);
  context.stroke();
  context.fillStyle = "#372b22";
  context.beginPath();
  context.arc(-8, 0, 3, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.save();
  context.translate(710, 355);
  context.fillStyle = "#9e3f47";
  context.strokeStyle = "#f3a16f";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, -16);
  context.lineTo(13, -5);
  context.lineTo(8, 12);
  context.lineTo(-8, 12);
  context.lineTo(-13, -5);
  context.closePath();
  context.fill();
  context.stroke();
  context.strokeStyle = "#ffd19a";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, -16);
  context.lineTo(0, 11);
  context.moveTo(-13, -5);
  context.lineTo(13, -5);
  context.stroke();
  context.restore();
}

function draw() {
  context.clearRect(0, 0, room.width, room.height);
  drawRoom();
  drawClock();
  drawFurniture();
  drawBonusChallengeObjects();
  drawHeatSourceEffects();
  drawMovingClocks();
  drawSensorBeam();
  drawPlayer();
  drawHeatSensor();
}

function updateFoundDisplay() {
  const foundSources = sources.filter((source) => source.found);
  foundCount.textContent = String(foundSources.length);
  totalCount.textContent = String(sources.length);
  sourceList.innerHTML = sources.map((source) => (
    `<span class="source-slot${source.found ? " found" : ""}"${source.found ? ` title="${source.name}" aria-label="${source.name} found"` : ' aria-label="Not found"'}>${source.found ? "✦" : "?"}</span>`
  )).join("");

  if (foundSources.length === sources.length) {
    winMessage.hidden = false;
    sceneMessage.textContent = "You found every warm secret tucked away in the attic!";
  }
}

function beginStage(stageIndex) {
  currentStageIndex = stageIndex;
  const stage = stages[currentStageIndex];
  sources = stage.sourceIds.map((id) => ({ ...sourceCatalog[id], found: false }));
  levelLabel.textContent = stage.bonus
    ? "PHASE 20 · BONUS CHALLENGE"
    : `${stage.name} · Find the hidden heat`;
  scoreRate.textContent = stage.pointsPerObject
    ? `+${stage.pointsPerObject} per bonus object`
    : `+${pointsPerDiscovery} per discovery`;

  clockObstacles.forEach((clock) => {
    clock.speed = clock.baseSpeed * stage.clockSpeed;
    clock.travel = clock.baseTravel * stage.clockSpeed;
    clock.phase = clock.initialPhase;
    clock.x = clock.baseX + Math.sin(clock.phase) * clock.travel;
  });
  clockContacts.clear();
  collisionCount = 0;
  collisionWarningTimer = 0;
  obstacleWarning.hidden = true;
  obstacleWarning.textContent = "Clock collision! Jump or steer around the moving clocks.";

  player.x = 480;
  player.y = 515;
  player.velocityX = 0;
  player.velocityY = 0;
  player.jumpHeight = 0;
  player.jumpVelocity = 0;
  player.angle = -Math.PI / 2;
  pointer = { x: player.x, y: player.y - 100 };
  aimMode = "mouse";
  keys.clear();

  winMessage.hidden = true;
  startScreen.hidden = true;
  gameOverScreen.hidden = true;
  levelEndScreen.hidden = true;
  gameShell.inert = false;
  gameStarted = true;
  sceneMessage.textContent = stage.bonus
    ? "Phase 20: Find the bonus heat objects for extra points."
    : `${stage.name}: Sweep the room for hidden warmth.`;
  updateFoundDisplay();
  scanForWarmth();
  draw();
  playSound("start");
  canvas.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function finishLevel() {
  const stage = stages[currentStageIndex];
  const nextStage = stages[currentStageIndex + 1];
  const isFinalStage = currentStageIndex === stages.length - 1;
  gameStarted = false;
  keys.clear();
  collisionWarningTimer = 0;
  obstacleWarning.hidden = true;
  gameShell.inert = true;

  levelEndEyebrow.textContent = isFinalStage
    ? "FINAL VICTORY"
    : stage.bonus
      ? "BONUS CHALLENGE COMPLETE"
      : `${stage.name.toUpperCase()} COMPLETE`;
  levelEndTitle.textContent = isFinalStage
    ? "Bonus challenge complete!"
    : `${stage.name} Complete!`;
  levelEndMessage.textContent = isFinalStage
    ? "You found every secret, including the Phase 20 bonus objects. The clockmaker's attic is warm again!"
    : nextStage.bonus
      ? "Unlock Phase 20: find three special objects worth 250 points each!"
      : `${nextStage.name} brings faster clocks and new hidden objects.`;
  levelEndScore.textContent = String(score);
  levelEndMetricLabel.textContent = isFinalStage ? "BONUS OBJECTS FOUND" : "HEAT SOURCES FOUND";
  levelEndMetric.textContent = isFinalStage
    ? `${sources.length} / ${sources.length}`
    : `${sources.length} / ${sources.length}`;
  levelEndButton.textContent = isFinalStage
    ? "Play Again"
    : nextStage.bonus ? "Begin Phase 20" : `Continue to ${nextStage.name}`;
  levelEndFootnote.textContent = isFinalStage
    ? "Thank you for exploring the attic."
    : nextStage.bonus
      ? "Your score carries forward. This is the final challenge!"
      : "Your score carries forward. Watch out for the clocks!";

  playSound(isFinalStage ? "victory" : "levelComplete");
  gameOverScreen.hidden = true;
  levelEndScreen.hidden = false;
  draw();
  levelEndButton.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function collectSignal() {
  if (!signal || signal.found) {
    sceneMessage.textContent = "No warm object in the beam yet. Try turning your sensor.";
    return;
  }
  signal.found = true;
  const pointsAwarded = signal.points || pointsPerDiscovery;
  score += pointsAwarded;
  scoreDisplay.textContent = String(score);
  const foundName = signal.name;
  updateFoundDisplay();
  scanForWarmth();
  if (sources.every((source) => source.found)) {
    finishLevel();
  } else {
    playSound("discovery");
    sceneMessage.textContent = `You found the ${foundName} and earned ${pointsAwarded} points! Keep searching.`;
    draw();
  }
}

function finishGame() {
  gameStarted = false;
  keys.clear();
  obstacleWarning.hidden = true;
  finalScore.textContent = String(score);
  finalFound.textContent = String(sources.filter((source) => source.found).length);
  finalTotal.textContent = String(sources.length);
  gameOverCopy.textContent = `The moving clocks caught up with you after ${collisionLimit} collisions.`;
  gameShell.inert = true;
  gameOverScreen.hidden = false;
  levelEndScreen.hidden = true;
  draw();
  gameOverRestartButton.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function restartGame() {
  score = 0;
  scoreDisplay.textContent = String(score);
  beginStage(0);
}

function update(deltaTime) {
  let moveX = 0;
  let moveY = 0;
  if (keys.has("ArrowLeft") || keys.has("a")) moveX -= 1;
  if (keys.has("ArrowRight") || keys.has("d")) moveX += 1;
  if (keys.has("ArrowUp") || keys.has("w")) moveY -= 1;
  if (keys.has("ArrowDown") || keys.has("s")) moveY += 1;

  const inputLength = Math.hypot(moveX, moveY) || 1;
  const targetVelocityX = moveX / inputLength * player.speed;
  const targetVelocityY = moveY / inputLength * player.speed;
  const easing = 1 - Math.exp(-12 * deltaTime);
  player.velocityX += (targetVelocityX - player.velocityX) * easing;
  player.velocityY += (targetVelocityY - player.velocityY) * easing;

  if (moveX === 0 && Math.abs(player.velocityX) < 1) player.velocityX = 0;
  if (moveY === 0 && Math.abs(player.velocityY) < 1) player.velocityY = 0;

  player.x = Math.max(28, Math.min(room.width - 28, player.x + player.velocityX * deltaTime));
  player.y = Math.max(165, Math.min(room.height - 28, player.y + player.velocityY * deltaTime));

  if ((player.x === 28 && player.velocityX < 0) || (player.x === room.width - 28 && player.velocityX > 0)) {
    player.velocityX = 0;
  }
  if ((player.y === 165 && player.velocityY < 0) || (player.y === room.height - 28 && player.velocityY > 0)) {
    player.velocityY = 0;
  }

  if (player.jumpHeight > 0 || player.jumpVelocity > 0) {
    player.jumpHeight += player.jumpVelocity * deltaTime;
    player.jumpVelocity -= 980 * deltaTime;
    if (player.jumpHeight <= 0) {
      player.jumpHeight = 0;
      player.jumpVelocity = 0;
    }
  }

  updateMovingClocks(deltaTime);
  const collisionResult = resolveClockCollisions();
  if (collisionResult.newCollisions > 0) {
    collisionCount = Math.min(collisionLimit, collisionCount + collisionResult.newCollisions);
    obstacleWarning.textContent = `Clock collision ${collisionCount} of ${collisionLimit}! Jump or steer around the moving clocks.`;
    playSound(collisionCount >= collisionLimit ? "gameOver" : "collision");
  }
  if (collisionResult.collided) {
    collisionWarningTimer = 1.5;
    obstacleWarning.hidden = false;
  } else if (collisionWarningTimer > 0) {
    collisionWarningTimer = Math.max(0, collisionWarningTimer - deltaTime);
    if (collisionWarningTimer === 0) obstacleWarning.hidden = true;
  }
  if (collisionCount >= collisionLimit) {
    finishGame();
    return;
  }

  const sensorY = player.y - player.jumpHeight;
  if (aimMode === "keyboard") {
    const aimX = Number(keys.has("l")) - Number(keys.has("j"));
    const aimY = Number(keys.has("k")) - Number(keys.has("i"));
    if (aimX !== 0 || aimY !== 0) {
      const targetAngle = Math.atan2(aimY, aimX);
      player.angle = rotateToward(player.angle, targetAngle, sensorTurnSpeed * deltaTime);
    }
  } else {
    const targetAngle = Math.atan2(pointer.y - sensorY, pointer.x - player.x);
    player.angle = rotateToward(player.angle, targetAngle, sensorTurnSpeed * deltaTime);
  }
  scanForWarmth();
  draw();
}

function gameLoop(timestamp) {
  const deltaTime = Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;
  if (gameStarted) update(deltaTime);
  window.requestAnimationFrame(gameLoop);
}

canvas.addEventListener("pointermove", (event) => {
  if (!gameStarted) return;
  pointer = getCanvasPoint(event);
  aimMode = "mouse";
});

canvas.addEventListener("pointerdown", (event) => {
  if (!gameStarted) return;
  pointer = getCanvasPoint(event);
  aimMode = "mouse";
  player.angle = Math.atan2(pointer.y - (player.y - player.jumpHeight), pointer.x - player.x);
  scanForWarmth();
  collectSignal();
});

window.addEventListener("keydown", (event) => {
  if (!gameStarted) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(key)) {
    event.preventDefault();
  }
  if (key === " " && !event.repeat && player.jumpHeight === 0 && player.jumpVelocity === 0) {
    player.jumpVelocity = 390;
  }
  if (["i", "j", "k", "l"].includes(key)) {
    aimMode = "keyboard";
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
});

window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(canvas.parentElement);
}

playButton.addEventListener("click", () => {
  initializeAudio();
  beginStage(0);
});
levelEndButton.addEventListener("click", () => {
  if (currentStageIndex === stages.length - 1) {
    restartGame();
  } else {
    beginStage(currentStageIndex + 1);
  }
});

document.getElementById("restartButton").addEventListener("click", restartGame);
gameOverRestartButton.addEventListener("click", restartGame);
soundToggleButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggleButton.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
  soundToggleButton.setAttribute("aria-pressed", String(soundEnabled));
  if (!soundEnabled) {
    if (masterGain) masterGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.02);
    return;
  }
  initializeAudio();
  if (masterGain) masterGain.gain.setTargetAtTime(0.3, audioContext.currentTime, 0.02);
  playSound("click");
});

resizeCanvas();
updateFoundDisplay();
window.requestAnimationFrame(gameLoop);
