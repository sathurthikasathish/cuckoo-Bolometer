// Prominent centerpiece vintage brass pendulum with continuous harmonic motion,
// cast depth shadow, faint motion shimmer, engraved swing arc, and pivot bracket.

function createMainPendulum({
  pivotX = 405,
  pivotY = 16,
  length = 198,
  bobRadius = 24,
  maxAngle = 0.46, // radians (~26.4 deg)
  period = 2.2,    // seconds per full back-and-forth swing
} = {}) {
  const omega = (Math.PI * 2) / period;
  const p = {
    pivotX,
    pivotY,
    baseLength: length,
    length,
    baseBobRadius: bobRadius,
    bobRadius,
    maxAngle,
    baseOmega: omega,
    omega,
    phase: 0,
    angle: 0,
    angularVelocity: maxAngle * omega,
    bobX: pivotX,
    bobY: pivotY + length,
    thermalNorm: 0,
    trail: [],
  };
  return p;
}

function updateMainPendulum(pendulum, dt, thermal = null) {
  // Real horology effect: brass rod expands (lengthens & slows) when warm,
  // and contracts (shortens & speeds up) when cool.
  const n = thermal ? thermal.normalized : 0;
  pendulum.thermalNorm = n;
  pendulum.length = pendulum.baseLength + n * 17;
  pendulum.bobRadius = pendulum.baseBobRadius + n * 3.2;
  pendulum.omega = pendulum.baseOmega / Math.sqrt(pendulum.length / pendulum.baseLength);

  // Continuous smooth harmonic oscillation (never stops or drifts)
  pendulum.phase += pendulum.omega * dt;
  pendulum.angle = pendulum.maxAngle * Math.sin(pendulum.phase);
  pendulum.angularVelocity =
    pendulum.maxAngle * pendulum.omega * Math.cos(pendulum.phase);

  // World-space bob center (useful for gameplay/collision later)
  pendulum.bobX = pendulum.pivotX + Math.sin(pendulum.angle) * pendulum.length;
  pendulum.bobY = pendulum.pivotY + Math.cos(pendulum.angle) * pendulum.length;

  // Record a short motion trail for subtle swinging sheen
  pendulum.trail.push({ x: pendulum.bobX, y: pendulum.bobY, angle: pendulum.angle });
  if (pendulum.trail.length > 8) {
    pendulum.trail.shift();
  }
}

function drawMainPendulum(ctx, pendulum) {
  const { pivotX, pivotY, length, bobRadius, maxAngle, angle, trail } = pendulum;

  // 1. Subtle engraved dotted arc showing the pendulum's full swing path
  ctx.save();
  ctx.strokeStyle = "rgba(232, 194, 118, 0.22)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(
    pivotX,
    pivotY,
    length,
    Math.PI / 2 - maxAngle,
    Math.PI / 2 + maxAngle
  );
  ctx.stroke();
  ctx.setLineDash([]);

  // Small brass tick marks at the swing extremes and bottom dead center
  for (const a of [-maxAngle, 0, maxAngle]) {
    const r1 = length - bobRadius - 10;
    const r2 = length - bobRadius - 3;
    const drawAngle = Math.PI / 2 - a;
    ctx.strokeStyle = "rgba(232, 194, 118, 0.4)";
    ctx.lineWidth = a === 0 ? 2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(pivotX + Math.cos(drawAngle) * r1, pivotY + Math.sin(drawAngle) * r1);
    ctx.lineTo(pivotX + Math.cos(drawAngle) * r2, pivotY + Math.sin(drawAngle) * r2);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Soft cast shadow offset onto the attic wall behind the pendulum
  ctx.save();
  ctx.translate(pivotX + 7, pivotY + 8);
  ctx.rotate(-angle);
  ctx.strokeStyle = "rgba(8, 4, 2, 0.32)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();
  ctx.fillStyle = "rgba(8, 4, 2, 0.34)";
  ctx.beginPath();
  ctx.arc(0, length, bobRadius + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Faint motion-blur afterimages along the bob's recent path
  const speedFrac = Math.abs(Math.cos(pendulum.phase));
  for (let i = 0; i < trail.length - 1; i++) {
    const pt = trail[i];
    const t = (i + 1) / trail.length;
    ctx.save();
    ctx.fillStyle = `rgba(240, 200, 110, ${t * 0.14 * speedFrac})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, bobRadius * (0.78 + t * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Moving brass rod assembly + heavy ornate disc bob
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(-angle);

  // Twin parallel vintage brass rods
  const rodGrad = ctx.createLinearGradient(-5, 0, 5, 0);
  rodGrad.addColorStop(0, "#6e4d1c");
  rodGrad.addColorStop(0.45, "#e6be6a");
  rodGrad.addColorStop(1, "#5c3f14");
  ctx.fillStyle = rodGrad;
  ctx.fillRect(-4, 0, 2.6, length - bobRadius + 4);
  ctx.fillRect(1.4, 0, 2.6, length - bobRadius + 4);

  // Central dark iron stabilizer rib
  ctx.fillStyle = "#2b1d12";
  ctx.fillRect(-1.4, 18, 2.8, length - bobRadius - 18);

  // Decorative brass collar bands along the rod
  for (const cy of [42, length * 0.48, length - bobRadius - 12]) {
    ctx.fillStyle = "#c99a42";
    ctx.strokeStyle = "#3b240d";
    ctx.lineWidth = 1;
    ctx.fillRect(-6, cy - 3, 12, 6);
    ctx.strokeRect(-6, cy - 3, 12, 6);
  }

  // Rating nut finial protruding slightly below the bob
  ctx.fillStyle = "#c4953d";
  ctx.beginPath();
  ctx.moveTo(-4, length + bobRadius - 2);
  ctx.lineTo(4, length + bobRadius - 2);
  ctx.lineTo(0, length + bobRadius + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3b240d";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Ornate beveled brass pendulum bob
  const bobGrad = ctx.createRadialGradient(
    -bobRadius * 0.32,
    length - bobRadius * 0.32,
    bobRadius * 0.12,
    0,
    length,
    bobRadius
  );
  bobGrad.addColorStop(0, "#fff0bd");
  bobGrad.addColorStop(0.28, "#e6be6a");
  bobGrad.addColorStop(0.72, "#a87929");
  bobGrad.addColorStop(1, "#4f340e");
  ctx.fillStyle = bobGrad;
  ctx.beginPath();
  ctx.arc(0, length, bobRadius, 0, Math.PI * 2);
  ctx.fill();

  // Outer dark rim stroke
  ctx.strokeStyle = "#2b1a09";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Engraved concentric brass rings
  ctx.strokeStyle = "rgba(62, 39, 12, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, length, bobRadius * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 238, 184, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, length, bobRadius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Central decorative amber-crimson medallion
  const jewelGrad = ctx.createRadialGradient(-2, length - 2, 1, 0, length, 6.5);
  jewelGrad.addColorStop(0, "#ffcf8c");
  jewelGrad.addColorStop(0.55, "#b34427");
  jewelGrad.addColorStop(1, "#4f170c");
  ctx.fillStyle = jewelGrad;
  ctx.beginPath();
  ctx.arc(0, length, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e0b868";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();

  // 5. Fixed pivot mount & rocking escapement gear on the top ridge beam
  ctx.save();
  ctx.translate(pivotX, pivotY);

  // Small brass escapement gear rocking gently with the pendulum
  ctx.save();
  ctx.rotate(-angle * 1.4);
  const teeth = 12;
  ctx.fillStyle = "#9c732e";
  ctx.strokeStyle = "#2e1c0a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / (teeth * 4);
    const a2 = a0 + (Math.PI * 2) / (teeth * 2);
    const a3 = a0 + (Math.PI * 2 * 3) / (teeth * 4);
    const innerR = 11;
    const outerR = 15;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Heavy dark iron & brass pivot yoke cap bolted to the ceiling beam
  ctx.fillStyle = "#2c2420";
  ctx.strokeStyle = "#5c4d42";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Central polished brass pin
  ctx.fillStyle = "#e8c474";
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a2510";
  ctx.beginPath();
  ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
