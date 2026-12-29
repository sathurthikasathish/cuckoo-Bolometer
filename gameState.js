// Level 1 game state: score, countdown timer HUD, win/lose conditions, and restart.

function createGameState({
  level = 1,
  timeLimit = 60,
  pointsPerDiscovery = 200,
  timeBonusPerSec = 15,
} = {}) {
  return {
    level,
    timeLimit,
    timeLeft: timeLimit,
    score: 0,
    timeBonus: 0,
    pointsPerDiscovery,
    timeBonusPerSec,
    combo: 0,
    comboTimer: 0,
    comboWindow: 10, // seconds to chain next discovery for multiplier
    detectionProgress: 0, // 0..1 average reveal across all hidden sources
    status: "playing", // "playing" | "won" | "lost"
    foundCount: 0,
    totalCount: 5,
    prevDiscovered: new Set(),
    scorePop: 0, // 1 -> 0 brief HUD pop animation on score gain
  };
}

function resetGameState(state, nextLevel = state.level) {
  state.level = nextLevel;
  state.timeLimit = nextLevel >= 2 ? 45 : 60;
  state.timeLeft = state.timeLimit;
  if (nextLevel === 1) {
    state.score = 0;
  }
  state.timeBonus = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.detectionProgress = 0;
  state.status = "playing";
  state.foundCount = 0;
  state.prevDiscovered.clear();
  state.scorePop = 0;
}

function updateGameState(state, dt, hiddenSources, audio = null) {
  if (state.scorePop > 0) {
    state.scorePop = Math.max(0, state.scorePop - dt * 3.5);
  }
  if (state.status !== "playing") return;

  // Decay combo window timer
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) {
      state.combo = 0;
    }
  }

  // Track overall heat detection progress & award combo/triangulation points
  let found = 0;
  let revealSum = 0;
  for (const src of hiddenSources) {
    revealSum += src.discovered ? 1 : src.reveal;
    if (src.discovered) {
      found += 1;
      if (!state.prevDiscovered.has(src.name)) {
        state.prevDiscovered.add(src.name);
        state.combo = state.comboTimer > 0 ? Math.min(5, state.combo + 1) : 1;
        state.comboTimer = state.comboWindow;
        const triBonus = src.triangulated ? 100 : 0;
        state.score += state.pointsPerDiscovery * state.combo + triBonus;
        state.scorePop = 1;
        if (audio) playDiscoveryChime(audio, found);
      }
    }
  }
  state.foundCount = found;
  state.totalCount = hiddenSources.length;
  state.detectionProgress = hiddenSources.length > 0 ? revealSum / hiddenSources.length : 0;

  // Win condition: all hidden heat sources found before time expires
  if (found >= hiddenSources.length) {
    state.timeBonus = Math.ceil(state.timeLeft) * state.timeBonusPerSec;
    state.score += state.timeBonus;
    state.scorePop = 1;
    state.status = "won";
    if (audio) playWinFanfare(audio);
    return;
  }

  // Countdown timer
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (audio && state.timeLeft > 0 && state.timeLeft <= 5) {
    const sec = Math.ceil(state.timeLeft);
    if (sec !== audio.lastWarningSec) {
      audio.lastWarningSec = sec;
      playWarningTick(audio);
    }
  }
  if (state.timeLeft <= 0) {
    state.status = "lost";
    if (audio) playLoseSound(audio);
  }
}

function drawScoreTimerHUD(ctx, state, timeSec) {
  const x = 132;
  const y = 14;
  const w = 178;
  const h = 58;

  const lowTime = state.status === "playing" && state.timeLeft <= 10;
  const pulse = lowTime ? 0.65 + Math.sin(timeSec * 9) * 0.35 : 1;
  const timeFrac = Math.max(0, Math.min(1, state.timeLeft / state.timeLimit));
  const detPct = Math.round(state.detectionProgress * 100);

  ctx.save();
  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 3, w, h, 6);
  ctx.fill();

  // Dark walnut plaque with brass border
  ctx.fillStyle = "rgba(32, 19, 12, 0.9)";
  ctx.strokeStyle = lowTime ? `rgba(255, 92, 56, ${pulse})` : "#b88a3d";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Combo Badge, Score
  ctx.font = "bold 8.5px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#e6c072";
  const comboTxt = state.combo > 1 ? ` ×${state.combo}` : "";
  ctx.fillText(`LVL ${state.level}${comboTxt}`, x + 10, y + 15);

  ctx.textAlign = "right";
  ctx.fillStyle = state.scorePop > 0.1 ? "#ffe28a" : "#ebd8b7";
  ctx.fillText(`SCORE ${String(state.score).padStart(4, "0")}`, x + w - 10, y + 15);

  // Row 2: Countdown Timer + depletion bar
  ctx.textAlign = "left";
  ctx.font = "bold 7.5px Georgia, serif";
  ctx.fillStyle = "#a8906d";
  ctx.fillText("TIME", x + 10, y + 31);

  const barX = x + 44;
  const barW = 84;
  ctx.fillStyle = "#140b06";
  ctx.fillRect(barX, y + 24, barW, 7);
  ctx.fillStyle = lowTime ? "#ff5c38" : timeFrac < 0.35 ? "#e09a36" : "#6ec2ab";
  ctx.fillRect(barX + 1, y + 25, Math.max(0, (barW - 2) * timeFrac), 5);

  ctx.textAlign = "right";
  ctx.font = "bold 9.5px Georgia, serif";
  ctx.fillStyle = lowTime ? `rgba(255, 118, 82, ${pulse})` : "#ffe28a";
  ctx.fillText(`${state.timeLeft.toFixed(1)}s`, x + w - 10, y + 31);

  // Row 3: Heat Detection Progress bar
  ctx.textAlign = "left";
  ctx.font = "bold 7.5px Georgia, serif";
  ctx.fillStyle = "#a8906d";
  ctx.fillText("HEAT", x + 10, y + 47);

  ctx.fillStyle = "#140b06";
  ctx.fillRect(barX, y + 40, barW, 7);
  ctx.fillStyle = detPct >= 80 ? "#ffe28a" : "#e69a3c";
  ctx.fillRect(barX + 1, y + 41, Math.max(0, (barW - 2) * state.detectionProgress), 5);

  ctx.textAlign = "right";
  ctx.font = "bold 8.5px Georgia, serif";
  ctx.fillStyle = "#f2d89b";
  ctx.fillText(`${detPct}%`, x + w - 10, y + 47);

  ctx.restore();
}

function drawEndOverlay(ctx, state, width, height, timeSec = 0) {
  if (state.status === "playing") return;

  const isWin = state.status === "won";
  const pulse = 0.72 + Math.sin(timeSec * 4.5) * 0.28;

  ctx.save();
  // Dimmed backdrop
  ctx.fillStyle = "rgba(10, 5, 2, 0.68)";
  ctx.fillRect(0, 0, width, height);

  const w = 340;
  const h = 196;
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;

  // Plaque shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 6, w, h, 10);
  ctx.fill();

  // Walnut & brass modal
  ctx.fillStyle = "#24150d";
  ctx.strokeStyle = isWin ? "#f2cf78" : "#d95b38";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  // Title
  ctx.textAlign = "center";
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillStyle = isWin ? "#ffe28a" : "#ff8d6b";
  const titleText = isWin
    ? state.level >= 2
      ? "LEVEL 2 VICTORY!"
      : "LEVEL 1 COMPLETE!"
    : "GAME OVER";
  ctx.fillText(titleText, width / 2, y + 42);

  // Subtitle on game over
  if (!isWin) {
    ctx.font = "11px Georgia, serif";
    ctx.fillStyle = "#d9a282";
    ctx.fillText(`Level ${state.level} — Time's Up`, width / 2, y + 58);
  }

  // Summary stats
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "#ebd8b7";
  ctx.fillText(
    `Anomalies Found: ${state.foundCount} / ${state.totalCount}`,
    width / 2,
    y + 78
  );

  if (isWin) {
    ctx.fillText(
      `Time Bonus: +${state.timeBonus}  (${Math.ceil(state.timeLeft)}s left)`,
      width / 2,
      y + 102
    );
  }

  ctx.font = "bold 16px Georgia, serif";
  ctx.fillStyle = "#f5d78c";
  ctx.fillText(`Final Score: ${state.score}`, width / 2, y + (isWin ? 132 : 114));

  // Action prompt
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillStyle = `rgba(242, 208, 128, ${pulse})`;
  const promptText = isWin
    ? state.level === 1
      ? "Press R or Click for Level 2"
      : "Press R or Click to Play Again"
    : "Press R or Click to Restart";
  ctx.fillText(promptText, width / 2, y + 168);

  ctx.restore();
}
