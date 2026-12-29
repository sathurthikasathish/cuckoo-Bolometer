// Procedural vintage clockmaker attic background renderer.
// Static architecture and wood grain are cached on an offscreen canvas;
// clock hands, pendulums, gears, lamp glow, and dust motes animate live.

const BG_STATIC = document.createElement("canvas");

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWoodPlanks(ctx, width, height, rand) {
  // Base warm dark walnut wall
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, "#241811");
  baseGrad.addColorStop(0.55, "#3b2618");
  baseGrad.addColorStop(1, "#2a1a10");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Vertical wooden wall planks with slight color variation and grain
  const plankCount = 16;
  const plankW = width / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const x = i * plankW;
    const toneShift = (rand() - 0.5) * 18;
    const r = Math.round(62 + toneShift);
    const g = Math.round(40 + toneShift * 0.65);
    const b = Math.round(25 + toneShift * 0.45);

    const pGrad = ctx.createLinearGradient(x, 0, x + plankW, 0);
    pGrad.addColorStop(0, `rgba(${r - 12}, ${g - 9}, ${b - 6}, 0.92)`);
    pGrad.addColorStop(0.18, `rgba(${r + 8}, ${g + 5}, ${b + 3}, 0.88)`);
    pGrad.addColorStop(0.82, `rgba(${r}, ${g}, ${b}, 0.88)`);
    pGrad.addColorStop(1, `rgba(${r - 18}, ${g - 13}, ${b - 9}, 0.96)`);
    ctx.fillStyle = pGrad;
    ctx.fillRect(x, 0, plankW, height);

    // Subtle vertical wood grain lines
    const grainLines = 7;
    for (let gIdx = 0; gIdx < grainLines; gIdx++) {
      const gx = x + 3 + rand() * (plankW - 6);
      const sway = (rand() - 0.5) * 6;
      ctx.strokeStyle =
        rand() > 0.45
          ? `rgba(22, 12, 6, ${0.12 + rand() * 0.14})`
          : `rgba(128, 86, 52, ${0.06 + rand() * 0.08})`;
      ctx.lineWidth = 0.7 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + sway,
        height * 0.33,
        gx - sway * 0.8,
        height * 0.66,
        gx + sway * 0.5,
        height
      );
      ctx.stroke();
    }

    // Occasional wood knot
    if (rand() > 0.62) {
      const kx = x + plankW * (0.25 + rand() * 0.5);
      const ky = 90 + rand() * (height - 200);
      const rx = 2.5 + rand() * 3.5;
      const ry = 6 + rand() * 9;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.strokeStyle = "rgba(24, 13, 7, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(20, 10, 5, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.45, ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dark plank seam
    ctx.strokeStyle = "rgba(12, 7, 4, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();

    // Subtle rim highlight next to seam
    ctx.strokeStyle = "rgba(148, 102, 62, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, 0);
    ctx.lineTo(x + 1.5, height);
    ctx.stroke();
  }

  // Horizontal wainscot molding rail near the lower wall
  const railY = 392;
  ctx.fillStyle = "#2b1a10";
  ctx.fillRect(0, railY, width, 12);
  ctx.fillStyle = "#5d3b22";
  ctx.fillRect(0, railY, width, 2);
  ctx.fillStyle = "rgba(10, 5, 2, 0.65)";
  ctx.fillRect(0, railY + 12, width, 4);

  // Lower horizontal wainscot paneling
  for (let i = 0; i < 6; i++) {
    const py = railY + 16 + i * 16;
    ctx.fillStyle = i % 2 === 0 ? "#2c1b11" : "#26170e";
    ctx.fillRect(0, py, width, 16);
    ctx.strokeStyle = "rgba(12, 6, 3, 0.6)";
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
    ctx.stroke();
  }
}

function drawAtticWindow(ctx, cx, topY, w, h) {
  const x = cx - w / 2;
  const archR = w / 2;
  const straightTop = topY + archR;
  const bottomY = topY + h;

  const traceWindowPath = (pad = 0) => {
    ctx.beginPath();
    ctx.arc(cx, straightTop, archR + pad, Math.PI, 0, false);
    ctx.lineTo(x + w + pad, bottomY + pad);
    ctx.lineTo(x - pad, bottomY + pad);
    ctx.closePath();
  };

  // Warm dusk / golden hour sky outside
  ctx.save();
  traceWindowPath(0);
  ctx.clip();

  const skyGrad = ctx.createLinearGradient(cx, topY, cx, bottomY);
  skyGrad.addColorStop(0, "#1c2440");
  skyGrad.addColorStop(0.38, "#4c3b52");
  skyGrad.addColorStop(0.72, "#b56e43");
  skyGrad.addColorStop(1, "#f2b86b");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(x, topY, w, h);

  // Subtle crescent moon & soft twilight clouds
  ctx.fillStyle = "rgba(255, 240, 200, 0.85)";
  ctx.beginPath();
  ctx.arc(cx + 26, topY + 46, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#312f49";
  ctx.beginPath();
  ctx.arc(cx + 31, topY + 42, 11.5, 0, Math.PI * 2);
  ctx.fill();

  // Tiny stars near top of sky
  const stars = [
    [-34, 34, 1.3],
    [-10, 26, 1.1],
    [12, 32, 0.9],
    [-22, 54, 0.8],
    [40, 62, 1.0],
    [-44, 66, 1.0],
  ];
  ctx.fillStyle = "rgba(255, 244, 214, 0.7)";
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(cx + sx, topY + sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft distant silhouette rooftops / gables
  ctx.fillStyle = "rgba(42, 27, 29, 0.65)";
  ctx.beginPath();
  ctx.moveTo(x - 10, bottomY);
  ctx.lineTo(x - 10, bottomY - 28);
  ctx.lineTo(x + 28, bottomY - 46);
  ctx.lineTo(x + 62, bottomY - 26);
  ctx.lineTo(x + 92, bottomY - 52);
  ctx.lineTo(x + w + 10, bottomY - 24);
  ctx.lineTo(x + w + 10, bottomY);
  ctx.closePath();
  ctx.fill();

  // Faint diagonal warm glow inside glass
  const glassGlow = ctx.createLinearGradient(x, topY, x + w, bottomY);
  glassGlow.addColorStop(0, "rgba(255, 224, 165, 0.14)");
  glassGlow.addColorStop(0.5, "rgba(255, 210, 140, 0.04)");
  glassGlow.addColorStop(1, "rgba(255, 200, 120, 0.2)");
  ctx.fillStyle = glassGlow;
  ctx.fillRect(x, topY, w, h);

  // Mullions (wooden crossbars)
  ctx.strokeStyle = "#2b190f";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, bottomY);
  ctx.moveTo(x, straightTop + 4);
  ctx.lineTo(x + w, straightTop + 4);
  ctx.moveTo(x, straightTop + 56);
  ctx.lineTo(x + w, straightTop + 56);
  ctx.stroke();

  // Radial spokes in arch
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, straightTop + 4);
  ctx.lineTo(cx - archR * 0.72, straightTop - archR * 0.72);
  ctx.moveTo(cx, straightTop + 4);
  ctx.lineTo(cx + archR * 0.72, straightTop - archR * 0.72);
  ctx.stroke();

  ctx.restore();

  // Outer carved wooden window frame
  ctx.save();
  traceWindowPath(6);
  ctx.strokeStyle = "#1d110a";
  ctx.lineWidth = 14;
  ctx.stroke();
  traceWindowPath(5);
  ctx.strokeStyle = "#523520";
  ctx.lineWidth = 6;
  ctx.stroke();
  traceWindowPath(1);
  ctx.strokeStyle = "#7a5131";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Wooden window sill
  ctx.fillStyle = "#3e2718";
  drawRoundedRect(ctx, x - 18, bottomY - 2, w + 36, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#6c482c";
  ctx.fillRect(x - 16, bottomY - 2, w + 32, 3);
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fillRect(x - 14, bottomY + 12, w + 28, 7);
}

function drawAtticRafters(ctx, width, height) {
  // Heavy sloped ceiling corners giving an enclosed attic roof silhouette
  const drawBeam = (x1, y1, x2, y2, thickness) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(angle);
    // Drop shadow
    ctx.fillStyle = "rgba(8, 4, 2, 0.55)";
    ctx.fillRect(0, 5, len, thickness);
    // Beam body
    const bGrad = ctx.createLinearGradient(0, 0, 0, thickness);
    bGrad.addColorStop(0, "#4e311d");
    bGrad.addColorStop(0.28, "#3a2314");
    bGrad.addColorStop(1, "#1e1109");
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, 0, len, thickness);
    // Highlight bevel
    ctx.fillStyle = "rgba(150, 100, 58, 0.25)";
    ctx.fillRect(0, 0, len, 2);
    ctx.restore();
  };

  // Dark recessed roof slope triangles at top-left and top-right
  ctx.fillStyle = "#160d08";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(250, 0);
  ctx.lineTo(0, 170);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(width - 250, 0);
  ctx.lineTo(width, 170);
  ctx.closePath();
  ctx.fill();

  // Horizontal ridge/collar beam across the top
  drawBeam(0, 0, width, 0, 26);

  // Diagonal rafters
  drawBeam(-14, 152, 232, -16, 30);
  drawBeam(width - 232, -16, width + 14, 152, 30);

  // Side vertical timber posts
  const drawPost = (x, w) => {
    const pGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    pGrad.addColorStop(0, "#1c1008");
    pGrad.addColorStop(0.3, "#3f2717");
    pGrad.addColorStop(0.75, "#2d1a0f");
    pGrad.addColorStop(1, "#140b05");
    ctx.fillStyle = pGrad;
    ctx.fillRect(x, 0, w, height);
  };
  drawPost(0, 22);
  drawPost(width - 22, 22);

  // Iron bracket plates with rivets on rafter joints
  const drawBracket = (x, y) => {
    ctx.fillStyle = "#262322";
    ctx.strokeStyle = "#4d4642";
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, x - 9, y - 9, 18, 18, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#7a7068";
    for (const [rx, ry] of [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ]) {
      ctx.beginPath();
      ctx.arc(x + rx, y + ry, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawBracket(198, 24);
  drawBracket(width - 198, 24);
  drawBracket(22, 148);
  drawBracket(width - 22, 148);
}

function drawShelfWithProps(ctx, x, y, w, propsType) {
  // Cast shadow below shelf
  ctx.fillStyle = "rgba(8, 4, 2, 0.48)";
  ctx.fillRect(x + 4, y + 10, w - 8, 8);

  // Brackets
  ctx.fillStyle = "#241913";
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 10);
  ctx.lineTo(x + 36, y + 10);
  ctx.lineTo(x + 18, y + 28);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x + w - 18, y + 10);
  ctx.lineTo(x + w - 36, y + 10);
  ctx.lineTo(x + w - 18, y + 28);
  ctx.closePath();
  ctx.fill();

  // Shelf board
  const sGrad = ctx.createLinearGradient(x, y, x, y + 10);
  sGrad.addColorStop(0, "#6c4529");
  sGrad.addColorStop(0.35, "#4a2e1a");
  sGrad.addColorStop(1, "#2a180d");
  ctx.fillStyle = sGrad;
  drawRoundedRect(ctx, x, y, w, 10, 2);
  ctx.fill();

  if (propsType === "left") {
    // Stacked antique leather books
    const books = [
      { bx: x + 16, bw: 44, bh: 10, c: "#5c2620" },
      { bx: x + 20, bw: 38, bh: 9, c: "#2f4738" },
      { bx: x + 18, bw: 42, bh: 8, c: "#3a3552" },
    ];
    let by = y;
    for (const bk of books) {
      by -= bk.bh;
      ctx.fillStyle = bk.c;
      drawRoundedRect(ctx, bk.bx, by, bk.bw, bk.bh, 1.5);
      ctx.fill();
      ctx.fillStyle = "rgba(218, 178, 96, 0.55)";
      ctx.fillRect(bk.bx + 4, by + bk.bh * 0.4, 3, 2);
      ctx.fillRect(bk.bx + bk.bw - 8, by + bk.bh * 0.4, 3, 2);
    }

    // Small glass apothecary jar with brass lid (spare screws)
    ctx.fillStyle = "rgba(195, 220, 212, 0.25)";
    ctx.strokeStyle = "rgba(235, 240, 225, 0.35)";
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, x + 78, y - 24, 18, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(176, 134, 62, 0.5)";
    ctx.fillRect(x + 80, y - 10, 14, 8);
    ctx.fillStyle = "#8a6833";
    ctx.fillRect(x + 79, y - 28, 16, 5);

    // Vintage brass oil can
    ctx.fillStyle = "#b88a3d";
    ctx.beginPath();
    ctx.arc(x + 122, y - 7, 9, Math.PI, 0);
    ctx.lineTo(x + 131, y);
    ctx.lineTo(x + 113, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#d9b166";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 122, y - 15);
    ctx.lineTo(x + 132, y - 34);
    ctx.stroke();
  } else if (propsType === "center") {
    // Antique brass mantel / bracket clock
    const mx = x + w * 0.38;
    ctx.fillStyle = "#2b160e";
    drawRoundedRect(ctx, mx - 24, y - 38, 48, 38, 16);
    ctx.fill();
    ctx.strokeStyle = "#8f6730";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Base molding
    ctx.fillStyle = "#3f2216";
    ctx.fillRect(mx - 28, y - 7, 56, 7);
    // Dial face (hands drawn live)
    ctx.fillStyle = "#ead9b7";
    ctx.beginPath();
    ctx.arc(mx, y - 21, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b88b3e";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small candle in brass holder
    const cx = x + w - 34;
    ctx.fillStyle = "#a67c37";
    ctx.fillRect(cx - 10, y - 4, 20, 4);
    ctx.fillRect(cx - 4, y - 12, 8, 8);
    ctx.fillStyle = "#e8dcc4";
    ctx.fillRect(cx - 4, y - 28, 8, 16);

    // Rolled parchment blueprint
    ctx.fillStyle = "#d8c39b";
    ctx.beginPath();
    ctx.ellipse(x + 30, y - 5, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#9c7f52";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#7a2c24";
    ctx.fillRect(x + 28, y - 10, 4, 10);
  }
}

function drawCuckooClockCabinet(ctx, cx, cy) {
  // Drop shadow
  ctx.fillStyle = "rgba(8, 4, 2, 0.55)";
  drawRoundedRect(ctx, cx - 50, cy - 60, 106, 128, 6);
  ctx.fill();

  // Main wooden chalet body
  const bodyGrad = ctx.createLinearGradient(cx - 46, cy, cx + 46, cy);
  bodyGrad.addColorStop(0, "#3b2212");
  bodyGrad.addColorStop(0.5, "#61391e");
  bodyGrad.addColorStop(1, "#331c0e");
  ctx.fillStyle = bodyGrad;
  drawRoundedRect(ctx, cx - 46, cy - 36, 92, 92, 4);
  ctx.fill();
  ctx.strokeStyle = "#24130a";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Decorative carved side leaves
  ctx.fillStyle = "#7a4a26";
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * 48, cy + 4, 8, 22, dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b170a";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Carved pediment & gable roof
  ctx.fillStyle = "#4d2c16";
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy - 26);
  ctx.lineTo(cx, cy - 82);
  ctx.lineTo(cx + 64, cy - 26);
  ctx.closePath();
  ctx.fill();

  // Scalloped roof trim
  ctx.strokeStyle = "#8a572f";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy - 24);
  ctx.lineTo(cx, cy - 84);
  ctx.lineTo(cx + 66, cy - 24);
  ctx.stroke();
  ctx.strokeStyle = "#241208";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Roof ridge crest finial
  ctx.fillStyle = "#b8873d";
  ctx.beginPath();
  ctx.arc(cx, cy - 88, 5, 0, Math.PI * 2);
  ctx.fill();

  // Little cuckoo bird shutter door under the gable
  ctx.fillStyle = "#24140b";
  drawRoundedRect(ctx, cx - 12, cy - 52, 24, 24, 10);
  ctx.fill();
  // Two hinged tiny wooden shutters
  ctx.fillStyle = "#7d4f2a";
  ctx.fillRect(cx - 11, cy - 49, 10, 20);
  ctx.fillRect(cx + 1, cy - 49, 10, 20);
  ctx.strokeStyle = "#24140b";
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 11, cy - 49, 10, 20);
  ctx.strokeRect(cx + 1, cy - 49, 10, 20);
  // Tiny brass knobs
  ctx.fillStyle = "#d9b066";
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 39, 1.4, 0, Math.PI * 2);
  ctx.arc(cx + 3, cy - 39, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Clock dial ring
  ctx.fillStyle = "#1f120a";
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#9c6b36";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Aged ivory Roman numerals ring
  drawClockDial(ctx, cx, cy + 12, 27, "#ead8b6", "#2c1b0e", true);
}

function drawGrandfatherClockCabinet(ctx, x, y, w, h) {
  const cx = x + w / 2;

  // Ground shadow
  ctx.fillStyle = "rgba(6, 3, 1, 0.6)";
  ctx.fillRect(x - 6, y + 12, w + 18, h - 8);

  // Main waist cabinet
  const cabGrad = ctx.createLinearGradient(x, y, x + w, y);
  cabGrad.addColorStop(0, "#24130a");
  cabGrad.addColorStop(0.22, "#4a2a16");
  cabGrad.addColorStop(0.75, "#3a2011");
  cabGrad.addColorStop(1, "#1c0e07");
  ctx.fillStyle = cabGrad;
  ctx.fillRect(x + 6, y + 88, w - 12, h - 134);
  ctx.strokeStyle = "#180b05";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, y + 88, w - 12, h - 134);

  // Glass pendulum viewing window
  const gx = x + 18;
  const gy = y + 104;
  const gw = w - 36;
  const gh = h - 166;
  ctx.fillStyle = "#140b06";
  drawRoundedRect(ctx, gx, gy, gw, gh, 4);
  ctx.fill();
  ctx.strokeStyle = "#7a512a";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Brass hanging weights inside glass (static behind pendulum)
  ctx.strokeStyle = "#9c814f";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, gy);
  ctx.lineTo(cx - 14, gy + 115);
  ctx.moveTo(cx + 14, gy);
  ctx.lineTo(cx + 14, gy + 92);
  ctx.stroke();

  for (const [wx, wy] of [
    [cx - 14, gy + 118],
    [cx + 14, gy + 95],
  ]) {
    const wGrad = ctx.createLinearGradient(wx - 7, wy, wx + 7, wy);
    wGrad.addColorStop(0, "#6e4f20");
    wGrad.addColorStop(0.45, "#dfba6d");
    wGrad.addColorStop(1, "#5c4018");
    ctx.fillStyle = wGrad;
    drawRoundedRect(ctx, wx - 6, wy - 20, 12, 42, 3);
    ctx.fill();
  }

  // Subtle diagonal glass reflection
  ctx.fillStyle = "rgba(255, 232, 185, 0.06)";
  ctx.beginPath();
  ctx.moveTo(gx + 4, gy + gh - 20);
  ctx.lineTo(gx + gw - 10, gy + 16);
  ctx.lineTo(gx + gw - 2, gy + 24);
  ctx.lineTo(gx + 10, gy + gh - 6);
  ctx.closePath();
  ctx.fill();

  // Carved base pedestal
  ctx.fillStyle = cabGrad;
  ctx.fillRect(x, y + h - 46, w, 46);
  ctx.strokeStyle = "#180b05";
  ctx.strokeRect(x, y + h - 46, w, 46);
  ctx.strokeStyle = "#6e4422";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 12, y + h - 34, w - 24, 22);

  // Hood / dial housing
  ctx.fillStyle = cabGrad;
  ctx.fillRect(x - 4, y + 26, w + 8, 68);
  ctx.strokeStyle = "#180b05";
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 4, y + 26, w + 8, 68);

  // Swan-neck pediment crown
  ctx.fillStyle = "#3f2312";
  ctx.beginPath();
  ctx.arc(cx - 24, y + 26, 28, Math.PI, Math.PI * 1.75);
  ctx.arc(cx + 24, y + 26, 28, Math.PI * 1.25, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#8a5a2d";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brass spire finial
  ctx.fillStyle = "#c99b49";
  ctx.beginPath();
  ctx.arc(cx, y + 12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 3, y + 8);
  ctx.lineTo(cx, y - 6);
  ctx.lineTo(cx + 3, y + 8);
  ctx.closePath();
  ctx.fill();

  // Ornate brass dial plate
  ctx.fillStyle = "#b88d42";
  drawRoundedRect(ctx, x + 8, y + 34, w - 16, 52, 6);
  ctx.fill();
  drawClockDial(ctx, cx, y + 60, 24, "#f0dfc0", "#26160b", true);
}

function drawSunburstClockBody(ctx, cx, cy, radius) {
  // Golden brass rays
  ctx.save();
  ctx.translate(cx, cy);
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    const len = i % 2 === 0 ? radius + 22 : radius + 12;
    ctx.strokeStyle = i % 2 === 0 ? "#c49642" : "#966f2c";
    ctx.lineWidth = i % 2 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (radius - 2), Math.sin(a) * (radius - 2));
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
    ctx.fillStyle = "#e0b868";
    ctx.beginPath();
    ctx.arc(Math.cos(a) * len, Math.sin(a) * len, i % 2 === 0 ? 2.8 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Cast shadow
  ctx.fillStyle = "rgba(10, 5, 2, 0.45)";
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 4, radius + 4, 0, Math.PI * 2);
  ctx.fill();

  // Brass bezel
  ctx.fillStyle = "#9c732e";
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  ctx.fill();

  drawClockDial(ctx, cx, cy, radius, "#ecdbb8", "#2b1a0d", true);
}

function drawClockDial(ctx, cx, cy, radius, faceColor, inkColor, showNumerals) {
  // Aged parchment gradient
  const grad = ctx.createRadialGradient(
    cx - radius * 0.25,
    cy - radius * 0.25,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  grad.addColorStop(0, "#f5ead2");
  grad.addColorStop(0.75, faceColor);
  grad.addColorStop(1, "#bfa376");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Inner decorative ring
  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Hour tick marks
  ctx.strokeStyle = inkColor;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isQuarter = i % 3 === 0;
    const r1 = radius * (isQuarter ? 0.72 : 0.78);
    const r2 = radius * 0.9;
    ctx.lineWidth = isQuarter ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
    ctx.stroke();
  }

  // Cardinal Roman numerals on larger dials
  if (showNumerals && radius >= 22) {
    ctx.fillStyle = inkColor;
    ctx.font = `bold ${Math.round(radius * 0.29)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labels = [
      ["XII", 0, -0.58],
      ["III", 0.58, 0.02],
      ["VI", 0, 0.6],
      ["IX", -0.58, 0.02],
    ];
    for (const [text, ox, oy] of labels) {
      ctx.fillText(text, cx + ox * radius, cy + oy * radius);
    }
  }
}

function drawHangingLampStatic(ctx, cx, bulbY) {
  // Twisted cord from ridge beam
  ctx.strokeStyle = "#1c1512";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, bulbY - 22);
  ctx.stroke();

  // Vintage brass conical shade
  ctx.fillStyle = "#8a6227";
  ctx.beginPath();
  ctx.moveTo(cx - 8, bulbY - 22);
  ctx.lineTo(cx + 8, bulbY - 22);
  ctx.lineTo(cx + 30, bulbY - 2);
  ctx.lineTo(cx - 30, bulbY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3d280f";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Rim highlight
  ctx.strokeStyle = "#e0b868";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 29, bulbY - 2);
  ctx.lineTo(cx + 29, bulbY - 2);
  ctx.stroke();

  // Warm bulb glass
  ctx.fillStyle = "#ffeab5";
  ctx.beginPath();
  ctx.arc(cx, bulbY + 3, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorkbench(ctx, width, height) {
  const topY = height - 48;
  // Soft shadow on wall behind bench edge
  ctx.fillStyle = "rgba(8, 4, 2, 0.55)";
  ctx.fillRect(0, topY - 4, width, 6);

  // Perspective wooden tabletop lip
  const topGrad = ctx.createLinearGradient(0, topY, 0, topY + 22);
  topGrad.addColorStop(0, "#6e4628");
  topGrad.addColorStop(0.55, "#4d2f1a");
  topGrad.addColorStop(1, "#331e10");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, topY, width, 22);

  // Highlight edge
  ctx.fillStyle = "rgba(210, 155, 92, 0.25)";
  ctx.fillRect(0, topY, width, 2);

  // Heavy front apron
  const frontGrad = ctx.createLinearGradient(0, topY + 22, 0, height);
  frontGrad.addColorStop(0, "#2d1a0f");
  frontGrad.addColorStop(1, "#180d07");
  ctx.fillStyle = frontGrad;
  ctx.fillRect(0, topY + 22, width, height - (topY + 22));

  // Drawer outlines with small brass knobs
  const drawerW = 180;
  for (let i = 0; i < 3; i++) {
    const dx = 90 + i * 220;
    ctx.strokeStyle = "rgba(12, 6, 3, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dx, topY + 26, drawerW, 18);
    ctx.fillStyle = "#b88b3e";
    ctx.beginPath();
    ctx.arc(dx + drawerW / 2, topY + 35, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(ctx, width, height) {
  const vig = ctx.createRadialGradient(
    width * 0.48,
    height * 0.44,
    width * 0.22,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(0.7, "rgba(10, 5, 2, 0.24)");
  vig.addColorStop(1, "rgba(8, 3, 1, 0.68)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

// --- Live animated helpers ---

function drawBrassGear(ctx, cx, cy, outerR, teeth, rotation, tint) {
  const innerR = outerR * 0.78;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  // Subtle shadow
  ctx.fillStyle = "rgba(10, 5, 2, 0.35)";
  ctx.beginPath();
  ctx.arc(2, 3, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = tint;
  ctx.strokeStyle = "#3d280e";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / (teeth * 4);
    const a2 = a0 + (Math.PI * 2) / (teeth * 2);
    const a3 = a0 + (Math.PI * 2 * 3) / (teeth * 4);
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cutout spokes
  ctx.fillStyle = "#29180d";
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * innerR * 0.48,
      Math.sin(a) * innerR * 0.48,
      outerR * 0.16,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Center brass hub
  ctx.fillStyle = "#e0bc70";
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1a0e";
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawClockHands(ctx, cx, cy, radius, hourAngle, minuteAngle, secondAngle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = "round";

  // Hour hand
  ctx.strokeStyle = "#1f1208";
  ctx.lineWidth = Math.max(1.8, radius * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hourAngle) * radius * 0.48, Math.sin(hourAngle) * radius * 0.48);
  ctx.stroke();

  // Minute hand
  ctx.lineWidth = Math.max(1.2, radius * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(minuteAngle) * radius * 0.72, Math.sin(minuteAngle) * radius * 0.72);
  ctx.stroke();

  // Second hand (antique crimson-brass needle)
  if (secondAngle !== null) {
    ctx.strokeStyle = "#9c3324";
    ctx.lineWidth = Math.max(0.8, radius * 0.03);
    ctx.beginPath();
    ctx.moveTo(-Math.cos(secondAngle) * radius * 0.18, -Math.sin(secondAngle) * radius * 0.18);
    ctx.lineTo(Math.cos(secondAngle) * radius * 0.78, Math.sin(secondAngle) * radius * 0.78);
    ctx.stroke();
  }

  // Center pin
  ctx.fillStyle = "#c99a45";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.6, radius * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPendulum(ctx, pivotX, pivotY, length, bobR, angle, color, isLeaf = false) {
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);

  ctx.strokeStyle = "#8c6930";
  ctx.lineWidth = isLeaf ? 1.8 : 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();

  if (isLeaf) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, length - bobR);
    ctx.quadraticCurveTo(bobR, length, 0, length + bobR);
    ctx.quadraticCurveTo(-bobR, length, 0, length - bobR);
    ctx.fill();
    ctx.strokeStyle = "#2b180b";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    const bGrad = ctx.createRadialGradient(-bobR * 0.3, length - bobR * 0.3, 1, 0, length, bobR);
    bGrad.addColorStop(0, "#f5d78c");
    bGrad.addColorStop(0.55, color);
    bGrad.addColorStop(1, "#6b4b1a");
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(0, length, bobR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

const DUST_MOTES = [];
function initDustMotes(width, height) {
  DUST_MOTES.length = 0;
  const rand = seededRandom(42);
  for (let i = 0; i < 36; i++) {
    DUST_MOTES.push({
      x: rand() * width,
      y: rand() * (height - 40),
      r: 0.9 + rand() * 1.8,
      vx: 4 + rand() * 7,
      vy: -2 + rand() * 6,
      phase: rand() * Math.PI * 2,
      alpha: 0.2 + rand() * 0.45,
    });
  }
}

function initAtticBackground(width, height) {
  BG_STATIC.width = width;
  BG_STATIC.height = height;
  const ctx = BG_STATIC.getContext("2d");
  const rand = seededRandom(1893);

  // 1. Aged vertical wooden planks & wainscot
  drawWoodPlanks(ctx, width, height, rand);

  // 2. Attic arched window letting in twilight sky
  drawAtticWindow(ctx, 405, 58, 128, 166);

  // 3. Heavy oak rafters, side posts, and iron brackets
  drawAtticRafters(ctx, width, height);

  // 4. Wall shelves with vintage clockmaker clutter
  drawShelfWithProps(ctx, 48, 352, 160, "left");
  drawShelfWithProps(ctx, 318, 304, 185, "center");

  // 5. Small round wall clock (left)
  drawClockDial(ctx, 108, 188, 28, "#e6d2ab", "#26150b", true);
  ctx.strokeStyle = "#4d2f18";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(108, 188, 30, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Cuckoo clock (hero vintage clock left-of-center)
  drawCuckooClockCabinet(ctx, 228, 186);

  // 7. Brass sunburst wall clock (right of window)
  drawSunburstClockBody(ctx, 578, 182, 26);

  // 8. Tall grandfather clock (right side)
  drawGrandfatherClockCabinet(ctx, 646, 86, 108, 368);

  // 9. Hanging brass pendant lamp
  drawHangingLampStatic(ctx, 526, 92);

  // 9b. Copper conduit pipes linking the 4-node attic sensor array
  ctx.strokeStyle = "#8a5c2a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(116, 268);
  ctx.lineTo(148, 268);
  ctx.lineTo(148, 414);
  ctx.moveTo(610, 268);
  ctx.lineTo(612, 414);
  ctx.stroke();

  // 10. Foreground workbench edge
  drawWorkbench(ctx, width, height);

  // 11. Warm corner vignette
  drawVignette(ctx, width, height);

  initDustMotes(width, height);
}

function getCuckooWeights(cx, cy, timeSec) {
  // Three independent weight trains with distinct moving intervals (2.6s, 4.1s, 6.3s)
  const specs = [
    { ox: -22, period: 2.6, phase: 0.0, baseLen: 64, travel: 22 },
    { ox: 0, period: 4.1, phase: 1.4, baseLen: 72, travel: 26 },
    { ox: 22, period: 6.3, phase: 2.8, baseLen: 60, travel: 20 },
  ];
  return specs.map((w) => {
    const wave = 0.5 - 0.5 * Math.cos((timeSec / w.period) * Math.PI * 2 + w.phase);
    return {
      x: cx + w.ox,
      y: cy + 56 + w.baseLen + wave * w.travel,
      radius: 9,
    };
  });
}

function drawAnimatedCuckooWeights(ctx, cx, cy, timeSec) {
  const weights = getCuckooWeights(cx, cy, timeSec);

  for (const w of weights) {
    // Brass chain
    ctx.strokeStyle = "#6e5c42";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(w.x, cy + 56);
    ctx.lineTo(w.x, w.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pine-cone weight
    ctx.fillStyle = "#4d2f18";
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 5.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b1709";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = "#8a5c32";
    ctx.beginPath();
    ctx.moveTo(w.x - 4, w.y - 4);
    ctx.lineTo(w.x + 4, w.y - 1);
    ctx.moveTo(w.x - 4, w.y + 2);
    ctx.lineTo(w.x + 4, w.y + 5);
    ctx.stroke();
  }
}

function drawAtticBackground(ctx, timeSec) {
  const width = BG_STATIC.width;
  const height = BG_STATIC.height;

  // Blit cached static attic scene
  ctx.drawImage(BG_STATIC, 0, 0);

  // Animated interlocking decorative brass gears on the left & right wall
  drawBrassGear(ctx, 294, 386, 26, 12, timeSec * 0.28, "#9c7432");
  drawBrassGear(ctx, 262, 358, 18, 9, -timeSec * (0.28 * 12) / 9 + 0.3, "#b88c42");
  drawBrassGear(ctx, 588, 288, 30, 14, -timeSec * 0.22, "#8f6829");
  drawBrassGear(ctx, 548, 314, 21, 10, timeSec * (0.22 * 14) / 10 + 0.2, "#bf9448");
  drawBrassGear(ctx, 578, 338, 14, 8, -timeSec * (0.22 * 14) / 8 + 0.1, "#7d5922");

  // Animated cuckoo clock pine-cone weights moving at different intervals
  drawAnimatedCuckooWeights(ctx, 228, 186, timeSec);

  // Animated swinging pendulums
  drawPendulum(ctx, 228, 238, 74, 8, Math.sin(timeSec * 3.1) * 0.17, "#6e421f", true);
  drawPendulum(ctx, 700, 186, 162, 13, Math.sin(timeSec * 1.9) * 0.095, "#c99a42", false);

  // Live clock hands (real local time + gentle mechanical offsets for variety)
  const now = new Date();
  const s = now.getSeconds() + now.getMilliseconds() / 1000;
  const tickSec = Math.floor(s);
  const m = now.getMinutes() + tickSec / 60;
  const h = (now.getHours() % 12) + m / 60;

  const toAngle = (frac) => frac * Math.PI * 2 - Math.PI / 2;

  // Cuckoo clock hands
  drawClockHands(ctx, 228, 198, 25, toAngle(h / 12), toAngle(m / 60), null);
  // Grandfather clock hands
  drawClockHands(ctx, 700, 146, 22, toAngle(h / 12), toAngle(m / 60), toAngle(tickSec / 60));
  // Sunburst clock hands (offset slightly like a clockmaker's shop)
  drawClockHands(ctx, 578, 182, 24, toAngle((h + 2) / 12), toAngle((m + 15) / 60), toAngle(s / 60));
  // Small left round wall clock
  drawClockHands(ctx, 108, 188, 25, toAngle((h + 5) / 12), toAngle((m + 40) / 60), null);
  // Shelf mantel clock
  drawClockHands(ctx, 388, 283, 12, toAngle((h + 9) / 12), toAngle((m + 10) / 60), null);

  // Soft diagonal twilight sunbeam shafts streaming from the attic window
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const beamGrad = ctx.createLinearGradient(355, 92, 620, height);
  beamGrad.addColorStop(0, "rgba(255, 212, 138, 0.16)");
  beamGrad.addColorStop(0.55, "rgba(242, 185, 102, 0.08)");
  beamGrad.addColorStop(1, "rgba(242, 185, 102, 0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(345, 118);
  ctx.lineTo(468, 118);
  ctx.lineTo(655, height);
  ctx.lineTo(420, height);
  ctx.closePath();
  ctx.fill();

  // Warm breathing pendant lamp glow
  const flicker = 0.94 + Math.sin(timeSec * 3.7) * 0.03 + Math.sin(timeSec * 7.3) * 0.02;
  const lampGlow = ctx.createRadialGradient(526, 98, 4, 526, 134, 210);
  lampGlow.addColorStop(0, `rgba(255, 224, 148, ${0.42 * flicker})`);
  lampGlow.addColorStop(0.35, `rgba(242, 174, 82, ${0.16 * flicker})`);
  lampGlow.addColorStop(1, "rgba(242, 160, 64, 0)");
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(526, 134, 210, 0, Math.PI * 2);
  ctx.fill();

  // Live flickering candle flame on the center shelf (x = 469, wax top y = 276)
  const cFlicker = Math.sin(timeSec * 11.2) * 0.9 + Math.sin(timeSec * 17.7) * 0.5;
  const candleGlow = ctx.createRadialGradient(469, 270, 2, 469, 270, 42);
  candleGlow.addColorStop(0, "rgba(255, 212, 122, 0.55)");
  candleGlow.addColorStop(0.45, "rgba(242, 148, 56, 0.18)");
  candleGlow.addColorStop(1, "rgba(242, 128, 36, 0)");
  ctx.fillStyle = candleGlow;
  ctx.beginPath();
  ctx.arc(469, 270, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffae3b";
  ctx.beginPath();
  ctx.moveTo(469 + cFlicker * 0.6, 261);
  ctx.quadraticCurveTo(474, 270, 469, 276);
  ctx.quadraticCurveTo(464, 270, 469 + cFlicker * 0.6, 261);
  ctx.fill();
  ctx.fillStyle = "#fff1b8";
  ctx.beginPath();
  ctx.ellipse(469, 271.5, 1.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floating golden dust motes
  for (const mote of DUST_MOTES) {
    const mx = (mote.x + timeSec * mote.vx) % width;
    const my = (mote.y + Math.sin(timeSec * 0.7 + mote.phase) * 14 + height) % (height - 30);
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 1.4 + mote.phase);
    ctx.fillStyle = `rgba(255, 232, 178, ${mote.alpha * pulse})`;
    ctx.beginPath();
    ctx.arc(mx, my, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
