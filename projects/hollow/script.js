(() => {
  "use strict";

  // =========================================================================
  // Curated Garbled Character Sets (Dark -> Bright visual density ramps)
  // =========================================================================
  const CHARSETS = {
    mojibake: {
      id: "mojibake",
      label: "MOJIBAKE (锟斤拷/Ã©)",
      badge: "UTF-8×GBK CORRUPT",
      ramp: [
        "·", ":", "¬", "¿", "±", "ø", "â", "Ã", "Æ", "Þ", "Ð",
        "░", "屯", "烫", "斤", "拷", "锟", "▒", "Ø", "▓", "█"
      ],
      glitch: ["\uFFFD", "锟", "斤", "拷", "烫", "Ã", "â", "€", "Ø", "Æ", "∅", "░", "▒"],
      stars: ["·", "°", "ø", "×", "∅", "¬", "¤", "\uFFFD"]
    },
    cjk: {
      id: "cjk",
      label: "CJK-CORRUPT (锟斤拷烫)",
      badge: "GBK×BIG5 BROKEN",
      ramp: [
        "丶", "丨", "十", "口", "囗", "回", "囚", "屯", "烫",
        "斤", "拷", "锟", "濧", "緅", "靨", "囖", "▓", "█"
      ],
      glitch: ["锟", "斤", "拷", "烫", "屯", "濧", "緅", "靨", "囖", "囗", "\uFFFD"],
      stars: ["丶", "〇", "口", "¤", "·", "×"]
    },
    braille: {
      id: "braille",
      label: "BRAILLE (盲文噪点)",
      badge: "U+2800 NOISE FIELD",
      ramp: [
        "⠁", "⠂", "⠄", "⠈", "⠐", "⠒", "⠔", "⠖", "⠶", "⠷", "⠿", "⡿", "⣿"
      ],
      glitch: ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏", "⣿", "\uFFFD"],
      stars: ["⠁", "⠈", "⠐", "⠄", "⠂", "⠒"]
    },
    ascii: {
      id: "ascii",
      label: "ASCII-RAW (原始终端)",
      badge: "RAW 7-BIT / HEX",
      ramp: [
        ".", ":", "-", "~", "=", "+", "*", "x", "0", "F", "#", "%", "@", "█"
      ],
      glitch: ["?", "#", "%", "0", "x", "F", "!", "/", "\\", "|", "_"],
      stars: [".", ":", "+", "*", "0", "x"]
    }
  };

  const MOJIBAKE_TOKENS = [
    "锟斤拷", "烫烫烫", "屯屯屯", "Ã©", "â€”", "ï¿½", "Ø", "Æ", "Þ",
    "Ð", "ß", "░", "▒", "▓", "\uFFFD", "∅", "0x00", "ï»¿", "ｱｲｳ"
  ];

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    charset: "mojibake",
    mass: 1.0,
    spin: 0.86,
    entropy: 0.72,
    frozen: false,
    time: 0,
    consumedBytes: 0,
    flareEnergy: 0,
    pointer: {
      x: 0.5,
      y: 0.48,
      targetX: 0.5,
      targetY: 0.48,
      active: false,
      pressing: false
    },
    cols: 0,
    rows: 0,
    cellW: 11.5,
    cellH: 15.5,
    fontSize: 11,
    lastFrameGrid: [],
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
  };

  // =========================================================================
  // DOM References
  // =========================================================================
  const canvas = document.getElementById("hollow-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const headerEncodingBadge = document.getElementById("header-encoding-badge");
  const telemetryCharset = document.getElementById("telemetry-charset");
  const telemetryRadius = document.getElementById("telemetry-radius");
  const telemetrySpin = document.getElementById("telemetry-spin");
  const telemetryConsumed = document.getElementById("telemetry-consumed");
  const telemetryGrid = document.getElementById("telemetry-grid");
  const heroTitle = document.getElementById("hero-title");
  const heroGlyphEcho = document.getElementById("hero-glyph-echo");

  const feedForm = document.getElementById("feed-form");
  const feedInput = document.getElementById("feed-input");
  const charsetButtons = Array.from(document.querySelectorAll(".charset-btn"));
  const paramsToggleBtn = document.getElementById("params-toggle-btn");
  const physicsDrawer = document.getElementById("physics-drawer");
  const freezeToggleBtn = document.getElementById("freeze-toggle-btn");
  const audioToggleBtn = document.getElementById("audio-toggle-btn");
  const snapshotBtn = document.getElementById("snapshot-btn");

  const massSlider = document.getElementById("mass-slider");
  const massOutput = document.getElementById("mass-output");
  const spinSlider = document.getElementById("spin-slider");
  const spinOutput = document.getElementById("spin-output");
  const entropySlider = document.getElementById("entropy-slider");
  const entropyOutput = document.getElementById("entropy-output");

  const labInput = document.getElementById("lab-input");
  const labOutput = document.getElementById("lab-output");
  const labDistanceSlider = document.getElementById("lab-distance-slider");
  const labDistanceOutput = document.getElementById("lab-distance-output");
  const labSourceBytes = document.getElementById("lab-source-bytes");
  const labCorruptionRate = document.getElementById("lab-corruption-rate");
  const labRerollBtn = document.getElementById("lab-reroll-btn");
  const labCopyBtn = document.getElementById("lab-copy-btn");
  const labCastBtn = document.getElementById("lab-cast-btn");

  const consumedLogList = document.getElementById("consumed-log-list");

  const snapshotModal = document.getElementById("snapshot-modal");
  const snapshotPre = document.getElementById("snapshot-pre");
  const snapshotCopyBtn = document.getElementById("snapshot-copy-btn");
  const snapshotCloseBtn = document.getElementById("snapshot-close-btn");

  const toastEl = document.getElementById("toast");

  // =========================================================================
  // Utility Helpers
  // =========================================================================
  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2200);
  }

  function hash2D(x, y, t) {
    const n = Math.sin(x * 127.1 + y * 311.7 + t * 19.37) * 43758.5453123;
    return n - Math.floor(n);
  }

  function isWideChar(ch) {
    const code = ch.charCodeAt(0);
    return code >= 0x2e80 && code <= 0x9fff;
  }

  function utf8ByteLength(str) {
    return new TextEncoder().encode(str).length;
  }

  function formatTimeStamp(date = new Date()) {
    const h = String(date.getHours()).padStart(2, "0");
    const m = String(date.getMinutes()).padStart(2, "0");
    const s = String(date.getSeconds()).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  // =========================================================================
  // Optional Generative Deep-Space Web Audio Engine (OFF by default)
  // =========================================================================
  const sound = {
    ctx: null,
    master: null,
    droneOscA: null,
    droneOscB: null,
    noiseFilter: null,
    enabled: false,

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
      const master = audioCtx.createGain();
      master.gain.value = 0.0001;
      master.connect(audioCtx.destination);

      // Sub-harmonic gravitational hum (detuned pair for slow cosmic beating)
      const oscA = audioCtx.createOscillator();
      const oscB = audioCtx.createOscillator();
      const droneGain = audioCtx.createGain();
      oscA.type = "sine";
      oscB.type = "triangle";
      oscA.frequency.value = 46;
      oscB.frequency.value = 46.65;
      droneGain.gain.value = 0.14;

      const droneFilter = audioCtx.createBiquadFilter();
      droneFilter.type = "lowpass";
      droneFilter.frequency.value = 110;

      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(master);

      // Filtered cosmic brown/pink noise representing accretion turbulence
      const bufferSize = audioCtx.sampleRate * 2;
      const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      const noiseSource = audioCtx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      const noiseFilter = audioCtx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.value = 140;
      noiseFilter.Q.value = 1.4;

      const noiseGain = audioCtx.createGain();
      noiseGain.gain.value = 0.18;

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);

      oscA.start();
      oscB.start();
      noiseSource.start();

      this.ctx = audioCtx;
      this.master = master;
      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.noiseFilter = noiseFilter;
    },

    toggle() {
      this.init();
      if (!this.ctx) {
        showToast("当前浏览器不支持 Web Audio 声场");
        return false;
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.32 : 0.0001, now, 0.25);
      return this.enabled;
    },

    updateParams(mass, spin) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const baseFreq = 54 - (mass - 0.65) * 18;
      this.droneOscA.frequency.setTargetAtTime(baseFreq, now, 0.2);
      this.droneOscB.frequency.setTargetAtTime(baseFreq + 0.4 + spin * 0.5, now, 0.2);
      this.noiseFilter.frequency.setTargetAtTime(100 + spin * 95, now, 0.2);
    },

    pulseHorizon() {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(125 + Math.random() * 55, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  };

  // =========================================================================
  // Background Lensed Starfield & Infalling Character Particles
  // =========================================================================
  const stars = [];
  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 115; i++) {
      stars.push({
        x: (Math.random() - 0.5) * 11.5,
        y: (Math.random() - 0.5) * 7.2,
        twinkleOffset: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 1.1,
        brightness: 0.24 + Math.random() * 0.58,
        glyphIdx: Math.floor(Math.random() * 8)
      });
    }
  }

  const infallingParticles = [];

  function spawnTextIntoOrbit(text, originNx = null, originNy = null) {
    const clean = text.trim();
    if (!clean) return;
    const chars = Array.from(clean);
    const baseAngle =
      originNx !== null && originNy !== null
        ? Math.atan2(originNy, originNx)
        : Math.random() * Math.PI * 2;
    const baseRadius =
      originNx !== null && originNy !== null
        ? Math.max(1.45, Math.min(4.6, Math.hypot(originNx, originNy)))
        : 2.85 + Math.random() * 1.25;

    chars.forEach((ch, idx) => {
      if (ch === " ") return;
      infallingParticles.push({
        original: ch,
        char: ch,
        angle: baseAngle + idx * 0.085,
        radius: baseRadius + idx * 0.045,
        radialSpeed: 0.24 + Math.random() * 0.14,
        tiltScale: 0.34 + (Math.random() - 0.5) * 0.14,
        bytes: utf8ByteLength(ch),
        age: 0,
        corruption: 0
      });
    });

    // Keep particle pool bounded for smooth 60 FPS
    if (infallingParticles.length > 260) {
      infallingParticles.splice(0, infallingParticles.length - 260);
    }
  }

  function spawnAmbientMatterBurst(nx, ny) {
    const activeSet = CHARSETS[state.charset];
    const burstLen = 4 + Math.floor(Math.random() * 5);
    let str = "";
    for (let i = 0; i < burstLen; i++) {
      str += activeSet.glitch[Math.floor(Math.random() * activeSet.glitch.length)];
    }
    spawnTextIntoOrbit(str, nx, ny);
  }

  // =========================================================================
  // Canvas Sizing & Grid Calculation
  // =========================================================================
  let dpr = 1;
  let viewW = 0;
  let viewH = 0;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(320, Math.floor(rect.width));
    viewH = Math.max(420, Math.floor(rect.height));

    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive monospace cell size so density looks crisp on both mobile and wide screens
    const isCompact = viewW < 720;
    state.cellW = isCompact ? 9.5 : 11.2;
    state.cellH = isCompact ? 13.5 : 15.2;
    state.fontSize = isCompact ? 10 : 11.5;

    state.cols = Math.max(34, Math.floor(viewW / state.cellW));
    state.rows = Math.max(24, Math.floor(viewH / state.cellH));

    telemetryGrid.textContent = `${state.cols} × ${state.rows} GLYPHS`;
  }

  // =========================================================================
  // Color Mapping (Astrophysical Blackbody: Ember -> Rust -> Amber -> Bone White)
  // =========================================================================
  function getBlackbodyColor(intensity, doppler) {
    // intensity in [0, 1.4], doppler in [-1, 1] (positive = approaching/blueshifted)
    const t = Math.min(1, Math.max(0, intensity));
    const heat = Math.min(1, Math.max(0, t + doppler * 0.16));

    let r, g, b;
    if (heat < 0.35) {
      const k = heat / 0.35;
      r = Math.round(62 + k * 92);
      g = Math.round(30 + k * 34);
      b = Math.round(24 + k * 14);
    } else if (heat < 0.72) {
      const k = (heat - 0.35) / 0.37;
      r = Math.round(154 + k * 76);
      g = Math.round(64 + k * 90);
      b = Math.round(38 + k * 42);
    } else {
      const k = (heat - 0.72) / 0.28;
      r = Math.round(230 + k * 24);
      g = Math.round(154 + k * 84);
      b = Math.round(80 + k * 136);
    }

    const alpha = Math.min(1, 0.16 + t * 0.92);
    return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
  }

  // =========================================================================
  // Real-Time Relativistic Garbled-Character Black Hole Renderer
  // =========================================================================
  const DISK_ROLL = -0.155; // Subtle cinematic tilt (-8.9 deg)
  const COS_ROLL = Math.cos(DISK_ROLL);
  const SIN_ROLL = Math.sin(DISK_ROLL);

  function renderFrame(dt) {
    const activeSet = CHARSETS[state.charset];
    const ramp = activeSet.ramp;
    const rampLen = ramp.length;
    const glitchPool = activeSet.glitch;

    // Smooth pointer parallax
    state.pointer.x += (state.pointer.targetX - state.pointer.x) * Math.min(1, dt * 5);
    state.pointer.y += (state.pointer.targetY - state.pointer.y) * Math.min(1, dt * 5);

    // Decay horizon flare energy
    state.flareEnergy = Math.max(0, state.flareEnergy - dt * 1.45);

    // Clear abyssal canvas
    ctx.fillStyle = "#040405";
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle deep radial ambient warmth behind the accretion plane
    const offsetX = (state.pointer.x - 0.5) * 28;
    const offsetY = (state.pointer.y - 0.48) * 20;
    const cx = viewW * 0.5 - offsetX;
    const cy = viewH * 0.47 - offsetY;
    const minDim = Math.min(viewW, viewH);
    const horizonPx = minDim * 0.155 * state.mass;

    const glow = ctx.createRadialGradient(cx, cy, horizonPx * 0.85, cx, cy, horizonPx * 4.4);
    glow.addColorStop(0, "rgba(226, 145, 68, 0.11)");
    glow.addColorStop(0.32, "rgba(143, 62, 36, 0.06)");
    glow.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, viewW, viewH);

    // Build grid buffer for both canvas drawing and exact text snapshot export
    const cols = state.cols;
    const rows = state.rows;
    const cellW = state.cellW;
    const cellH = state.cellH;
    const gridOriginX = (viewW - cols * cellW) * 0.5;
    const gridOriginY = (viewH - rows * cellH) * 0.5;

    const charGrid = new Array(rows);
    for (let r = 0; r < rows; r++) {
      charGrid[r] = new Array(cols).fill(" ");
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const baseFont = `${state.fontSize}px "JetBrains Mono", "Noto Sans Mono CJK SC", monospace`;
    const wideFont = `${Math.max(8.5, state.fontSize * 0.82)}px "JetBrains Mono", "Noto Sans Mono CJK SC", monospace`;
    ctx.font = baseFont;

    const t = state.time;
    const spin = state.spin;
    const entropy = state.entropy;
    const flare = state.flareEnergy;

    // 1. Background Gravitationally Lensed Starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      // Slight parallax drift with pointer
      const sx = s.x + (state.pointer.x - 0.5) * 0.45;
      const sy = s.y + (state.pointer.y - 0.48) * 0.35;
      const rTrue = Math.hypot(sx, sy);
      if (rTrue < 0.32) continue;

      // Einstein Ring radial deflection: stars behind the hole warp around the photon sphere
      const rDeflected = rTrue + 0.72 / (rTrue + 0.34);
      const scale = rDeflected / rTrue;
      const lx = sx * scale;
      const ly = sy * scale;

      const px = cx + lx * horizonPx;
      const py = cy + ly * horizonPx;
      const col = Math.floor((px - gridOriginX) / cellW);
      const row = Math.floor((py - gridOriginY) / cellH);

      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        const twinkle = 0.55 + 0.45 * Math.sin(t * s.speed + s.twinkleOffset);
        const starChar = activeSet.stars[s.glyphIdx % activeSet.stars.length];
        charGrid[row][col] = starChar;
        const alpha = (s.brightness * twinkle * 0.55).toFixed(2);
        ctx.fillStyle = `rgba(196, 188, 176, ${alpha})`;
        ctx.fillText(starChar, gridOriginX + (col + 0.5) * cellW, gridOriginY + (row + 0.5) * cellH);
      }
    }

    // 2. Relativistic Black Hole Field (Shadow + Photon Ring + Accretion Disk + Lensed Halo)
    const tickQuant = Math.floor(t * (7 + entropy * 11));
    const ptrNx = (state.pointer.x * viewW - cx) / horizonPx;
    const ptrNy = (state.pointer.y * viewH - cy) / horizonPx;

    for (let row = 0; row < rows; row++) {
      const py = gridOriginY + (row + 0.5) * cellH;
      const ny = (py - cy) / horizonPx;

      for (let col = 0; col < cols; col++) {
        const px = gridOriginX + (col + 0.5) * cellW;
        const nx = (px - cx) / horizonPx;

        const r = Math.hypot(nx, ny);
        if (r > 5.4) continue;

        // Rotate into tilted disk coordinate frame
        const u = nx * COS_ROLL - ny * SIN_ROLL;
        const v = nx * SIN_ROLL + ny * COS_ROLL;

        // Pointer spacetime ripple disturbance
        const dPtr = Math.hypot(nx - ptrNx, ny - ptrNy);
        const ripple = state.pointer.active && dPtr < 1.35 ? (1.35 - dPtr) * 0.24 : 0;

        // ---- A. Direct Inclined Accretion Disk ----
        const diskTilt = 0.235;
        const vDisk = v / diskTilt;
        const rd = Math.hypot(u, vDisk);

        let diskIntensity = 0;
        const isFrontDisk = v >= -0.05; // Lower/front half passes in front of shadow

        if (rd >= 1.06 && rd <= 4.65) {
          // Only render behind-horizon direct disk if outside the shadow
          if (isFrontDisk || r > 0.99) {
            const omega = (1.35 * spin) / Math.pow(rd, 1.25);
            const theta = Math.atan2(vDisk, u) - t * omega + 2.35 * Math.log(rd);

            const filamentA = 0.55 + 0.45 * Math.sin(theta * 3.0 - rd * 3.2 + t * 0.4);
            const filamentB = 0.55 + 0.45 * Math.cos(theta * 5.0 + rd * 4.8 - t * 0.65);
            const filaments = filamentA * 0.62 + filamentB * 0.38;

            const innerFade = Math.min(1, (rd - 1.06) / 0.28);
            const outerFade = Math.pow(Math.max(0, 1 - (rd - 1.15) / 3.5), 1.65);
            const verticalThickness = Math.exp(-Math.pow(v / (0.28 + rd * 0.045), 2));

            diskIntensity = innerFade * outerFade * (0.42 + 0.72 * filaments) * (0.55 + 0.45 * verticalThickness);
          }
        }

        // ---- B. Gravitationally Lensed Upper & Lower Arch (Back of disk bent around photon sphere) ----
        let haloIntensity = 0;
        if (r >= 0.96 && r <= 2.45) {
          // Upper arch (v < 0) is wider & brighter; lower arch (v > 0) is thinner secondary image
          const isUpper = v < 0;
          const archWidth = isUpper ? 0.85 : 0.46;
          const archPeak = isUpper ? 1.13 : 1.08;
          const radialProfile = Math.exp(-Math.pow((r - archPeak) / archWidth, 2));

          // Smooth angular blend so the arch flows seamlessly from disk edges
          const angle = Math.atan2(v, u);
          const archSwirl =
            0.55 +
            0.45 * Math.sin(angle * 4.0 + r * 7.5 - t * spin * 1.45) *
              Math.cos(angle * 2.0 - r * 5.0 + t * spin * 0.8);

          const verticalBias = isUpper ? 0.92 : 0.56;
          const seamFade = Math.min(1, Math.abs(v) / 0.26 + 0.25);
          haloIntensity = radialProfile * archSwirl * verticalBias * seamFade * 0.82;
        }

        // ---- C. Razor-Sharp Photon Ring ----
        let photonRing = 0;
        if (r >= 0.92 && r <= 1.28) {
          const ringDist = Math.abs(r - 1.025);
          photonRing = Math.exp(-Math.pow(ringDist / 0.075, 2)) * (0.98 + flare * 0.48);
        }

        // Combine intensities; inside Event Horizon shadow (r < 0.96), only front disk crosses in front
        let totalIntensity = 0;
        if (r < 0.96) {
          // Front accretion band slicing across the dark event horizon
          if (isFrontDisk && diskIntensity > 0.14) {
            totalIntensity = diskIntensity * 1.05;
          } else {
            // Subtle Hawking virtual-particle whisper right near inner rim
            if (r > 0.78 && hash2D(col, row, tickQuant) > 0.992 - entropy * 0.008) {
              const hChar = glitchPool[Math.floor(hash2D(row, col, tickQuant) * glitchPool.length)];
              charGrid[row][col] = hChar;
              ctx.fillStyle = "rgba(135, 122, 108, 0.22)";
              ctx.font = isWideChar(hChar) ? wideFont : baseFont;
              ctx.fillText(hChar, px, py);
            }
            continue;
          }
        } else {
          totalIntensity = Math.max(diskIntensity * 1.08, haloIntensity) + photonRing * 0.88;
        }

        // Relativistic Doppler Beaming (approaching left side brighter/hotter, receding right side redshifted)
        const doppler = -u / (r + 0.55);
        totalIntensity *= 1.0 + doppler * 0.36;
        totalIntensity += ripple * 0.32;

        if (totalIntensity < 0.095) continue;

        // Map local brightness + stochastic entropy jitter -> garbled character glyph
        const noise = hash2D(col, row, tickQuant);
        const jitter = (noise - 0.5) * entropy * 0.34;
        const clamped = Math.min(1, Math.max(0, totalIntensity * 0.84 + jitter));

        let ch;
        if (noise > 1 - entropy * 0.16 && totalIntensity > 0.28) {
          // Inject raw encoding-corruption glitch characters along high-energy gradients
          ch = glitchPool[Math.floor(hash2D(row * 3, col * 7, tickQuant) * glitchPool.length)];
        } else {
          const idx = Math.min(rampLen - 1, Math.max(0, Math.floor(clamped * rampLen)));
          ch = ramp[idx];
        }

        charGrid[row][col] = ch;
        ctx.fillStyle = getBlackbodyColor(totalIntensity, doppler);
        ctx.font = isWideChar(ch) ? wideFont : baseFont;
        ctx.fillText(ch, px, py);
      }
    }

    // 3. Infalling User Text Particles Spiraling into the Singularity
    for (let i = infallingParticles.length - 1; i >= 0; i--) {
      const p = infallingParticles[i];

      if (!state.frozen) {
        const angularVel = (1.75 * spin) / Math.pow(Math.max(0.7, p.radius), 1.38);
        p.angle -= angularVel * dt;
        const pull = p.radialSpeed * (1 + 1.85 / Math.max(0.45, p.radius * p.radius));
        p.radius -= pull * dt;
        p.age += dt;
      }

      // Crossing the Event Horizon -> consumed!
      if (p.radius <= 0.94) {
        state.consumedBytes += p.bytes;
        state.flareEnergy = Math.min(1.2, state.flareEnergy + 0.14);
        telemetryConsumed.textContent = `${state.consumedBytes.toLocaleString()} BYTES`;
        if (Math.random() < 0.32) sound.pulseHorizon();
        infallingParticles.splice(i, 1);
        continue;
      }

      // Compute progressive mojibake decay as particle nears event horizon
      const proximity = Math.min(1, Math.max(0, (2.6 - p.radius) / 1.65));
      if (!state.frozen && proximity > 0.15 && Math.random() < proximity * 0.25) {
        if (proximity > 0.78) {
          p.char = Math.random() < 0.55 ? "\uFFFD" : glitchPool[Math.floor(Math.random() * glitchPool.length)];
        } else {
          p.char = glitchPool[Math.floor(Math.random() * glitchPool.length)];
        }
      }

      // Project orbital position onto tilted accretion plane
      const localU = Math.cos(p.angle) * p.radius;
      const localV = Math.sin(p.angle) * p.radius * p.tiltScale;
      const wx = localU * COS_ROLL + localV * SIN_ROLL;
      const wy = -localU * SIN_ROLL + localV * COS_ROLL;

      const px = cx + wx * horizonPx;
      const py = cy + wy * horizonPx;

      const col = Math.floor((px - gridOriginX) / cellW);
      const row = Math.floor((py - gridOriginY) / cellH);

      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        charGrid[row][col] = p.char;
        const glowColor =
          proximity > 0.65
            ? "rgba(252, 236, 206, 0.98)"
            : proximity > 0.3
            ? "rgba(235, 165, 92, 0.95)"
            : "rgba(242, 238, 230, 0.95)";
        ctx.fillStyle = glowColor;
        ctx.font = isWideChar(p.char) ? wideFont : baseFont;
        ctx.fillText(p.char, gridOriginX + (col + 0.5) * cellW, gridOriginY + (row + 0.5) * cellH);
      }
    }

    state.lastFrameGrid = charGrid;
  }

  // =========================================================================
  // Animation Loop
  // =========================================================================
  let lastTs = performance.now();
  let pressInjectAccum = 0;

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (!state.frozen) {
      const motionScale = state.reducedMotion ? 0.22 : 1.0;
      state.time += dt * motionScale;

      if (state.pointer.pressing) {
        pressInjectAccum += dt;
        if (pressInjectAccum > 0.085) {
          pressInjectAccum = 0;
          const minDim = Math.min(viewW, viewH);
          const horizonPx = minDim * 0.155 * state.mass;
          const nx = (state.pointer.targetX * viewW - viewW * 0.5) / horizonPx;
          const ny = (state.pointer.targetY * viewH - viewH * 0.47) / horizonPx;
          spawnAmbientMatterBurst(nx, ny);
        }
      }
    }

    renderFrame(dt);
    requestAnimationFrame(tick);
  }

  // =========================================================================
  // Typographic Scramble Effect (Hero Title & Live Echo)
  // =========================================================================
  function scrambleElementText(el, finalText, durationMs = 780) {
    const pool = CHARSETS[state.charset].glitch;
    const start = performance.now();
    const chars = Array.from(finalText);

    function step(now) {
      const progress = Math.min(1, (now - start) / durationMs);
      const lockedCount = Math.floor(progress * chars.length);
      let out = "";
      for (let i = 0; i < chars.length; i++) {
        if (i < lockedCount || chars[i] === " ") {
          out += chars[i];
        } else {
          out += pool[Math.floor(Math.random() * pool.length)];
        }
      }
      el.textContent = out;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = finalText;
      }
    }
    requestAnimationFrame(step);
  }

  const ECHO_PHRASES = [
    "事件视界已捕获光锥 · 锟斤拷烫烫烫",
    "CHARSET OVERFLOW :: UTF-8 -> ∅",
    "引力透镜扭曲中 · Ã©â€”ØÆ",
    "无信号逃逸 · 0x00000000",
    "霍金辐射微弱残响 · ░▒▓█"
  ];
  let echoIndex = 0;

  function cycleHeroEcho() {
    if (state.frozen) return;
    echoIndex = (echoIndex + 1) % ECHO_PHRASES.length;
    scrambleElementText(heroGlyphEcho, `[ ${ECHO_PHRASES[echoIndex]} ]`, 560);
  }

  // =========================================================================
  // Section 2: Horizon Mojibake Encoder Lab
  // =========================================================================
  let labSeed = 17;

  function corruptTextByEntropy(source, levelPct, seed) {
    const ratio = levelPct / 100;
    const chars = Array.from(source);
    let out = "";

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === "\n") {
        out += "\n";
        continue;
      }

      // Deterministic pseudo-random per character position + seed
      const r = hash2D(i + 1.3, seed * 7.1, 3.7);
      const r2 = hash2D(i * 2.9, seed * 13.7, 9.1);

      if (ch === " ") {
        out += ratio > 0.72 && r < (ratio - 0.65) * 0.8 ? "░" : " ";
        continue;
      }

      if (ratio < 0.05) {
        out += ch;
        continue;
      }

      if (r < ratio * 0.94) {
        if (ratio > 0.84 && r2 < (ratio - 0.75) * 2.4) {
          // Near singularity: collapse into replacement symbol or empty void
          out += r2 < 0.14 ? "∅" : r2 < 0.36 ? "\uFFFD" : "·";
        } else if (ratio > 0.56 && r2 < 0.42) {
          // Tidal spaghettification: stretch with block/shade glyphs + mojibake
          const token = MOJIBAKE_TOKENS[Math.floor(r2 * 100) % MOJIBAKE_TOKENS.length];
          out += token;
        } else {
          // Encoding drift: swap single glyph with garbled counterpart
          const pool = CHARSETS[state.charset].glitch;
          out += pool[Math.floor(r2 * 1000) % pool.length];
        }
      } else {
        out += ch;
      }
    }

    return out;
  }

  function updateEntropyLab() {
    const source = labInput.value || "";
    const pct = Number(labDistanceSlider.value);
    const radiusRs = (10 - (pct / 100) * 9).toFixed(2);

    let phaseLabel = "逃逸层 · 完好";
    if (pct >= 82) phaseLabel = "事件视界 · 绝对空洞";
    else if (pct >= 55) phaseLabel = "潮汐面 · 字符拉丝";
    else if (pct >= 24) phaseLabel = "光子球 · 编码错位";

    labDistanceOutput.textContent = `${radiusRs} R_s · ${phaseLabel}`;
    labSourceBytes.textContent = `${utf8ByteLength(source)} BYTES`;
    labCorruptionRate.textContent = `熵率 ${pct}%`;
    labOutput.textContent = corruptTextByEntropy(source, pct, labSeed);
  }

  // =========================================================================
  // Section 3: Consumed Transmissions / Hawking Radiation Log
  // =========================================================================
  const consumedEntries = [
    {
      time: "00:00:01",
      original: "我们曾试图用 UTF-8 记录星辰的坐标。",
      corrupted: ""
    },
    {
      time: "00:00:14",
      original: "LIGHT CANNOT ESCAPE THE HOLLOW HORIZON",
      corrupted: ""
    },
    {
      time: "00:00:42",
      original: "如果记忆也会发生红移，最后剩下的是什么？",
      corrupted: ""
    }
  ];

  function refreshConsumedLog() {
    consumedLogList.innerHTML = "";
    consumedEntries.forEach((entry, index) => {
      if (!entry.corrupted) {
        entry.corrupted = corruptTextByEntropy(entry.original, 66, index + 31);
      }

      const li = document.createElement("li");
      li.className = "log-item";

      const timeEl = document.createElement("span");
      timeEl.className = "log-time";
      timeEl.textContent = entry.time;

      const origEl = document.createElement("span");
      origEl.className = "log-original";
      origEl.textContent = entry.original;

      const corrEl = document.createElement("span");
      corrEl.className = "log-corrupted";
      corrEl.textContent = entry.corrupted;

      const recastBtn = document.createElement("button");
      recastBtn.type = "button";
      recastBtn.className = "log-recast";
      recastBtn.textContent = "重新抛入轨道";
      recastBtn.addEventListener("click", () => {
        spawnTextIntoOrbit(entry.original);
        document.getElementById("singularity").scrollIntoView({ behavior: "smooth" });
        showToast("已重新发射至黑洞吸积盘");
      });

      li.append(timeEl, origEl, corrEl, recastBtn);
      consumedLogList.appendChild(li);
    });
  }

  function recordConsumedPhrase(text) {
    const clean = text.trim();
    if (!clean) return;
    consumedEntries.unshift({
      time: formatTimeStamp(),
      original: clean,
      corrupted: corruptTextByEntropy(clean, 68, Math.floor(Math.random() * 999))
    });
    if (consumedEntries.length > 10) {
      consumedEntries.pop();
    }
    refreshConsumedLog();
  }

  // Subtle Hawking evaporation flicker on logged fragments
  function flickerHawkingLog() {
    if (state.frozen || consumedEntries.length === 0) return;
    const idx = Math.floor(Math.random() * consumedEntries.length);
    const entry = consumedEntries[idx];
    const chars = Array.from(entry.corrupted);
    if (chars.length === 0) return;
    const pos = Math.floor(Math.random() * chars.length);
    const pool = CHARSETS[state.charset].glitch;
    chars[pos] = pool[Math.floor(Math.random() * pool.length)];
    entry.corrupted = chars.join("");

    const item = consumedLogList.children[idx];
    if (item) {
      const corrEl = item.querySelector(".log-corrupted");
      if (corrEl) corrEl.textContent = entry.corrupted;
    }
  }

  // =========================================================================
  // Live Plain-Text Frame Snapshot Modal
  // =========================================================================
  function openSnapshotModal() {
    if (!state.lastFrameGrid.length) return;
    const lines = state.lastFrameGrid.map((row) => row.join(""));
    snapshotPre.textContent = lines.join("\n");
    snapshotModal.hidden = false;
    snapshotCopyBtn.focus();
  }

  function closeSnapshotModal() {
    snapshotModal.hidden = true;
  }

  async function copyTextToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(successMsg);
    } catch {
      showToast("复制失败，请手动选中文本复制");
    }
  }

  // =========================================================================
  // Switch Charset Mode
  // =========================================================================
  function setCharset(mode) {
    if (!CHARSETS[mode]) return;
    state.charset = mode;
    const info = CHARSETS[mode];
    telemetryCharset.textContent = info.label;
    headerEncodingBadge.textContent = info.badge;

    charsetButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.charset === mode);
    });

    scrambleElementText(heroTitle, "HOLLOW", 460);
    updateEntropyLab();
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================
  const topHeaderEl = document.querySelector(".top-header");
  function updateHeaderScrollState() {
    if (!topHeaderEl) return;
    topHeaderEl.classList.toggle("is-scrolled", window.scrollY > 36);
  }
  window.addEventListener("scroll", updateHeaderScrollState, { passive: true });
  updateHeaderScrollState();

  window.addEventListener("resize", resizeCanvas);

  // Canvas pointer tracking & matter injection
  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.targetX = (e.clientX - rect.left) / rect.width;
    state.pointer.targetY = (e.clientY - rect.top) / rect.height;
    state.pointer.active = true;
  });

  canvas.addEventListener("pointerleave", () => {
    state.pointer.active = false;
    state.pointer.pressing = false;
    state.pointer.targetX = 0.5;
    state.pointer.targetY = 0.48;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.targetX = (e.clientX - rect.left) / rect.width;
    state.pointer.targetY = (e.clientY - rect.top) / rect.height;
    state.pointer.active = true;
    state.pointer.pressing = true;

    const minDim = Math.min(viewW, viewH);
    const horizonPx = minDim * 0.155 * state.mass;
    const nx = (e.clientX - rect.left - viewW * 0.5) / horizonPx;
    const ny = (e.clientY - rect.top - viewH * 0.47) / horizonPx;
    spawnAmbientMatterBurst(nx, ny);
  });

  window.addEventListener("pointerup", () => {
    state.pointer.pressing = false;
  });

  // Feed text form
  feedForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = feedInput.value.trim();
    if (!val) {
      spawnTextIntoOrbit("HOLLOW·锟斤拷烫烫烫");
      showToast("已向奇点注入默认乱码流");
      return;
    }
    spawnTextIntoOrbit(val);
    recordConsumedPhrase(val);
    feedInput.value = "";
    showToast(`已投喂 ${utf8ByteLength(val)} 字节进入事件视界`);
  });

  // Charset switcher
  charsetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setCharset(btn.dataset.charset);
    });
  });

  // Physics drawer toggle
  paramsToggleBtn.addEventListener("click", () => {
    const willOpen = physicsDrawer.hidden;
    physicsDrawer.hidden = !willOpen;
    paramsToggleBtn.setAttribute("aria-expanded", String(willOpen));
  });

  // Sliders
  massSlider.addEventListener("input", () => {
    state.mass = Number(massSlider.value);
    massOutput.textContent = state.mass.toFixed(2);
    telemetryRadius.textContent = `R_s = ${state.mass.toFixed(2)}`;
    sound.updateParams(state.mass, state.spin);
  });

  spinSlider.addEventListener("input", () => {
    state.spin = Number(spinSlider.value);
    spinOutput.textContent = state.spin.toFixed(2);
    telemetrySpin.textContent = `a* = ${state.spin.toFixed(2)} c`;
    sound.updateParams(state.mass, state.spin);
  });

  entropySlider.addEventListener("input", () => {
    state.entropy = Number(entropySlider.value);
    entropyOutput.textContent = state.entropy.toFixed(2);
  });

  // Freeze time toggle
  function toggleFreeze() {
    state.frozen = !state.frozen;
    freezeToggleBtn.setAttribute("aria-pressed", String(state.frozen));
    freezeToggleBtn.textContent = state.frozen ? "恢复时间" : "冻结时间";
    showToast(state.frozen ? "事件视界已冻结" : "时间膨胀已恢复");
  }
  freezeToggleBtn.addEventListener("click", toggleFreeze);

  // Audio toggle
  audioToggleBtn.addEventListener("click", () => {
    const active = sound.toggle();
    audioToggleBtn.setAttribute("aria-pressed", String(active));
    audioToggleBtn.textContent = active ? "声场: 开" : "声场: 关";
    sound.updateParams(state.mass, state.spin);
    if (active) showToast("深空低频脉冲声场已开启");
  });

  // Snapshot modal
  snapshotBtn.addEventListener("click", openSnapshotModal);
  snapshotCloseBtn.addEventListener("click", closeSnapshotModal);
  snapshotModal.addEventListener("click", (e) => {
    if (e.target === snapshotModal) closeSnapshotModal();
  });
  snapshotCopyBtn.addEventListener("click", () => {
    copyTextToClipboard(snapshotPre.textContent, "已复制整帧乱码字符黑洞到剪贴板");
  });

  // Entropy Lab interactions
  labInput.addEventListener("input", updateEntropyLab);
  labDistanceSlider.addEventListener("input", updateEntropyLab);
  labRerollBtn.addEventListener("click", () => {
    labSeed += 13;
    updateEntropyLab();
  });
  labCopyBtn.addEventListener("click", () => {
    copyTextToClipboard(labOutput.textContent, "已复制坍缩乱码文本");
  });
  labCastBtn.addEventListener("click", () => {
    const src = labInput.value.trim();
    if (!src) return;
    const excerpt = src.slice(0, 48);
    spawnTextIntoOrbit(excerpt);
    recordConsumedPhrase(excerpt);
    document.getElementById("singularity").scrollIntoView({ behavior: "smooth" });
    showToast("已将实验台文本发射进黑洞吸积盘");
  });

  // Keyboard shortcuts (ignored when typing in inputs/textareas)
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !snapshotModal.hidden) {
      closeSnapshotModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.code === "Space") {
      e.preventDefault();
      toggleFreeze();
    } else if (e.key === "c" || e.key === "C") {
      openSnapshotModal();
    } else if (e.key === "1") {
      setCharset("mojibake");
    } else if (e.key === "2") {
      setCharset("cjk");
    } else if (e.key === "3") {
      setCharset("braille");
    } else if (e.key === "4") {
      setCharset("ascii");
    }
  });

  // =========================================================================
  // Initialization
  // =========================================================================
  initStars();
  resizeCanvas();
  updateEntropyLab();
  refreshConsumedLog();

  // Initial dramatic title decode & ambient infalling stream
  scrambleElementText(heroTitle, "HOLLOW", 880);
  scrambleElementText(heroGlyphEcho, `[ ${ECHO_PHRASES[0]} ]`, 950);
  setTimeout(() => {
    spawnTextIntoOrbit("HOLLOW//黑洞·锟斤拷烫烫烫");
  }, 420);

  setInterval(cycleHeroEcho, 4600);
  setInterval(flickerHawkingLog, 1800);

  requestAnimationFrame(tick);
})();
