// Vintage clockmaker player character with smooth acceleration/deceleration movement,
// subtle idle breathing, walk cycle, velocity lean, and footstep dust puffs.

function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    maxSpeed: 245,     // px/s
    accel: 1650,       // px/s^2 when pressing a direction
    decel: 1500,       // px/s^2 when releasing input
    turnBoost: 1.55,   // snappier braking when reversing direction
    halfWidth: 16,
    height: 52,
    facing: 1,         // 1 = right, -1 = left
    walkPhase: 0,
    lean: 0,
    stepTimer: 0,
    hitFlash: 0,
    dust: [],
  };
}

function updatePlayer(player, keys, dt, bounds, thermal = null) {
  if (player.hitFlash > 0) {
    player.hitFlash = Math.max(0, player.hitFlash - dt);
  }
  const speedMod = thermal
    ? thermal.normalized <= -0.72
      ? 0.85
      : thermal.normalized >= 0.72
        ? 1.08
        : 1
    : 1;
  const effectiveMaxSpeed = player.maxSpeed * speedMod;
  // Gather raw directional input
  let ix = 0;
  let iy = 0;
  if (keys.has("arrowleft") || keys.has("a")) ix -= 1;
  if (keys.has("arrowright") || keys.has("d")) ix += 1;
  if (keys.has("arrowup") || keys.has("w")) iy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) iy += 1;

  // Normalize diagonal input so speed is consistent in all directions
  const inputLen = Math.hypot(ix, iy);
  if (inputLen > 0) {
    ix /= inputLen;
    iy /= inputLen;
  }

  // Smooth X velocity
  const targetVx = ix * effectiveMaxSpeed;
  if (ix !== 0) {
    const reversingX = player.vx !== 0 && Math.sign(player.vx) !== Math.sign(ix);
    const rateX = player.accel * (reversingX ? player.turnBoost : 1);
    player.vx = moveToward(player.vx, targetVx, rateX * dt);
  } else {
    player.vx = moveToward(player.vx, 0, player.decel * dt);
  }

  // Smooth Y velocity
  const targetVy = iy * effectiveMaxSpeed;
  if (iy !== 0) {
    const reversingY = player.vy !== 0 && Math.sign(player.vy) !== Math.sign(iy);
    const rateY = player.accel * (reversingY ? player.turnBoost : 1);
    player.vy = moveToward(player.vy, targetVy, rateY * dt);
  } else {
    player.vy = moveToward(player.vy, 0, player.decel * dt);
  }

  // Clamp total velocity magnitude so corners don't overshoot maxSpeed
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > effectiveMaxSpeed) {
    const scale = effectiveMaxSpeed / speed;
    player.vx *= scale;
    player.vy *= scale;
  }

  // Apply position
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Keep player cleanly inside playable attic bounds (x, y refers to feet center)
  if (player.x < bounds.minX) {
    player.x = bounds.minX;
    if (player.vx < 0) player.vx = 0;
  } else if (player.x > bounds.maxX) {
    player.x = bounds.maxX;
    if (player.vx > 0) player.vx = 0;
  }

  if (player.y < bounds.minY) {
    player.y = bounds.minY;
    if (player.vy < 0) player.vy = 0;
  } else if (player.y > bounds.maxY) {
    player.y = bounds.maxY;
    if (player.vy > 0) player.vy = 0;
  }

  // Update facing direction smoothly when moving horizontally
  if (Math.abs(player.vx) > 12) {
    player.facing = player.vx >= 0 ? 1 : -1;
  }

  // Advance walk cycle proportional to actual movement speed
  const normSpeed = Math.min(1, Math.hypot(player.vx, player.vy) / player.maxSpeed);
  if (normSpeed > 0.04) {
    player.walkPhase += dt * (6 + normSpeed * 7.5);
  } else if (normSpeed < 0.005) {
    player.walkPhase = 0;
  }

  // Smooth body lean proportional to horizontal velocity
  const targetLean = (player.vx / player.maxSpeed) * 0.13;
  player.lean += (targetLean - player.lean) * Math.min(1, dt * 12);

  // Subtle footstep dust puffs while moving quickly
  player.stepTimer -= dt;
  if (normSpeed > 0.45 && player.stepTimer <= 0) {
    player.stepTimer = 0.22 - normSpeed * 0.06;
    player.dust.push({
      x: player.x - Math.sign(player.vx || player.facing) * 6 + (Math.random() - 0.5) * 8,
      y: player.y - 1 + (Math.random() - 0.5) * 3,
      vx: -player.vx * 0.12 + (Math.random() - 0.5) * 14,
      vy: -10 - Math.random() * 14,
      r: 2.2 + Math.random() * 2.2,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.18,
    });
  }

  // Update dust particles
  for (let i = player.dust.length - 1; i >= 0; i--) {
    const p = player.dust[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      player.dust.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += dt * 4;
  }
}

function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function resolveWeightCollisions(player, weights, dt, audio = null) {
  const playerCenterY = player.y - 22;
  const playerRadius = 14;

  for (const w of weights) {
    const dx = player.x - w.x;
    const dy = playerCenterY - w.y;
    const dist = Math.hypot(dx, dy);
    const minDist = playerRadius + w.radius;

    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : 1;
      const overlap = minDist - dist;

      // Push player cleanly outside the weight obstacle
      player.x += nx * overlap;
      player.y += ny * overlap;

      // Apply knockback impulse & brief flash
      player.vx = nx * 210;
      player.vy = ny * 210;
      if (player.hitFlash <= 0) {
        player.hitFlash = 0.32;
        if (audio) playCollisionSound(audio);
      }
    }
  }
}

function drawPlayer(ctx, player, timeSec) {
  // Draw dust puffs behind feet
  for (const p of player.dust) {
    const t = p.life / p.maxLife;
    const alpha = (1 - t) * 0.36;
    ctx.fillStyle = `rgba(232, 206, 158, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const speedRatio = Math.min(1, Math.hypot(player.vx, player.vy) / player.maxSpeed);
  const stride = Math.sin(player.walkPhase) * speedRatio;
  const stepLift = Math.abs(Math.sin(player.walkPhase)) * speedRatio;
  const idleBreath = Math.sin(timeSec * 2.8) * (1 - speedRatio) * 1.4;
  const bodyBob = -stepLift * 3.8 + idleBreath;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Soft grounded contact shadow
  const shadowRx = 16 - stepLift * 2.5;
  ctx.fillStyle = "rgba(8, 4, 2, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 0, shadowRx, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Apply velocity lean & horizontal flip around feet center
  ctx.rotate(player.lean);
  ctx.scale(player.facing, 1);

  // Back leg & boot
  drawLeg(ctx, -4 - stride * 5, -9 - Math.max(0, -stride) * 3, "#2b1d14", "#1b110b");

  // Front leg & boot
  drawLeg(ctx, 4 + stride * 5, -9 - Math.max(0, stride) * 3, "#362418", "#24170f");

  // Slight upper-body squash/stretch & bounce
  ctx.save();
  ctx.translate(0, bodyBob);

  // Back arm (cream sleeve + warm hand)
  ctx.save();
  ctx.translate(-9, -29);
  ctx.rotate(-stride * 0.45);
  ctx.strokeStyle = "#d9c5a0";
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-3, 11);
  ctx.stroke();
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath();
  ctx.arc(-3, 12, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tweed clockmaker coat torso
  const coatGrad = ctx.createLinearGradient(-12, -35, 12, -11);
  coatGrad.addColorStop(0, "#4f5e4d");
  coatGrad.addColorStop(1, "#2f382e");
  ctx.fillStyle = coatGrad;
  ctx.strokeStyle = "#1c120b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -34);
  ctx.lineTo(10, -34);
  ctx.lineTo(12, -13);
  ctx.lineTo(-12, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Leather clockmaker apron with brass buckle
  ctx.fillStyle = "#7a4a24";
  ctx.beginPath();
  ctx.moveTo(-7, -27);
  ctx.lineTo(8, -27);
  ctx.lineTo(9, -11);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3a1f0e";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Apron strap & brass pocket watch chain
  ctx.strokeStyle = "#d9b066";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(3, -19, 4.5, 0.2, Math.PI * 0.95);
  ctx.stroke();

  // Leather belt & buckle
  ctx.fillStyle = "#381f0f";
  ctx.fillRect(-10.5, -24, 21, 3.5);
  ctx.fillStyle = "#e0b868";
  ctx.fillRect(0.5, -24.5, 4.5, 4.5);

  // Cream scarf / collar
  ctx.fillStyle = "#ead9b7";
  ctx.beginPath();
  ctx.ellipse(0, -34, 8.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = "#f2cba5";
  ctx.strokeStyle = "#3a2215";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(1, -43, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheek & friendly eyes looking forward
  ctx.fillStyle = "rgba(214, 118, 96, 0.35)";
  ctx.beginPath();
  ctx.ellipse(6.5, -40.5, 2.5, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#24160e";
  ctx.beginPath();
  ctx.arc(5.5, -43.5, 1.5, 0, Math.PI * 2);
  ctx.arc(0.5, -43.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Tiny smile
  ctx.strokeStyle = "#6e3e28";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(3.5, -40.2, 2.2, 0.15, Math.PI - 0.35);
  ctx.stroke();

  // Warm chestnut hair tucked under cap
  ctx.fillStyle = "#4d2f18";
  ctx.beginPath();
  ctx.arc(-5.5, -43.5, 4.5, Math.PI * 0.4, Math.PI * 1.6);
  ctx.fill();

  // Vintage clockmaker newsboy cap
  const capGrad = ctx.createLinearGradient(-11, -55, 12, -45);
  capGrad.addColorStop(0, "#633d22");
  capGrad.addColorStop(1, "#3b2212");
  ctx.fillStyle = capGrad;
  ctx.strokeStyle = "#1f1108";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(-0.5, -49.5, 12.2, 6.2, -0.08, Math.PI, 0);
  ctx.quadraticCurveTo(13, -48, 12, -45.5);
  ctx.lineTo(-12, -46.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cap brim
  ctx.fillStyle = "#2d1a0f";
  ctx.beginPath();
  ctx.ellipse(8.5, -46.8, 7.2, 2.4, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Brass magnifying goggles resting on cap brim
  ctx.fillStyle = "#c99a42";
  ctx.strokeStyle = "#3a230f";
  ctx.lineWidth = 1;
  for (const gx of [1.2, 7.4]) {
    ctx.beginPath();
    ctx.arc(gx, -49.2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glass lens glint
    ctx.fillStyle = "rgba(176, 224, 232, 0.85)";
    ctx.beginPath();
    ctx.arc(gx, -49.2, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(gx - 0.6, -49.8, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c99a42";
  }

  // Front arm swinging with a small brass tuning key / pointer
  ctx.save();
  ctx.translate(8, -28);
  ctx.rotate(stride * 0.45);
  ctx.strokeStyle = "#ead9b7";
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(3, 10);
  ctx.stroke();
  ctx.fillStyle = "#f2cba5";
  ctx.beginPath();
  ctx.arc(3, 11, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Small brass clock key in hand
  ctx.strokeStyle = "#e0b868";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, 11);
  ctx.lineTo(10, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11.5, 7.2, 2.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end bodyBob
  ctx.restore(); // end player transform
}

function drawLeg(ctx, x, y, pantColor, bootColor) {
  ctx.fillStyle = pantColor;
  ctx.fillRect(x - 3, y - 5, 6, 9);
  ctx.fillStyle = bootColor;
  ctx.beginPath();
  ctx.ellipse(x + 1.5, y + 6, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0e0804";
  ctx.lineWidth = 0.8;
  ctx.stroke();
}
