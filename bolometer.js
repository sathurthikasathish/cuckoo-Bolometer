// Vintage brass radiant heat sensor (bolometer) with smooth rotation controls,
// infrared/amber detection cone, thermal source lock highlights, and analog heat gauge.

function createBolometer({
  id = "S1",
  x = 405,
  y = 434,
  minAngle = -Math.PI + 0.16, // ~ -171 deg (left-up)
  maxAngle = -0.16,           // ~ -9 deg (right-up)
  startAngle = -Math.PI / 2 - 0.12,
  range = 445,
  halfCone = 0.2,             // ~11.5 deg half-angle beam cone
  ccwKeys = ["q"],
  cwKeys = ["e"],
} = {}) {
  return {
    id,
    x,
    y,
    angle: startAngle,
    angularVelocity: 0,
    maxRotSpeed: 2.0,     // rad/s
    rotAccel: 10.5,       // rad/s^2
    rotDecel: 9.0,        // rad/s^2
    minAngle,
    maxAngle,
    baseRange: range,
    range,
    baseHalfCone: halfCone,
    halfCone,
    ccwKeys,
    cwKeys,
    targetAngle: null,    // set when dragging with mouse
    reading: 0,           // smoothed 0..1 radiant heat intensity
    peakReading: 0,
    activeSource: null,   // strongest detected heat source name
    detectedSources: [],  // list of { source, strength } for halo rendering
  };
}

function normalizeAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function updateBolometer(bolo, keys, dt, heatSources, thermal = null) {
  // Challenging thermal expansion/contraction:
  // Peak heat widens & adds slight mirage wobble; deep cool contracts range & narrows cone
  const tn = thermal ? thermal.normalized : 0;
  bolo.range = bolo.baseRange + tn * 55;
  bolo.halfCone = bolo.baseHalfCone + tn * 0.055;
  if (tn > 0.72) {
    bolo.angle += Math.sin(performance.now() * 0.018) * 0.0025;
  }

  // 1. Rotation input using this sensor's assigned keys
  let rotInput = 0;
  if (bolo.ccwKeys.some((k) => keys.has(k))) rotInput -= 1;
  if (bolo.cwKeys.some((k) => keys.has(k))) rotInput += 1;

  if (rotInput !== 0) {
    bolo.targetAngle = null; // keyboard takes priority over previous drag target
    const targetVel = rotInput * bolo.maxRotSpeed;
    const step = bolo.rotAccel * dt;
    if (Math.abs(targetVel - bolo.angularVelocity) <= step) {
      bolo.angularVelocity = targetVel;
    } else {
      bolo.angularVelocity += Math.sign(targetVel - bolo.angularVelocity) * step;
    }
    bolo.angle += bolo.angularVelocity * dt;
  } else if (bolo.targetAngle !== null) {
    const diff = bolo.targetAngle - bolo.angle;
    const followSpeed = Math.min(1, dt * 14);
    bolo.angle += diff * followSpeed;
    bolo.angularVelocity = diff * 6;
    if (Math.abs(diff) < 0.002) {
      bolo.angle = bolo.targetAngle;
      bolo.angularVelocity = 0;
      bolo.targetAngle = null;
    }
  } else {
    // Smooth mechanical damping when keys are released
    const damp = bolo.rotDecel * dt;
    if (Math.abs(bolo.angularVelocity) <= damp) {
      bolo.angularVelocity = 0;
    } else {
      bolo.angularVelocity -= Math.sign(bolo.angularVelocity) * damp;
    }
    bolo.angle += bolo.angularVelocity * dt;
  }

  // Clamp angle inside attic sweep arc
  if (bolo.angle < bolo.minAngle) {
    bolo.angle = bolo.minAngle;
    if (bolo.angularVelocity < 0) bolo.angularVelocity = 0;
  } else if (bolo.angle > bolo.maxAngle) {
    bolo.angle = bolo.maxAngle;
    if (bolo.angularVelocity > 0) bolo.angularVelocity = 0;
  }

  // 2. Compute live radiant heat flux across all heat sources in the attic
  let totalHeat = 0;
  let bestStrength = 0;
  let bestName = null;
  bolo.detectedSources.length = 0;

  for (const src of heatSources) {
    const dx = src.x - bolo.x;
    const dy = src.y - bolo.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1 || dist > bolo.range + src.radius) continue;

    const srcAngle = Math.atan2(dy, dx);
    const angleDiff = Math.abs(normalizeAngleDiff(srcAngle, bolo.angle));

    // Widen angular acceptance slightly for larger glowing sources
    const effectiveHalfCone = bolo.halfCone + Math.atan2(src.radius * 0.55, dist);
    if (angleDiff > effectiveHalfCone) continue;

    const align = Math.cos((angleDiff / effectiveHalfCone) * (Math.PI / 2));
    const atten = 1 / (1 + Math.pow(dist / 260, 2) * 0.8);
    const contribution = src.intensity * align * align * atten;

    if (contribution > 0.025) {
      totalHeat += contribution;
      bolo.detectedSources.push({ source: src, strength: Math.min(1, contribution * 1.4) });
      if (contribution > bestStrength) {
        bestStrength = contribution;
        bestName = src.name;
      }
    }
  }

  const targetReading = Math.min(1, totalHeat);
  // Smooth analog galvanometer needle physics
  bolo.reading += (targetReading - bolo.reading) * Math.min(1, dt * 8.5);
  bolo.activeSource = bestStrength > 0.08 ? bestName : null;

  // Slowly decaying peak marker on the dial
  if (bolo.reading > bolo.peakReading) {
    bolo.peakReading = bolo.reading;
  } else {
    bolo.peakReading = Math.max(bolo.reading, bolo.peakReading - dt * 0.14);
  }
}

function aimBolometerAt(bolo, targetX, targetY) {
  const dx = targetX - bolo.x;
  const dy = targetY - bolo.y;
  if (Math.hypot(dx, dy) < 12) return;
  let a = Math.atan2(dy, dx);
  // Snap upward if cursor dips below the horizontal workbench line
  if (a > 0) {
    a = dx < 0 ? bolo.minAngle : bolo.maxAngle;
  }
  bolo.targetAngle = Math.max(bolo.minAngle, Math.min(bolo.maxAngle, a));
}

function drawBolometer(ctx, bolo, timeSec) {
  const { x, y, angle, range, halfCone, reading, detectedSources } = bolo;

  // 1. Translucent radiant sensor cone sweeping across the attic
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const coneGrad = ctx.createRadialGradient(x, y, 18, x, y, range);
  // Shift tint warmer from cool amber-gold -> glowing orange-crimson as heat increases
  const r = Math.round(255);
  const g = Math.round(216 - reading * 96);
  const b = Math.round(135 - reading * 90);
  const baseAlpha = 0.11 + reading * 0.18;

  coneGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${baseAlpha * 1.45})`);
  coneGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${baseAlpha * 0.65})`);
  coneGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, range, angle - halfCone, angle + halfCone);
  ctx.closePath();
  ctx.fill();

  // Subtle dashed outer edges & center crosshair line
  ctx.strokeStyle = `rgba(${r}, ${g + 16}, ${b + 30}, ${0.22 + reading * 0.35})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle - halfCone) * (range * 0.85), y + Math.sin(angle - halfCone) * (range * 0.85));
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle + halfCone) * (range * 0.85), y + Math.sin(angle + halfCone) * (range * 0.85));
  ctx.stroke();

  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * 28, y + Math.sin(angle) * 28);
  ctx.lineTo(x + Math.cos(angle) * (range * 0.9), y + Math.sin(angle) * (range * 0.9));
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated thermal halo rings around detected heat sources inside the beam
  for (const item of detectedSources) {
    const { source, strength } = item;
    const pulse = 1 + Math.sin(timeSec * 6.5) * 0.1;
    const haloR = (source.radius + 10) * pulse;
    ctx.strokeStyle = `rgba(255, ${Math.round(190 - strength * 80)}, 85, ${0.35 + strength * 0.5})`;
    ctx.lineWidth = 1.6 + strength * 1.4;
    ctx.beginPath();
    ctx.arc(source.x, source.y, haloR, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle secondary reticle ticks around locked target
    const tR = haloR + 6;
    ctx.beginPath();
    ctx.moveTo(source.x - tR, source.y);
    ctx.lineTo(source.x - haloR - 1, source.y);
    ctx.moveTo(source.x + tR, source.y);
    ctx.lineTo(source.x + haloR + 1, source.y);
    ctx.moveTo(source.x, source.y - tR);
    ctx.lineTo(source.x, source.y - haloR - 1);
    ctx.moveTo(source.x, source.y + tR);
    ctx.lineTo(source.x, source.y + haloR + 1);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Stationary carved walnut & brass swivel pedestal on the workbench
  ctx.save();
  ctx.translate(x, y);

  // Pedestal base shadow
  ctx.fillStyle = "rgba(6, 3, 1, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass flared tripod plinth
  const baseGrad = ctx.createLinearGradient(-22, 10, 22, 22);
  baseGrad.addColorStop(0, "#5e4116");
  baseGrad.addColorStop(0.45, "#d4a852");
  baseGrad.addColorStop(1, "#4a3210");
  ctx.fillStyle = baseGrad;
  ctx.strokeStyle = "#241508";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-22, 22);
  ctx.lineTo(-10, 10);
  ctx.lineTo(10, 10);
  ctx.lineTo(22, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vertical support column
  ctx.fillStyle = "#8c6428";
  ctx.fillRect(-5, 0, 10, 12);
  ctx.strokeRect(-5, 0, 10, 12);

  // Small brass degree arc collar behind the gimbal
  ctx.strokeStyle = "rgba(224, 184, 104, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 24, bolo.minAngle, bolo.maxAngle);
  ctx.stroke();

  // 3. Rotating parabolic brass bolometer dish & sensor horn
  ctx.save();
  ctx.rotate(angle);

  // Rear counterweight knob
  ctx.fillStyle = "#3b2410";
  ctx.strokeStyle = "#9c7432";
  ctx.lineWidth = 1.2;
  ctx.fillRect(-16, -4, 10, 8);
  ctx.strokeRect(-16, -4, 10, 8);

  // Parabolic dish body
  const dishGrad = ctx.createLinearGradient(-2, -20, 12, 20);
  dishGrad.addColorStop(0, "#f5d78c");
  dishGrad.addColorStop(0.4, "#c9963e");
  dishGrad.addColorStop(1, "#5c3f14");
  ctx.fillStyle = dishGrad;
  ctx.strokeStyle = "#261608";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(10, -16, 15, -20);
  ctx.quadraticCurveTo(22, 0, 15, 20);
  ctx.quadraticCurveTo(10, 16, 0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark concave dish interior
  ctx.fillStyle = "#2b1c12";
  ctx.beginPath();
  ctx.ellipse(14.5, 0, 5.2, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8c474";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing thermal filament tip projecting forward from the dish focus
  const tipGlowR = 3.2 + reading * 2.4;
  ctx.strokeStyle = "#b88a3d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(25, 0);
  ctx.stroke();

  if (reading > 0.04) {
    ctx.fillStyle = `rgba(255, ${Math.round(180 - reading * 90)}, 60, ${0.4 + reading * 0.5})`;
    ctx.beginPath();
    ctx.arc(26, 0, tipGlowR + 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = reading > 0.15 ? "#ffe39c" : "#8f7154";
  ctx.beginPath();
  ctx.arc(26, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Gimbal pivot cap
  ctx.fillStyle = "#e6c072";
  ctx.strokeStyle = "#2b1a09";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sensor ID stamp on plinth
  ctx.fillStyle = "#f2d89b";
  ctx.font = "bold 7px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(bolo.id, 0, 19);

  ctx.restore();
}

function drawBolometerGauge(ctx, cx, cy, r, bolo) {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath();
  ctx.arc(2, 3, r + 5, 0, Math.PI * 2);
  ctx.fill();

  // Outer brass bezel
  const bezelGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r + 5);
  bezelGrad.addColorStop(0, "#f2d38a");
  bezelGrad.addColorStop(0.55, "#b38333");
  bezelGrad.addColorStop(1, "#4f340e");
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();

  // Aged parchment dial face
  const faceGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 4, 0, 0, r);
  faceGrad.addColorStop(0, "#f7ebd1");
  faceGrad.addColorStop(1, "#c7ab7c");
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Heat zone arc (cool amber -> orange -> crimson)
  const startA = Math.PI * 0.78;
  const endA = Math.PI * 2.22;
  const sweep = endA - startA;

  const zones = [
    [0, 0.4, "#8a6d3b"],
    [0.4, 0.72, "#d97a26"],
    [0.72, 1, "#b83222"],
  ];
  for (const [z0, z1, col] of zones) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, startA + sweep * z0, startA + sweep * z1);
    ctx.stroke();
  }

  // Scale tick marks
  ctx.strokeStyle = "#2b1a0e";
  for (let i = 0; i <= 10; i++) {
    const a = startA + sweep * (i / 10);
    const inner = i % 5 === 0 ? r - 12 : r - 9.5;
    ctx.lineWidth = i % 5 === 0 ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * (r - 3.5), Math.sin(a) * (r - 3.5));
    ctx.stroke();
  }

  // Peak hold marker dot
  const peakA = startA + sweep * bolo.peakReading;
  ctx.fillStyle = "#b83222";
  ctx.beginPath();
  ctx.arc(Math.cos(peakA) * (r - 6), Math.sin(peakA) * (r - 6), 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Embossed label & percentage
  ctx.fillStyle = "#3a2210";
  ctx.font = "bold 6.5px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("BOLOMETER", 0, -9);

  const pct = Math.round(bolo.reading * 100);
  ctx.font = "bold 10px Georgia, serif";
  ctx.fillStyle = pct > 65 ? "#9c2818" : "#2e1a0c";
  ctx.fillText(`${pct}%`, 0, 15);

  if (bolo.activeSource) {
    ctx.font = "bold 6px Georgia, serif";
    ctx.fillStyle = "#7a3b1a";
    ctx.fillText(bolo.activeSource, 0, 23);
  }

  // Live sweeping needle
  const needleA = startA + sweep * bolo.reading;
  ctx.save();
  ctx.rotate(needleA);
  ctx.fillStyle = "#8c2618";
  ctx.beginPath();
  ctx.moveTo(-6, -1.6);
  ctx.lineTo(r - 7, 0);
  ctx.lineTo(-6, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Center brass pivot cap
  ctx.fillStyle = "#4f340e";
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8c474";
  ctx.beginPath();
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
