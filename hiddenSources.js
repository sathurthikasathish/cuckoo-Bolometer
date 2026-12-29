// Hidden radiant heat sources tucked inside attic clocks and props.
// Invisible until detected by the rotating bolometer sensor cone; holding the beam
// locks them into view with a discovery ring, spark burst, and persistent warm glow.

function createHiddenHeatSources() {
  return [
    makeHiddenSource("CUCKOO CORE", 228, 146, 1.35, 16, ["III", "I"]),
    makeHiddenSource("CHRONO COIL", 108, 188, 1.15, 22, ["III"]),
    makeHiddenSource("AMBER VIAL", 135, 336, 1.1, 14, ["I"]),
    makeHiddenSource("PINION SPARK", 588, 288, 1.2, 20, ["IV", "II"]),
    makeHiddenSource("CHIME HEART", 700, 146, 1.4, 20, ["IV"]),
  ];
}

function makeHiddenSource(name, x, y, baseIntensity, radius, requiredNodes = []) {
  return {
    name,
    x,
    y,
    baseIntensity,
    intensity: 0,       // live intensity fed to bolometer & nodes
    radius,
    requiredNodes,      // attic node IDs that assist triangulation
    inBeam: false,
    beamCount: 0,       // how many sensors currently overlap this source
    beamStrength: 0,    // 0..1 alignment strength inside sensor cone
    triangulated: false,// true when locked by 2+ beams OR beam + paired node
    reveal: 0,          // 0 = completely hidden, 1 = fully manifested
    discovered: false,  // true once locked by holding sensor on it
    flash: 0,           // 1 -> 0 discovery shockwave animation
    sparks: [],
    sparkTimer: 0,
  };
}

function hiddenAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function updateHiddenHeatSources(sources, dt, sensors, nodes = []) {
  const sensorList = Array.isArray(sensors) ? sensors : [sensors];
  for (const src of sources) {
    // 1. Check how many active bolometer sensor cones currently cover this source
    let bestBeam = 0;
    let beamCount = 0;
    for (const bolometer of sensorList) {
      const dx = src.x - bolometer.x;
      const dy = src.y - bolometer.y;
      const dist = Math.hypot(dx, dy);
      const srcAngle = Math.atan2(dy, dx);
      const angleDiff = Math.abs(hiddenAngleDiff(srcAngle, bolometer.angle));
      const effectiveHalfCone = bolometer.halfCone + Math.atan2(src.radius * 0.55, Math.max(1, dist));

      if (dist > 10 && dist <= bolometer.range + src.radius && angleDiff <= effectiveHalfCone) {
        const align = Math.cos((angleDiff / effectiveHalfCone) * (Math.PI / 2));
        bestBeam = Math.max(bestBeam, align * align);
        beamCount += 1;
      }
    }

    // Check if paired attic nodes are warm enough to assist triangulation
    const nodeBoost =
      nodes.length > 0 &&
      src.requiredNodes.some((id) => {
        const n = nodes.find((nd) => nd.id === id);
        return n && n.heat >= 0.25;
      });

    src.beamCount = beamCount;
    src.triangulated = beamCount >= 2 || (beamCount >= 1 && nodeBoost);

    if (beamCount > 0) {
      src.inBeam = true;
      src.beamStrength = bestBeam;
    } else {
      src.inBeam = false;
      src.beamStrength = 0;
    }

    // 2. Reveal progress: single beam slowly probes; dual-beam or node+beam triangulation locks fast
    if (src.inBeam) {
      const mult = src.triangulated ? 1.85 : 0.75;
      const revealRate = (0.65 + src.beamStrength * 0.95) * mult;
      src.reveal = Math.min(1, src.reveal + revealRate * dt);

      // Lock discovery with a burst once reveal completes
      if (!src.discovered && src.reveal >= 0.99) {
        src.discovered = true;
        src.flash = 1;
        spawnDiscoveryBurst(src, 14);
      }
    } else if (src.discovered) {
      // Discovered sources settle into a gentle persistent ember glow
      src.reveal += (0.72 - src.reveal) * Math.min(1, dt * 3.5);
    } else {
      // Undiscovered sources cool back into hiding if the beam moves off too soon
      src.reveal = Math.max(0, src.reveal - dt * 0.58);
    }

    // 3. Feed effective intensity to bolometer & nodes
    if (src.inBeam) {
      // Strong enough to spike the bolometer needle right away as you scan over it
      src.intensity = src.baseIntensity * (0.45 + src.reveal * 0.55);
    } else if (src.discovered) {
      src.intensity = src.baseIntensity * 0.42;
    } else {
      src.intensity = 0;
    }

    // Decay discovery shockwave flash
    if (src.flash > 0) {
      src.flash = Math.max(0, src.flash - dt * 1.45);
    }

    // Spawn rising warm ember sparks while visible
    if (src.reveal > 0.25) {
      src.sparkTimer -= dt;
      if (src.sparkTimer <= 0) {
        src.sparkTimer = src.inBeam ? 0.11 : 0.28;
        src.sparks.push({
          x: src.x + (Math.random() - 0.5) * src.radius * 0.8,
          y: src.y + (Math.random() - 0.5) * src.radius * 0.5,
          vx: (Math.random() - 0.5) * 18,
          vy: -18 - Math.random() * 24,
          r: 1.3 + Math.random() * 1.6,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.4,
        });
      }
    }

    // Update ember sparks
    for (let i = src.sparks.length - 1; i >= 0; i--) {
      const sp = src.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        src.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }
  }
}

function spawnDiscoveryBurst(src, count) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
    const speed = 38 + Math.random() * 48;
    src.sparks.push({
      x: src.x,
      y: src.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 1.8 + Math.random() * 1.8,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.35,
    });
  }
}

function resetHiddenHeatSources(sources) {
  for (const src of sources) {
    src.inBeam = false;
    src.beamStrength = 0;
    src.reveal = 0;
    src.discovered = false;
    src.flash = 0;
    src.intensity = 0;
    src.sparks.length = 0;
  }
}

function drawHiddenHeatSources(ctx, sources, timeSec, thermal = null) {
  const expScale = thermal ? 1 + thermal.normalized * 0.24 : 1;
  for (const src of sources) {
    if (src.reveal <= 0.01 && src.flash <= 0.01 && src.sparks.length === 0) {
      continue;
    }

    const alpha = src.reveal;
    const pulse = (1 + Math.sin(timeSec * 5.2 + src.x * 0.05) * 0.1) * expScale;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Soft thermal aura blooming into view
    const auraR = (src.radius + 18) * pulse * (0.65 + alpha * 0.45);
    const auraGrad = ctx.createRadialGradient(src.x, src.y, 1, src.x, src.y, auraR);
    auraGrad.addColorStop(0, `rgba(255, 240, 178, ${alpha * 0.85})`);
    auraGrad.addColorStop(0.35, `rgba(255, 148, 56, ${alpha * 0.52})`);
    auraGrad.addColorStop(0.7, `rgba(218, 68, 34, ${alpha * 0.2})`);
    auraGrad.addColorStop(1, "rgba(218, 68, 34, 0)");
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(src.x, src.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting vintage brass reticle ring & lock progress arc
    const ringR = (src.radius + 6) * (0.9 + expScale * 0.1);
    if (!src.discovered && src.reveal > 0.02) {
      // Scanning progress arc filling up as the player holds the sensor on target
      ctx.strokeStyle = `rgba(255, 224, 128, ${0.4 + alpha * 0.55})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(
        src.x,
        src.y,
        ringR,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * src.reveal
      );
      ctx.stroke();
    } else if (src.discovered) {
      // Delicate rotating compass diamond ring for locked/discovered heat cores
      ctx.save();
      ctx.translate(src.x, src.y);
      ctx.rotate(timeSec * 0.8);
      ctx.strokeStyle = `rgba(255, 212, 118, ${0.38 + alpha * 0.35})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Glowing diamond-star thermal core
    ctx.save();
    ctx.translate(src.x, src.y);
    ctx.rotate(timeSec * 1.4);
    const coreR = (5.5 + (src.inBeam ? 2.2 : 0)) * (0.5 + alpha * 0.6);
    ctx.fillStyle = `rgba(255, 244, 198, ${alpha * 0.95})`;
    ctx.beginPath();
    ctx.moveTo(0, -coreR);
    ctx.lineTo(coreR * 0.55, 0);
    ctx.lineTo(0, coreR);
    ctx.lineTo(-coreR * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Discovery shockwave ring burst
    if (src.flash > 0) {
      const expandR = src.radius + (1 - src.flash) * 44;
      ctx.strokeStyle = `rgba(255, 232, 148, ${src.flash * 0.9})`;
      ctx.lineWidth = 2.6 * src.flash + 0.6;
      ctx.beginPath();
      ctx.arc(src.x, src.y, expandR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rising ember sparks
    for (const sp of src.sparks) {
      const t = sp.life / sp.maxLife;
      ctx.fillStyle = `rgba(255, ${Math.round(220 - t * 120)}, 88, ${(1 - t) * 0.85})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * (1 - t * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Crisp miniature label tag below fully revealed anomalies
    if (alpha > 0.6) {
      const tagAlpha = (alpha - 0.6) / 0.4;
      ctx.save();
      ctx.globalAlpha = tagAlpha;
      ctx.font = "bold 7.5px Georgia, serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(src.name).width + 10;
      const ty = src.y + src.radius + 17;
      ctx.fillStyle = "rgba(28, 15, 8, 0.86)";
      ctx.strokeStyle = src.discovered ? "#e6c072" : "#b87a38";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(src.x - tw / 2, ty - 8, tw, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe6a8";
      const labelText =
        !src.discovered && src.triangulated
          ? `LOCKED • ${src.name}`
          : !src.discovered && src.requiredNodes.length > 0
            ? `${src.name}  [S1+S2 / N:${src.requiredNodes.join("+")}]`
            : src.name;
      ctx.fillText(labelText, src.x, ty + 1);
      ctx.restore();
    }
  }
}

// Stamped brass discovery counter integrated onto the front center workbench apron
function drawHiddenSourcesCounter(ctx, sources, timeSec) {
  const found = sources.filter((s) => s.discovered).length;
  const total = sources.length;
  const allFound = found === total;

  const w = allFound ? 204 : 158;
  const h = 24;
  const x = 405 - w / 2;
  const y = 472;

  ctx.save();
  ctx.fillStyle = "rgba(26, 15, 9, 0.92)";
  ctx.strokeStyle = allFound
    ? `rgba(255, 218, 118, ${0.75 + Math.sin(timeSec * 4) * 0.25})`
    : "#9c7432";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = allFound ? "#ffe28a" : "#ebd8b7";
  ctx.fillText(
    allFound ? `ALL ${total} FOUND  •  R: RESET` : `HIDDEN HEAT:  ${found} / ${total}`,
    405,
    y + h / 2 + 0.5
  );
  ctx.restore();
}
