/**
 * public/js/app.js
 * ----------------
 * Main client controller for TYPEKART — 60-Second 3D Kart Racing Typing Chaos.
 * Drives:
 *  - Full-viewport rotating Three.js 3D floating island customizer
 *  - Lobby QR Code, racer paint badges, & /room/<CODE> auto-join
 *  - Full-screen (100vw x 100vh) Three.js WebGL 3D Racetrack
 *  - Floating sentence HUD directly above the player's kart with inline timed Power-Ups & Bait
 *  - All 6 Sabotage Power-Up & Cursed Trap animations + Photo-Finish Podium & RAM Shred
 */

(function () {
  const socket = io();
  const { KART_PAINTS, CHASSIS_LIST, getPaintById } = window.TypeKartPalette;
  const { getFullLogoSvg, getCompactLogoSvg } = window.TypeKartLogos;
  const { getIconSvg } = window.TypeKartIcons;

  const isMobileDevice =
    window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0;
  const deviceType = isMobileDevice ? "mobile" : "desktop";

  // Views
  const views = {
    welcome: document.getElementById("view-welcome"),
    home: document.getElementById("view-home"),
    lobby: document.getElementById("view-lobby"),
    match: document.getElementById("view-match"),
    results: document.getElementById("view-results")
  };

  // Welcome & Home elements
  const welcome3dMount = document.getElementById("welcome3dMount");
  const startGameBtn = document.getElementById("startGameBtn");
  const startGameIconEl = document.getElementById("startGameIcon");
  const backToWelcomeBtn = document.getElementById("backToWelcomeBtn");
  const homeRivalLabelsLayer = document.getElementById("homeRivalLabelsLayer");
  const homeDemoStrip = document.getElementById("homeDemoStrip");
  const homeDemoWords = document.getElementById("homeDemoWords");
  const homeDemoFuseFill = document.getElementById("homeDemoFuseFill");
  const homeAlertEl = document.getElementById("homeAlert");
  const nicknameInput = document.getElementById("nicknameInput");
  const deviceBadgeEl = document.getElementById("deviceBadge");
  const homeKart3dMount = document.getElementById("homeKart3dMount");
  const homeKartPreviewBox = document.querySelector(".kart-preview-box");
  const homeThemeToggleBtn = document.getElementById("homeThemeToggleBtn");
  const durationNameLabel = document.getElementById("durationNameLabel");
  const chassisNameLabel = document.getElementById("chassisNameLabel");
  const paintNameLabel = document.getElementById("paintNameLabel");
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
  const muteBtn = document.getElementById("muteBtn");
  const exitMatchBtn = document.getElementById("exitMatchBtn");
  const race3dMount = document.getElementById("race3dMount");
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

  if (startGameIconEl) startGameIconEl.innerHTML = getIconSvg("flag_checkered", 24);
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

  // ==================== 3D WEBGL ENGINE STATE ====================
  // Flow: View 0 (Full-Screen Live Demo Welcome) -> START GAME -> View 1 (Floating Island Garage Home)
  const isDirectRoomJoin = /^\/room\/[A-Za-z0-9]{4}$/i.test(window.location.pathname);

  let webglAvailable = false;
  const THEME_ORDER = [
    "cyber",
    "riviera", "orbital", "frost", "haunted", "corsair", "castle"
  ];
  const THEME_LABELS = {
    cyber:   { long: "Cyberpunk", short: "Cyber" },
    riviera: { long: "Riviera GP", short: "Riviera" },
    orbital: { long: "Orbital Star", short: "Orbital" },
    frost:   { long: "Frost", short: "Frost" },
    haunted: { long: "Haunted", short: "Haunted" },
    corsair: { long: "Corsair Bay", short: "Corsair" },
    castle:  { long: "Royal Castle", short: "Castle" }
  };
  let sceneTheme = (() => {
    try {
      const saved = localStorage.getItem("typekart_theme");
      return THEME_ORDER.includes(saved) ? saved : "riviera";
    } catch (_err) {
      return "riviera";
    }
  })();
  let garage3d = null;
  let lobbyClouds3d = null;
  let resultsClouds3d = null;
  let race3d = null;
  const lobbyClouds3dMount = document.getElementById("lobbyClouds3dMount");
  const resultsClouds3dMount = document.getElementById("resultsClouds3dMount");

  function syncThemeUI() {
    const label = THEME_LABELS[sceneTheme] || THEME_LABELS.riviera;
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

  function ensureGarage3DInitialized() {
    if (!webglAvailable || !window.TypeKart3D || !homeKart3dMount) return null;
    if (!garage3d) {
      garage3d = window.TypeKart3D.createGarage3D(homeKart3dMount);
      if (garage3d) {
        garage3d.setKart(getKartConfig());
        if (typeof garage3d.setTheme === "function") garage3d.setTheme(sceneTheme);
      }
    }
    return garage3d;
  }

  function ensureRace3DInitialized(targetMount = race3dMount) {
    if (!webglAvailable || !window.TypeKart3D) return null;
    if (!race3d) {
      race3d = window.TypeKart3D.createRace3D(targetMount);
      if (!race3d) {
        webglAvailable = false;
        showHomeAlert("WebGL 3D rendering is unavailable in this browser.");
      } else if (typeof race3d.setTheme === "function") {
        race3d.setTheme(sceneTheme);
      }
    } else if (targetMount && typeof race3d.attachTo === "function") {
      race3d.attachTo(targetMount);
    }
    if (race3d && targetMount) {
      race3d.resize(targetMount.clientWidth || window.innerWidth, targetMount.clientHeight || window.innerHeight);
    }
    return race3d;
  }

  function init3D() {
    if (!window.TypeKart3D) return;
    if (race3d || garage3d) return;

    webglAvailable = window.TypeKart3D.canUseWebGL();

    if (webglAvailable) {
      if (views.welcome && !views.welcome.classList.contains("hidden")) {
        ensureRace3DInitialized(welcome3dMount);
      } else if (!views.home.classList.contains("hidden")) {
        ensureGarage3DInitialized();
      }
    }
    if (!webglAvailable) {
      showHomeAlert("WebGL 3D is required to run TYPEKART. Please enable hardware acceleration.");
    }
    syncThemeUI();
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

  window.addEventListener("resize", () => {
    if (race3d) {
      race3d.resize(window.innerWidth, window.innerHeight);
    }
  });

  // ==================== PLAYER KART CUSTOMIZER ====================

  const myKart = {
    chassisIdx: 0,
    paintIdx: 0
  };
  const DURATION_OPTIONS = [
    { sec: 30,  label: "30 sec" },
    { sec: 60,  label: "1 min" },
    { sec: 180, label: "3 min" },
    { sec: 300, label: "5 min" }
  ];
  let selectedDurationIdx = (() => {
    try {
      const saved = Number(localStorage.getItem("typekart_duration_sec"));
      const i = DURATION_OPTIONS.findIndex((d) => d.sec === saved);
      return i >= 0 ? i : 1;
    } catch (_err) {
      return 1;
    }
  })();
  nicknameInput.value = window.WordGenerator.generateRacerName();

  function formatDurationLabel(sec) {
    return sec < 60 ? `${sec}s` : `${Math.round(sec / 60)}m`;
  }

  function syncDurationUI() {
    if (durationNameLabel) {
      durationNameLabel.textContent = DURATION_OPTIONS[selectedDurationIdx].label;
    }
  }
  syncDurationUI();

  function getKartConfig() {
    return {
      chassis: CHASSIS_LIST[myKart.chassisIdx].id,
      paint: KART_PAINTS[myKart.paintIdx].id
    };
  }

  function updateCustomizerLabels() {
    const activePaint = KART_PAINTS[myKart.paintIdx];
    chassisNameLabel.textContent = CHASSIS_LIST[myKart.chassisIdx].name;
    paintNameLabel.textContent = activePaint.name;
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

  function enterGarageFromWelcome() {
    window.SoundEngine.unlock();
    window.SoundEngine.playPowerupClaim();
    showView("home");
  }

  if (startGameBtn) {
    startGameBtn.addEventListener("click", enterGarageFromWelcome);
  }
  if (backToWelcomeBtn) {
    backToWelcomeBtn.addEventListener("click", () => {
      showView("welcome");
    });
  }
  window.addEventListener("keydown", (e) => {
    if (views.welcome && !views.welcome.classList.contains("hidden")) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        enterGarageFromWelcome();
      }
    }
  });

  if (isDirectRoomJoin && views.welcome) {
    views.welcome.classList.add("hidden");
    views.home.classList.remove("hidden");
  }

  document.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const part = btn.dataset.part;
      const dir = Number(btn.dataset.dir);
      if (part === "chassis") {
        myKart.chassisIdx = (myKart.chassisIdx + dir + CHASSIS_LIST.length) % CHASSIS_LIST.length;
        updateCustomizerLabels();
      } else if (part === "paint") {
        myKart.paintIdx = (myKart.paintIdx + dir + KART_PAINTS.length) % KART_PAINTS.length;
        updateCustomizerLabels();
      } else if (part === "duration") {
        selectedDurationIdx = (selectedDurationIdx + dir + DURATION_OPTIONS.length) % DURATION_OPTIONS.length;
        try { localStorage.setItem("typekart_duration_sec", String(DURATION_OPTIONS[selectedDurationIdx].sec)); } catch (_err) {}
        syncDurationUI();
      }
    });
  });

  randomizeKartBtn.addEventListener("click", () => {
    myKart.chassisIdx = Math.floor(Math.random() * CHASSIS_LIST.length);
    myKart.paintIdx = Math.floor(Math.random() * KART_PAINTS.length);
    nicknameInput.value = window.WordGenerator.generateRacerName();
    updateCustomizerLabels();
  });

  updateCustomizerLabels();

  // Initialize 3D immediately if module already loaded, or as soon as module finishes!
  init3D();
  window.addEventListener("typekart3d:ready", init3D);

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
  let playerLaneX = 0;       // -1..1 logical lane for 3D
  let swerveLaneTarget = 0;
  let swerveUntil = 0;
  let myCurrentRank = 1;
  let overtakeQuip = null;
  let overtakeQuipUntil = 0;
  let lastFrameTs = performance.now();

  // Smooth client-side dead-reckoning state for zero-step realtime rival movement
  const RIVAL_LANES_3D = [-3.6, 3.6, -1.9, 1.9, -4.6, 4.6];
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
        laneX: RIVAL_LANES_3D[stableIdx % RIVAL_LANES_3D.length]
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
    if (viewKey === "welcome") {
      ensureRace3DInitialized(welcome3dMount);
    } else if (viewKey === "home") {
      ensureGarage3DInitialized();
    } else if (viewKey === "match") {
      ensureRace3DInitialized(race3dMount);
    }
  }

  let homeAlertTimer = null;

  function showHomeAlert(msg, isInfo = false) {
    if (!homeAlertEl) return;
    homeAlertEl.textContent = msg;
    homeAlertEl.classList.toggle("alert-info", isInfo);
    homeAlertEl.classList.remove("hidden");
    homeAlertEl.style.animation = "none";
    requestAnimationFrame(() => {
      homeAlertEl.style.animation = "";
    });
    clearTimeout(homeAlertTimer);
    homeAlertTimer = setTimeout(() => {
      homeAlertEl.classList.add("hidden");
    }, 3600);
  }

  function clearHomeAlert() {
    clearTimeout(homeAlertTimer);
    if (homeAlertEl) homeAlertEl.classList.add("hidden");
  }

  if (homeAlertEl) {
    homeAlertEl.addEventListener("click", clearHomeAlert);
  }

  function getJoinPayload() {
    const name = nicknameInput.value.trim() || window.WordGenerator.generateRacerName();
    nicknameInput.value = name;
    return {
      name,
      device: deviceType,
      kart: getKartConfig(),
      durationSec: DURATION_OPTIONS[selectedDurationIdx].sec,
      theme: sceneTheme
    };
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
    const durLabel = state.matchDurationMs ? ` · ${formatDurationLabel(Math.round(state.matchDurationMs / 1000))}` : "";
    lobbyModeLabelEl.textContent = `${state.isPrivate ? "Private Match" : "Public Match"}${durLabel}`;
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
        const paint = getPaintById(p.kart && p.kart.paint);
        rowsHtml.push(`
          <li class="racer-item">
            <div class="racer-item-left">
              <span class="racer-slot-num">${idx + 1}</span>
              <span class="racer-thumb" style="background:${paint.primary};"></span>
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

  // ==================== 60FPS 3D ANIMATION LOOP ====================

  function ensureLobbyClouds3D() {
    if (!webglAvailable || !lobbyClouds3dMount || !window.TypeKart3D || !window.TypeKart3D.createLobbyClouds3D) {
      return null;
    }
    if (!lobbyClouds3d) {
      lobbyClouds3d = window.TypeKart3D.createLobbyClouds3D(lobbyClouds3dMount);
    }
    return lobbyClouds3d;
  }

  function ensureResultsClouds3D() {
    if (!webglAvailable || !resultsClouds3dMount || !window.TypeKart3D || !window.TypeKart3D.createLobbyClouds3D) {
      return null;
    }
    if (!resultsClouds3d) {
      resultsClouds3d = window.TypeKart3D.createLobbyClouds3D(resultsClouds3dMount);
    }
    return resultsClouds3d;
  }

  // ==================== WELCOME LIVE DEMO AUTOPILOT & GHOST-TYPING LOOP ====================
  const DEMO_PHRASES = [
    { pre: ["turbo", "drift"], special: "BOOST", post: ["lane", "ahead"] },
    { pre: ["draft", "hard"], special: "NITRO", post: ["take", "first"] },
    { pre: ["floor", "it"], special: "SHELL", post: ["hit", "leader"] }
  ];
  const homeDemoLabelNodes = new Map();
  let demoPhraseIdx = 0;
  let demoElapsedMs = 0;
  let demoDist = 0;
  let demoBoostUntil = 0;
  let demoLastHtmlKey = "";

  function renderHomeDemoRivalLabels(labels) {
    if (!homeRivalLabelsLayer) return;
    const seen = new Set();
    for (const item of labels) {
      seen.add(item.id);
      let el = homeDemoLabelNodes.get(item.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "rival-3d-tag";
        const dot = document.createElement("span");
        dot.className = "paint-dot";
        const text = document.createElement("span");
        el.appendChild(dot);
        el.appendChild(text);
        el._dot = dot;
        el._text = text;
        el._sig = "";
        homeRivalLabelsLayer.appendChild(el);
        homeDemoLabelNodes.set(item.id, el);
      }
      const paint = getPaintById(item.paint);
      const sig = `${paint.primary}|${item.name}`;
      if (sig !== el._sig) {
        el._sig = sig;
        el._dot.style.background = paint.primary;
        el._text.textContent = item.name;
      }
      el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    for (const [id, el] of homeDemoLabelNodes.entries()) {
      if (!seen.has(id)) {
        el.remove();
        homeDemoLabelNodes.delete(id);
      }
    }
  }

  function stepWelcomeDemo(dt, timeSec) {
    const phrase = DEMO_PHRASES[demoPhraseIdx];
    const allWords = [
      ...phrase.pre.map((w) => ({ text: w, special: false })),
      { text: phrase.special, special: true },
      ...phrase.post.map((w) => ({ text: w, special: false }))
    ];
    const totalChars = allWords.reduce((sum, w) => sum + w.text.length + 1, 0);
    const charStepMs = 135;
    const holdEndMs = 900;
    const cycleMs = totalChars * charStepMs + holdEndMs;

    demoElapsedMs += dt * 1000;
    if (demoElapsedMs >= cycleMs) {
      demoElapsedMs -= cycleMs;
      demoPhraseIdx = (demoPhraseIdx + 1) % DEMO_PHRASES.length;
    }

    const activePhrase = DEMO_PHRASES[demoPhraseIdx];
    const words = [
      ...activePhrase.pre.map((w) => ({ text: w, special: false })),
      { text: activePhrase.special, special: true },
      ...activePhrase.post.map((w) => ({ text: w, special: false }))
    ];
    const charsTypedTotal = Math.floor(demoElapsedMs / charStepMs);
    const preChars = activePhrase.pre.reduce((sum, w) => sum + w.length + 1, 0);
    const specialEndChar = preChars + activePhrase.special.length;
    const inSpecial = charsTypedTotal >= preChars && charsTypedTotal < specialEndChar;
    const justClaimedSpecial = charsTypedTotal >= specialEndChar;

    if (justClaimedSpecial && charsTypedTotal <= specialEndChar + 2 && timeSec > demoBoostUntil - 0.8) {
      demoBoostUntil = timeSec + 1.55;
    }
    const isBoosted = timeSec < demoBoostUntil;

    const htmlKey = `${demoPhraseIdx}:${charsTypedTotal}:${isBoosted ? 1 : 0}`;
    if (homeDemoWords && htmlKey !== demoLastHtmlKey) {
      demoLastHtmlKey = htmlKey;
      let cursor = 0;
      let html = "";
      for (const w of words) {
        const wLen = w.text.length;
        const wStart = cursor;
        const wEnd = cursor + wLen;
        const claimedCls = w.special && charsTypedTotal >= wEnd ? " is-claimed" : "";
        html += `<span class="demo-word${w.special ? " is-special" : ""}${claimedCls}">`;
        if (w.special) html += `<span class="demo-badge-q">?</span>`;
        for (let i = 0; i < wLen; i++) {
          const globalIdx = wStart + i;
          if (globalIdx === charsTypedTotal) {
            html += `<span class="demo-caret"></span>`;
          }
          const cls = globalIdx < charsTypedTotal ? "is-typed" : "is-untyped";
          html += `<span class="demo-ch ${cls}">${w.text[i]}</span>`;
        }
        if (charsTypedTotal === wEnd) {
          html += `<span class="demo-caret"></span>`;
        }
        html += `</span>`;
        cursor = wEnd + 1;
      }
      homeDemoWords.innerHTML = html;
      if (homeDemoStrip) homeDemoStrip.classList.toggle("is-boosted", isBoosted);
    }

    const specialProgress = inSpecial
      ? (demoElapsedMs - preChars * charStepMs) / (activePhrase.special.length * charStepMs)
      : justClaimedSpecial ? 1 : 0;
    const fuseRatio = justClaimedSpecial ? 0 : Math.max(0.08, 1 - specialProgress * 0.72);
    if (homeDemoFuseFill) {
      homeDemoFuseFill.style.transform = `scaleX(${Math.max(0.05, fuseRatio).toFixed(3)})`;
    }

    const demoSpeedKmh = isBoosted ? 198 : 124;
    demoDist += (demoSpeedKmh / 3.6) * dt;
    const demoLaneX = isBoosted ? Math.sin(timeSec * 2.2) * 0.28 : -0.18 * Math.sin(timeSec * 0.9);

    const demoRivals = [
      {
        id: "demo-driftbot",
        name: "DriftBot",
        kart: { chassis: "wedge", paint: "cobalt" },
        distance: demoDist + 34 + Math.sin(timeSec * 0.7) * 7 - (isBoosted ? 10 : 0),
        speedKmh: 122,
        status: "normal",
        laneX: -1.85
      },
      {
        id: "demo-apexcarl",
        name: "ApexCarl",
        kart: { chassis: "hover", paint: "marigold" },
        distance: demoDist + 46 + Math.cos(timeSec * 0.6) * 8 - (isBoosted ? 11 : 0),
        speedKmh: 126,
        status: "normal",
        laneX: 2.05
      }
    ];

    const demoSpecial = !justClaimedSpecial
      ? { id: "demo-box", kind: "powerup", lane: -0.78, fuseRatio }
      : null;

    if (race3d && !race3d.isLost()) {
      const result = race3d.renderFrame({
        dt,
        timeSec,
        overdrive: false,
        myKartConfig: getKartConfig(),
        myDistance: demoDist,
        mySpeedKmh: demoSpeedKmh,
        myStatus: isBoosted ? "boost" : "normal",
        mySteer: Math.cos(timeSec * 0.9) * 0.14,
        myLaneX: demoLaneX,
        rivals: demoRivals,
        activeSpecial: demoSpecial
      });
      if (result.ok) {
        renderHomeDemoRivalLabels(result.labels);
      }
    }
  }

  function animateApp(ts) {
    const dt = Math.min(0.05, Math.max(0.004, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    const timeSec = ts / 1000;

    // 0. Animate Full-Screen Welcome Live Demo Highway
    if (views.welcome && !views.welcome.classList.contains("hidden") && race3d) {
      stepWelcomeDemo(dt, timeSec);
    }

    // 1. Animate Home Garage Preview (3D Rotating Floating Island)
    if (!views.home.classList.contains("hidden") && garage3d) {
      garage3d.render(timeSec);
    }

    // 1b. Animate Waiting Room 3D Low-Poly Floating Clouds over background image
    if (!views.lobby.classList.contains("hidden")) {
      const clouds = ensureLobbyClouds3D();
      if (clouds) clouds.render(timeSec);
    }

    // 1c. Animate Leaderboard 3D Low-Poly Floating Clouds over background image
    if (!views.results.classList.contains("hidden")) {
      const rClouds = ensureResultsClouds3D();
      if (rClouds) rClouds.render(timeSec);
    }

    // 2. Animate Full-Screen Third-Person Live 3D Race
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

      if (race3d && !race3d.isLost()) {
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
        }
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
        playerLaneX = 0;
        swerveLaneTarget = 0;
        swerveUntil = 0;
        resetVisualRaceState();
        engine.prepareMatch(state.seed, state.matchDurationMs || 60000);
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
