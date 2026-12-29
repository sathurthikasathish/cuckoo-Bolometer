// Procedural Web Audio API sound effects for Cuckoo Bolometer (works offline via file://).
// Unlocks automatically on first user gesture; press M to mute/unmute.

function createGameAudio() {
  return {
    ctx: null,
    muted: false,
    lastPendulumSign: 0,
    lastWarningSec: -1,
  };
}

function unlockAudio(audio) {
  if (audio.muted) return;
  if (!audio.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audio.ctx = new AudioCtx();
    }
  }
  if (audio.ctx && audio.ctx.state === "suspended") {
    audio.ctx.resume().catch(() => {});
  }
}

function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

function playTone(audio, freq, duration, type = "sine", gainVal = 0.12, delay = 0) {
  if (audio.muted || !audio.ctx || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime + delay;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playTickTock(audio, isTick) {
  playTone(audio, isTick ? 920 : 680, 0.035, "triangle", 0.035);
}

function playDiscoveryChime(audio, foundIndex) {
  const base = 440 + foundIndex * 55;
  playTone(audio, base, 0.16, "triangle", 0.12, 0);
  playTone(audio, base * 1.25, 0.22, "sine", 0.11, 0.07);
}

function playWarningTick(audio) {
  playTone(audio, 740, 0.06, "square", 0.04);
}

function playWinFanfare(audio) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(audio, n, 0.28, "triangle", 0.12, idx * 0.09);
  });
}

function playLoseSound(audio) {
  const notes = [392.0, 349.23, 311.13, 261.63];
  notes.forEach((n, idx) => {
    playTone(audio, n, 0.24, "sawtooth", 0.06, idx * 0.11);
  });
}

function playCollisionSound(audio) {
  playTone(audio, 175, 0.11, "triangle", 0.14, 0);
}
