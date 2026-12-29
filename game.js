const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const statusPill = document.getElementById("status-pill");
const spoolPill = document.getElementById("spool-pill");
const windPill = document.getElementById("wind-pill");
const tempPill = document.getElementById("temp-pill");
const inkPill = document.getElementById("ink-pill");
const seamPill = document.getElementById("seam-pill");
const sealPill = document.getElementById("seal-pill");
const progressPill = document.getElementById("progress-pill");
const scorePill = document.getElementById("score-pill");
const levelBar = document.getElementById("level-bar");

const uiOverlay = document.getElementById("ui-overlay");
const menuScreen = document.getElementById("menu-screen");
const levelsScreen = document.getElementById("levels-screen");
const instructionsScreen = document.getElementById("instructions-screen");
const levelGrid = document.getElementById("level-grid");
const menuBtn = document.getElementById("menu-btn");
const soundBtn = document.getElementById("sound-btn");
const btnPlay = document.getElementById("btn-play");
const btnLevels = document.getElementById("btn-levels");
const btnInstructions = document.getElementById("btn-instructions");
const btnLevelsBack = document.getElementById("btn-levels-back");
const btnInstBack = document.getElementById("btn-inst-back");
const victoryScreen = document.getElementById("victory-screen");
const gameoverScreen = document.getElementById("gameover-screen");
const victoryTitle = document.getElementById("victory-title");
const btnNextLevel = document.getElementById("btn-next-level");
const btnVictoryReplay = document.getElementById("btn-victory-replay");
const btnVictoryMenu = document.getElementById("btn-victory-menu");
const btnGameoverRetry = document.getElementById("btn-gameover-retry");
const btnGameoverMenu = document.getElementById("btn-gameover-menu");

const W = canvas.width;
const H = canvas.height;

const audio = {
  ctx: null,
  enabled: true,
  musicTimer: null,
  step: 0,
  lastMoveSfx: 0,
  lastWindSfx: 0,
  notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // C major pentatonic
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    if (this.enabled && !this.musicTimer) {
      this.startMusic();
    }
  },
  playTone(freq, duration = 0.14, type = "sine", vol = 0.06) {
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  startMusic() {
    if (this.musicTimer) return;
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.ctx) return;
      const freq = this.notes[this.step % this.notes.length];
      this.playTone(freq, 0.7, "sine", 0.025);
      this.step = (this.step + 2) % this.notes.length;
    }, 900);
  },
  toggle() {
    this.enabled = !this.enabled;
    if (soundBtn) soundBtn.textContent = this.enabled ? "Sound: On" : "Sound: Off";
    if (this.enabled) {
      this.init();
    }
  },
  playMove() {
    const now = performance.now();
    if (now - this.lastMoveSfx > 180) {
      this.lastMoveSfx = now;
      this.playTone(175, 0.05, "sine", 0.02);
    }
  },
  playWind() {
    const now = performance.now();
    if (now - this.lastWindSfx > 140) {
      this.lastWindSfx = now;
      this.playTone(520, 0.04, "triangle", 0.025);
    }
  },
};

const keys = new Set();

function createBobbin(x, y, wound = 0.75) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 18,
    friction: 0.93,
    tethered: false,
    inkActive: true,
    wound, // 0..1 silk thread wound around this bobbin unit
    spin: 0,
    prevAngleToPlayer: null,
  };
}

const LEVELS = [
  {
    name: "Level 1: First Thread",
    playerStart: { x: 150, y: H / 2 },
    bobbins: [{ x: 330, y: H / 2, wound: 0.85 }],
    seal: { x: 740, y: H / 2 },
    seamPattern: [
      { x: 330, y: H / 2 },
      { x: 460, y: 185 },
      { x: 600, y: 185 },
      { x: 740, y: H / 2 },
    ],
    inkSpills: [{ x: 520, y: 340, radius: 38 }],
  },
  {
    name: "Level 2: Ink Garden",
    playerStart: { x: 130, y: H / 2 },
    bobbins: [{ x: 270, y: H / 2, wound: 0.85 }],
    seal: { x: 760, y: H / 2 },
    seamPattern: [
      { x: 270, y: H / 2 },
      { x: 400, y: 145 },
      { x: 530, y: 270 },
      { x: 650, y: 145 },
      { x: 760, y: H / 2 },
    ],
    inkSpills: [
      { x: 340, y: 340, radius: 42 },
      { x: 470, y: 160, radius: 36 },
      { x: 590, y: 350, radius: 44 },
      { x: 670, y: 270, radius: 34 },
    ],
  },
  {
    name: "Level 3: Monsoon & Frost",
    playerStart: { x: 140, y: 160 },
    bobbins: [{ x: 260, y: 160, wound: 0.9 }],
    seal: { x: 750, y: 380 },
    seamPattern: [
      { x: 260, y: 160 },
      { x: 420, y: 160 },
      { x: 560, y: 260 },
      { x: 660, y: 380 },
      { x: 750, y: 380 },
    ],
    inkSpills: [
      { x: 380, y: 330, radius: 40 },
      { x: 600, y: 150, radius: 38 },
    ],
    initialWind: { x: 1, y: 0, label: "East" },
    initialTempPhase: -1.5,
  },
  {
    name: "Level 4: Master's Scroll",
    playerStart: { x: 110, y: 420 },
    bobbins: [{ x: 210, y: 420, wound: 0.7 }],
    seal: { x: 780, y: 120 },
    seamPattern: [
      { x: 210, y: 420 },
      { x: 320, y: 200 },
      { x: 460, y: 390 },
      { x: 600, y: 160 },
      { x: 710, y: 310 },
      { x: 780, y: 120 },
    ],
    inkSpills: [
      { x: 270, y: 310, radius: 44 },
      { x: 400, y: 270, radius: 46 },
      { x: 530, y: 270, radius: 46 },
      { x: 650, y: 250, radius: 42 },
      { x: 710, y: 410, radius: 38 },
    ],
    initialSpoolEnergy: 55,
  },
  {
    name: "Level 5: Grand Finale",
    playerStart: { x: 100, y: H / 2 },
    bobbins: [
      { x: 200, y: 150, wound: 0.6 },
      { x: 200, y: 390, wound: 0.45 },
    ],
    seal: { x: 800, y: H / 2 },
    seamPattern: [
      { x: 200, y: 150 },
      { x: 340, y: 110 },
      { x: 450, y: 270 },
      { x: 560, y: 420 },
      { x: 680, y: 270 },
      { x: 740, y: 130 },
      { x: 800, y: H / 2 },
    ],
    inkSpills: [
      { x: 280, y: 270, radius: 44 },
      { x: 400, y: 180, radius: 40 },
      { x: 420, y: 390, radius: 44 },
      { x: 560, y: 180, radius: 44 },
      { x: 640, y: 360, radius: 42 },
      { x: 730, y: 240, radius: 36 },
    ],
    initialWind: { x: 0, y: -1, label: "North" },
    initialTempPhase: 1.5,
    initialSpoolEnergy: 45,
  },
];

const PROGRESS_KEY = "calligraphy_bobbin_progress";

function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
        currentLevel: Math.max(1, Number(parsed.currentLevel) || 1),
      };
    }
  } catch (_) {}
  return { unlockedLevel: 1, completedLevels: [], currentLevel: 1 };
}

function saveProgress() {
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      unlockedLevel: state.unlockedLevel,
      completedLevels: state.completedLevels,
      currentLevel: state.level,
    })
  );
}

const saved = loadProgress();

const state = {
  level: Math.min(saved.currentLevel, saved.unlockedLevel),
  unlockedLevel: saved.unlockedLevel,
  completedLevels: saved.completedLevels,
  levelComplete: false,
  gameOver: false,
  score: 0,
  player: {
    x: 150,
    y: H / 2,
    vx: 0,
    vy: 0,
    radius: 16,
    accel: 1650,
    maxSpeed: 290,
    damping: 10,
    facing: 0,
  },
  bobbins: [createBobbin(330, H / 2, 0.85)],
  activeBobbinIndex: 0,
  spoolEnergy: 100,
  maxSpoolEnergy: 100,
  seal: {
    x: 740,
    y: H / 2,
    radius: 30,
    activated: false,
    pulse: 0,
  },
  seamPattern: [
    { x: 330, y: H / 2, done: false },
    { x: 460, y: 185, done: false },
    { x: 600, y: 185, done: false },
    { x: 740, y: H / 2, done: false },
  ],
  inkSpills: [
    { x: 520, y: 340, radius: 38 },
  ],
  wind: {
    x: 0,
    y: 0,
    strength: 0.12,
    label: "Calm",
  },
  temperature: {
    phase: 0,
    value: 0, // -1 (Cold) to +1 (Hot)
    label: "Neutral",
  },
  windStreaks: [],
  inkTrail: [],
  inkStrokes: [],
};

function renderLevelBar() {
  if (!levelBar) return;
  levelBar.innerHTML = "";
  LEVELS.forEach((_, idx) => {
    const num = idx + 1;
    const isDone = state.completedLevels.includes(num);
    const btn = document.createElement("button");
    btn.className = "level-btn" + (state.level === num ? " active" : "");
    btn.disabled = num > state.unlockedLevel;
    btn.textContent =
      num <= state.unlockedLevel
        ? `Level ${num}${isDone ? " ✓" : ""}`
        : `Level ${num} 🔒`;
    btn.addEventListener("click", () => {
      if (num <= state.unlockedLevel) loadLevel(num);
    });
    levelBar.appendChild(btn);
  });
}

function loadLevel(levelNum) {
  if (levelNum > state.unlockedLevel) return;
  const cfg = LEVELS[levelNum - 1] || LEVELS[0];
  state.level = levelNum;
  state.levelComplete = false;
  state.gameOver = false;
  state.score = 0;
  state.player.x = cfg.playerStart.x;
  state.player.y = cfg.playerStart.y;
  state.player.vx = 0;
  state.player.vy = 0;

  state.bobbins = cfg.bobbins.map((b) => createBobbin(b.x, b.y, b.wound));
  state.activeBobbinIndex = 0;
  state.spoolEnergy =
    cfg.initialSpoolEnergy !== undefined ? cfg.initialSpoolEnergy : state.maxSpoolEnergy;

  state.seal.x = cfg.seal.x;
  state.seal.y = cfg.seal.y;
  state.seal.activated = false;
  state.seamPattern = cfg.seamPattern.map((n) => ({ x: n.x, y: n.y, done: false }));
  state.inkSpills = cfg.inkSpills.map((s) => ({ ...s }));

  state.wind.x = cfg.initialWind ? cfg.initialWind.x : 0;
  state.wind.y = cfg.initialWind ? cfg.initialWind.y : 0;
  state.wind.label = cfg.initialWind ? cfg.initialWind.label : "Calm";
  state.temperature.phase = cfg.initialTempPhase !== undefined ? cfg.initialTempPhase : 0;
  state.temperature.value = Math.sin(state.temperature.phase);
  state.temperature.label = "Neutral";
  state.windStreaks = [];
  state.inkTrail = [];
  state.inkStrokes = [];
  saveProgress();
  updateHUD();
  renderLevelBar();
}

function resetGame() {
  loadLevel(state.level);
}

function getActiveBobbin() {
  return state.bobbins[state.activeBobbinIndex];
}

function updateHUD() {
  const b = getActiveBobbin();
  const pct = Math.round(b.wound * 100);
  statusPill.textContent = b.tethered ? `Thread: Tethered (${pct}%)` : `Thread: Ready (${pct}%)`;
  spoolPill.textContent = `Spool: ${Math.round(state.spoolEnergy)}%`;
  windPill.textContent = `Wind: ${state.wind.label}`;
  tempPill.textContent = `Temp: ${state.temperature.label}`;
  inkPill.textContent = b.inkActive ? "Ink Stroke: On" : "Ink Stroke: Off";
  const seamDone = state.seamPattern.filter((n) => n.done).length;
  const seamTotal = state.seamPattern.length;
  seamPill.textContent =
    seamDone === seamTotal ? "Seam: Complete!" : `Seam: ${seamDone} / ${seamTotal}`;
  sealPill.textContent = state.seal.activated ? "Seals: 1 / 1" : "Seals: 0 / 1";
  if (progressPill) {
    progressPill.textContent = `Progress: ${state.completedLevels.length} / ${LEVELS.length}`;
  }
  if (scorePill) {
    scorePill.textContent = `Score: ${state.score}`;
  }
}

window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
    e.preventDefault();
  }
  if (code === "Space" && !e.repeat) {
    audio.init();
    // Find nearest bobbin unit to tether/untether
    let nearestIdx = 0;
    let nearestDist = Infinity;
    state.bobbins.forEach((b, idx) => {
      const d = Math.hypot(state.player.x - b.x, state.player.y - b.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = idx;
      }
    });
    const current = getActiveBobbin();
    if (current.tethered) {
      current.tethered = false;
      current.prevAngleToPlayer = null;
      audio.playTone(330, 0.1, "triangle", 0.05);
    } else if (state.spoolEnergy > 5) {
      state.activeBobbinIndex = nearestIdx;
      state.bobbins[nearestIdx].tethered = true;
      state.bobbins[nearestIdx].prevAngleToPlayer = Math.atan2(
        state.player.y - state.bobbins[nearestIdx].y,
        state.player.x - state.bobbins[nearestIdx].x
      );
      audio.playTone(440, 0.12, "triangle", 0.05);
    }
    updateHUD();
  }
  if (code === "KeyE" && !e.repeat) {
    const nextInk = !getActiveBobbin().inkActive;
    state.bobbins.forEach((b) => {
      b.inkActive = nextInk;
    });
    updateHUD();
  }
  if (code === "KeyI" && !e.repeat) {
    state.wind.x = 0;
    state.wind.y = -1;
    state.wind.label = "North";
    updateHUD();
  }
  if (code === "KeyK" && !e.repeat) {
    state.wind.x = 0;
    state.wind.y = 1;
    state.wind.label = "South";
    updateHUD();
  }
  if (code === "KeyJ" && !e.repeat) {
    state.wind.x = -1;
    state.wind.y = 0;
    state.wind.label = "West";
    updateHUD();
  }
  if (code === "KeyL" && !e.repeat) {
    state.wind.x = 1;
    state.wind.y = 0;
    state.wind.label = "East";
    updateHUD();
  }
  if (code === "KeyU" && !e.repeat) {
    state.wind.x = 0;
    state.wind.y = 0;
    state.wind.label = "Calm";
    updateHUD();
  }
  if (code === "KeyR" && !e.repeat) {
    resetGame();
    hideMenu();
  }
  if ((code === "KeyN" || code === "Enter") && !e.repeat && state.levelComplete) {
    const next = state.level < LEVELS.length ? state.level + 1 : 1;
    if (next <= state.unlockedLevel) {
      loadLevel(next);
      hideMenu();
    }
  }
  keys.add(code);
});

canvas.addEventListener("mousedown", (e) => {
  audio.init();
  const rect = canvas.getBoundingClientRect();
  const scaleX = W / rect.width;
  const scaleY = H / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;

  const b = getActiveBobbin();
  const dx = mx - b.x;
  const dy = my - b.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1) {
    const impulse = Math.min(12, Math.max(5, dist * 0.04));
    b.vx += (dx / dist) * impulse;
    b.vy += (dy / dist) * impulse;
    audio.playTone(220, 0.08, "sine", 0.05);
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

function lerpAngle(current, target, factor) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

function update(dt) {
  if (state.levelComplete || state.gameOver) return;
  const p = state.player;
  const s = state.seal;

  let ax = 0;
  let ay = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) ay -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) ay += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ax -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ax += 1;

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    p.vx += ax * p.accel * dt;
    p.vy += ay * p.accel * dt;

    const targetAngle = Math.atan2(ay, ax);
    p.facing = lerpAngle(p.facing, targetAngle, Math.min(1, dt * 14));
    audio.playMove();

    if (Math.random() < 0.45) {
      state.inkTrail.push({
        x: p.x - ax * 10,
        y: p.y - ay * 10,
        r: 2 + Math.random() * 3,
        alpha: 0.35,
      });
    }
  } else {
    const damp = Math.exp(-p.damping * dt);
    p.vx *= damp;
    p.vy *= damp;
  }

  // Clamp to maxSpeed
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > p.maxSpeed) {
    p.vx = (p.vx / speed) * p.maxSpeed;
    p.vy = (p.vy / speed) * p.maxSpeed;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Keep player inside parchment margins
  const margin = 36;
  p.x = Math.max(margin, Math.min(W - margin, p.x));
  p.y = Math.max(margin, Math.min(H - margin, p.y));

  // Ink spills block the player's path
  for (const spill of state.inkSpills) {
    const dx = p.x - spill.x;
    const dy = p.y - spill.y;
    const dist = Math.hypot(dx, dy);
    const minDist = p.radius + spill.radius;
    if (dist > 0 && dist < minDist) {
      const overlap = minDist - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      p.x += nx * overlap;
      p.y += ny * overlap;
      p.vx *= 0.4;
      p.vy *= 0.4;
    }
  }

  // Temperature cycle: oscillates between Cold (-1) and Hot (+1)
  state.temperature.phase += dt * 0.45;
  state.temperature.value = Math.sin(state.temperature.phase);
  if (state.temperature.value > 0.35) {
    state.temperature.label = "Hot (Loose)";
  } else if (state.temperature.value < -0.35) {
    state.temperature.label = "Cold (Tight)";
  } else {
    state.temperature.label = "Neutral";
  }

  // Spool energy drain & regeneration
  const anyTethered = state.bobbins.some((b) => b.tethered);
  if (anyTethered) {
    state.spoolEnergy = Math.max(0, state.spoolEnergy - 8 * dt);
    if (state.spoolEnergy <= 0) {
      state.bobbins.forEach((b) => {
        b.tethered = false;
        b.prevAngleToPlayer = null;
      });
      state.gameOver = true;
      audio.playTone(196, 0.28, "sawtooth", 0.05);
      showScreen(gameoverScreen);
      return;
    }
  } else {
    state.spoolEnergy = Math.min(state.maxSpoolEnergy, state.spoolEnergy + 12 * dt);
  }
  updateHUD();

  // Update each bobbin unit and its thread winding
  for (const b of state.bobbins) {
    if (b.tethered) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dist = Math.hypot(dx, dy);
      // Cold tightens tension (stronger pull); Hot loosens tension (softer pull)
      const tensionFactor = 1 - state.temperature.value * 0.45;
      if (dist > 60) {
        const pull = (dist - 60) * 0.008 * tensionFactor;
        b.vx += (dx / dist) * pull;
        b.vy += (dy / dist) * pull;
      }

      // Wind thread around bobbin as player orbits it
      const angle = Math.atan2(dy, dx);
      if (b.prevAngleToPlayer !== null) {
        let dAngle = angle - b.prevAngleToPlayer;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        b.wound = Math.max(0.05, Math.min(1, b.wound + Math.abs(dAngle) * 0.08));
        if (Math.abs(dAngle) > 0.02) {
          audio.playWind();
        }
      }
      b.prevAngleToPlayer = angle;
    }

    // Gentle player-bobbin collision
    const cdx = b.x - p.x;
    const cdy = b.y - p.y;
    const cdist = Math.hypot(cdx, cdy);
    const minDist = p.radius + b.radius;
    if (cdist > 0 && cdist < minDist) {
      const overlap = minDist - cdist;
      const nx = cdx / cdist;
      const ny = cdy / cdist;
      b.x += nx * overlap * 0.6;
      b.y += ny * overlap * 0.6;
      b.vx += nx * 0.9;
      b.vy += ny * 0.9;
    }

    const prevBx = b.x;
    const prevBy = b.y;

    // Apply wind force to bobbin
    b.vx += state.wind.x * state.wind.strength;
    b.vy += state.wind.y * state.wind.strength;

    b.vx *= b.friction;
    b.vy *= b.friction;
    b.x += b.vx;
    b.y += b.vy;
    const bSpeed = Math.hypot(b.vx, b.vy);
    b.spin += bSpeed * 0.05;

    b.x = Math.max(margin, Math.min(W - margin, b.x));
    b.y = Math.max(margin, Math.min(H - margin, b.y));

    // Paint calligraphy ink stroke when bobbin is moving, ink is active, and spool has energy
    if (b.inkActive && bSpeed > 0.35 && state.spoolEnergy > 0) {
      state.spoolEnergy = Math.max(0, state.spoolEnergy - bSpeed * 0.04);
      const width = Math.max(2.5, Math.min(10, 9 - bSpeed * 0.45));
      state.inkStrokes.push({
        x1: prevBx,
        y1: prevBy,
        x2: b.x,
        y2: b.y,
        w: width,
      });
      if (state.inkStrokes.length > 1400) {
        state.inkStrokes.shift();
      }
    }

    // Check if any bobbin unit rests on the ink seal
    const sdist = Math.hypot(b.x - s.x, b.y - s.y);
    if (!s.activated && sdist < s.radius - 4) {
      s.activated = true;
      state.score += 250;
      updateHUD();
    }

    // Check seam pattern nodes
    for (const node of state.seamPattern) {
      if (!node.done && Math.hypot(b.x - node.x, b.y - node.y) < b.radius + 12) {
        node.done = true;
        state.score += 100;
        audio.playTone(587.33, 0.18, "sine", 0.06);
        updateHUD();
      }
    }
  }

  // Check level completion & save progress
  if (!state.levelComplete && state.seal.activated && state.seamPattern.every((n) => n.done)) {
    state.levelComplete = true;
    audio.playTone(523.25, 0.2, "triangle", 0.06);
    setTimeout(() => audio.playTone(659.25, 0.25, "triangle", 0.06), 120);
    setTimeout(() => audio.playTone(783.99, 0.35, "triangle", 0.06), 240);
    if (!state.completedLevels.includes(state.level)) {
      state.completedLevels.push(state.level);
    }
    if (state.level >= state.unlockedLevel && state.level < LEVELS.length) {
      state.unlockedLevel = state.level + 1;
    }
    saveProgress();
    updateHUD();
    renderLevelBar();
    if (victoryTitle) victoryTitle.textContent = `Level ${state.level} Complete!`;
    if (btnNextLevel) {
      btnNextLevel.style.display = state.level < LEVELS.length ? "block" : "none";
    }
    showScreen(victoryScreen);
  }
  s.pulse += 0.05;

  // Update wind streak particles
  if ((state.wind.x !== 0 || state.wind.y !== 0) && Math.random() < 0.35) {
    state.windStreaks.push({
      x: state.wind.x > 0 ? 25 : state.wind.x < 0 ? W - 25 : 30 + Math.random() * (W - 60),
      y: state.wind.y > 0 ? 25 : state.wind.y < 0 ? H - 25 : 30 + Math.random() * (H - 60),
      len: 18 + Math.random() * 24,
      alpha: 0.32,
    });
  }
  for (let i = state.windStreaks.length - 1; i >= 0; i--) {
    const ws = state.windStreaks[i];
    ws.x += state.wind.x * 260 * dt;
    ws.y += state.wind.y * 260 * dt;
    ws.alpha -= 0.004;
    if (ws.alpha <= 0 || ws.x < 10 || ws.x > W - 10 || ws.y < 10 || ws.y > H - 10) {
      state.windStreaks.splice(i, 1);
    }
  }

  // Fade ink trail
  for (let i = state.inkTrail.length - 1; i >= 0; i--) {
    state.inkTrail[i].alpha -= 0.005;
    if (state.inkTrail[i].alpha <= 0) {
      state.inkTrail.splice(i, 1);
    }
  }
}

function drawParchmentGrid() {
  ctx.save();
  ctx.strokeStyle = "rgba(74, 63, 53, 0.08)";
  ctx.lineWidth = 1;

  for (let x = 60; x < W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, H - 20);
    ctx.stroke();
  }
  for (let y = 60; y < H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(W - 20, y);
    ctx.stroke();
  }

  // Outer calligraphy border
  ctx.strokeStyle = "rgba(184, 55, 40, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Subtle level title watermark on parchment
  const cfg = LEVELS[state.level - 1];
  if (cfg) {
    ctx.fillStyle = "rgba(74, 63, 53, 0.42)";
    ctx.font = "600 14px 'Cinzel', Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(cfg.name, 34, 42);
  }
  ctx.restore();
}

function drawInkSpills() {
  for (const spill of state.inkSpills) {
    ctx.save();
    ctx.translate(spill.x, spill.y);

    // Outer bleed
    ctx.fillStyle = "rgba(30, 25, 21, 0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, spill.radius + 6, 0, Math.PI * 2);
    ctx.fill();

    // Main sumi ink puddle
    ctx.fillStyle = "rgba(26, 21, 18, 0.88)";
    ctx.beginPath();
    ctx.arc(0, 0, spill.radius, 0, Math.PI * 2);
    ctx.fill();

    // Glossy highlight
    ctx.fillStyle = "rgba(244, 234, 210, 0.14)";
    ctx.beginPath();
    ctx.arc(-spill.radius * 0.28, -spill.radius * 0.28, spill.radius * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawSeamPattern() {
  const nodes = state.seamPattern;
  if (nodes.length === 0) return;

  ctx.save();
  // Guide dashed line
  ctx.strokeStyle = "rgba(74, 63, 53, 0.32)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < nodes.length; i++) {
    ctx.lineTo(nodes[i].x, nodes[i].y);
  }
  ctx.stroke();

  // Completed stitched segments
  ctx.setLineDash([]);
  ctx.strokeStyle = "#b83728";
  ctx.lineWidth = 3;
  for (let i = 0; i < nodes.length - 1; i++) {
    if (nodes[i].done && nodes[i + 1].done) {
      ctx.beginPath();
      ctx.moveTo(nodes[i].x, nodes[i].y);
      ctx.lineTo(nodes[i + 1].x, nodes[i + 1].y);
      ctx.stroke();
    }
  }

  // Seam nodes
  for (const node of nodes) {
    ctx.beginPath();
    ctx.arc(node.x, node.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = node.done ? "#b83728" : "rgba(244, 234, 210, 0.85)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = node.done ? "#4a2e1b" : "rgba(184, 55, 40, 0.65)";
    ctx.stroke();
  }
  ctx.restore();
}

function drawSeal() {
  const s = state.seal;
  ctx.save();
  ctx.translate(s.x, s.y);

  const glow = s.activated ? 1 : 0.45 + Math.sin(s.pulse) * 0.15;
  ctx.strokeStyle = s.activated
    ? "rgba(184, 55, 40, 0.95)"
    : `rgba(184, 55, 40, ${glow})`;
  ctx.lineWidth = s.activated ? 3 : 2;
  ctx.setLineDash(s.activated ? [] : [6, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = s.activated ? "rgba(184, 55, 40, 0.16)" : "rgba(184, 55, 40, 0.06)";
  ctx.fill();

  ctx.fillStyle = s.activated ? "#b83728" : "rgba(184, 55, 40, 0.65)";
  ctx.font = "600 18px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("印", 0, 1);

  ctx.restore();
}

function drawThread() {
  const p = state.player;
  for (const b of state.bobbins) {
    if (!b.tethered) continue;

    ctx.save();
    if (state.temperature.value > 0.35) {
      ctx.strokeStyle = "#d95b26"; // Hot: warm loose thread
    } else if (state.temperature.value < -0.35) {
      ctx.strokeStyle = "#3a6ea5"; // Cold: tight crisp thread
    } else {
      ctx.strokeStyle = "#b83728"; // Neutral: vermilion
    }
    ctx.lineWidth = state.temperature.value < -0.35 ? 3 : 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    const midX = (p.x + b.x) / 2 + state.wind.x * 36;
    const midY = (p.y + b.y) / 2 + 12 + state.wind.y * 36;
    ctx.quadraticCurveTo(midX, midY, b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWindStreaks() {
  if (state.windStreaks.length === 0) return;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  for (const ws of state.windStreaks) {
    ctx.strokeStyle = `rgba(74, 63, 53, ${ws.alpha})`;
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y);
    ctx.lineTo(ws.x - state.wind.x * ws.len, ws.y - state.wind.y * ws.len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBobbin(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.spin);

  // Wooden spool base
  ctx.fillStyle = "#5c3921";
  ctx.beginPath();
  ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
  ctx.fill();

  // Wound silk thread layers proportional to b.wound
  const threadWidth = 2 + b.wound * 7;
  ctx.strokeStyle = "#b83728";
  ctx.lineWidth = threadWidth;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius - 6, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle gold highlight on wound thread
  ctx.strokeStyle = "rgba(228, 193, 111, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius - 6, 0, Math.PI * 2 * b.wound);
  ctx.stroke();

  // Center pin
  ctx.fillStyle = "#e8d8b5";
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlayer() {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.facing);

  // Soft ink-spirit aura
  ctx.fillStyle = "rgba(30, 25, 21, 0.14)";
  ctx.beginPath();
  ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2);
  ctx.fill();

  // Ink-spirit body
  ctx.fillStyle = "#1e1915";
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // Brush nib indicator
  ctx.fillStyle = "#f4ead2";
  ctx.beginPath();
  ctx.arc(7, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawParchmentGrid();
  drawInkSpills();
  drawSeamPattern();
  drawSeal();

  // Persistent calligraphy ink strokes from bobbin
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(30, 25, 21, 0.78)";
  for (const st of state.inkStrokes) {
    ctx.lineWidth = st.w;
    ctx.beginPath();
    ctx.moveTo(st.x1, st.y1);
    ctx.lineTo(st.x2, st.y2);
    ctx.stroke();
  }
  ctx.restore();

  // Ink trail
  for (const dot of state.inkTrail) {
    ctx.fillStyle = `rgba(30, 25, 21, ${dot.alpha})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWindStreaks();
  drawThread();
  for (const b of state.bobbins) {
    drawBobbin(b);
  }
  drawPlayer();

  if (state.levelComplete) {
    ctx.save();
    ctx.fillStyle = "rgba(30, 25, 21, 0.72)";
    ctx.fillRect(W / 2 - 190, H / 2 - 58, 380, 116);
    ctx.strokeStyle = "#c59b43";
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 190, H / 2 - 58, 380, 116);

    ctx.fillStyle = "#f4ead2";
    ctx.font = "700 26px 'Cinzel', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(`Level ${state.level} Complete!`, W / 2, H / 2 - 10);

    ctx.fillStyle = "#e8d8b5";
    ctx.font = "500 17px 'Cormorant Garamond', Georgia, serif";
    const prompt =
      state.level < LEVELS.length
        ? "Press N / Enter for Level 2, or R to replay"
        : "Press R to replay, or N for Level 1";
    ctx.fillText(prompt, W / 2, H / 2 + 24);
    ctx.restore();
  }
}

let lastTime = performance.now();

function loop(now = performance.now()) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

function showScreen(screen) {
  uiOverlay.classList.remove("hidden");
  menuScreen.classList.add("hidden");
  levelsScreen.classList.add("hidden");
  instructionsScreen.classList.add("hidden");
  victoryScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");
  screen.classList.remove("hidden");
}

function hideMenu() {
  uiOverlay.classList.add("hidden");
}

function renderLevelGrid() {
  if (!levelGrid) return;
  levelGrid.innerHTML = "";
  LEVELS.forEach((cfg, idx) => {
    const num = idx + 1;
    const isDone = state.completedLevels.includes(num);
    const btn = document.createElement("button");
    btn.className = "ui-btn" + (state.level === num ? " primary" : "");
    btn.disabled = num > state.unlockedLevel;
    btn.textContent =
      num <= state.unlockedLevel
        ? `${cfg.name}${isDone ? " ✓" : ""}`
        : `${cfg.name} 🔒`;
    btn.addEventListener("click", () => {
      if (num <= state.unlockedLevel) {
        loadLevel(num);
        hideMenu();
      }
    });
    levelGrid.appendChild(btn);
  });
}

menuBtn.addEventListener("click", () => showScreen(menuScreen));
if (soundBtn) soundBtn.addEventListener("click", () => audio.toggle());
btnPlay.addEventListener("click", () => {
  audio.init();
  loadLevel(state.level);
  hideMenu();
});
btnLevels.addEventListener("click", () => {
  renderLevelGrid();
  showScreen(levelsScreen);
});
btnInstructions.addEventListener("click", () => showScreen(instructionsScreen));
btnLevelsBack.addEventListener("click", () => showScreen(menuScreen));
btnInstBack.addEventListener("click", () => showScreen(menuScreen));
btnNextLevel.addEventListener("click", () => {
  const next = state.level < LEVELS.length ? state.level + 1 : 1;
  loadLevel(next);
  hideMenu();
});
btnVictoryReplay.addEventListener("click", () => {
  resetGame();
  hideMenu();
});
btnVictoryMenu.addEventListener("click", () => showScreen(menuScreen));
btnGameoverRetry.addEventListener("click", () => {
  resetGame();
  hideMenu();
});
btnGameoverMenu.addEventListener("click", () => showScreen(menuScreen));

loadLevel(state.level);
showScreen(menuScreen);
loop();
