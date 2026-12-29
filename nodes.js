// Two remote vintage brass bolometer sensor nodes with live radiant heat detection,
// proximity sensing (player + moving pendulum + attic heat sources + main beam sweep),
// animated glass vacuum-tube filaments, pulse rings, triangulation links, and telemetry strip.

function createBolometerNodes() {
  return [
    makeBolometerNode({
      id: "I",
      label: "NODE I",
      x: 148,
      y: 414,
      detectionRadius: 265,
    }),
    makeBolometerNode({
      id: "II",
      label: "NODE II",
      x: 612,
      y: 414,
      detectionRadius: 265,
    }),
    makeBolometerNode({
      id: "III",
      label: "NODE III",
      x: 116,
      y: 268,
      detectionRadius: 245,
    }),
    makeBolometerNode({
      id: "IV",
      label: "NODE IV",
      x: 610,
      y: 268,
      detectionRadius: 245,
    }),
  ];
}

function makeBolometerNode({ id, label, x, y, detectionRadius }) {
  return {
    id,
    label,
    x,
    y,
    baseDetectionRadius: detectionRadius,
    detectionRadius,
    heat: 0,           // smoothed 0..1 normalized heat level
    temperatureC: 21,  // displayed ambient-to-peak temperature (ambient follows thermal cycle)
    status: "IDLE",    // "IDLE" | "WARM" | "HOT"
    pulsePhase: id === "I" ? 0 : Math.PI,
    strongestTarget: null, // { name, x, y, strength }
    beamHit: 0,        // 0..1 intensity when swept by main bolometer cone
  };
}

function wrapAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function updateBolometerNodes(nodes, dt, heatSources, player, mainBolometer, thermal = null) {
  const ambientC = thermal ? thermal.tempC : 21;
  const radiusScale = thermal ? 1 + thermal.normalized * 0.14 : 1;

  for (const node of nodes) {
    node.detectionRadius = node.baseDetectionRadius * radiusScale;
    let totalHeat = 0;
    let bestStrength = 0;
    let bestTarget = null;

    // 1. Radiant heat from attic heat sources (lamp, candle, window, moving pendulum)
    for (const src of heatSources) {
      const dx = src.x - node.x;
      const dy = src.y - node.y;
      const dist = Math.hypot(dx, dy);
      const maxD = node.detectionRadius + (src.radius || 0);
      if (dist > maxD) continue;

      const falloff = Math.pow(1 - dist / maxD, 1.5);
      // Scaled gently so ambient lamp/window give subtle base warmth without pegging at 100%
      const contrib = src.intensity * falloff * 0.42;
      if (contrib > 0.015) {
        totalHeat += contrib;
        if (contrib > bestStrength) {
          bestStrength = contrib;
          bestTarget = { name: src.name, x: src.x, y: src.y, strength: contrib };
        }
      }
    }

    // 2. Player body / pocket-lantern proximity heat detection
    if (player) {
      const px = player.x;
      const py = player.y - 24;
      const distP = Math.hypot(px - node.x, py - node.y);
      const playerRange = 140;
      if (distP < playerRange) {
        const pFactor = Math.pow(1 - distP / playerRange, 1.5);
        const contrib = pFactor * 0.82;
        totalHeat += contrib;
        if (contrib > bestStrength) {
          bestStrength = contrib;
          bestTarget = { name: "PLAYER", x: px, y: py, strength: contrib };
        }
      }
    }

    // 3. Main rotating bolometer beam resonance detection (aimed at glass bulb)
    let beamIntensity = 0;
    const sensorList = Array.isArray(mainBolometer) ? mainBolometer : (mainBolometer ? [mainBolometer] : []);
    for (const sensor of sensorList) {
      const bulbY = node.y - 26;
      const bx = node.x - sensor.x;
      const by = bulbY - sensor.y;
      const distB = Math.hypot(bx, by);
      if (distB > 10 && distB < sensor.range) {
        const angleToNode = Math.atan2(by, bx);
        const diff = Math.abs(wrapAngleDiff(angleToNode, sensor.angle));
        const accept = sensor.halfCone + 0.14;
        if (diff < accept) {
          const align = Math.cos((diff / accept) * (Math.PI / 2));
          const sBeam = align * align;
          if (sBeam > beamIntensity) {
            beamIntensity = sBeam;
          }
          const contrib = sBeam * 0.58;
          totalHeat += contrib;
          if (contrib > bestStrength) {
            bestStrength = contrib;
            bestTarget = {
              name: sensor.id || "SENSOR",
              x: sensor.x,
              y: sensor.y,
              strength: contrib,
            };
          }
        }
      }
    }

    node.beamHit += (beamIntensity - node.beamHit) * Math.min(1, dt * 10);

    // Smooth thermal inertia (heats slightly faster than it cools)
    const clampedTarget = Math.min(1, totalHeat);
    const rate = clampedTarget > node.heat ? 5.2 : 2.6;
    node.heat += (clampedTarget - node.heat) * Math.min(1, dt * rate);
    node.temperatureC = Math.round(ambientC + node.heat * 68);

    // Status threshold classification
    if (node.heat >= 0.62) {
      node.status = "HOT";
    } else if (node.heat >= 0.28) {
      node.status = "WARM";
    } else {
      node.status = "IDLE";
    }

    node.strongestTarget = bestStrength > 0.08 ? bestTarget : null;
    node.pulsePhase += dt * (1.8 + node.heat * 5.2);
  }
}

function drawBolometerNodes(ctx, nodes, timeSec) {
  // Subtle triangulation bridge lines between any pair of nodes detecting active heat
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (a.heat >= 0.32 && b.heat >= 0.32) {
        const linkStrength = Math.min(1, (Math.min(a.heat, b.heat) - 0.32) / 0.45);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2 - 28 - Math.sin(timeSec * 4 + i + j) * 4;
        ctx.strokeStyle = `rgba(255, ${Math.round(196 - linkStrength * 68)}, 92, ${0.14 + linkStrength * 0.28})`;
        ctx.lineWidth = 1.2 + linkStrength * 1.1;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -timeSec * 28;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 26);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y - 26);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  for (const node of nodes) {
    drawSingleBolometerNode(ctx, node, timeSec);
  }
}

function drawSingleBolometerNode(ctx, node, timeSec) {
  const { x, y, heat, status, pulsePhase, strongestTarget, temperatureC, label } = node;
  const bulbY = y - 26;

  // 1. Faint heat-tracking filament line toward strongest detected target
  if (strongestTarget && heat > 0.22) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const alpha = Math.min(0.45, (heat - 0.16) * 0.55);
    ctx.strokeStyle =
      status === "HOT"
        ? `rgba(255, 118, 62, ${alpha})`
        : `rgba(255, 206, 110, ${alpha})`;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -timeSec * (18 + heat * 24);
    ctx.beginPath();
    ctx.moveTo(x, bulbY);
    ctx.lineTo(strongestTarget.x, strongestTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Expanding concentric thermal detection ripple rings around the glass bulb
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const ringCount = status === "HOT" ? 3 : status === "WARM" ? 2 : 1;
  for (let i = 0; i < ringCount; i++) {
    const t = ((pulsePhase * 0.35 + i / ringCount) % 1 + 1) % 1;
    const maxR = 26 + heat * 56;
    const r = 12 + t * maxR;
    const alpha = (1 - t) * (0.14 + heat * 0.38);
    ctx.strokeStyle =
      status === "HOT"
        ? `rgba(255, 108, 56, ${alpha})`
        : status === "WARM"
          ? `rgba(255, 198, 92, ${alpha})`
          : `rgba(148, 214, 198, ${alpha * 0.85})`;
    ctx.lineWidth = 1.2 + (1 - t) * heat * 1.4;
    ctx.beginPath();
    ctx.arc(x, bulbY, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Warm ambient bulb halo glow
  const glowR = 24 + heat * 36;
  const bulbGlow = ctx.createRadialGradient(x, bulbY, 2, x, bulbY, glowR);
  if (status === "HOT") {
    bulbGlow.addColorStop(0, `rgba(255, 168, 92, ${0.62})`);
    bulbGlow.addColorStop(0.5, `rgba(235, 82, 42, ${0.26})`);
    bulbGlow.addColorStop(1, "rgba(235, 82, 42, 0)");
  } else if (status === "WARM") {
    bulbGlow.addColorStop(0, `rgba(255, 224, 138, ${0.46})`);
    bulbGlow.addColorStop(0.5, `rgba(242, 168, 66, ${0.18})`);
    bulbGlow.addColorStop(1, "rgba(242, 168, 66, 0)");
  } else {
    bulbGlow.addColorStop(0, "rgba(155, 218, 200, 0.24)");
    bulbGlow.addColorStop(1, "rgba(155, 218, 200, 0)");
  }
  ctx.fillStyle = bulbGlow;
  ctx.beginPath();
  ctx.arc(x, bulbY, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Hardware body (resting solidly near workbench edge at y + 36)
  ctx.save();
  ctx.translate(x, y);

  // Ground/wall shadow behind pedestal
  ctx.fillStyle = "rgba(8, 4, 2, 0.48)";
  ctx.beginPath();
  ctx.ellipse(2, 37, 21, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark copper vertical stand post down to the workbench
  const postGrad = ctx.createLinearGradient(-7, 6, 7, 6);
  postGrad.addColorStop(0, "#362010");
  postGrad.addColorStop(0.5, "#876028");
  postGrad.addColorStop(1, "#2a170a");
  ctx.fillStyle = postGrad;
  ctx.fillRect(-5, 8, 10, 28);
  ctx.strokeStyle = "#1c0e06";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-5, 8, 10, 28);

  // Flared brass plinth resting on the workbench top (y = 452 => local +38)
  ctx.fillStyle = "#9c732e";
  ctx.beginPath();
  ctx.moveTo(-17, 38);
  ctx.lineTo(-10, 29);
  ctx.lineTo(10, 29);
  ctx.lineTo(17, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main cylindrical brass sensor housing
  const bodyGrad = ctx.createLinearGradient(-15, -14, 15, 14);
  bodyGrad.addColorStop(0, "#634416");
  bodyGrad.addColorStop(0.35, "#d6aa56");
  bodyGrad.addColorStop(0.7, "#a37429");
  bodyGrad.addColorStop(1, "#4a300d");
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = "#241407";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-14, -14, 28, 28, 5);
  ctx.fill();
  ctx.stroke();

  // Glass vacuum-tube dome protecting the heat-sensing filament coil
  ctx.fillStyle = "rgba(182, 214, 208, 0.22)";
  ctx.strokeStyle = "rgba(232, 240, 224, 0.52)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -26, 11.5, Math.PI, 0);
  ctx.lineTo(11.5, -14);
  ctx.lineTo(-11.5, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Internal glowing copper coil filament (changes color with heat level)
  const filamentColor =
    status === "HOT"
      ? "#ff6d36"
      : status === "WARM"
        ? "#ffca5c"
        : "#78c2b0";
  ctx.strokeStyle = filamentColor;
  ctx.lineWidth = 1.8 + heat * 1.1;
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(-4, -27);
  ctx.bezierCurveTo(-4, -33, 4, -33, 4, -27);
  ctx.lineTo(4, -14);
  ctx.stroke();

  // Tiny glass specular reflection streak
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7.5, -19);
  ctx.lineTo(-7.5, -26);
  ctx.stroke();

  // Brass collar ring at tube base
  ctx.fillStyle = "#c99a42";
  ctx.fillRect(-13, -16, 26, 4.5);
  ctx.strokeStyle = "#2b1a09";
  ctx.lineWidth = 1;
  ctx.strokeRect(-13, -16, 26, 4.5);

  // Embedded mini analog heat dial on the node body
  ctx.fillStyle = "#efe0be";
  ctx.beginPath();
  ctx.arc(0, -1, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3b240d";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Mini arc gauge & live needle inside the node body
  const sA = Math.PI * 0.8;
  const eA = Math.PI * 2.2;
  const nA = sA + (eA - sA) * heat;
  ctx.strokeStyle = status === "HOT" ? "#c23220" : status === "WARM" ? "#d98224" : "#4a7a6e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -1, 6.2, sA, nA);
  ctx.stroke();

  ctx.strokeStyle = "#26150b";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(Math.cos(nA) * 6.5, -1 + Math.sin(nA) * 6.5);
  ctx.stroke();

  // Status jewel light dot
  ctx.fillStyle = filamentColor;
  ctx.beginPath();
  ctx.arc(0, -39, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Compact riveted nameplate directly below node dial
  ctx.fillStyle = "#29180d";
  ctx.strokeStyle = "#9c7432";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-24, 14, 48, 16, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f2d89b";
  ctx.font = "bold 7.2px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(`${label}  ${temperatureC}°`, 0, 24.5);

  ctx.restore();
}

// Compact top-right vintage brass telemetry panel summarizing all 4 nodes in a 2x2 grid
function drawBolometerNodesHUD(ctx, nodes) {
  const x = 608;
  const y = 14;
  const w = 176;
  const h = 54;

  ctx.save();
  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 3, w, h, 6);
  ctx.fill();

  // Dark walnut plaque with brass border
  ctx.fillStyle = "rgba(32, 19, 12, 0.9)";
  ctx.strokeStyle = "#b88a3d";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  // Corner brass rivets
  ctx.fillStyle = "#e6c072";
  for (const [rx, ry] of [
    [x + 6, y + 6],
    [x + w - 6, y + 6],
    [x + 6, y + h - 6],
    [x + w - 6, y + h - 6],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cellX = x + 12 + col * 82;
    const rowY = y + 20 + row * 21;

    const dotColor =
      n.status === "HOT" ? "#ff5c38" : n.status === "WARM" ? "#ffbe4f" : "#6ec2ab";
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(cellX, rowY - 3, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ebd8b7";
    ctx.font = "bold 8px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(n.id, cellX + 6, rowY);

    const barX = cellX + 22;
    const barW = 26;
    const barY = rowY - 7;
    ctx.fillStyle = "#140b06";
    ctx.fillRect(barX, barY, barW, 6);
    ctx.fillStyle = dotColor;
    ctx.fillRect(barX + 1, barY + 1, Math.max(0, (barW - 2) * n.heat), 4);

    ctx.fillStyle = n.status === "HOT" ? "#ff9878" : "#f0d494";
    ctx.font = "bold 8px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText(`${n.temperatureC}°`, cellX + 74, rowY);
  }

  ctx.restore();
}
