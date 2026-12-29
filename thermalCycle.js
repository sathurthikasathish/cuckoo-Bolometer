// Continuous attic temperature expansion & contraction cycle.
// Drives realistic thermal expansion (longer pendulum, wider sensor cone, warmer aura)
// and contraction (shorter faster pendulum, tighter sharper cone, cooler tint).

function createThermalCycle({
  minTempC = 10,
  maxTempC = 44,
  period = 10.5, // faster, more challenging cool -> hot -> cool cycle
} = {}) {
  return {
    minTempC,
    maxTempC,
    baseTempC: (minTempC + maxTempC) / 2,
    omega: (Math.PI * 2) / period,
    phase: -Math.PI * 0.15, // start near neutral, warming into expansion
    normalized: 0,          // -1 (max contraction) .. +1 (max expansion)
    rate: 1,                // > 0 warming/expanding, < 0 cooling/contracting
    tempC: (minTempC + maxTempC) / 2,
    expansionScale: 1,      // smooth multiplier around 1.0
    phaseLabel: "EXPAND",
    paused: false,
  };
}

function updateThermalCycle(cycle, dt) {
  if (!cycle.paused) {
    cycle.phase += cycle.omega * dt;
  }

  cycle.normalized = Math.sin(cycle.phase);
  cycle.rate = Math.cos(cycle.phase);

  const halfSpan = (cycle.maxTempC - cycle.minTempC) / 2;
  cycle.tempC = cycle.baseTempC + cycle.normalized * halfSpan;
  cycle.expansionScale = 1 + cycle.normalized * 0.085;

  if (Math.abs(cycle.normalized) > 0.72) {
    cycle.phaseLabel = cycle.normalized > 0 ? "PEAK HEAT!" : "MIN COOL!";
  } else {
    cycle.phaseLabel = cycle.rate >= 0 ? "EXPAND ▲" : "CONTRACT ▼";
  }
}

function drawThermalAtmosphere(ctx, cycle, timeSec, width, height) {
  const n = cycle.normalized; // -1..+1

  ctx.save();
  if (n > 0.02) {
    // Subtle warm golden-amber glow & faint rising heat-haze waves during expansion
    const warmth = n;
    const wGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.1,
      width * 0.5,
      height * 0.5,
      width * 0.65
    );
    wGrad.addColorStop(0, `rgba(255, 178, 76, ${warmth * 0.08})`);
    wGrad.addColorStop(1, `rgba(220, 108, 38, ${warmth * 0.14})`);
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle undulating horizontal heat-shimmer lines near the upper attic
    ctx.strokeStyle = `rgba(255, 214, 138, ${warmth * 0.065})`;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const baseY = 120 + i * 74 - ((timeSec * 16 + i * 28) % 60);
      ctx.beginPath();
      for (let x = 80; x <= width - 80; x += 24) {
        const wave = Math.sin(x * 0.022 + timeSec * 3.2 + i * 1.4) * (2.2 * warmth);
        if (x === 80) ctx.moveTo(x, baseY + wave);
        else ctx.lineTo(x, baseY + wave);
      }
      ctx.stroke();
    }
  } else if (n < -0.02) {
    // Subtle crisp slate-blue chill tint around the attic edges during contraction
    const chill = -n;
    const cGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.18,
      width * 0.5,
      height * 0.5,
      width * 0.68
    );
    cGrad.addColorStop(0, `rgba(128, 172, 218, ${chill * 0.03})`);
    cGrad.addColorStop(1, `rgba(54, 96, 148, ${chill * 0.16})`);
    ctx.fillStyle = cGrad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

// Compact antique brass glass mercury thermometer mounted cleanly on the left wall
function drawThermalThermometer(ctx, cycle) {
  const cx = 48;
  const topY = 128;
  const tubeH = 112;
  const bulbY = topY + tubeH + 6;
  const frac = (cycle.normalized + 1) / 2; // 0 = cool/contracted, 1 = hot/expanded

  const fluidColor =
    frac > 0.68
      ? "#d94b2b"
      : frac > 0.36
        ? "#e09a36"
        : "#4d9cb8";

  ctx.save();

  // Backing dark walnut mounting plaque
  ctx.fillStyle = "rgba(28, 16, 10, 0.88)";
  ctx.strokeStyle = "#9c7432";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(cx - 22, topY - 12, 44, tubeH + 54, 8);
  ctx.fill();
  ctx.stroke();

  // Small top mounting rivet
  ctx.fillStyle = "#e6c072";
  ctx.beginPath();
  ctx.arc(cx, topY - 6, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Graduation tick marks alongside tube
  ctx.strokeStyle = "rgba(235, 216, 183, 0.65)";
  for (let i = 0; i <= 8; i++) {
    const ty = topY + 6 + (tubeH - 12) * (i / 8);
    const len = i % 2 === 0 ? 7 : 4;
    ctx.lineWidth = i % 2 === 0 ? 1.1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + 6, ty);
    ctx.lineTo(cx + 6 + len, ty);
    ctx.stroke();
  }

  // Hollow glass tube backdrop
  ctx.fillStyle = "#16110e";
  ctx.strokeStyle = "rgba(220, 232, 228, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - 4, topY + 2, 8, tubeH, 4);
  ctx.fill();
  ctx.stroke();

  // Live expanding/contracting liquid column
  const maxColH = tubeH - 10;
  const colH = 8 + frac * (maxColH - 8);
  ctx.fillStyle = fluidColor;
  ctx.beginPath();
  ctx.roundRect(cx - 2.4, topY + tubeH - colH, 4.8, colH + 4, 2.4);
  ctx.fill();

  // Glass bulb at the bottom
  ctx.fillStyle = fluidColor;
  ctx.strokeStyle = "#d9b066";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, bulbY, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny specular highlight glint on bulb and tube
  ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
  ctx.beginPath();
  ctx.arc(cx - 2.8, bulbY - 2.8, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 2.2, topY + 6, 1.2, tubeH - 14);

  // Live °C readout & compact phase indicator
  ctx.fillStyle = "#f2d89b";
  ctx.font = "bold 9px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.round(cycle.tempC)}°C`, cx, bulbY + 20);

  ctx.font = "bold 5.5px Georgia, serif";
  ctx.fillStyle = frac > 0.68 ? "#ff9878" : frac < 0.36 ? "#8fd2e8" : "#e8c474";
  ctx.fillText(cycle.phaseLabel, cx, bulbY + 29);

  ctx.restore();
}
