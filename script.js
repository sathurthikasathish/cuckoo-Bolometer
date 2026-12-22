const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");
const temperatureDisplay = document.getElementById("temperature");
const meterFill = document.getElementById("meterFill");
const signalText = document.getElementById("signalText");
const foundCount = document.getElementById("foundCount");
const sourceList = document.getElementById("sourceList");
const sceneMessage = document.getElementById("sceneMessage");
const winMessage = document.getElementById("winMessage");

const room = { width: canvas.width, height: canvas.height };
const player = { x: 480, y: 515, speed: 210, angle: -Math.PI / 2 };
const keys = new Set();
const sensorRange = 265;
const sensorHalfAngle = Math.PI / 5;

const sources = [
  { x: 175, y: 365, radius: 25, name: "Old lantern", found: false },
  { x: 760, y: 182, radius: 22, name: "Cuckoo clock", found: false },
  { x: 430, y: 205, radius: 24, name: "Tea kettle", found: false },
  { x: 825, y: 475, radius: 21, name: "Warm mug", found: false }
];

let pointer = { x: player.x, y: player.y - 100 };
let signal = null;
let lastFrame = 0;

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.width * (room.height / room.width) * pixelRatio);
  context.setTransform(canvas.width / room.width, 0, 0, canvas.height / room.height, 0, 0);
  draw();
}

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * room.width / bounds.width,
    y: (event.clientY - bounds.top) * room.height / bounds.width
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

function scanForWarmth() {
  signal = null;
  let strongestReading = 18;

  sources.forEach((source) => {
    if (source.found) return;
    const distance = distanceBetween(player, source);
    const direction = Math.atan2(source.y - player.y, source.x - player.x);
    const insideBeam = angleDifference(direction, player.angle) < sensorHalfAngle;

    if (insideBeam && distance < sensorRange) {
      const strength = 1 - distance / sensorRange;
      const reading = 18 + strength * 30;
      if (!signal || reading > strongestReading) {
        signal = source;
        strongestReading = reading;
      }
    }
  });

  const reading = signal ? strongestReading : 18;
  temperatureDisplay.textContent = `${reading.toFixed(1)}°C`;
  meterFill.style.width = `${Math.max(5, (reading - 18) / 30 * 100)}%`;
  signalText.textContent = signal ? "WARM SIGNAL · CLICK TO CHECK" : "COLD · NO SIGNAL";
  signalText.classList.toggle("warm", Boolean(signal));
  sceneMessage.textContent = signal
    ? `A warm signal is coming from the ${signal.name.toLowerCase()}.`
    : "The attic is quiet. Sweep the room for warmth.";
}

function drawRoom() {
  const wall = context.createLinearGradient(0, 0, 0, 360);
  wall.addColorStop(0, "#49382a");
  wall.addColorStop(1, "#6a5038");
  context.fillStyle = wall;
  context.fillRect(0, 0, 960, 600);

  context.fillStyle = "#39291f";
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(480, 0);
  context.lineTo(480, 135);
  context.lineTo(0, 335);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(480, 0);
  context.lineTo(960, 0);
  context.lineTo(960, 335);
  context.lineTo(480, 135);
  context.closePath();
  context.fill();

  context.strokeStyle = "#806345";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(0, 335);
  context.lineTo(480, 135);
  context.lineTo(960, 335);
  context.stroke();
  context.strokeStyle = "#513a29";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(480, 0);
  context.lineTo(480, 135);
  context.moveTo(238, 100);
  context.lineTo(480, 0);
  context.lineTo(720, 100);
  context.stroke();

  const floor = context.createLinearGradient(0, 330, 0, 600);
  floor.addColorStop(0, "#75583c");
  floor.addColorStop(1, "#4d3828");
  context.fillStyle = floor;
  context.beginPath();
  context.moveTo(0, 335);
  context.lineTo(480, 135);
  context.lineTo(960, 335);
  context.lineTo(960, 600);
  context.lineTo(0, 600);
  context.closePath();
  context.fill();

  context.strokeStyle = "#997653";
  context.globalAlpha = 0.3;
  context.lineWidth = 2;
  [390, 455, 525, 605].forEach((y) => {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(960, y);
    context.stroke();
  });
  [145, 300, 480, 660, 815].forEach((x) => {
    context.beginPath();
    context.moveTo(480, 135);
    context.lineTo(x, 600);
    context.stroke();
  });
  context.globalAlpha = 1;
}

function drawClock() {
  context.fillStyle = "#30231a";
  context.fillRect(704, 118, 112, 171);
  context.fillStyle = "#8b623b";
  context.fillRect(713, 128, 94, 150);
  context.fillStyle = "#3e2d21";
  context.beginPath();
  context.arc(760, 182, 33, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d9c393";
  context.beginPath();
  context.arc(760, 182, 27, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#55402b";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(760, 182);
  context.lineTo(760, 164);
  context.moveTo(760, 182);
  context.lineTo(774, 188);
  context.stroke();
  context.fillStyle = "#4a3524";
  context.beginPath();
  context.moveTo(745, 220);
  context.lineTo(775, 220);
  context.lineTo(769, 249);
  context.lineTo(751, 249);
  context.closePath();
  context.fill();
}

function drawFurniture() {
  // Shelves and their little boxes give the attic its clockmaker's-workshop feel.
  context.fillStyle = "#3a281c";
  context.fillRect(66, 234, 172, 91);
  context.fillStyle = "#88613c";
  context.fillRect(59, 229, 187, 9);
  context.fillRect(59, 280, 187, 8);
  context.fillStyle = "#513a27";
  context.fillRect(79, 245, 35, 33);
  context.fillRect(121, 247, 47, 31);
  context.fillRect(177, 244, 46, 34);
  context.fillStyle = "#a17a4b";
  context.fillRect(84, 250, 25, 4);
  context.fillRect(126, 252, 36, 4);
  context.fillRect(182, 249, 35, 4);

  context.fillStyle = "#493323";
  context.fillRect(55, 410, 179, 71);
  context.fillStyle = "#8a6038";
  context.fillRect(45, 402, 201, 12);
  context.fillRect(61, 481, 9, 64);
  context.fillRect(217, 481, 9, 64);
  context.fillStyle = "#bd915c";
  context.fillRect(76, 424, 35, 46);
  context.fillRect(116, 432, 40, 37);
  context.fillStyle = "#60452e";
  context.fillRect(161, 423, 55, 47);

  context.fillStyle = "#4a3323";
  context.fillRect(683, 389, 193, 91);
  context.fillStyle = "#a47749";
  context.fillRect(674, 381, 211, 13);
  context.fillRect(694, 478, 10, 78);
  context.fillRect(856, 478, 10, 78);
  context.fillStyle = "#765331";
  context.fillRect(704, 407, 62, 57);
  context.fillStyle = "#9c7445";
  context.fillRect(776, 415, 81, 49);
  context.fillStyle = "#c29a62";
  context.fillRect(716, 417, 38, 4);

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

  context.fillStyle = "#55402c";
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

  context.fillStyle = "#3f2d20";
  context.fillRect(790, 499, 49, 31);
  context.fillStyle = "#a27a4d";
  context.fillRect(787, 495, 55, 6);
  context.fillStyle = "#c9a477";
  context.beginPath();
  context.arc(819, 492, 9, 0, Math.PI * 2);
  context.fill();
}

function drawSensorBeam() {
  const endX = player.x + Math.cos(player.angle) * sensorRange;
  const endY = player.y + Math.sin(player.angle) * sensorRange;
  context.fillStyle = "rgba(255, 197, 104, 0.11)";
  context.beginPath();
  context.moveTo(player.x, player.y);
  context.arc(player.x, player.y, sensorRange, player.angle - sensorHalfAngle, player.angle + sensorHalfAngle);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(255, 207, 135, 0.28)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(player.x, player.y);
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
  context.save();
  context.translate(player.x, player.y);
  context.rotate(player.angle);
  context.fillStyle = "#29221b";
  context.beginPath();
  context.arc(0, 0, 14, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#dfbd82";
  context.beginPath();
  context.arc(0, -2, 9, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#6b5336";
  context.fillRect(5, -4, 17, 8);
  context.fillStyle = "#ffd991";
  context.beginPath();
  context.arc(22, 0, 4, 0, Math.PI * 2);
  context.fill();
  context.restore();
  context.fillStyle = "rgba(0, 0, 0, 0.22)";
  context.beginPath();
  context.ellipse(player.x, player.y + 17, 19, 7, 0, 0, Math.PI * 2);
  context.fill();
}

function draw() {
  context.clearRect(0, 0, room.width, room.height);
  drawRoom();
  drawClock();
  drawFurniture();
  drawSensorBeam();
  drawPlayer();
}

function updateFoundDisplay() {
  const foundSources = sources.filter((source) => source.found);
  foundCount.textContent = String(foundSources.length);
  sourceList.innerHTML = sources.map((source) => (
    `<span class="source-slot${source.found ? " found" : ""}"${source.found ? ` title="${source.name}" aria-label="${source.name} found"` : ' aria-label="Not found"'}>${source.found ? "✦" : "?"}</span>`
  )).join("");

  if (foundSources.length === sources.length) {
    winMessage.hidden = false;
    sceneMessage.textContent = "You found every warm secret tucked away in the attic!";
  }
}

function collectSignal() {
  if (!signal) {
    sceneMessage.textContent = "No warm object in the beam yet. Try turning your sensor.";
    return;
  }
  signal.found = true;
  const foundName = signal.name;
  updateFoundDisplay();
  scanForWarmth();
  if (foundCount.textContent !== String(sources.length)) {
    sceneMessage.textContent = `You found the ${foundName}! Keep searching the attic.`;
  }
  draw();
}

function update(deltaTime) {
  let moveX = 0;
  let moveY = 0;
  if (keys.has("ArrowLeft") || keys.has("a")) moveX -= 1;
  if (keys.has("ArrowRight") || keys.has("d")) moveX += 1;
  if (keys.has("ArrowUp") || keys.has("w")) moveY -= 1;
  if (keys.has("ArrowDown") || keys.has("s")) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    const length = Math.hypot(moveX, moveY);
    player.x = Math.max(28, Math.min(room.width - 28, player.x + moveX / length * player.speed * deltaTime));
    player.y = Math.max(165, Math.min(room.height - 28, player.y + moveY / length * player.speed * deltaTime));
  }

  player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
  scanForWarmth();
  draw();
}

function gameLoop(timestamp) {
  const deltaTime = Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;
  update(deltaTime);
  window.requestAnimationFrame(gameLoop);
}

canvas.addEventListener("pointermove", (event) => {
  pointer = getCanvasPoint(event);
});

canvas.addEventListener("pointerdown", (event) => {
  pointer = getCanvasPoint(event);
  player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
  scanForWarmth();
  collectSignal();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
});

window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resizeCanvas);

document.getElementById("restartButton").addEventListener("click", () => {
  sources.forEach((source) => { source.found = false; });
  player.x = 480;
  player.y = 515;
  pointer = { x: player.x, y: player.y - 100 };
  winMessage.hidden = true;
  updateFoundDisplay();
  scanForWarmth();
  draw();
});

resizeCanvas();
updateFoundDisplay();
window.requestAnimationFrame(gameLoop);
