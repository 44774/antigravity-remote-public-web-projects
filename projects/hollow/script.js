(() => {
  "use strict";

  // =========================================================================
  // Pure 7-bit Printable ASCII Garbled Character Pools (0x21 - 0x7E only)
  // =========================================================================
  const RAMP = [
    ".", "`", "'", ",", ":", "-", "~", ";", "^", "!", "/", "\\", "|",
    "=", "+", "*", "?", "x", "v", "c", "z", "0", "X", "$", "&", "%", "#", "@"
  ];

  const GLITCH = [
    "?", "!", "#", "%", "$", "@", "&", "*", "/", "\\", "|",
    "_", "^", "~", ";", ":", "<", ">", "{", "}", "[", "]", "0", "1", "X", "F", "E"
  ];

  const TITLE_CORE = [
    "@", "#", "%", "&", "$", "8", "M", "W", "X", "H",
    "0", "?", "!", "*", "+", "=", "/", "\\", "{", "}"
  ];

  const TITLE_AURA = [".", ":", ";", ",", "-", "~", "'", "`", "^", "!"];
  const VOID_DUST = [".", ",", ":", ";", "`", "'", "+", "*", "x", "-"];

  // =========================================================================
  // Character-Matrix Letterforms for "HOLLOW" (Large 7-row & Compact 5-row)
  // =========================================================================
  const FONT_LARGE = {
    H: [
      "##.....##",
      "##.....##",
      "##.....##",
      "#########",
      "##.....##",
      "##.....##",
      "##.....##"
    ],
    O: [
      ".#######.",
      "##.....##",
      "##.....##",
      "##.....##",
      "##.....##",
      "##.....##",
      ".#######."
    ],
    L: [
      "##......",
      "##......",
      "##......",
      "##......",
      "##......",
      "##......",
      "########"
    ],
    W: [
      "##.......##",
      "##.......##",
      "##...#...##",
      "##..###..##",
      "##.##.##.##",
      "####...####",
      ".##.....##."
    ]
  };

  const FONT_COMPACT = {
    H: [
      "#...#",
      "#...#",
      "#####",
      "#...#",
      "#...#"
    ],
    O: [
      ".###.",
      "#...#",
      "#...#",
      "#...#",
      ".###."
    ],
    L: [
      "#....",
      "#....",
      "#....",
      "#....",
      "#####"
    ],
    W: [
      "#.....#",
      "#.....#",
      "#..#..#",
      "##.#.##",
      ".#...#."
    ]
  };

  const WORD = "HOLLOW";

  // =========================================================================
  // Canvas & Engine State
  // =========================================================================
  const canvas = document.getElementById("hollow-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const state = {
    time: 0,
    flareEnergy: 0,
    cols: 0,
    rows: 0,
    cellW: 9.2,
    cellH: 13.0,
    fontSize: 10.5,
    viewW: 0,
    viewH: 0,
    dpr: 1,
    gridOriginX: 0,
    gridOriginY: 0,
    titleMask: null,      // Uint8Array: 2 = solid letter stroke, 1 = subtle corona
    titleBottomCells: [], // Anchor cells along bottom of HOLLOW for shedding embers
    pointer: {
      x: 0.5,
      y: 0.56,
      targetX: 0.5,
      targetY: 0.56,
      active: false,
      pressing: false
    },
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
  };

  // =========================================================================
  // Math & Character Helpers
  // =========================================================================
  function hash2D(x, y, t) {
    const n = Math.sin(x * 127.1 + y * 311.7 + t * 19.37) * 43758.5453123;
    return n - Math.floor(n);
  }

  function isWideChar(ch) {
    const code = ch.charCodeAt(0);
    return code >= 0x2e80 && code <= 0x9fff;
  }

  // Astrophysical Blackbody Color Ramp (Obsidian -> Ember -> Rust -> Amber -> Incandescent Bone)
  function getBlackbodyColor(intensity, doppler) {
    const t = Math.min(1, Math.max(0, intensity));
    const heat = Math.min(1, Math.max(0, t + doppler * 0.17));

    let r, g, b;
    if (heat < 0.34) {
      const k = heat / 0.34;
      r = Math.round(58 + k * 96);
      g = Math.round(28 + k * 36);
      b = Math.round(22 + k * 16);
    } else if (heat < 0.72) {
      const k = (heat - 0.34) / 0.38;
      r = Math.round(154 + k * 78);
      g = Math.round(64 + k * 94);
      b = Math.round(38 + k * 46);
    } else {
      const k = (heat - 0.72) / 0.28;
      r = Math.round(232 + k * 22);
      g = Math.round(158 + k * 84);
      b = Math.round(84 + k * 136);
    }

    const alpha = Math.min(1, 0.16 + t * 0.92);
    return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
  }

  // =========================================================================
  // Build Character-Grid Mask for "HOLLOW"
  // =========================================================================
  function buildTitleMask() {
    const { cols, rows } = state;
    const mask = new Uint8Array(cols * rows);
    const bottomCells = [];

    // Pick large or compact matrix based on available horizontal columns
    const useLarge = cols >= 84;
    const font = useLarge ? FONT_LARGE : FONT_COMPACT;
    const gap = useLarge ? (cols >= 115 ? 4 : 3) : (cols >= 52 ? 2 : 1);
    const letterHeight = font.H.length;

    let totalWidth = 0;
    for (let i = 0; i < WORD.length; i++) {
      totalWidth += font[WORD[i]][0].length;
      if (i < WORD.length - 1) totalWidth += gap;
    }

    const startCol = Math.max(1, Math.floor((cols - totalWidth) * 0.5));
    // Place HOLLOW cleanly in the upper space above the black hole's lensed upper halo
    const startRow = Math.max(2, Math.floor(rows * 0.075));

    let cursorCol = startCol;
    for (let i = 0; i < WORD.length; i++) {
      const glyph = font[WORD[i]];
      const gw = glyph[0].length;

      for (let gy = 0; gy < letterHeight; gy++) {
        const gridRow = startRow + gy;
        if (gridRow < 0 || gridRow >= rows) continue;
        for (let gx = 0; gx < gw; gx++) {
          if (glyph[gy][gx] !== "#") continue;
          const gridCol = cursorCol + gx;
          if (gridCol < 0 || gridCol >= cols) continue;
          mask[gridRow * cols + gridCol] = 2;

          // Record lower-edge cells so stray characters can peel off toward the black hole
          const isBottom = gy === letterHeight - 1 || glyph[gy + 1][gx] !== "#";
          if (isBottom) {
            bottomCells.push({ col: gridCol, row: gridRow });
          }
        }
      }
      cursorCol += gw + gap;
    }

    // Mark 1-cell subtle garbled-static aura around solid letter cells
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const idx = r * cols + c;
        if (mask[idx] === 2) continue;
        if (
          mask[idx - 1] === 2 ||
          mask[idx + 1] === 2 ||
          mask[idx - cols] === 2 ||
          mask[idx + cols] === 2
        ) {
          mask[idx] = 1;
        }
      }
    }

    state.titleMask = mask;
    state.titleBottomCells = bottomCells;
  }

  // =========================================================================
  // Lensed Starfield & Spiraling Garbled Matter Particles
  // =========================================================================
  const stars = [];
  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 160; i++) {
      stars.push({
        x: (Math.random() - 0.5) * 12.5,
        y: (Math.random() - 0.5) * 8.2,
        twinkleOffset: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 1.15,
        brightness: 0.2 + Math.random() * 0.56,
        glyphIdx: Math.floor(Math.random() * VOID_DUST.length)
      });
    }
  }

  const particles = [];

  function spawnOrbitalText(text, originNx = null, originNy = null) {
    const chars = Array.from(text);
    const baseAngle =
      originNx !== null && originNy !== null
        ? Math.atan2(originNy, originNx)
        : Math.random() * Math.PI * 2;
    const baseRadius =
      originNx !== null && originNy !== null
        ? Math.max(1.35, Math.min(4.8, Math.hypot(originNx, originNy)))
        : 2.7 + Math.random() * 1.4;

    chars.forEach((ch, idx) => {
      if (ch === " ") return;
      particles.push({
        mode: "orbit",
        char: ch,
        angle: baseAngle + idx * 0.08,
        radius: baseRadius + idx * 0.04,
        radialSpeed: 0.24 + Math.random() * 0.14,
        tiltScale: 0.32 + (Math.random() - 0.5) * 0.12
      });
    });

    if (particles.length > 260) {
      particles.splice(0, particles.length - 260);
    }
  }

  function spawnBurst(nx, ny) {
    const count = 5 + Math.floor(Math.random() * 5);
    let str = "";
    for (let i = 0; i < count; i++) {
      str += GLITCH[Math.floor(Math.random() * GLITCH.length)];
    }
    spawnOrbitalText(str, nx, ny);
  }

  // Detach a single garbled glyph from the bottom of HOLLOW and pull it into the black hole
  function shedTitleEmber() {
    if (!state.titleBottomCells.length || particles.length > 240) return;
    const pick =
      state.titleBottomCells[Math.floor(Math.random() * state.titleBottomCells.length)];
    const px = state.gridOriginX + (pick.col + 0.5) * state.cellW;
    const py = state.gridOriginY + (pick.row + 0.5) * state.cellH;

    particles.push({
      mode: "fall",
      char: GLITCH[Math.floor(Math.random() * GLITCH.length)],
      x: px,
      y: py,
      vx: (Math.random() - 0.5) * 18,
      vy: 14 + Math.random() * 16,
      life: 0
    });
  }

  // =========================================================================
  // Resize & Grid Setup
  // =========================================================================
  function resize() {
    const rect = canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.viewW = Math.max(320, Math.floor(rect.width));
    state.viewH = Math.max(420, Math.floor(rect.height));

    canvas.width = Math.floor(state.viewW * state.dpr);
    canvas.height = Math.floor(state.viewH * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const isCompact = state.viewW < 760;
    state.cellW = isCompact ? 7.8 : 9.2;
    state.cellH = isCompact ? 11.4 : 13.0;
    state.fontSize = isCompact ? 9.0 : 10.6;

    state.cols = Math.max(38, Math.floor(state.viewW / state.cellW));
    state.rows = Math.max(30, Math.floor(state.viewH / state.cellH));
    state.gridOriginX = (state.viewW - state.cols * state.cellW) * 0.5;
    state.gridOriginY = (state.viewH - state.rows * state.cellH) * 0.5;

    buildTitleMask();
  }

  // =========================================================================
  // Main Pure-Character Frame Renderer
  // =========================================================================
  const DISK_ROLL = -0.15;
  const COS_ROLL = Math.cos(DISK_ROLL);
  const SIN_ROLL = Math.sin(DISK_ROLL);
  const SPIN = 0.92;
  const ENTROPY = 0.78;

  function render(dt) {
    const {
      cols,
      rows,
      cellW,
      cellH,
      viewW,
      viewH,
      gridOriginX,
      gridOriginY,
      titleMask
    } = state;

    // Smooth cursor parallax
    state.pointer.x += (state.pointer.targetX - state.pointer.x) * Math.min(1, dt * 5);
    state.pointer.y += (state.pointer.targetY - state.pointer.y) * Math.min(1, dt * 5);
    state.flareEnergy = Math.max(0, state.flareEnergy - dt * 1.4);

    // Abyssal void clear
    ctx.fillStyle = "#030304";
    ctx.fillRect(0, 0, viewW, viewH);

    // Black hole center sits cleanly below HOLLOW so both command the frame
    const offsetX = (state.pointer.x - 0.5) * 26;
    const offsetY = (state.pointer.y - 0.56) * 18;
    const cx = viewW * 0.5 - offsetX;
    const cy = viewH * 0.58 - offsetY;
    const horizonPx = Math.min(viewW * 0.145, viewH * 0.168);

    // Subtle warm blackbody halo in the void behind the accretion plane
    const glow = ctx.createRadialGradient(cx, cy, horizonPx * 0.85, cx, cy, horizonPx * 4.5);
    glow.addColorStop(0, "rgba(226, 145, 68, 0.11)");
    glow.addColorStop(0.34, "rgba(143, 62, 36, 0.055)");
    glow.addColorStop(1, "rgba(3, 3, 4, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const baseFont = `${state.fontSize}px "JetBrains Mono", "SFMono-Regular", Consolas, monospace`;
    const boldFont = `600 ${state.fontSize}px "JetBrains Mono", "SFMono-Regular", Consolas, monospace`;
    const wideFont = `${Math.max(7.8, state.fontSize * 0.82)}px "JetBrains Mono", "Noto Sans Mono CJK SC", monospace`;
    const wideBoldFont = `600 ${Math.max(7.8, state.fontSize * 0.84)}px "JetBrains Mono", "Noto Sans Mono CJK SC", monospace`;

    const t = state.time;
    const tickQuant = Math.floor(t * 14);
    const titleQuant = Math.floor(t * 8.5);
    const ptrPxX = state.pointer.x * viewW;
    const ptrPxY = state.pointer.y * viewH;
    const ptrNx = (ptrPxX - cx) / horizonPx;
    const ptrNy = (ptrPxY - cy) / horizonPx;

    // 1. Background Einstein-Lensed Garbled Starfield
    ctx.font = baseFont;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = s.x + (state.pointer.x - 0.5) * 0.45;
      const sy = s.y + (state.pointer.y - 0.56) * 0.32;
      const rTrue = Math.hypot(sx, sy);
      if (rTrue < 0.32) continue;

      const rDeflected = rTrue + 0.72 / (rTrue + 0.34);
      const scale = rDeflected / rTrue;
      const px = cx + sx * scale * horizonPx;
      const py = cy + sy * scale * horizonPx;

      const col = Math.floor((px - gridOriginX) / cellW);
      const row = Math.floor((py - gridOriginY) / cellH);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      if (titleMask && titleMask[row * cols + col] === 2) continue;

      const twinkle = 0.5 + 0.5 * Math.sin(t * s.speed + s.twinkleOffset);
      const ch = VOID_DUST[(s.glyphIdx + (twinkle > 0.92 ? 1 : 0)) % VOID_DUST.length];
      ctx.fillStyle = `rgba(182, 174, 162, ${(s.brightness * twinkle * 0.52).toFixed(2)})`;
      ctx.fillText(ch, gridOriginX + (col + 0.5) * cellW, gridOriginY + (row + 0.5) * cellH);
    }

    // 2. Unified Character Matrix Pass: Deep-Space Micro-Noise + HOLLOW + Relativistic Black Hole
    const rampLen = RAMP.length;

    for (let row = 0; row < rows; row++) {
      const py = gridOriginY + (row + 0.5) * cellH;
      const ny = (py - cy) / horizonPx;
      const rowOffset = row * cols;

      for (let col = 0; col < cols; col++) {
        const px = gridOriginX + (col + 0.5) * cellW;
        const nx = (px - cx) / horizonPx;

        // ---- Check Monumental Character-Built "HOLLOW" Mask First ----
        const maskVal = titleMask ? titleMask[rowOffset + col] : 0;
        if (maskVal === 2) {
          const dPtrPx = Math.hypot(px - ptrPxX, py - ptrPxY);
          const hoverTurbulence = state.pointer.active && dPtrPx < 95 ? 1 - dPtrPx / 95 : 0;
          const wave = Math.sin(col * 0.24 - t * 2.6 + row * 0.35);
          const cellSeed = hash2D(col, row, titleQuant + (hoverTurbulence > 0.2 ? tickQuant : 0));

          // Choose dense garbled characters inside HOLLOW strokes
          let ch;
          if (hoverTurbulence > 0.25 || cellSeed > 0.86) {
            ch = GLITCH[Math.floor(hash2D(row * 5, col * 3, tickQuant) * GLITCH.length)];
          } else {
            const idx = Math.floor(hash2D(col * 1.7, row * 2.3, Math.floor(t * 4.5)) * TITLE_CORE.length);
            ch = TITLE_CORE[idx];
          }

          // Subtle incandescent shimmer across the word HOLLOW
          if (hoverTurbulence > 0.35 || (wave > 0.86 && cellSeed > 0.6)) {
            ctx.fillStyle = "rgba(235, 165, 92, 0.96)";
          } else {
            const lum = 0.86 + 0.14 * wave;
            ctx.fillStyle = `rgba(242, 236, 226, ${lum.toFixed(2)})`;
          }
          ctx.font = isWideChar(ch) ? wideBoldFont : boldFont;
          ctx.fillText(ch, px, py);
          continue;
        }

        // ---- Relativistic Black Hole Field ----
        const r = Math.hypot(nx, ny);
        let drawnBlackHole = false;

        if (r <= 5.6) {
          const u = nx * COS_ROLL - ny * SIN_ROLL;
          const v = nx * SIN_ROLL + ny * COS_ROLL;

          const dPtr = Math.hypot(nx - ptrNx, ny - ptrNy);
          const ripple = state.pointer.active && dPtr < 1.35 ? (1.35 - dPtr) * 0.24 : 0;

          // A. Direct Inclined Accretion Disk + Front Equatorial Belt Crossing the Horizon
          const diskTilt = 0.235;
          const vDisk = v / diskTilt;
          const rd = Math.hypot(u, vDisk);

          let diskIntensity = 0;
          const isFrontDisk = v >= -0.08;

          if (rd >= 1.02 && rd <= 4.85) {
            if (isFrontDisk || r > 0.99) {
              const omega = (1.35 * SPIN) / Math.pow(rd, 1.24);
              const theta = Math.atan2(vDisk, u) - t * omega + 2.4 * Math.log(rd);

              const filamentA = 0.55 + 0.45 * Math.sin(theta * 3.0 - rd * 3.3 + t * 0.42);
              const filamentB = 0.55 + 0.45 * Math.cos(theta * 5.0 + rd * 4.9 - t * 0.68);
              const filaments = filamentA * 0.62 + filamentB * 0.38;

              const innerFade = Math.min(1, (rd - 1.02) / 0.24);
              const outerFade = Math.pow(Math.max(0, 1 - (rd - 1.1) / 3.75), 1.52);
              const verticalThickness = Math.exp(-Math.pow(v / (0.29 + rd * 0.044), 2));

              diskIntensity =
                innerFade * outerFade * (0.48 + 0.72 * filaments) * (0.58 + 0.42 * verticalThickness);
            }
          }

          // Front equatorial ribbon sweeping directly across the black hole's face (Gargantua belt)
          let frontBelt = 0;
          if (r < 1.04 && Math.abs(u) < 1.06) {
            const beltOffset = v - 0.14;
            const beltProfile = Math.exp(-Math.pow(beltOffset / 0.155, 2));
            const beltWave = 0.68 + 0.32 * Math.sin(u * 5.2 - t * SPIN * 2.3 + v * 6.0);
            frontBelt = beltProfile * beltWave * 0.96;
          }

          // B. Gravitationally Lensed Upper & Lower Gargantua Halo Arcs
          let haloIntensity = 0;
          if (r >= 0.96 && r <= 2.55) {
            const isUpper = v < 0;
            const archWidth = isUpper ? 0.86 : 0.48;
            const archPeak = isUpper ? 1.14 : 1.08;
            const radialProfile = Math.exp(-Math.pow((r - archPeak) / archWidth, 2));

            const angle = Math.atan2(v, u);
            const archSwirl =
              0.56 +
              0.44 *
                Math.sin(angle * 4.0 + r * 7.6 - t * SPIN * 1.48) *
                Math.cos(angle * 2.0 - r * 5.2 + t * SPIN * 0.82);

            const verticalBias = isUpper ? 1.04 : 0.66;
            const seamFade = Math.min(1, Math.abs(v) / 0.24 + 0.28);
            haloIntensity = radialProfile * archSwirl * verticalBias * seamFade * 0.92;
          }

          // C. Razor-Sharp Photon Ring
          let photonRing = 0;
          if (r >= 0.92 && r <= 1.28) {
            const ringDist = Math.abs(r - 1.025);
            photonRing = Math.exp(-Math.pow(ringDist / 0.072, 2)) * (1.06 + state.flareEnergy * 0.45);
          }

          let totalIntensity = 0;
          if (r < 0.96) {
            const frontSignal = Math.max(isFrontDisk ? diskIntensity * 1.08 : 0, frontBelt);
            if (frontSignal > 0.16) {
              totalIntensity = frontSignal;
            } else if (r > 0.78 && hash2D(col, row, tickQuant) > 0.988) {
              const hChar = GLITCH[Math.floor(hash2D(row, col, tickQuant) * GLITCH.length)];
              ctx.fillStyle = "rgba(130, 118, 104, 0.22)";
              ctx.font = isWideChar(hChar) ? wideFont : baseFont;
              ctx.fillText(hChar, px, py);
              drawnBlackHole = true;
            } else {
              drawnBlackHole = true; // Pure hollow core inside event horizon
            }
          } else {
            totalIntensity = Math.max(diskIntensity * 1.14, haloIntensity, frontBelt) + photonRing * 0.92;
          }

          if (!drawnBlackHole && totalIntensity > 0) {
            const doppler = -u / (r + 0.55);
            totalIntensity *= 1.0 + doppler * 0.28;
            totalIntensity += ripple * 0.32;

            if (totalIntensity >= 0.088) {
              const noise = hash2D(col, row, tickQuant);
              const jitter = (noise - 0.5) * ENTROPY * 0.34;
              const clamped = Math.min(1, Math.max(0, totalIntensity * 0.85 + jitter));

              let ch;
              if (noise > 1 - ENTROPY * 0.2 && totalIntensity > 0.26) {
                ch = GLITCH[Math.floor(hash2D(row * 3, col * 7, tickQuant) * GLITCH.length)];
              } else {
                const idx = Math.min(rampLen - 1, Math.max(0, Math.floor(clamped * rampLen)));
                ch = RAMP[idx];
              }

              ctx.fillStyle = getBlackbodyColor(totalIntensity, doppler);
              ctx.font = isWideChar(ch) ? wideFont : baseFont;
              ctx.fillText(ch, px, py);
              drawnBlackHole = true;
            }
          }
        }

        // ---- Subtle Corrupted Static Aura Around HOLLOW Letters ----
        if (!drawnBlackHole && maskVal === 1) {
          const auraNoise = hash2D(col * 3.1, row * 2.7, titleQuant);
          if (auraNoise > 0.58) {
            const aChar = TITLE_AURA[Math.floor(auraNoise * 100) % TITLE_AURA.length];
            ctx.fillStyle = "rgba(186, 174, 158, 0.24)";
            ctx.font = baseFont;
            ctx.fillText(aChar, px, py);
            continue;
          }
        }

        // ---- Sparse Whispering Deep-Space Garbled Grid Texture ----
        if (!drawnBlackHole && r > 1.2) {
          const bgNoise = hash2D(col * 1.9, row * 4.3, Math.floor(t * 2.2));
          if (bgNoise > 0.992) {
            const dChar = VOID_DUST[Math.floor(bgNoise * 1000) % VOID_DUST.length];
            ctx.fillStyle = "rgba(110, 102, 92, 0.2)";
            ctx.font = baseFont;
            ctx.fillText(dChar, px, py);
          }
        }
      }
    }

    // 3. Infalling Garbled Character Particles (From HOLLOW, Clicks, and Keystrokes)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];

      if (p.mode === "fall") {
        // Pulled from HOLLOW down toward the accretion disk, then captured into orbit
        const dx = cx - p.x;
        const dy = cy - p.y;
        const distPx = Math.hypot(dx, dy);

        if (distPx < horizonPx * 2.35) {
          // Capture into relativistic spiral orbit
          const nx = (p.x - cx) / horizonPx;
          const ny = (p.y - cy) / horizonPx;
          p.mode = "orbit";
          p.angle = Math.atan2(ny, nx);
          p.radius = Math.max(1.25, Math.hypot(nx, ny));
          p.radialSpeed = 0.28 + Math.random() * 0.12;
          p.tiltScale = 0.42;
        } else {
          const accel = 95 / Math.max(80, distPx);
          p.vx += (dx / distPx) * accel * dt * 60;
          p.vy += (dy / distPx) * accel * dt * 60;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life += dt;
          if (Math.random() < 0.08) {
            p.char = GLITCH[Math.floor(Math.random() * GLITCH.length)];
          }
          if (p.life > 8) {
            particles.splice(i, 1);
            continue;
          }

          const col = Math.floor((p.x - gridOriginX) / cellW);
          const row = Math.floor((p.y - gridOriginY) / cellH);
          if (col >= 0 && col < cols && row >= 0 && row < rows) {
            ctx.fillStyle = "rgba(226, 170, 108, 0.72)";
            ctx.font = isWideChar(p.char) ? wideFont : baseFont;
            ctx.fillText(p.char, gridOriginX + (col + 0.5) * cellW, gridOriginY + (row + 0.5) * cellH);
          }
          continue;
        }
      }

      // Orbital geodesic spiraling inward
      const angularVel = (1.8 * SPIN) / Math.pow(Math.max(0.7, p.radius), 1.38);
      p.angle -= angularVel * dt;
      const pull = p.radialSpeed * (1 + 1.85 / Math.max(0.45, p.radius * p.radius));
      p.radius -= pull * dt;

      if (p.radius <= 0.94) {
        state.flareEnergy = Math.min(1.15, state.flareEnergy + 0.12);
        particles.splice(i, 1);
        continue;
      }

      const proximity = Math.min(1, Math.max(0, (2.6 - p.radius) / 1.65));
      if (proximity > 0.15 && Math.random() < proximity * 0.24) {
        p.char =
          proximity > 0.78 && Math.random() < 0.5
            ? "?"
            : GLITCH[Math.floor(Math.random() * GLITCH.length)];
      }

      const localU = Math.cos(p.angle) * p.radius;
      const localV = Math.sin(p.angle) * p.radius * p.tiltScale;
      const wx = localU * COS_ROLL + localV * SIN_ROLL;
      const wy = -localU * SIN_ROLL + localV * COS_ROLL;

      const px = cx + wx * horizonPx;
      const py = cy + wy * horizonPx;
      const col = Math.floor((px - gridOriginX) / cellW);
      const row = Math.floor((py - gridOriginY) / cellH);

      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        ctx.fillStyle =
          proximity > 0.65
            ? "rgba(252, 236, 206, 0.96)"
            : proximity > 0.3
            ? "rgba(235, 165, 92, 0.92)"
            : "rgba(240, 234, 224, 0.9)";
        ctx.font = baseFont;
        ctx.fillText(p.char, gridOriginX + (col + 0.5) * cellW, gridOriginY + (row + 0.5) * cellH);
      }
    }
  }

  // =========================================================================
  // Animation Loop
  // =========================================================================
  let lastTs = performance.now();
  let pressAccum = 0;
  let shedAccum = 0;

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const motionScale = state.reducedMotion ? 0.2 : 1.0;
    state.time += dt * motionScale;

    // Periodic stray garbled character peeling off HOLLOW toward the black hole
    shedAccum += dt * motionScale;
    if (shedAccum > 0.32) {
      shedAccum = 0;
      shedTitleEmber();
    }

    if (state.pointer.pressing) {
      pressAccum += dt;
      if (pressAccum > 0.08) {
        pressAccum = 0;
        const horizonPx = Math.min(state.viewW * 0.145, state.viewH * 0.168);
        const nx = (state.pointer.targetX * state.viewW - state.viewW * 0.5) / horizonPx;
        const ny = (state.pointer.targetY * state.viewH - state.viewH * 0.58) / horizonPx;
        spawnBurst(nx, ny);
      }
    }

    render(dt);
    requestAnimationFrame(tick);
  }

  // =========================================================================
  // Silent Direct Interactions (No UI Chrome)
  // =========================================================================
  window.addEventListener("resize", resize);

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
    state.pointer.targetY = 0.56;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.targetX = (e.clientX - rect.left) / rect.width;
    state.pointer.targetY = (e.clientY - rect.top) / rect.height;
    state.pointer.active = true;
    state.pointer.pressing = true;

    const horizonPx = Math.min(state.viewW * 0.145, state.viewH * 0.168);
    const nx = (e.clientX - rect.left - state.viewW * 0.5) / horizonPx;
    const ny = (e.clientY - rect.top - state.viewH * 0.58) / horizonPx;
    spawnBurst(nx, ny);
  });

  window.addEventListener("pointerup", () => {
    state.pointer.pressing = false;
  });

  // Silent Easter egg: any typed printable ASCII character enters orbit and dissolves into the black hole
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length === 1) {
      const asciiChar = /^[\x21-\x7E]$/.test(e.key)
        ? e.key
        : GLITCH[Math.floor(Math.random() * GLITCH.length)];
      spawnOrbitalText(asciiChar);
    }
  });

  // =========================================================================
  // Boot
  // =========================================================================
  initStars();
  resize();
  requestAnimationFrame(tick);
})();
