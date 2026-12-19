# Architecture & Engineering Deep Dive — `TYPING...`

> A beginner-friendly guide to how the entire zero-login, real-time multiplayer engine works end-to-end—including Mermaid diagrams, memory analysis, and annotated snippets from the actual codebase.

---

## 1. System Architecture Block Diagram

```mermaid
flowchart LR
    subgraph Clients["Clients (Zero Login, Plain HTML/CSS/JS)"]
        PC["Laptop / Desktop Browser (3-Line Arena + Keyboard)"]
        MOB["Phone Browser (Horizontal Tape + visualViewport + 1.35x Parity)"]
    end

    subgraph Server["Node.js Server (server.js)"]
        EXP["Express Static & SPA Router (/ , /room/:code , /vendor/qrcode.js)"]
        SIO["Socket.io Real-Time Engine (Throttled 120ms Sync)"]
        RM["In-Memory Room Manager (roomManager.js -> Map)"]
        TTL["Phase Timers + 120s Hard Failsafe Auto-Destruct"]
        WG["Shared Procedural Word Generator (wordGenerator.js -> Mulberry32)"]
    end

    PC <-->|"HTTP GET (HTML/CSS/JS)"| EXP
    MOB <-->|"HTTP GET (QR /room/:code)"| EXP
    PC <-->|"WebSockets (progress, chaos, state)"| SIO
    MOB <-->|"WebSockets (progress, chaos, state)"| SIO
    EXP -->|"Serves same file to browser"| WG
    SIO <--> RM
    RM <--> TTL
    RM -->|"4-byte seed & bot lines"| WG
```

---

## 2. Match Lifecycle & Self-Destruct Flow Diagram

Every session completes in **108 seconds max** (`15s + 3s + 75s + 15s`), strictly under the 2-minute limit, backed by an independent **120-second hard failsafe timer**.

```mermaid
flowchart TD
    HOME["Home Screen (/) — Random Handle + Device Parity Check"]
    HOME -->|"Quick Play"| PUB["Public Matchmaking Queue (15s Max Wait)"]
    HOME -->|"Create / Scan QR / Code"| PRIV["Private Friend Room (/room/CODE + SVG QR)"]

    PUB -->|"15s ends (adds 2 bots if solo) or 6 players"| CD["3s Countdown (READY -> SET -> GO)"]
    PRIV -->|"Host Start Now or 15s timer"| CD

    CD -->|"Broadcasts 4-byte seed + Crisis"| MATCH["75s Live Chaotic Typing Match"]
    MATCH -->|"Amber Word / 25-Streak"| PING["@PING FLOOD (Fake Corner Alerts to Leader)"]
    MATCH -->|"Magenta Word"| GLITCH["AUTOCORRECT GLITCH (4s Wobbly Rivals)"]
    MATCH -->|"Final 20s or Panic 100%"| OVER["READ RECEIPT OVERDRIVE (2x Points + Heartbeat)"]
    PING --> MATCH
    GLITCH --> MATCH
    OVER --> MATCH

    MATCH -->|"0:00 Timer Ends"| RES["15s Ephemeral Results Podium + Leaderboard"]
    RES -->|"15s Self-Destruct Hits 0s"| WIPE["rooms.delete(roomId) + Clear Timers + Leave Sockets"]
    WIPE -->|"Emit room:destroy (0.75s Shred Wipe)"| HOME

    TTL["120s Hard Failsafe Timer (Starts on Room Creation)"] -.->|"Force cleanup if orphaned"| WIPE
```

---

## 3. Real-Time WebSocket Sequence Diagram

```mermaid
sequenceDiagram
    participant P1 as Player 1 (Laptop)
    participant SRV as Express + Socket.io Server
    participant P2 as Player 2 (Phone via QR)

    P1->>SRV: room:create { name, device: "desktop" }
    SRV-->>P1: room:state { id: "K9P4", phase: "lobby", endsAt }
    Note over P1: Client renders SVG QR for /room/K9P4

    P2->>SRV: GET /room/K9P4 -> Socket connects -> room:join { code: "K9P4", device: "mobile" }
    SRV-->>P1: room:state (2 players connected)
    SRV-->>P2: room:state (2 players connected)

    P1->>SRV: room:start
    SRV-->>P1: room:state { phase: "countdown", seed: 482910 }
    SRV-->>P2: room:state { phase: "countdown", seed: 482910 }
    Note over P1,P2: Both clients generate identical 280 words locally from seed 482910!

    SRV-->>P1: room:state { phase: "playing", endsAt: +75s }
    SRV-->>P2: room:state { phase: "playing", endsAt: +75s }

    loop Every ~120ms while typing
        P1->>SRV: player:progress { score, netWpm, rollingWpm, streak }
        SRV-->>P1: room:players (live standings + panicMeter)
        SRV-->>P2: room:players (live standings + panicMeter)
    end

    P2->>SRV: chaos:trigger { type: "ping" }
    SRV-->>P1: chaos:event { type: "ping", targetId: P1, ping: "Boss: Quick 2-min sync?" }
    SRV-->>P2: chaos:event { type: "ping", fromName: P2, targetName: P1 }

    P1->>SRV: chaos:trigger { type: "glitch" }
    SRV-->>P2: chaos:event { type: "glitch", durationMs: 4000 }
    Note over P2: Next 2 words wobble in sPoNgEbOb CaSe for 4s (lowercase still works!)

    Note over SRV: Match clock hits 0:00 -> 15s Results Podium
    SRV-->>P1: room:state { phase: "results", endsAt: +15s }
    SRV-->>P2: room:state { phase: "results", endsAt: +15s }

    Note over SRV: 15s timer expires -> rooms.delete("K9P4")
    SRV-->>P1: room:destroy { reason: "self_destruct" }
    SRV-->>P2: room:destroy { reason: "self_destruct" }
    Note over P1,P2: Play 0.75s shredder wipe + redirect back to "/"
```

---

## 4. Memory & Bundle Efficiency Breakdown

Because everything is generated procedurally and stored only in temporary RAM, the entire full-stack prototype stays tiny and lightning-fast:

| Component / File | Actual Size | What It Replaces | Why It Saves RAM & Bandwidth |
| :--- | ---: | :--- | :--- |
| `wordGenerator.js` *(shared)* | **7.6 KB** | Paragraph database / JSON API | Generates 200,000+ excuses from one 4-byte integer `seed` (zero text sent over WebSockets). |
| `public/js/soundEngine.js` | **4.2 KB** | `.mp3` / `.wav` sound packs (2–5 MB) | Synthesizes 6 distinct SFX live via Web Audio API oscillators & noise buffers. |
| `public/js/visuals.js` | **4.3 KB** | Sprite sheets / GIFs (1–3 MB) | Draws sparks, confetti, and WPM-reactive `typing...` SVG dots procedurally. |
| `public/js/qrCode.js` | **0.8 KB** | Third-party QR API / CDN | Wraps local `/vendor/qrcode.js` to produce crisp inline SVG QR codes offline. |
| `public/js/typingEngine.js` | **22.0 KB** | React / heavy frontend frameworks | Pre-renders spans once and toggles classes in $O(1)$ per keystroke; zero virtual DOM overhead. |
| `public/js/app.js` | **21.8 KB** | SPA router + state management libs | Plain Vanilla JS view switcher + throttled 120ms Socket.io sync. |
| `roomManager.js` + `server.js` | **23.4 KB** | Postgres / Redis / Auth stack | One in-memory `Map()`; each room holds ~2 KB in RAM and drops to **0 bytes** on `rooms.delete()`. |
| `public/index.html` + `styles.css` | **34.2 KB** | CSS frameworks & web fonts | System UI + monospace fonts; zero external network requests. |
| **Total Custom App Code** | **~118 KB** | **0 KB images • 0 KB audio • 0 KB DB** | Instant load on 4G mobile phones & near-zero server RAM footprint. |

---

## 5. Annotated Core Code Snippets

These snippets come directly from our built files so you can study and explain every core subsystem to hackathon judges.

### Snippet 1: In-Memory Room Manager & Hard Auto-Destruct Cleanup (`roomManager.js`)
Every room is created inside a single `Map()`, immediately gets a **120-second hard failsafe timer**, and deletes every timeout, interval, socket membership, and RAM reference when destroyed:

```javascript
// The ONLY state storage in the entire backend — lives purely in server RAM
const rooms = new Map();

function createRoom(io, isPrivate, hostSocketId) {
  const id = generateRoomCode();
  const room = {
    id, isPrivate, hostId: hostSocketId, phase: "lobby",
    seed: Math.floor(100000 + Math.random() * 899999),
    players: new Map(), timeouts: new Set(), intervals: new Set(), failsafeTimer: null
  };

  // Hard 120-second failsafe: guarantees zero RAM leaks even if everyone closes their tab
  room.failsafeTimer = scheduleRoomTimeout(room, () => {
    if (rooms.has(id)) destroyRoom(io, id, "failsafe_ttl");
  }, ROOM_FAILSAFE_MS);

  rooms.set(id, room);
  return room;
}

function destroyRoom(io, roomId, reason = "self_destruct") {
  const room = rooms.get(roomId);
  if (!room) return;

  // 1. Cancel every pending timeout & interval (including the 120s failsafe)
  for (const id of room.timeouts) clearTimeout(id);
  for (const id of room.intervals) clearInterval(id);
  room.timeouts.clear();
  room.intervals.clear();

  // 2. Tell every connected client to play the shred wipe & redirect to "/"
  io.to(roomId).emit("room:destroy", { roomId, reason });

  // 3. Remove sockets from the Socket.io room & permanently wipe from RAM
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
  rooms.delete(roomId); // 0 bytes remain in RAM!
}
```

### Snippet 2: Random Matchmaking & Custom QR Room Routing (`roomManager.js`, `server.js`, `public/js/qrCode.js`)
Public Quick Play groups players into any open lobby room with `< 6` players; Private Rooms serve `/room/:code` as an SPA route and render an offline inline SVG QR code on the client:

```javascript
// roomManager.js — Random Public Matchmaking ("Quick Play")
function joinPublicRoom(io, socket, playerInfo) {
  let openRoom = null;
  for (const candidate of rooms.values()) {
    if (!candidate.isPrivate && candidate.phase === "lobby" && candidate.players.size < MAX_PLAYERS_PER_ROOM) {
      openRoom = candidate;
      break;
    }
  }
  if (!openRoom) openRoom = createRoom(io, false, socket.id);
  attachSocketToRoom(io, socket, openRoom, playerInfo);
  if (openRoom.players.size >= MAX_PLAYERS_PER_ROOM) startCountdown(io, openRoom);
  return openRoom;
}

// server.js — Direct link & QR scan route serves index.html, then app.js auto-joins :code
app.get("/room/:code", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// public/js/qrCode.js — 100% offline scannable SVG QR code
function renderQrSvg(containerEl, urlText) {
  const qr = window.qrcode(0, "M"); // Auto version, 15% error correction
  qr.addData(urlText);
  qr.make();
  containerEl.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
```

### Snippet 3: WPM, Sustained Rolling 3-Second Speed & Consistency (`public/js/typingEngine.js`)
Instead of rewarding one lucky burst, a **3-second sliding timestamp queue** continuously tracks sustained speed and maps it to a live Flow Multiplier (`0.5x → 2.0x`), scaled fairly for mobile thumb-typers (`1.35x`):

```javascript
// Sliding 3-second window of correct keystroke timestamps
function getRollingWpm(now = performance.now()) {
  const cutoff = now - ROLLING_WINDOW_MS; // 3000ms
  while (recentCorrectTimes.length > 0 && recentCorrectTimes[0] < cutoff) {
    recentCorrectTimes.shift();
  }
  const windowMinutes = ROLLING_WINDOW_MS / 60000; // 0.05 minutes
  return Math.round((recentCorrectTimes.length / 5) / windowMinutes);
}

// Standard 5-char Net WPM + Accuracy
const elapsedMinutes = Math.max((now - startTime) / 60000, 1 / 60);
const netWpm = Math.round((correctCharsInWords / 5) / elapsedMinutes);
const accuracy = totalKeystrokes === 0 ? 100 : Math.round((correctKeystrokes / totalKeystrokes) * 100);

// Word score rewards accuracy + sustained flow + device parity + Overdrive
const wordPoints = Math.round(
  (wordObj.text.length + 1) * metrics.flow.mult * deviceParity * overdriveBonus
);
```

### Snippet 4: Cross-Device Mobile & PC Input Handler (`public/js/typingEngine.js`)
We avoid `window.keydown` for character input because Android soft keyboards report `keyCode: 229 / "Unidentified"` through IMEs. Instead, a hidden `16px` `<input>` uses a **Sentinel Space (`" "`)** so Backspace always fires, paired with `window.visualViewport` to keep the typing tape visible above phone keyboards:

```javascript
const SENTINEL = " "; // Keeps hidden <input> non-empty so mobile Backspace always fires!

function handleInputEvent() {
  const raw = inputEl.value;

  // Backspace deleted sentinel at char 0 -> restore sentinel cleanly
  if (raw.length === 0) {
    currentTyped = "";
    syncActiveWordDom("");
    resetInputBuffer("");
    return;
  }

  const typed = raw.startsWith(SENTINEL) ? raw.slice(1) : raw;

  // Space pressed (or mobile swipe word finished with trailing space)
  if (typed.includes(" ")) {
    const parts = typed.split(" ");
    for (let i = 0; i < parts.length - 1; i++) {
      const token = parts[i].toLowerCase().trim();
      if (token.length > 0) completeCurrentWord(token);
    }
    currentTyped = parts[parts.length - 1].toLowerCase();
    syncActiveWordDom(currentTyped);
    resetInputBuffer(currentTyped);
    return;
  }

  // Normal letter typing or in-word backspace -> O(1) span diff on active word only
  currentTyped = typed.toLowerCase();
  syncActiveWordDom(currentTyped);
  updateCaretAndScroll();
}

// Keep mobile layout sized strictly above the Android/iOS soft keyboard
function syncMobileViewport() {
  if (!window.visualViewport || window.innerWidth > 720) return;
  appShellEl.style.height = `${Math.round(window.visualViewport.height)}px`;
  appShellEl.style.transform = `translateY(${Math.round(window.visualViewport.offsetTop)}px)`;
}
```

### Snippet 5: Real-Time Chaos Mechanic Sync (`roomManager.js` + `public/js/app.js`)
Completing an amber `@PING` word (or 25-char streak) or magenta `GLITCH` word emits a tiny `chaos:trigger` packet; the server targets rivals and broadcasts `chaos:event` to the room in milliseconds:

```javascript
// roomManager.js — Server routes sabotage to rivals
function handleChaosTrigger(io, socket, payload) {
  const room = rooms.get(socket.data.roomId);
  const sender = room.players.get(socket.id);
  const rivals = Array.from(room.players.values())
    .filter((p) => p.id !== sender.id)
    .sort((a, b) => b.score - a.score);

  if (payload.type === "ping") {
    const target = rivals[0] || sender; // Targets 1st-place leader!
    io.to(room.id).emit("chaos:event", {
      type: "ping", fromId: sender.id, fromName: sender.name,
      targetId: target.id, targetName: target.name, ping: getRandomFakePing()
    });
  } else if (payload.type === "glitch") {
    io.to(room.id).emit("chaos:event", {
      type: "glitch", fromId: sender.id, fromName: sender.name, durationMs: 4000
    });
  }
}

// public/js/app.js — Receiving client applies visual & audio chaos immediately
socket.on("chaos:event", (evt) => {
  if (evt.type === "ping" && evt.targetId === socket.id) {
    showFakePingToast(evt.fromName, evt.ping);
  } else if (evt.type === "glitch" && evt.fromId !== socket.id) {
    window.SoundEngine.playGlitchZap();
    engine.applyGlitch(evt.durationMs || 4000);
  } else if (evt.type === "overdrive") {
    window.SoundEngine.startHeartbeat();
    window.Visuals.spawnBurst(30, ["#fb7185", "#facc15", "#ffffff"]);
  }
});
```
