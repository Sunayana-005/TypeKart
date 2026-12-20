/**
 * public/js/app.js
 * ----------------
 * Main client controller for TYPEKART — 60-Second 3D Kart Racing Typing Chaos.
 * Drives:
 *  - Skribbl.io-style Home + Live Hybrid Three.js 3D / 2D Canvas Kart Customizer
 *  - Lobby QR Code, mini-kart grid thumbnails, & /room/<CODE> auto-join
 *  - Full-screen (100vw x 100vh) Hybrid Three.js 3D Racetrack with automatic 2D Canvas fallback
 *  - Floating sentence HUD directly above the player's kart with inline timed Power-Ups & Bait
 *  - All 6 Sabotage Power-Up & Cursed Trap animations + Photo-Finish Podium & RAM Shred
 */

(function () {
  const socket = io();
  const { KART_PAINTS, getPaintById } = window.TypeKartPalette;
  const { getFullLogoSvg, getCompactLogoSvg } = window.TypeKartLogos;
  const { getIconSvg } = window.TypeKartIcons;
  const { CHASSIS_LIST, HAT_LIST, drawKart } = window.TypeKartRenderer;
  const { drawTrackScene } = window.TypeKartTrack;

  const isMobileDevice =
    window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0;
  const deviceType = isMobileDevice ? "mobile" : "desktop";

  // Views
  const views = {
    home: document.getElementById("view-home"),
    lobby: document.getElementById("view-lobby"),
    match: document.getElementById("view-match"),
    results: document.getElementById("view-results")
  };

  // Home elements
  const homeAlertEl = document.getElementById("homeAlert");
  const nicknameInput = document.getElementById("nicknameInput");
  const deviceBadgeEl = document.getElementById("deviceBadge");
  const homeKart3dMount = document.getElementById("homeKart3dMount");
  const homeKartCanvas = document.getElementById("homeKartCanvas");
  const homeKartCtx = homeKartCanvas.getContext("2d");
  const homeKartPreviewBox = document.querySelector(".kart-preview-box");
  const homeThemeToggleBtn = document.getElementById("homeThemeToggleBtn");
  const homeRenderToggleBtn = document.getElementById("homeRenderToggleBtn");
  const chassisNameLabel = document.getElementById("chassisNameLabel");
  const paintNameLabel = document.getElementById("paintNameLabel");
  const hatNameLabel = document.getElementById("hatNameLabel");
  const randomizeKartBtn = document.getElementById("randomizeKartBtn");
  const quickPlayBtn = document.getElementById("quickPlayBtn");
  const createRoomBtn = document.getElementById("createRoomBtn");
  const joinCodeForm = document.getElementById("joinCodeForm");
  const joinCodeInput = document.getElementById("joinCodeInput");

  // Lobby elements
  const lobbyModeLabelEl = document.getElementById("lobbyModeLabel");
  const lobbyRoomCodeEl = document.getElementById("lobbyRoomCode");
  const lobbyCountdownEl = document.getElementById("lobbyCountdown");
  const qrCodeContainer = document.getElementById("qrCodeContainer");
  const shareUrlInput = document.getElementById("shareUrlInput");
  const copyLinkBtn = document.getElementById("copyLinkBtn");
  const lobbyPlayerCountEl = document.getElementById("lobbyPlayerCount");
  const lobbyPlayerListEl = document.getElementById("lobbyPlayerList");
  const startNowBtn = document.getElementById("startNowBtn");
  const leaveLobbyBtn = document.getElementById("leaveLobbyBtn");

  // Match elements
  const rankPillEl = document.getElementById("rankPill");
  const circuitLabelEl = document.getElementById("circuitLabel");
  const overdrivePillEl = document.getElementById("overdrivePill");
  const speedoValueEl = document.getElementById("speedoValue");
  const matchTimerEl = document.getElementById("matchTimer");
  const matchThemeToggleBtn = document.getElementById("matchThemeToggleBtn");
  const matchRenderToggleBtn = document.getElementById("matchRenderToggleBtn");
  const muteBtn = document.getElementById("muteBtn");
  const exitMatchBtn = document.getElementById("exitMatchBtn");
  const race3dMount = document.getElementById("race3dMount");
  const raceCanvas = document.getElementById("raceCanvas");
  const raceCtx = raceCanvas.getContext("2d");
  const rivalLabelsLayer = document.getElementById("rivalLabelsLayer");
  const speedLinesOverlay = document.getElementById("speedLinesOverlay");
  const miniStandingsEl = document.getElementById("miniStandings");
  const chaosToastEl = document.getElementById("chaosToast");
  const chaosToastIconEl = document.getElementById("chaosToastIcon");
  const chaosToastTextEl = document.getElementById("chaosToastText");
  const inkOverlayEl = document.getElementById("inkOverlay");
  const flowTierLabelEl = document.getElementById("flowTierLabel");
  const flowBarFillEl = document.getElementById("flowBarFill");
  const metricDistanceEl = document.getElementById("metricDistance");
  const metricNetWpmEl = document.getElementById("metricNetWpm");
  const metricRollingWpmEl = document.getElementById("metricRollingWpm");
  const metricAccuracyEl = document.getElementById("metricAccuracy");
  const countdownOverlayEl = document.getElementById("countdownOverlay");
  const countdownCircuitEl = document.getElementById("countdownCircuit");
  const countdownWordEl = document.getElementById("countdownWord");
  const countdownTapFocusBtn = document.getElementById("countdownTapFocusBtn");

  // Results & shred elements
  const selfDestructSecondsEl = document.getElementById("selfDestructSeconds");
  const selfDestructBarFillEl = document.getElementById("selfDestructBarFill");
  const winnerNameEl = document.getElementById("winnerName");
  const sabotagedNameEl = document.getElementById("sabotagedName");
  const trapVictimNameEl = document.getElementById("trapVictimName");
  const resultsTableBodyEl = document.getElementById("resultsTableBody");
  const returnHomeNowBtn = document.getElementById("returnHomeNowBtn");
  const shredOverlayEl = document.getElementById("shredOverlay");

  // Hydrate all zero-emoji vector brand & UI icon slots once on load
  document.getElementById("homeLogoSlot").innerHTML = getFullLogoSvg(340);
  document.getElementById("lobbyLogoSlot").innerHTML = getCompactLogoSvg(34);
  const shredIconSlotEl = document.getElementById("shredIconSlot");
  if (shredIconSlotEl) shredIconSlotEl.innerHTML = getIconSvg("shredder", 54);
  const sdIconSlotEl = document.getElementById("sdIconSlot");
  if (sdIconSlotEl) sdIconSlotEl.innerHTML = getIconSvg("shredder", 20);
  document.getElementById("awardCrownIcon").innerHTML = getIconSvg("crown", 36);
  document.getElementById("awardShellIcon").innerHTML = getIconSvg("blue_shell", 36);
  document.getElementById("awardTrapIcon").innerHTML = getIconSvg("trap_victim", 36);
  document.getElementById("ruleIcon1").innerHTML = getIconSvg("turbo_boost", 34);
  document.getElementById("ruleIcon2").innerHTML = getIconSvg("mystery_box", 34);
  document.getElementById("ruleIcon3").innerHTML = getIconSvg("mimic_box", 34);

  randomizeKartBtn.innerHTML = `${getIconSvg("dice", 18)} <span>Randomize</span>`;
  quickPlayBtn.innerHTML = `${getIconSvg("flag_checkered", 18)} <span>Play Quick Match</span>`;
  createRoomBtn.innerHTML = `${getIconSvg("qr_scan", 18)} <span>Create Private Room</span>`;
  muteBtn.innerHTML = getIconSvg("sound_on", 20);
  inkOverlayEl.innerHTML = window.Visuals.getInkSplatSvg();

  document.querySelectorAll(".step-btn").forEach((btn) => {
    const dir = Number(btn.dataset.dir);
    btn.innerHTML = getIconSvg(dir < 0 ? "chevron_left" : "chevron_right", 18);
  });

  deviceBadgeEl.innerHTML = isMobileDevice
    ? `${getIconSvg("mobile", 18)} <span>Thumb Mode (1.35x)</span>`
    : `${getIconSvg("keyboard", 18)} <span>Keyboard Mode</span>`;

  // ==================== HYBRID 3D WEBGL / 2D CANVAS ENGINE STATE ====================

  let webglAvailable = false;
  let use3DMode = false;
  const THEME_ORDER = [
    "cyber",
    "riviera", "orbital", "frost", "haunted", "corsair", "castle"
  ];
  const THEME_LABELS = {
    cyber:   { long: "Cyberpunk", short: "Cyber" },
    riviera: { long: "Riviera GP", short: "Riviera" },
    orbital: { long: "Orbital Star", short: "Orbital" },
    frost:   { long: "Alpine Frost", short: "Frost" },
    haunted: { long: "Haunted", short: "Haunted" },
    corsair: { long: "Corsair Bay", short: "Corsair" },
    castle:  { long: "Royal Castle", short: "Castle" }
  };
  let sceneTheme = (() => {
    try {
      const saved = localStorage.getItem("typekart_theme");
      return THEME_ORDER.includes(saved) ? saved : "cyber";
    } catch (_err) {
      return "cyber";
    }
  })();
  let garage3d = null;
  let lobbyClouds3d = null;
  let race3d = null;
  const lobbyClouds3dMount = document.getElementById("lobbyClouds3dMount");

  function syncThemeUI() {
    const label = THEME_LABELS[sceneTheme] || THEME_LABELS.cyber;
    if (homeThemeToggleBtn) {
      homeThemeToggleBtn.textContent = label.long;
    }
    if (matchThemeToggleBtn) {
      matchThemeToggleBtn.textContent = label.short;
    }
    if (circuitLabelEl && window.WordGenerator && window.WordGenerator.CIRCUITS) {
      const idx = THEME_ORDER.indexOf(sceneTheme);
      if (idx >= 0 && window.WordGenerator.CIRCUITS[idx]) {
        circuitLabelEl.textContent = window.WordGenerator.CIRCUITS[idx];
      }
    }
    if (homeKartPreviewBox) {
      THEME_ORDER.forEach((t) => {
        homeKartPreviewBox.classList.toggle(`theme-${t}`, sceneTheme === t);
      });
    }
    if (garage3d && typeof garage3d.setTheme === "function") garage3d.setTheme(sceneTheme);
    if (race3d && typeof race3d.setTheme === "function") race3d.setTheme(sceneTheme);
  }

  function toggleSceneTheme() {
    const idx = THEME_ORDER.indexOf(sceneTheme);
    sceneTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    try {
      localStorage.setItem("typekart_theme", sceneTheme);
    } catch (_err) {}
    syncThemeUI();
  }

  function syncRenderModeUI() {
    const active3D = webglAvailable && use3DMode;

    if (homeKart3dMount) homeKart3dMount.classList.toggle("hidden", !active3D);
    if (homeKartCanvas) homeKartCanvas.classList.toggle("hidden", active3D);

    if (race3dMount) race3dMount.classList.toggle("hidden", !active3D);
    if (raceCanvas) raceCanvas.classList.toggle("hidden", active3D);
    if (rivalLabelsLayer) rivalLabelsLayer.classList.toggle("hidden", !active3D);

    const labelLong = !webglAvailable ? "2D Auto" : active3D ? "3D WebGL" : "2D Mode";
    const labelShort = !webglAvailable ? "2D" : active3D ? "3D" : "2D";
    if (homeRenderToggleBtn) {
      homeRenderToggleBtn.textContent = labelLong;
      homeRenderToggleBtn.disabled = !webglAvailable;
    }
    if (matchRenderToggleBtn) {
      matchRenderToggleBtn.textContent = labelShort;
      matchRenderToggleBtn.disabled = !webglAvailable;
    }
  }

  function ensureRace3DInitialized() {
    if (!webglAvailable || !use3DMode || !window.TypeKart3D) return null;
    if (!race3d) {
      race3d = window.TypeKart3D.createRace3D(race3dMount);
      if (!race3d) {
        webglAvailable = false;
        use3DMode = false;
        syncRenderModeUI();
      } else if (typeof race3d.setTheme === "function") {
        race3d.setTheme(sceneTheme);
      }
    }
    if (race3d) race3d.resize(window.innerWidth, window.innerHeight);
    return race3d;
  }

  function initHybrid3D() {
    if (!window.TypeKart3D) {
      syncRenderModeUI();
      return;
    }
    if (garage3d) return;

    webglAvailable = window.TypeKart3D.canUseWebGL();
    use3DMode = webglAvailable;

    if (webglAvailable) {
      garage3d = window.TypeKart3D.createGarage3D(homeKart3dMount);
      if (!garage3d) {
        webglAvailable = false;
        use3DMode = false;
      } else {
        garage3d.setKart(getKartConfig());
        if (typeof garage3d.setTheme === "function") garage3d.setTheme(sceneTheme);
      }
    }
    syncThemeUI();
    syncRenderModeUI();
  }

  function toggleRenderMode() {
    if (!webglAvailable) return;
    use3DMode = !use3DMode;
    syncRenderModeUI();
    if (use3DMode) {
      if (garage3d) garage3d.setKart(getKartConfig());
      if (!views.match.classList.contains("hidden")) ensureRace3DInitialized();
    } else {
      resize2DCanvas();
    }
  }

  function resize2DCanvas() {
    if (!raceCanvas) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    if (raceCanvas.width !== w || raceCanvas.height !== h) {
      raceCanvas.width = w;
      raceCanvas.height = h;
    }
  }

  if (homeThemeToggleBtn) homeThemeToggleBtn.addEventListener("click", toggleSceneTheme);
  if (matchThemeToggleBtn) {
    matchThemeToggleBtn.addEventListener("pointerdown", (e) => e.preventDefault());
    matchThemeToggleBtn.addEventListener("click", () => {
      toggleSceneTheme();
      if (currentRoom && currentRoom.phase === "playing") engine.focusInput();
    });
  }
  syncThemeUI();

  homeRenderToggleBtn.addEventListener("click", toggleRenderMode);
  matchRenderToggleBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
  });
  matchRenderToggleBtn.addEventListener("click", () => {
    toggleRenderMode();
    if (currentRoom && currentRoom.phase === "playing") engine.focusInput();
  });

  window.addEventListener("resize", () => {
    resize2DCanvas();
    if (race3d && use3DMode) {
      race3d.resize(window.innerWidth, window.innerHeight);
    }
  });

  // ==================== PLAYER KART CUSTOMIZER ====================

  const myKart = {
    chassisIdx: 0,
    paintIdx: 0,
    hatIdx: 0
  };
  nicknameInput.value = window.WordGenerator.generateRacerName();

  function getKartConfig() {
    return {
      chassis: CHASSIS_LIST[myKart.chassisIdx].id,
      paint: KART_PAINTS[myKart.paintIdx].id,
      hat: HAT_LIST[myKart.hatIdx].id
    };
  }

  function updateCustomizerLabels() {
    const activePaint = KART_PAINTS[myKart.paintIdx];
    chassisNameLabel.textContent = CHASSIS_LIST[myKart.chassisIdx].name;
    paintNameLabel.textContent = activePaint.name;
    hatNameLabel.textContent = HAT_LIST[myKart.hatIdx].name;
    const paintRow = document.getElementById("paintClsRow");
    if (paintRow && activePaint) {
      paintRow.style.setProperty("--active-paint-color", activePaint.primary);
    }
    if (garage3d) garage3d.setKart(getKartConfig());
  }

  // Collapsible telemetry briefing drawer toggle on the landing page
  const toggleRulesBtn = document.getElementById("toggleRulesBtn");
  const closeRulesBtn = document.getElementById("closeRulesBtn");
  const rulesSection = document.getElementById("rulesSection");
  if (toggleRulesBtn && rulesSection) {
    toggleRulesBtn.addEventListener("click", () => {
      rulesSection.classList.toggle("hidden");
    });
  }
  if (closeRulesBtn && rulesSection) {
    closeRulesBtn.addEventListener("click", () => {
      rulesSection.classList.add("hidden");
    });
  }

  document.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const part = btn.dataset.part;
      const dir = Number(btn.dataset.dir);
      if (part === "chassis") {
        myKart.chassisIdx = (myKart.chassisIdx + dir + CHASSIS_LIST.length) % CHASSIS_LIST.length;
      } else if (part === "paint") {
        myKart.paintIdx = (myKart.paintIdx + dir + KART_PAINTS.length) % KART_PAINTS.length;
      } else if (part === "hat") {
        myKart.hatIdx = (myKart.hatIdx + dir + HAT_LIST.length) % HAT_LIST.length;
      }
      updateCustomizerLabels();
    });
  });

  randomizeKartBtn.addEventListener("click", () => {
    myKart.chassisIdx = Math.floor(Math.random() * CHASSIS_LIST.length);
    myKart.paintIdx = Math.floor(Math.random() * KART_PAINTS.length);
    myKart.hatIdx = Math.floor(Math.random() * HAT_LIST.length);
    nicknameInput.value = window.WordGenerator.generateRacerName();
    updateCustomizerLabels();
  });

  updateCustomizerLabels();

  // Initialize 3D immediately if module already loaded, or as soon as module finishes!
  initHybrid3D();
  window.addEventListener("typekart3d:ready", initHybrid3D);

  // ==================== CLIENT MATCH STATE ====================

  let currentRoom = null;
  let lastPhase = null;
  let phaseEndsAtLocal = 0;
  let resultsDurationMs = 15000;
  let clockInterval = null;
  let lastCountdownStep = -1;
  let chaosToastTimer = null;
  let inkTimeout = null;

  // Live animation state
  let trackScrollDist = 0;
  let playerLaneX = 0;       // -1..1 logical lane for 3D & 2D
  let swerveLaneTarget = 0;
  let swerveUntil = 0;
  let myCurrentRank = 1;
  let overtakeQuip = null;
  let overtakeQuipUntil = 0;
  let lastFrameTs = performance.now();

  // Smooth client-side dead-reckoning state for zero-step realtime rival movement
  const RIVAL_LANES_3D = [-3.6, 3.6, -1.9, 1.9, -4.6, 4.6];
  const RIVAL_LANES_2D = [-0.46, 0.46, -0.26, 0.26, -0.64, 0.64];
  const visualRivals = new Map();
  const rivalLabelNodes = new Map();
  let overtakeBubbleEl = null;
  let localVisualDist = 0;

  function hashId(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function resetVisualRaceState() {
    visualRivals.clear();
    localVisualDist = 0;
    for (const el of rivalLabelNodes.values()) el.remove();
    rivalLabelNodes.clear();
    if (overtakeBubbleEl) {
      overtakeBubbleEl.remove();
      overtakeBubbleEl = null;
    }
  }

  function syncRemoteTargets(players, nowTs = performance.now()) {
    const aliveIds = new Set();
    for (const p of players) {
      if (p.id === socket.id) continue;
      aliveIds.add(p.id);
      const serverDist = Number(p.distance) || 0;
      const serverSpeed = Number(p.speedKmh) || 0;
      let st = visualRivals.get(p.id);
      if (!st) {
        st = {
          targetDist: serverDist,
          visualDist: serverDist,
          lastGainDist: serverDist,
          lastGainTs: nowTs,
          estMps: serverSpeed / 3.6,
          targetSpeed: serverSpeed,
          visualSpeed: serverSpeed,
          lastServerTs: nowTs,
          slotKey: typeof p.slotIndex === "number" ? p.slotIndex : 1000 + (hashId(p.id) % 997)
        };
        visualRivals.set(p.id, st);
        continue;
      }

      // Compute empirical forward velocity from actual distance gains (works for humans, mobile parity & bots!)
      const gain = serverDist - st.lastGainDist;
      const elapsedSec = (nowTs - st.lastGainTs) / 1000;
      if (gain > 0 && elapsedSec >= 0.04) {
        const rawMps = Math.max(0, Math.min(130, gain / elapsedSec));
        st.estMps = st.estMps > 0.5 ? st.estMps * 0.45 + rawMps * 0.55 : rawMps;
        st.lastGainDist = serverDist;
        st.lastGainTs = nowTs;
      } else if (serverSpeed > 5 && nowTs - st.lastGainTs > 900) {
        // Gentle fallback to reported speedKmh if between long words
        const fallbackMps = Math.max(0, Math.min(90, serverSpeed / 3.6));
        st.estMps = st.estMps * 0.7 + fallbackMps * 0.3;
      }

      st.targetDist = Math.max(st.targetDist, serverDist);
      st.targetSpeed = serverSpeed;
      st.lastServerTs = nowTs;
      if (typeof p.slotIndex === "number") st.slotKey = p.slotIndex;
    }

    for (const id of Array.from(visualRivals.keys())) {
      if (!aliveIds.has(id)) visualRivals.delete(id);
    }
  }

  function buildSmoothRivals(players, dt, nowTs, isPlaying) {
    const others = players
      .filter((p) => p.id !== socket.id)
      .sort((a, b) => {
        const sa = typeof a.slotIndex === "number" ? a.slotIndex : 1000 + (hashId(a.id) % 997);
        const sb = typeof b.slotIndex === "number" ? b.slotIndex : 1000 + (hashId(b.id) % 997);
        if (sa !== sb) return sa - sb;
        return String(a.id).localeCompare(String(b.id));
      });

    const distAlpha = 1 - Math.exp(-6.5 * dt);
    const speedAlpha = 1 - Math.exp(-8.0 * dt);

    return others.map((p, stableIdx) => {
      let st = visualRivals.get(p.id);
      if (!st) {
        st = {
          targetDist: Number(p.distance) || 0,
          visualDist: Number(p.distance) || 0,
          lastGainDist: Number(p.distance) || 0,
          lastGainTs: nowTs,
          estMps: (Number(p.speedKmh) || 0) / 3.6,
          targetSpeed: Number(p.speedKmh) || 0,
          visualSpeed: Number(p.speedKmh) || 0,
          lastServerTs: nowTs,
          slotKey: stableIdx
        };
        visualRivals.set(p.id, st);
      }

      if (isPlaying) {
        // Extrapolate smoothly between packets so rivals NEVER move step-by-step
        const sinceServerSec = Math.max(0, (nowTs - st.lastServerTs) / 1000);
        const sinceGainSec = Math.max(0, (nowTs - st.lastGainTs) / 1000);
        if (sinceGainSec > 1.4) {
          // Smoothly coast down if a rival stopped typing
          st.estMps *= Math.exp(-2.8 * dt);
        }
        const statusScale =
          p.status === "spinout" ? 0.3 :
          p.status === "shrunk" || p.status === "flat_tire" ? 0.6 :
          p.status === "boost" ? 1.25 : 1.0;
        const maxLead = Math.min(28, st.estMps * 0.42 + 6);
        const predicted = st.targetDist + Math.min(maxLead, st.estMps * statusScale * Math.min(sinceServerSec, 0.45));
        st.visualDist += (predicted - st.visualDist) * distAlpha;
        st.visualSpeed += (st.targetSpeed - st.visualSpeed) * speedAlpha;
      } else {
        st.visualDist = st.targetDist;
        st.visualSpeed = 0;
      }

      return {
        ...p,
        distance: st.visualDist,
        speedKmh: st.visualSpeed,
        laneX: RIVAL_LANES_3D[stableIdx % RIVAL_LANES_3D.length],
        lane2D: RIVAL_LANES_2D[stableIdx % RIVAL_LANES_2D.length]
      };
    });
  }

  // Initialize Inline-Special Typing Engine
  const engine = window.createTypingEngine({
    inputEl: document.getElementById("typingInput"),
    wordsWrapperEl: document.getElementById("wordsWrapper"),
    wordsEl: document.getElementById("words"),
    caretEl: document.getElementById("caret"),
    tapOverlayEl: document.getElementById("tapPromptOverlay"),
    inlineAlertBarEl: document.getElementById("inlineAlertBar"),
    inlineAlertIconEl: document.getElementById("inlineAlertIcon"),
    inlineAlertTextEl: document.getElementById("inlineAlertText"),
    inlineAlertKeycapEl: document.getElementById("inlineAlertKeycap"),
    appShellEl: document.getElementById("appShell"),
    isMobileDevice,
    onKeystrokeSound: (ok, streak, isShrunk) => {
      window.SoundEngine.playKeystroke(ok, streak, isShrunk);
    },
    onSpecialClaim: (token) => {
      // Swerve sharply into the Mystery/Mimic Box lane and burst comic sparks!
      swerveLaneTarget = token.lane || 0.75;
      swerveUntil = performance.now() + 700;
      window.Visuals.spawnBurst(
        22,
        token.kind === "bait" ? ["#7532B8", "#F2B705", "#FFFDF7"] : ["#1E5DD8", "#F2B705", "#1B9A67"]
      );
      socket.emit("gate:claim", { gateId: token.id });
    },
    onSpecialDodge: (token) => {
      // Swerve cleanly AWAY from the suspicious bait box!
      swerveLaneTarget = -(token.lane || 0.75);
      swerveUntil = performance.now() + 620;
      window.SoundEngine.playHorn();
      if (token.kind === "bait") {
        showChaosToast("shield", `Swerved past "${token.text.toUpperCase()}" bait!`, false);
      }
    },
    onSpecialMiss: (token) => {
      if (token.kind === "powerup") {
        showChaosToast("mystery_box", `Missed "${token.text.toUpperCase()}" fuse!`, false);
      }
    },
    onBombPass: () => {
      socket.emit("bomb:pass");
      window.SoundEngine.playPowerupClaim();
      showChaosToast("curse_bomb", "Hot Potato Bomb passed to nearest rival!", false);
    },
    onRecoveryComplete: () => {
      socket.emit("status:clear");
      engine.setStatus("normal");
      window.SoundEngine.playPowerupClaim();
      showChaosToast("turbo_boost", "Recovered! Back to full throttle!", false);
    },
    onProgressUpdate: (metrics) => {
      updateLocalHud(metrics);
      socket.emit("player:progress", {
        distance: metrics.distance,
        speedKmh: metrics.speedKmh,
        netWpm: metrics.netWpm,
        peakWpm: metrics.peakWpm,
        rollingWpm: metrics.rollingWpm,
        accuracy: metrics.accuracy,
        consistency: metrics.consistency,
        streak: metrics.streak
      });
    }
  });

  // ==================== HELPERS ====================

  function showView(viewKey) {
    Object.entries(views).forEach(([k, el]) => {
      if (el) el.classList.toggle("hidden", k !== viewKey);
    });
    if (viewKey === "match") {
      resize2DCanvas();
      syncRenderModeUI();
      ensureRace3DInitialized();
    }
  }

  function showHomeAlert(msg, isInfo = false) {
    homeAlertEl.textContent = msg;
    homeAlertEl.classList.toggle("alert-info", isInfo);
    homeAlertEl.classList.remove("hidden");
  }

  function clearHomeAlert() {
    homeAlertEl.classList.add("hidden");
  }

  function getJoinPayload() {
    const name = nicknameInput.value.trim() || window.WordGenerator.generateRacerName();
    nicknameInput.value = name;
    return { name, device: deviceType, kart: getKartConfig() };
  }

  function ordinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function formatClock(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showChaosToast(iconName, message, isTrap = false) {
    chaosToastIconEl.innerHTML = getIconSvg(iconName, 22);
    chaosToastTextEl.textContent = message;
    chaosToastEl.classList.toggle("toast-trap", Boolean(isTrap));
    chaosToastEl.classList.remove("hidden");
    clearTimeout(chaosToastTimer);
    chaosToastTimer = setTimeout(() => {
      chaosToastEl.classList.add("hidden");
    }, 3200);
  }

  // ==================== BUTTON HANDLERS ====================

  quickPlayBtn.addEventListener("click", () => {
    window.SoundEngine.unlock();
    clearHomeAlert();
    socket.emit("room:quickplay", getJoinPayload());
  });

  createRoomBtn.addEventListener("click", () => {
    window.SoundEngine.unlock();
    clearHomeAlert();
    socket.emit("room:create", getJoinPayload());
  });

  joinCodeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    window.SoundEngine.unlock();
    clearHomeAlert();
    const code = joinCodeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      showHomeAlert("Enter a valid 4-character room code.");
      return;
    }
    socket.emit("room:join", { code, ...getJoinPayload() });
  });

  startNowBtn.addEventListener("click", () => {
    window.SoundEngine.unlock();
    socket.emit("room:start");
  });

  function exitCurrentRoom(alertMsg = null) {
    if (currentRoom) {
      socket.emit("room:leave");
    }
    engine.stop();
    const typingInputEl = document.getElementById("typingInput");
    if (typingInputEl) typingInputEl.blur();
    window.SoundEngine.stopOverdrivePulse();
    clearInterval(clockInterval);
    clearTimeout(inkTimeout);
    clearTimeout(chaosToastTimer);
    currentRoom = null;
    lastPhase = null;
    overtakeQuip = null;
    overtakeQuipUntil = 0;

    countdownOverlayEl.classList.add("hidden");
    inkOverlayEl.classList.add("hidden");
    chaosToastEl.classList.add("hidden");
    overdrivePillEl.classList.add("hidden");
    speedLinesOverlay.classList.remove("active");
    if (rivalLabelsLayer) rivalLabelsLayer.innerHTML = "";

    window.history.replaceState({}, "", "/");
    showView("home");
    if (alertMsg) {
      showHomeAlert(alertMsg, true);
    } else {
      clearHomeAlert();
    }
  }

  leaveLobbyBtn.addEventListener("click", () => {
    exitCurrentRoom();
  });

  const lobbyBackBtn = document.getElementById("lobbyBackBtn");
  if (lobbyBackBtn) {
    lobbyBackBtn.addEventListener("click", () => {
      window.location.href = "/";
    });
  }

  returnHomeNowBtn.addEventListener("click", () => {
    exitCurrentRoom();
  });

  if (exitMatchBtn) {
    exitMatchBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
    });
    exitMatchBtn.addEventListener("click", () => {
      exitCurrentRoom("Exited race cleanly. Ready for your next run!");
    });
  }

  copyLinkBtn.addEventListener("click", async () => {
    const url = shareUrlInput.value;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        shareUrlInput.select();
        document.execCommand("copy");
      }
      copyLinkBtn.textContent = "COPIED";
      setTimeout(() => {
        copyLinkBtn.textContent = "COPY";
      }, 1400);
    } catch (_err) {
      copyLinkBtn.textContent = "SELECT";
    }
  });

  muteBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
  });
  muteBtn.addEventListener("click", () => {
    const nowMuted = window.SoundEngine.setMuted(!window.SoundEngine.isMuted());
    muteBtn.innerHTML = getIconSvg(nowMuted ? "sound_off" : "sound_on", 20);
    if (currentRoom && currentRoom.phase === "playing") engine.focusInput();
  });

  countdownTapFocusBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    window.SoundEngine.unlock();
    engine.focusInput();
    countdownTapFocusBtn.textContent = "Keyboard Ready";
  });

  // ==================== UI RENDERERS ====================

  function updateLocalHud(metrics) {
    speedoValueEl.textContent = metrics.speedKmh;
    metricDistanceEl.textContent = `${metrics.distance}m`;
    metricNetWpmEl.textContent = metrics.netWpm;
    metricRollingWpmEl.textContent = metrics.rollingWpm;
    metricAccuracyEl.textContent = `${metrics.accuracy}%`;
    flowTierLabelEl.textContent = metrics.flow.label;
    flowBarFillEl.style.width = `${Math.round(metrics.flow.percent)}%`;
    flowBarFillEl.style.background =
      metrics.flow.mult >= 2.0 ? "#DF3B2E" :
      metrics.flow.mult >= 1.5 ? "#F2B705" :
      metrics.flow.mult >= 1.0 ? "#1B9A67" : "#747080";

    const showSpeedLines =
      metrics.flow.mult >= 2.0 ||
      Boolean(currentRoom && currentRoom.overdrive) ||
      metrics.speedKmh >= 170;
    speedLinesOverlay.classList.toggle("active", showSpeedLines);
  }

  function renderLobby(state) {
    lobbyModeLabelEl.textContent = state.isPrivate ? "Private Match" : "Public Match";
    lobbyRoomCodeEl.textContent = state.id;

    const roomUrl = `${window.location.origin}/room/${state.id}`;
    shareUrlInput.value = roomUrl;
    window.QrHelper.renderQrSvg(qrCodeContainer, roomUrl);

    if (window.location.pathname !== `/room/${state.id}`) {
      window.history.replaceState({}, "", `/room/${state.id}`);
    }

    const totalSlots = 6;
    lobbyPlayerCountEl.textContent = state.players.length;
    const rowsHtml = [];

    for (let idx = 0; idx < totalSlots; idx++) {
      const p = state.players[idx];
      if (p) {
        const isHost = p.id === state.hostId;
        const meTag = p.id === socket.id ? " (You)" : "";
        rowsHtml.push(`
          <li class="racer-item">
            <div class="racer-item-left">
              <span class="racer-slot-num">${idx + 1}</span>
              <canvas class="racer-thumb" data-thumb-idx="${idx}" width="104" height="72"></canvas>
              <span class="racer-name-text">${escapeHtml(p.name)}${meTag}</span>
            </div>
            <div class="racer-status-col">
              ${isHost ? `<span class="racer-host-pill">HOST</span>` : ""}
              <span class="racer-ready-tag">&#10003; READY</span>
            </div>
          </li>
        `);
      } else {
        const isNextOpen = idx === state.players.length;
        const rightIndicator = isNextOpen
          ? `<span class="slot-spinner" aria-hidden="true"></span>`
          : idx < totalSlots - 1
            ? `<span class="slot-dot" aria-hidden="true"></span>`
            : "";
        rowsHtml.push(`
          <li class="racer-item racer-item-empty">
            <div class="racer-item-left">
              <span class="racer-slot-num">${idx + 1}</span>
              <span class="racer-wait-text">Waiting for player...</span>
            </div>
            ${rightIndicator}
          </li>
        `);
      }
    }

    lobbyPlayerListEl.innerHTML = rowsHtml.join("");

    state.players.forEach((p, idx) => {
      const thumb = lobbyPlayerListEl.querySelector(`canvas[data-thumb-idx="${idx}"]`);
      if (!thumb) return;
      const tCtx = thumb.getContext("2d");
      tCtx.clearRect(0, 0, thumb.width, thumb.height);
      drawKart(tCtx, 52, 60, 0.72, p.kart, { speedRatio: 0.3, status: "normal", timeSec: 0 });
    });

    const canStartEarly = state.isPrivate && state.hostId === socket.id;
    startNowBtn.classList.toggle("hidden", !canStartEarly);
  }

  function renderMiniStandings(players) {
    const myIdx = players.findIndex((p) => p.id === socket.id);
    const newRank = myIdx >= 0 ? myIdx + 1 : 1;

    if (currentRoom && currentRoom.phase === "playing" && newRank < myCurrentRank) {
      window.SoundEngine.playHorn();
      overtakeQuip = window.WordGenerator.getRandomPassQuip();
      overtakeQuipUntil = performance.now() + 1350;
    }
    myCurrentRank = newRank;
    rankPillEl.textContent = `${ordinal(newRank)} / ${players.length}`;

    miniStandingsEl.innerHTML = players
      .slice(0, 4)
      .map((p, idx) => {
        const paint = getPaintById(p.kart && p.kart.paint);
        const isMe = p.id === socket.id;
        return `
          <div class="mini-standing-row ${isMe ? "is-me" : ""}">
            <span>${ordinal(idx + 1)}</span>
            <span class="paint-dot" style="background:${paint.primary}"></span>
            <span>${escapeHtml(p.name.slice(0, 11))}</span>
            <span>${p.distance}m</span>
          </div>
        `;
      })
      .join("");
  }

  function render3DRivalLabels(labels, ts) {
    const seen = new Set();
    for (const item of labels) {
      seen.add(item.id);
      let el = rivalLabelNodes.get(item.id);
      if (!el) {
        el = document.createElement("div");
        const dot = document.createElement("span");
        dot.className = "paint-dot";
        const text = document.createElement("span");
        el.appendChild(dot);
        el.appendChild(text);
        el._dot = dot;
        el._text = text;
        el._sig = "";
        rivalLabelsLayer.appendChild(el);
        rivalLabelNodes.set(item.id, el);
      }

      const paint = getPaintById(item.paint);
      const isSab = item.status === "spinout" || item.status === "shrunk" || item.status === "bomb";
      const statusBadge =
        item.status === "bomb" ? " [BOMB]" :
        item.status === "spinout" ? " [SPIN]" :
        item.status === "shrunk" ? " [TINY]" : "";
      const labelText = `${item.name.slice(0, 12)}${statusBadge}`;
      const sig = `${isSab ? 1 : 0}|${paint.primary}|${labelText}`;
      if (sig !== el._sig) {
        el._sig = sig;
        el.className = isSab ? "rival-3d-tag is-sabotaged" : "rival-3d-tag";
        el._dot.style.background = paint.primary;
        el._text.textContent = labelText;
      }

      // Sub-pixel GPU transform — zero DOM rebuilds, zero stepping!
      el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    for (const [id, el] of rivalLabelNodes.entries()) {
      if (!seen.has(id)) {
        el.remove();
        rivalLabelNodes.delete(id);
      }
    }

    if (overtakeQuip && ts < overtakeQuipUntil) {
      if (!overtakeBubbleEl) {
        overtakeBubbleEl = document.createElement("div");
        overtakeBubbleEl.className = "overtake-quip-bubble";
        rivalLabelsLayer.appendChild(overtakeBubbleEl);
      }
      const nextText = `${overtakeQuip}!`;
      if (overtakeBubbleEl.textContent !== nextText) {
        overtakeBubbleEl.textContent = nextText;
      }
    } else if (overtakeBubbleEl) {
      overtakeBubbleEl.remove();
      overtakeBubbleEl = null;
    }
  }

  function renderResults(state) {
    const players = state.players;
    const winner = players[0];
    const mostSabotaged = [...players].sort((a, b) => b.timesSabotaged - a.timesSabotaged)[0];
    const topTrapVictim = [...players].sort((a, b) => b.trapsTriggered - a.trapsTriggered)[0];

    winnerNameEl.textContent = winner ? `${winner.name} (${winner.distance}m)` : "—";
    sabotagedNameEl.textContent =
      mostSabotaged && mostSabotaged.timesSabotaged > 0
        ? `${mostSabotaged.name} (${mostSabotaged.timesSabotaged} hits)`
        : "Clean Race";
    trapVictimNameEl.textContent =
      topTrapVictim && topTrapVictim.trapsTriggered > 0
        ? `${topTrapVictim.name} (${topTrapVictim.trapsTriggered} traps)`
        : "Nobody Baited";

    resultsTableBodyEl.innerHTML = players
      .map((p, idx) => {
        const paint = getPaintById(p.kart && p.kart.paint);
        const devIcon = getIconSvg(p.device === "mobile" ? "mobile" : "keyboard", 16);
        const isMe = p.id === socket.id;
        return `
          <tr class="${isMe ? "is-me" : ""}">
            <td class="num">${ordinal(idx + 1)}</td>
            <td>
              <span class="paint-dot" style="display:inline-block;background:${paint.primary};margin-right:6px;"></span>
              <strong>${escapeHtml(p.name)}${isMe ? " (You)" : ""}</strong>
              <span style="vertical-align:middle;margin-left:4px;">${devIcon}</span>
            </td>
            <td class="num">${p.distance}m</td>
            <td class="num">${p.netWpm}</td>
            <td class="num">${p.peakWpm}</td>
            <td class="num">${p.accuracy}%</td>
            <td class="num">${p.consistency}%</td>
          </tr>
        `;
      })
      .join("");
  }

  // ==================== 60FPS ANIMATION LOOP (HYBRID 3D + 2D FALLBACK) ====================

  function render2DFallbackRace(ts, dt, timeSec, metrics, myDist, smoothRivals, meRecord) {
    resize2DCanvas();
    const isPlaying = currentRoom.phase === "playing";
    const speedRatio = isPlaying ? Math.max(0.08, Math.min(1.35, metrics.speedKmh / 145)) : 0;
    trackScrollDist += speedRatio * dt * 8.4;
    const curve = isPlaying ? Math.sin(trackScrollDist * 0.085) * 0.72 : 0;

    // Show approaching 2D Mystery / Mimic cube synced to active inline timed word!
    const visibleBoxes = [];
    if (isPlaying && metrics.activeSpecial && metrics.activeSpecial.fuseRatio > 0) {
      visibleBoxes.push({
        id: metrics.activeSpecial.id,
        lane: metrics.activeSpecial.lane || 0,
        isMimic: metrics.activeSpecial.kind === "bait",
        progress: 1 - metrics.activeSpecial.fuseRatio * 0.78,
        locked: false
      });
    }

    drawTrackScene(raceCtx, raceCanvas.width, raceCanvas.height, {
      distance: trackScrollDist,
      curve,
      overdrive: Boolean(currentRoom.overdrive),
      timeSec,
      itemBoxes: visibleBoxes
    });

    const horizonY = raceCanvas.height * 0.36;
    const roadHeight = raceCanvas.height - horizonY;

    const rivalsToDraw = smoothRivals
      .map((p) => {
        const deltaMeters = p.distance - myDist;
        const pDepth = Math.max(0.14, Math.min(0.95, 0.78 - deltaMeters * 0.0028));
        return { player: p, pDepth, laneSpread: p.lane2D };
      })
      .sort((a, b) => a.pDepth - b.pDepth);

    for (const item of rivalsToDraw) {
      const p = item.pDepth;
      const y = horizonY + p * p * roadHeight;
      const bend = curve * Math.pow(1 - p, 2.2) * raceCanvas.width * 0.34;
      const halfW = raceCanvas.width * (0.045 + p * 0.44);
      const x = raceCanvas.width * 0.5 + bend + item.laneSpread * halfW;

      drawKart(raceCtx, x, y, p * 1.15, item.player.kart, {
        steer: curve * 0.7,
        speedRatio: Math.min(1.2, (item.player.speedKmh || 40) / 145),
        status: item.player.status || "normal",
        timeSec,
        name: item.player.name
      });
    }

    const playerX = raceCanvas.width * 0.5 + playerLaneX * (raceCanvas.width * 0.22);
    const playerY = raceCanvas.height * 0.89;

    drawKart(raceCtx, playerX, playerY, 1.32, getKartConfig(), {
      steer: curve * 0.6 + (swerveLaneTarget - playerLaneX) * 0.6,
      speedRatio,
      status: meRecord ? meRecord.status : "normal",
      timeSec
    });

    if (overtakeQuip && ts < overtakeQuipUntil) {
      raceCtx.save();
      raceCtx.font = "900 15px system-ui, sans-serif";
      const tw = raceCtx.measureText(overtakeQuip + "!").width + 20;
      const bx = playerX - tw / 2;
      const by = playerY - 135;
      raceCtx.fillStyle = "#F2B705";
      raceCtx.strokeStyle = "#17161B";
      raceCtx.lineWidth = 2.4;
      raceCtx.beginPath();
      raceCtx.roundRect(bx, by, tw, 26, 8);
      raceCtx.fill();
      raceCtx.stroke();
      raceCtx.fillStyle = "#17161B";
      raceCtx.textAlign = "center";
      raceCtx.textBaseline = "middle";
      raceCtx.fillText(overtakeQuip + "!", playerX, by + 13);
      raceCtx.restore();
    }
  }

  function ensureLobbyClouds3D() {
    if (!webglAvailable || !lobbyClouds3dMount || !window.TypeKart3D || !window.TypeKart3D.createLobbyClouds3D) {
      return null;
    }
    if (!lobbyClouds3d) {
      lobbyClouds3d = window.TypeKart3D.createLobbyClouds3D(lobbyClouds3dMount);
    }
    return lobbyClouds3d;
  }

  function animateApp(ts) {
    const dt = Math.min(0.05, Math.max(0.004, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    const timeSec = ts / 1000;

    // 1. Animate Home Garage Preview (3D Rotating Floating Island or 2D Canvas fallback)
    if (!views.home.classList.contains("hidden")) {
      if (webglAvailable && use3DMode && garage3d) {
        garage3d.render(timeSec);
      } else {
        homeKartCtx.clearRect(0, 0, homeKartCanvas.width, homeKartCanvas.height);
        drawKart(homeKartCtx, 120, 146, 1.38, getKartConfig(), {
          steer: Math.sin(timeSec * 1.4) * 0.35,
          speedRatio: 0.45,
          status: "normal",
          timeSec
        });
      }
    }

    // 1b. Animate Waiting Room 3D Low-Poly Floating Clouds over background image
    if (!views.lobby.classList.contains("hidden")) {
      const clouds = ensureLobbyClouds3D();
      if (clouds) clouds.render(timeSec);
    }

    // 2. Animate Full-Screen Third-Person Live Race (Hybrid 3D or 2D Fallback)
    if (!views.match.classList.contains("hidden") && currentRoom) {
      const metrics = engine.getMetrics(ts);
      const players = currentRoom.players || [];
      const meRecord = players.find((p) => p.id === socket.id);

      // Smooth lane steering when claiming or dodging an inline special word!
      const isPlaying = currentRoom.phase === "playing";
      const desiredLane = ts < swerveUntil ? swerveLaneTarget : 0;
      const steerDelta = desiredLane - playerLaneX;
      playerLaneX += steerDelta * (1 - Math.exp(-9.0 * dt));

      // Use LIVE local distance smoothed forward (never stall waiting on server round-trip echo!)
      const localTargetDist = Math.max(metrics.distance, meRecord ? meRecord.distance : 0);
      if (isPlaying) {
        localVisualDist += (localTargetDist - localVisualDist) * (1 - Math.exp(-8.5 * dt));
      } else {
        localVisualDist = 0;
      }

      const smoothRivals = buildSmoothRivals(players, dt, ts, isPlaying);

      if (webglAvailable && use3DMode && race3d && !race3d.isLost()) {
        const result = race3d.renderFrame({
          dt,
          timeSec,
          overdrive: Boolean(currentRoom.overdrive),
          myKartConfig: getKartConfig(),
          myDistance: localVisualDist,
          mySpeedKmh: isPlaying ? metrics.speedKmh : 0,
          myStatus: meRecord ? meRecord.status : "normal",
          mySteer: steerDelta * 1.4,
          myLaneX: playerLaneX,
          rivals: smoothRivals,
          activeSpecial: isPlaying ? metrics.activeSpecial : null
        });

        if (result.ok) {
          render3DRivalLabels(result.labels, ts);
        } else {
          // Automatic graceful fallback to 2D Canvas if WebGL context drops mid-race!
          use3DMode = false;
          webglAvailable = false;
          syncRenderModeUI();
          render2DFallbackRace(ts, dt, timeSec, metrics, localVisualDist, smoothRivals, meRecord);
        }
      } else {
        render2DFallbackRace(ts, dt, timeSec, metrics, localVisualDist, smoothRivals, meRecord);
      }
    }

    requestAnimationFrame(animateApp);
  }

  requestAnimationFrame(animateApp);

  // ==================== SERVER-SYNCED PHASE CLOCK ====================

  function startPhaseClock() {
    clearInterval(clockInterval);
    clockInterval = setInterval(() => {
      if (!currentRoom) return;
      const remainingMs = Math.max(0, phaseEndsAtLocal - Date.now());

      if (currentRoom.phase === "lobby") {
        lobbyCountdownEl.textContent = `${Math.ceil(remainingMs / 1000)}s`;
      } else if (currentRoom.phase === "countdown") {
        const step = Math.ceil(remainingMs / 1000);
        if (step !== lastCountdownStep) {
          lastCountdownStep = step;
          const l1 = document.getElementById("light1");
          const l2 = document.getElementById("light2");
          const l3 = document.getElementById("light3");
          l1.className = "start-light" + (step <= 3 ? " lit-red" : "");
          l2.className = "start-light" + (step <= 2 ? " lit-red" : "");
          l3.className = "start-light" + (step <= 1 ? " lit-green" : "");
          countdownWordEl.textContent = step >= 3 ? "READY" : step === 2 ? "SET" : "GO!";
          window.SoundEngine.playStartLight(step <= 1);
        }
      } else if (currentRoom.phase === "playing") {
        matchTimerEl.textContent = formatClock(remainingMs);
        matchTimerEl.classList.toggle("urgent", remainingMs <= 15000);
      } else if (currentRoom.phase === "results") {
        if (selfDestructSecondsEl) {
          selfDestructSecondsEl.textContent = `${Math.ceil(remainingMs / 1000)}s`;
        }
        if (selfDestructBarFillEl) {
          const pct = Math.max(0, Math.min(100, (remainingMs / resultsDurationMs) * 100));
          selfDestructBarFillEl.style.width = `${pct}%`;
        }
      }
    }, 100);
  }

  // ==================== SOCKET.IO HANDLERS ====================

  socket.on("room:state", (state) => {
    currentRoom = state;
    const remainingFromServer = Math.max(0, state.endsAt - state.serverNow);
    phaseEndsAtLocal = Date.now() + remainingFromServer;

    const phaseChanged = state.phase !== lastPhase;
    lastPhase = state.phase;

    if (state.phase === "lobby") {
      engine.stop();
      window.SoundEngine.stopOverdrivePulse();
      showView("lobby");
      renderLobby(state);
    } else if (state.phase === "countdown") {
      showView("match");
      const circuit = window.WordGenerator.getCircuitName(state.circuitIndex);
      circuitLabelEl.textContent = circuit;
      countdownCircuitEl.textContent = circuit;
      overdrivePillEl.classList.add("hidden");
      inkOverlayEl.classList.add("hidden");
      speedLinesOverlay.classList.remove("active");
      countdownOverlayEl.classList.remove("hidden");
      countdownTapFocusBtn.textContent = "Tap Here to Ready Mobile Keyboard";
      lastCountdownStep = -1;

      if (phaseChanged) {
        // Auto-apply the room's randomly selected matchmaking 3D world for all racers!
        if (window.WordGenerator.getThemeByCircuitIndex) {
          const matchTheme = window.WordGenerator.getThemeByCircuitIndex(state.circuitIndex);
          if (THEME_ORDER.includes(matchTheme)) {
            sceneTheme = matchTheme;
            syncThemeUI();
          }
        }
        trackScrollDist = 0;
        playerLaneX = 0;
        swerveLaneTarget = 0;
        swerveUntil = 0;
        resetVisualRaceState();
        engine.prepareMatch(state.seed);
      }
      syncRemoteTargets(state.players, performance.now());
      renderMiniStandings(state.players);
    } else if (state.phase === "playing") {
      showView("match");
      countdownOverlayEl.classList.add("hidden");
      overdrivePillEl.classList.toggle("hidden", !state.overdrive);
      engine.setOverdrive(state.overdrive);

      if (phaseChanged) {
        engine.start();
      }
      renderMiniStandings(state.players);
    } else if (state.phase === "results") {
      engine.stop();
      window.SoundEngine.stopOverdrivePulse();
      countdownOverlayEl.classList.add("hidden");
      inkOverlayEl.classList.add("hidden");
      speedLinesOverlay.classList.remove("active");
      showView("results");
      if (phaseChanged) {
        resultsDurationMs = Math.max(1000, remainingFromServer);
        window.Visuals.spawnConfetti();
      }
      renderResults(state);
    }

    startPhaseClock();
  });

  socket.on("room:players", ({ players, overdrive }) => {
    if (!currentRoom || currentRoom.phase !== "playing") return;
    currentRoom.players = players;
    currentRoom.overdrive = overdrive;

    overdrivePillEl.classList.toggle("hidden", !overdrive);
    engine.setOverdrive(overdrive);

    const me = players.find((p) => p.id === socket.id);
    if (me) engine.setStatus(me.status);

    syncRemoteTargets(players, performance.now());
    renderMiniStandings(players);
  });

  socket.on("chaos:event", (evt) => {
    if (!currentRoom || currentRoom.phase !== "playing") return;

    const isTargetMe =
      evt.targetId === socket.id ||
      (Array.isArray(evt.targetIds) && evt.targetIds.includes(socket.id));

    if (evt.type === "blue_shell") {
      showChaosToast("blue_shell", `${evt.fromName} launched Blue Shell at ${evt.targetName}!`);
      window.Visuals.spawnBurst(24, ["#1E5DD8", "#FFFDF7", "#F2B705"]);
      if (isTargetMe) {
        window.SoundEngine.playBlueShellSiren();
        engine.setStatus("spinout");
        engine.triggerRecovery("reboot");
      } else if (evt.fromId === socket.id) {
        window.SoundEngine.playPowerupClaim();
      }
    } else if (evt.type === "ink_blooper") {
      showChaosToast("ink_blooper", `${evt.fromName} inked ${evt.targetName}'s windshield!`);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        inkOverlayEl.classList.remove("hidden");
        clearTimeout(inkTimeout);
        inkTimeout = setTimeout(() => inkOverlayEl.classList.add("hidden"), evt.durationMs || 3800);
      } else if (evt.fromId === socket.id) {
        window.SoundEngine.playPowerupClaim();
      }
    } else if (evt.type === "lightning_shrink") {
      showChaosToast("lightning_shrink", `${evt.fromName} triggered Lightning Shrink!`);
      window.Visuals.spawnBurst(28, ["#F2B705", "#DF3B2E", "#FFFDF7"]);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        engine.setStatus("shrunk");
      } else if (evt.fromId === socket.id) {
        window.SoundEngine.playPowerupClaim();
      }
    } else if (evt.type === "turbo_boost") {
      showChaosToast("turbo_boost", `${evt.fromName} won a Lucky Turbo Boost!`);
      if (evt.fromId === socket.id) {
        window.SoundEngine.playPowerupClaim();
        window.Visuals.spawnBurst(26, ["#DF3B2E", "#F2B705"]);
        engine.setStatus("boost");
        engine.addBonusDistance(110);
      }
    } else if (evt.type === "shield_block") {
      showChaosToast("shield", `${evt.targetName}'s Shield deflected ${evt.fromName}!`);
      window.SoundEngine.playPowerupClaim();
    } else if (evt.type === "curse_bomb") {
      showChaosToast("curse_bomb", `TRAP! ${evt.fromName} triggered a Hot Potato Bomb!`, true);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        window.Visuals.spawnBurst(22, ["#7532B8", "#F2B705"]);
        engine.setStatus("bomb");
        engine.triggerHotBomb();
      }
    } else if (evt.type === "bomb_passed") {
      showChaosToast("curse_bomb", `${evt.fromName} passed the Hot Bomb to ${evt.targetName}!`, true);
      if (isTargetMe) {
        window.SoundEngine.playBlueShellSiren();
        engine.setStatus("bomb");
        engine.triggerHotBomb();
      }
    } else if (evt.type === "bomb_boom") {
      showChaosToast("curse_bomb", `KABOOM! Hot Bomb spun out ${evt.targetName}!`, true);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        engine.setStatus("spinout");
      }
    } else if (evt.type === "curse_reverse") {
      showChaosToast("curse_reverse", `TRAP! ${evt.fromName} got hit by Reverse Curse!`, true);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        engine.setStatus("reverse");
        engine.applyReverseWobble(evt.durationMs || 4200);
      }
    } else if (evt.type === "curse_flat_tire") {
      showChaosToast("curse_flat_tire", `TRAP! ${evt.fromName} popped a Flat Tire!`, true);
      if (isTargetMe) {
        window.SoundEngine.playTrapCurse();
        engine.setStatus("flat_tire");
        engine.triggerRecovery("patch");
      }
    } else if (evt.type === "overdrive") {
      showChaosToast("turbo_boost", evt.message || "FINAL LAP RAINBOW OVERDRIVE!");
      window.SoundEngine.startOverdrivePulse();
      window.Visuals.spawnBurst(34, ["#DF3B2E", "#F2B705", "#1E5DD8", "#1B9A67"]);
    }
  });

  socket.on("room:destroy", () => {
    engine.stop();
    window.SoundEngine.stopOverdrivePulse();
    clearInterval(clockInterval);
    clearTimeout(inkTimeout);
    clearTimeout(chaosToastTimer);
    currentRoom = null;
    lastPhase = null;
    if (shredOverlayEl) shredOverlayEl.classList.add("hidden");
    window.history.replaceState({}, "", "/");
    clearHomeAlert();
    showView("home");
  });

  socket.on("room:error", ({ message }) => {
    window.history.replaceState({}, "", "/");
    showView("home");
    showHomeAlert(message || "Room unavailable.");
  });

  // Auto-join on direct /room/<CODE> URL or QR scan
  socket.on("connect", () => {
    const match = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{4})$/i);
    if (match && !currentRoom) {
      const code = match[1].toUpperCase();
      socket.emit("room:join", { code, ...getJoinPayload() });
    }
  });
})();
