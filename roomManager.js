/**
 * roomManager.js
 * --------------
 * Pure in-memory room & race director for TYPEKART.
 * Zero databases, zero disk persistence — every room lives inside one Map()
 * and is permanently wiped from server RAM after the 15s Podium (or 120s failsafe).
 */

const {
  CIRCUITS,
  THEME_KEYS,
  generateRacerName,
  generateInlineWordStream
} = require("./wordGenerator");

// Ephemeral lifecycle timings (Total normal run: 15 + 3 + 75 + 15 = 108s < 2 minutes!)
const LOBBY_DURATION_MS = Number(process.env.LOBBY_MS) || 15000;
const COUNTDOWN_DURATION_MS = Number(process.env.COUNTDOWN_MS) || 3000;
const MATCH_DURATION_MS = Number(process.env.MATCH_MS) || 60000;
const VALID_MATCH_DURATIONS_MS = [30000, 60000, 180000, 300000];
const OVERDRIVE_WINDOW_MS = Number(process.env.OVERDRIVE_MS) || 15000;
const RESULTS_DURATION_MS = Number(process.env.RESULTS_MS) || 15000;
const ROOM_FAILSAFE_MS = Number(process.env.FAILSAFE_MS) || 120000;

function sanitizeMatchDurationMs(rawDuration) {
  const num = Number(rawDuration);
  if (VALID_MATCH_DURATIONS_MS.includes(num)) return num;
  if (VALID_MATCH_DURATIONS_MS.includes(num * 1000)) return num * 1000;
  return MATCH_DURATION_MS;
}

function getWordStreamCount(matchDurationMs) {
  return Math.max(260, Math.round((matchDurationMs / 60000) * 180));
}

function getOverdriveWindowMs(matchDurationMs) {
  return matchDurationMs <= 30000
    ? Math.min(OVERDRIVE_WINDOW_MS, 10000)
    : OVERDRIVE_WINDOW_MS;
}

const MAX_PLAYERS_PER_ROOM = 6;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const VALID_CHASSIS = ["street", "wedge", "buggy", "hover", "cart", "oopi", "oozi"];
const VALID_PAINTS = ["vermilion", "cobalt", "marigold", "emerald", "tangerine", "plum"];

// The ONLY state storage in the entire backend — lives strictly in server RAM
const rooms = new Map();

function generateRoomCode() {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function scheduleRoomTimeout(room, fn, delayMs) {
  const id = setTimeout(() => {
    room.timeouts.delete(id);
    fn();
  }, delayMs);
  room.timeouts.add(id);
  return id;
}

function scheduleRoomInterval(room, fn, intervalMs) {
  const id = setInterval(fn, intervalMs);
  room.intervals.add(id);
  return id;
}

function clearPhaseTimers(room) {
  for (const id of room.timeouts) {
    if (id !== room.failsafeTimer) {
      clearTimeout(id);
      room.timeouts.delete(id);
    }
  }
  for (const id of room.intervals) {
    clearInterval(id);
  }
  room.intervals.clear();
}

function cleanNickname(rawName) {
  const trimmed = String(rawName || "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().slice(0, 16);
  return trimmed || generateRacerName();
}

function sanitizeKartConfig(rawKart = {}, fallbackIndex = 0) {
  const chassis = VALID_CHASSIS.includes(rawKart.chassis)
    ? rawKart.chassis
    : VALID_CHASSIS[fallbackIndex % VALID_CHASSIS.length];
  const paint = VALID_PAINTS.includes(rawKart.paint)
    ? rawKart.paint
    : VALID_PAINTS[fallbackIndex % VALID_PAINTS.length];
  return { chassis, paint };
}

function createPlayerRecord(id, playerInfo, slotIndex, isBot = false) {
  return {
    id,
    slotIndex,             // Stable lane slot for the entire match (never changes on overtake!)
    name: cleanNickname(playerInfo.name),
    device: playerInfo.device === "mobile" ? "mobile" : "desktop",
    kart: sanitizeKartConfig(playerInfo.kart, slotIndex),
    isBot,
    distance: 0,           // Primary win condition (meters driven)
    speedKmh: 0,           // Live visual speed (0 - 240 km/h)
    netWpm: 0,
    peakWpm: 0,
    rollingWpm: 0,
    accuracy: 100,
    consistency: 100,
    streak: 0,
    status: "normal",      // normal | boost | shield | spinout | shrunk | bomb | flat_tire | reverse
    statusEndsAt: 0,
    powerupsClaimed: 0,
    trapsTriggered: 0,
    timesSabotaged: 0,
    lastProgressAt: Date.now()
  };
}

function sortPlayers(room) {
  return Array.from(room.players.values()).sort((a, b) => {
    if (b.distance !== a.distance) return b.distance - a.distance;
    if (b.consistency !== a.consistency) return b.consistency - a.consistency;
    return b.netWpm - a.netWpm;
  });
}

function buildRoomSnapshot(room) {
  return {
    id: room.id,
    isPrivate: room.isPrivate,
    hostId: room.hostId,
    phase: room.phase,
    seed: room.seed,
    circuitIndex: room.circuitIndex,
    overdrive: room.overdrive,
    matchDurationMs: room.matchDurationMs,
    overdriveWindowMs: getOverdriveWindowMs(room.matchDurationMs),
    matchStartedAt: room.matchStartedAt || 0,
    endsAt: room.endsAt,
    serverNow: Date.now(),
    claimedGateIds: Array.from(room.claimedGates),
    players: sortPlayers(room)
  };
}

function broadcastRoomState(io, room) {
  io.to(room.id).emit("room:state", buildRoomSnapshot(room));
}

function resolveCircuitIndex(rawTheme) {
  const idx = THEME_KEYS.indexOf(rawTheme);
  return idx >= 0 ? idx : Math.floor(Math.random() * CIRCUITS.length);
}

function createRoom(io, isPrivate, hostSocketId, requestedDurationMs, requestedTheme) {
  const id = generateRoomCode();
  const now = Date.now();
  const seed = Math.floor(100000 + Math.random() * 899999);
  const matchDurationMs = sanitizeMatchDurationMs(requestedDurationMs);
  const streamCount = getWordStreamCount(matchDurationMs);
  const failsafeMs = Math.max(
    ROOM_FAILSAFE_MS,
    LOBBY_DURATION_MS + COUNTDOWN_DURATION_MS + matchDurationMs + RESULTS_DURATION_MS + 45000
  );

  const room = {
    id,
    isPrivate,
    hostId: hostSocketId,
    phase: "lobby", // lobby | countdown | playing | results
    seed,
    circuitIndex: resolveCircuitIndex(requestedTheme),
    matchDurationMs,
    overdrive: false,
    matchStartedAt: 0,
    createdAt: now,
    endsAt: now + LOBBY_DURATION_MS,
    gates: generateInlineWordStream(seed, streamCount).filter((t) => t.kind !== "road"),
    claimedGates: new Set(),
    players: new Map(),
    botDistances: new Map(),
    playerThemes: new Map(),
    nextSlotIndex: 0,
    timeouts: new Set(),
    intervals: new Set(),
    failsafeTimer: null
  };

  // Hard failsafe ceiling scaled to selected match duration: guarantees zero RAM leaks
  room.failsafeTimer = scheduleRoomTimeout(room, () => {
    if (rooms.has(id)) {
      console.log(`[RAM FAILSAFE] Force-deleting room ${id} after ${Math.round(failsafeMs / 1000)}s ceiling.`);
      destroyRoom(io, id, "failsafe_ttl");
    }
  }, failsafeMs);

  // Auto-start countdown once the 15-second lobby timer expires
  scheduleRoomTimeout(room, () => {
    if (rooms.has(id) && room.phase === "lobby") {
      startCountdown(io, room);
    }
  }, LOBBY_DURATION_MS);

  rooms.set(id, room);
  console.log(`[ROOM CREATED] ${id} (${isPrivate ? "private" : "public"}) | Active rooms: ${rooms.size}`);
  return room;
}

function attachSocketToRoom(io, socket, room, playerInfo) {
  if (socket.data.roomId && socket.data.roomId !== room.id) {
    removePlayerFromRoom(io, socket, socket.data.roomId);
  }

  const slotIndex = room.nextSlotIndex++;
  const player = createPlayerRecord(socket.id, playerInfo, slotIndex, false);
  room.players.set(socket.id, player);
  if (THEME_KEYS.includes(playerInfo.theme)) {
    room.playerThemes.set(socket.id, playerInfo.theme);
  }
  socket.data.roomId = room.id;
  socket.join(room.id);

  if (!room.hostId) {
    room.hostId = socket.id;
  }
  if (room.hostId === socket.id && room.phase === "lobby" && THEME_KEYS.includes(playerInfo.theme)) {
    room.circuitIndex = THEME_KEYS.indexOf(playerInfo.theme);
  }

  broadcastRoomState(io, room);
  return player;
}

function joinPublicRoom(io, socket, playerInfo = {}) {
  const targetDurationMs = sanitizeMatchDurationMs(playerInfo.durationSec || playerInfo.matchDurationMs);
  let openRoom = null;
  for (const candidate of rooms.values()) {
    if (
      !candidate.isPrivate &&
      candidate.phase === "lobby" &&
      candidate.matchDurationMs === targetDurationMs &&
      candidate.players.size < MAX_PLAYERS_PER_ROOM
    ) {
      openRoom = candidate;
      break;
    }
  }

  if (!openRoom) {
    openRoom = createRoom(io, false, socket.id, targetDurationMs, playerInfo.theme);
  }

  attachSocketToRoom(io, socket, openRoom, playerInfo);

  if (openRoom.players.size >= MAX_PLAYERS_PER_ROOM && openRoom.phase === "lobby") {
    startCountdown(io, openRoom);
  }

  return openRoom;
}

function createPrivateRoom(io, socket, playerInfo = {}) {
  const targetDurationMs = sanitizeMatchDurationMs(playerInfo.durationSec || playerInfo.matchDurationMs);
  const room = createRoom(io, true, socket.id, targetDurationMs, playerInfo.theme);
  attachSocketToRoom(io, socket, room, playerInfo);
  return room;
}

function joinRoomByCode(io, socket, rawCode, playerInfo = {}) {
  const code = String(rawCode || "").trim().toUpperCase();
  const room = rooms.get(code);

  if (!room) {
    socket.emit("room:error", { message: `Room "${code}" expired or does not exist.` });
    return null;
  }
  if (room.phase !== "lobby") {
    socket.emit("room:error", { message: `Room "${code}" is already racing. Create a new room.` });
    return null;
  }
  if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
    socket.emit("room:error", { message: `Room "${code}" is full (${MAX_PLAYERS_PER_ROOM} racers max).` });
    return null;
  }

  attachSocketToRoom(io, socket, room, playerInfo);
  return room;
}

function startRoomEarly(io, socket) {
  const room = rooms.get(socket.data.roomId);
  if (!room || room.phase !== "lobby") return;
  if (room.hostId !== socket.id) return;
  startCountdown(io, room);
}

/**
 * Adds 2 lightweight procedural rival karts if only 1 human is testing solo.
 */
function spawnFallbackBotsIfSolo(room) {
  const humanCount = Array.from(room.players.values()).filter((p) => !p.isBot).length;
  if (humanCount !== 1 || room.players.size > 1) return;

  const botProfiles = [
    {
      id: `bot-1-${room.id}`,
      name: "DriftBot",
      targetWpm: 48,
      kart: { chassis: "cart", paint: "cobalt" }
    },
    {
      id: `bot-2-${room.id}`,
      name: "ApexCarl",
      targetWpm: 68,
      kart: { chassis: "wedge", paint: "marigold" }
    }
  ];

  botProfiles.forEach((profile) => {
    const bot = createPlayerRecord(profile.id, profile, room.nextSlotIndex++, true);
    bot.targetWpm = profile.targetWpm;
    room.players.set(bot.id, bot);
  });
}

function startCountdown(io, room) {
  if (room.phase !== "lobby") return;

  clearPhaseTimers(room);
  spawnFallbackBotsIfSolo(room);

  room.phase = "countdown";
  room.endsAt = Date.now() + COUNTDOWN_DURATION_MS;
  broadcastRoomState(io, room);

  scheduleRoomTimeout(room, () => {
    if (rooms.has(room.id) && room.phase === "countdown") {
      startMatch(io, room);
    }
  }, COUNTDOWN_DURATION_MS);
}

function setPlayerStatus(player, status, durationMs) {
  player.status = status;
  player.statusEndsAt = durationMs > 0 ? Date.now() + durationMs : 0;
}

function startMatch(io, room) {
  if (room.phase !== "countdown") return;

  clearPhaseTimers(room);
  room.phase = "playing";
  room.matchStartedAt = Date.now();
  room.endsAt = room.matchStartedAt + room.matchDurationMs;
  broadcastRoomState(io, room);

  // Trigger Final-Lap Rainbow Overdrive automatically (10s for 30s sprint, 15s otherwise)
  const overdriveWindowMs = getOverdriveWindowMs(room.matchDurationMs);
  const overdriveDelay = Math.max(100, room.matchDurationMs - overdriveWindowMs);
  scheduleRoomTimeout(room, () => {
    if (!rooms.has(room.id) || room.phase !== "playing") return;
    room.overdrive = true;
    io.to(room.id).emit("chaos:event", {
      type: "overdrive",
      fromName: "RACE DIRECTOR",
      message: "FINAL LAP RAINBOW OVERDRIVE — 2x BOOST & FASTER ITEM GATES"
    });
    broadcastRoomState(io, room);
  }, overdriveDelay);

  // Coalesced 100ms (10 Hz) authoritative race tick: smooth bot motion, status expiry, & even broadcast pacing
  let tick = 0;
  let lastTickNow = Date.now();
  scheduleRoomInterval(room, () => {
    if (!rooms.has(room.id) || room.phase !== "playing") return;
    tick++;
    const now = Date.now();
    const dtSec = Math.min(0.25, Math.max(0.02, (now - lastTickNow) / 1000));
    lastTickNow = now;

    for (const player of room.players.values()) {
      // Expire timed status effects cleanly
      if (player.status !== "normal" && player.statusEndsAt > 0 && now >= player.statusEndsAt) {
        if (player.status === "bomb") {
          // Hot Potato Bomb exploded on holder!
          setPlayerStatus(player, "spinout", 2200);
          player.timesSabotaged++;
          io.to(room.id).emit("chaos:event", {
            type: "bomb_boom",
            targetId: player.id,
            targetName: player.name
          });
        } else {
          player.status = "normal";
          player.statusEndsAt = 0;
        }
      }

      if (!player.isBot) {
        if (now - player.lastProgressAt > 1800) {
          player.rollingWpm = Math.max(0, Math.round(player.rollingWpm * 0.85));
          player.speedKmh = Math.round(player.rollingWpm * 2.2);
        }
        continue;
      }

      // Smooth bot racing simulation (fractional accumulator so distance never steps!)
      const simTime = tick * 0.1;
      const wobble = Math.sin(simTime * 1.5 + player.targetWpm) * 9;
      const slowFactor =
        player.status === "spinout" ? 0.25 :
        player.status === "shrunk" || player.status === "flat_tire" ? 0.6 : 1.0;
      const boostFactor = player.status === "boost" ? 1.35 : room.overdrive ? 1.15 : 1.0;

      const liveWpm = Math.max(18, Math.round((player.targetWpm + wobble) * slowFactor * boostFactor));
      player.rollingWpm = liveWpm;
      player.netWpm = Math.round(player.targetWpm + wobble * 0.3);
      player.peakWpm = Math.max(player.peakWpm, liveWpm);
      player.speedKmh = Math.min(240, Math.round(liveWpm * 2.4));
      player.accuracy = 94 + (Math.floor(simTime) % 5);
      player.consistency = 87;
      if (tick % 4 === 0) player.streak += 2;
      const prevExact = room.botDistances.has(player.id) ? room.botDistances.get(player.id) : player.distance;
      const nextExact = prevExact + (liveWpm * 1.05 * dtSec);
      room.botDistances.set(player.id, nextExact);
      player.distance = Math.round(nextExact);

      // Occasionally have a bot grab an unclaimed inline special word so solo demos feel chaotic!
      if (tick % 80 === 48) {
        const nextGate = room.gates.find((g) => !room.claimedGates.has(`${player.id}:${g.id}`));
        if (nextGate) {
          resolveGateClaim(io, room, player, nextGate);
        }
      }
    }

    io.to(room.id).emit("room:players", {
      overdrive: room.overdrive,
      claimedGateIds: Array.from(room.claimedGates),
      serverNow: now,
      players: sortPlayers(room)
    });
  }, 100);

  scheduleRoomTimeout(room, () => {
    if (rooms.has(room.id) && room.phase === "playing") {
      finishMatch(io, room);
    }
  }, room.matchDurationMs);
}

/**
 * Receives throttled (~100ms) typing & distance progress from a human racer.
 * State is written immediately and broadcast on the coalesced 100ms room tick
 * so all devices receive a smooth, evenly-paced stream without packet storms.
 */
function handlePlayerProgress(io, socket, data = {}) {
  const room = rooms.get(socket.data.roomId);
  if (!room || room.phase !== "playing") return;

  const player = room.players.get(socket.id);
  if (!player) return;

  player.distance = Math.max(player.distance, Math.round(Number(data.distance) || 0));
  player.speedKmh = Math.max(0, Math.min(260, Math.round(Number(data.speedKmh) || 0)));
  player.netWpm = Math.max(0, Math.min(260, Math.round(Number(data.netWpm) || 0)));
  player.peakWpm = Math.max(player.peakWpm, Math.min(300, Math.round(Number(data.peakWpm) || 0)));
  player.rollingWpm = Math.max(0, Math.min(300, Math.round(Number(data.rollingWpm) || 0)));
  player.accuracy = Math.max(0, Math.min(100, Math.round(Number(data.accuracy) || 100)));
  player.consistency = Math.max(0, Math.min(100, Math.round(Number(data.consistency) || 100)));
  player.streak = Math.max(0, Math.round(Number(data.streak) || 0));
  player.lastProgressAt = Date.now();
}

/**
 * Authoritative resolution when any racer finishes a floating Mystery/Mimic Gate word.
 */
function resolveGateClaim(io, room, claimer, gate) {
  const claimKey = `${claimer.id}:${gate.id}`;
  if (room.claimedGates.has(claimKey)) return;
  room.claimedGates.add(claimKey);

  const ranked = sortPlayers(room);
  const rivals = ranked.filter((p) => p.id !== claimer.id);
  const isClaimerFirst = ranked[0] && ranked[0].id === claimer.id;

  // Case 1: CURSED MIMIC TRAP — Self-sabotages the greedy claimer!
  if (gate.isTrap) {
    claimer.trapsTriggered++;
    claimer.timesSabotaged++;

    const durationMs = gate.outcome === "curse_bomb" ? 4500 : 4200;
    const statusMap = {
      curse_bomb: "bomb",
      curse_reverse: "reverse",
      curse_flat_tire: "flat_tire"
    };
    setPlayerStatus(claimer, statusMap[gate.outcome] || "reverse", durationMs);

    io.to(room.id).emit("chaos:event", {
      type: gate.outcome,
      gateId: gate.id,
      isTrap: true,
      fromId: claimer.id,
      fromName: claimer.name,
      targetId: claimer.id,
      targetName: claimer.name,
      durationMs
    });
    return;
  }

  // Case 2: Lucky Bait Reward — Turbo Boost!
  claimer.powerupsClaimed++;
  if (gate.outcome === "turbo_boost") {
    claimer.distance += 110;
    setPlayerStatus(claimer, "boost", 3500);
    io.to(room.id).emit("chaos:event", {
      type: "turbo_boost",
      gateId: gate.id,
      isTrap: false,
      fromId: claimer.id,
      fromName: claimer.name,
      targetId: claimer.id,
      targetName: claimer.name,
      durationMs: 3500
    });
    return;
  }

  // Case 3: Legit Sabotage Power-Up — Targets the Leader (or 2nd place + Shield if claimer IS 1st!)
  if (isClaimerFirst) {
    setPlayerStatus(claimer, "shield", 5000);
  }

  if (gate.outcome === "lightning_shrink") {
    const claimerRank = ranked.findIndex((p) => p.id === claimer.id);
    const ahead = ranked.slice(0, claimerRank).filter((p) => p.id !== claimer.id);
    const victims = ahead.length > 0 ? ahead : rivals;
    const victimIds = [];

    for (const v of victims) {
      if (v.status === "shield") {
        v.status = "normal";
        v.statusEndsAt = 0;
        continue;
      }
      setPlayerStatus(v, "shrunk", 4200);
      v.timesSabotaged++;
      victimIds.push(v.id);
    }

    io.to(room.id).emit("chaos:event", {
      type: "lightning_shrink",
      gateId: gate.id,
      isTrap: false,
      fromId: claimer.id,
      fromName: claimer.name,
      targetIds: victimIds,
      durationMs: 4200
    });
    return;
  }

  // Blue Shell or Ink Blooper targets top rival (1st place if claimer isn't 1st)
  const target = rivals[0];
  if (!target) return;

  if (target.status === "shield") {
    target.status = "normal";
    target.statusEndsAt = 0;
    io.to(room.id).emit("chaos:event", {
      type: "shield_block",
      gateId: gate.id,
      fromId: claimer.id,
      fromName: claimer.name,
      targetId: target.id,
      targetName: target.name,
      blockedType: gate.outcome
    });
    return;
  }

  target.timesSabotaged++;
  if (gate.outcome === "blue_shell") {
    setPlayerStatus(target, "spinout", 3800);
    io.to(room.id).emit("chaos:event", {
      type: "blue_shell",
      gateId: gate.id,
      isTrap: false,
      fromId: claimer.id,
      fromName: claimer.name,
      targetId: target.id,
      targetName: target.name,
      durationMs: 3800
    });
  } else {
    // Ink Blooper splashes the leader's screen without changing kart physics
    io.to(room.id).emit("chaos:event", {
      type: "ink_blooper",
      gateId: gate.id,
      isTrap: false,
      fromId: claimer.id,
      fromName: claimer.name,
      targetId: target.id,
      targetName: target.name,
      durationMs: 3800
    });
  }
}

function handleGateClaim(io, socket, payload = {}) {
  const room = rooms.get(socket.data.roomId);
  if (!room || room.phase !== "playing") return;

  const player = room.players.get(socket.id);
  if (!player) return;

  const gate = room.gates.find((g) => g.id === payload.gateId);
  if (!gate) return;

  resolveGateClaim(io, room, player, gate);
}

/**
 * Lets a player holding a Hot Potato Bomb pass it to the nearest rival after 2 clean words!
 */
function handleBombPass(io, socket) {
  const room = rooms.get(socket.data.roomId);
  if (!room || room.phase !== "playing") return;

  const sender = room.players.get(socket.id);
  if (!sender || sender.status !== "bomb") return;

  sender.status = "normal";
  sender.statusEndsAt = 0;

  const rivals = sortPlayers(room).filter((p) => p.id !== sender.id);
  if (rivals.length === 0) return;

  // Pick nearest rival by track distance
  const nearest = rivals.sort(
    (a, b) => Math.abs(a.distance - sender.distance) - Math.abs(b.distance - sender.distance)
  )[0];

  setPlayerStatus(nearest, "bomb", 3500);
  io.to(room.id).emit("chaos:event", {
    type: "bomb_passed",
    fromId: sender.id,
    fromName: sender.name,
    targetId: nearest.id,
    targetName: nearest.name,
    durationMs: 3500
  });
}

/**
 * Clears recoverable status early when player finishes recovery word ("reboot" / "patch").
 */
function handleStatusClear(io, socket) {
  const room = rooms.get(socket.data.roomId);
  if (!room || room.phase !== "playing") return;
  const player = room.players.get(socket.id);
  if (!player) return;

  if (player.status === "spinout" || player.status === "flat_tire") {
    player.status = "normal";
    player.statusEndsAt = 0;
  }
}

function finishMatch(io, room) {
  if (room.phase === "results") return;

  clearPhaseTimers(room);
  room.phase = "results";
  room.endsAt = Date.now() + RESULTS_DURATION_MS;
  broadcastRoomState(io, room);

  scheduleRoomTimeout(room, () => {
    if (rooms.has(room.id)) {
      destroyRoom(io, room.id, "self_destruct");
    }
  }, RESULTS_DURATION_MS);
}

function destroyRoom(io, roomId, reason = "self_destruct") {
  const room = rooms.get(roomId);
  if (!room) return;

  for (const id of room.timeouts) clearTimeout(id);
  for (const id of room.intervals) clearInterval(id);
  room.timeouts.clear();
  room.intervals.clear();

  io.to(roomId).emit("room:destroy", { roomId, reason });

  const roomSockets = io.sockets.adapter.rooms.get(roomId);
  if (roomSockets) {
    for (const socketId of Array.from(roomSockets)) {
      const clientSocket = io.sockets.sockets.get(socketId);
      if (clientSocket) {
        clientSocket.leave(roomId);
        clientSocket.data.roomId = null;
      }
    }
  }

  room.players.clear();
  room.botDistances.clear();
  room.playerThemes.clear();
  room.claimedGates.clear();
  rooms.delete(roomId);
  console.log(`[SELF-DESTRUCT] Room ${roomId} wiped from RAM (${reason}) | Active rooms: ${rooms.size}`);
}

function removePlayerFromRoom(io, socket, roomId) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.players.delete(socket.id);
  room.playerThemes.delete(socket.id);
  socket.leave(roomId);
  socket.data.roomId = null;

  const remainingHumans = Array.from(room.players.values()).filter((p) => !p.isBot);
  if (remainingHumans.length === 0) {
    destroyRoom(io, roomId, "all_players_left");
    return;
  }

  if (room.hostId === socket.id) {
    room.hostId = remainingHumans[0].id;
    const newHostTheme = room.playerThemes.get(room.hostId);
    if (room.phase === "lobby" && THEME_KEYS.includes(newHostTheme)) {
      room.circuitIndex = THEME_KEYS.indexOf(newHostTheme);
    }
  }

  broadcastRoomState(io, room);
}

function handleLeaveRoom(io, socket) {
  if (socket.data.roomId) {
    removePlayerFromRoom(io, socket, socket.data.roomId);
  }
}

function handleDisconnect(io, socket) {
  if (socket.data.roomId) {
    removePlayerFromRoom(io, socket, socket.data.roomId);
  }
}

function getActiveRoomCount() {
  return rooms.size;
}

module.exports = {
  joinPublicRoom,
  createPrivateRoom,
  joinRoomByCode,
  startRoomEarly,
  handlePlayerProgress,
  handleGateClaim,
  handleBombPass,
  handleStatusClear,
  handleLeaveRoom,
  handleDisconnect,
  getActiveRoomCount
};
