# TYPEKART — 60-Second Multiplayer Kart Racing Typing Chaos

> **Zero login. Zero database. Zero stored images or audio files. 100% real-time procedural Canvas, SVG, and Web Audio that self-destructs from server RAM in under 2 minutes.**

**TYPEKART** combines a `skribbl.io`-style zero-login character/kart garage with a third-person pseudo-3D kart race driven entirely by sustained typing speed, dual-lane sabotage boxes, and hidden self-sabotage traps. Built for **"The 60-Second Chaos Engine"** hackathon challenge, players join from one link or a scannable QR code on laptops and phones, race together, and watch every byte of the session vanish when the podium clock hits zero.

- **Quick Setup & Testing Guide:** See [INSTRUCTIONS.md](./INSTRUCTIONS.md)
- **Pitch Deck (7 slides):** [TYPEKART_Pitch_Deck.pptx](./TYPEKART_Pitch_Deck.pptx)
- **Live Procedural Asset Studio:** `/assets-studio.html` (when running the server)

---

## Table of Contents

1. [Core Features](#core-features)
2. [Complete Tool Set & Tech Stack](#complete-tool-set--tech-stack)
3. [System Architecture](#system-architecture)
4. [Match Lifecycle & Self-Destruct Flow](#match-lifecycle--self-destruct-flow)
5. [Real-Time WebSocket Protocol & HTTP API](#real-time-websocket-protocol--http-api)
6. [Game Mechanics & Balancing](#game-mechanics--balancing)
7. [Real-Time Procedural Asset Engine](#real-time-procedural-asset-engine)
8. [PC + Mobile Compatibility](#pc--mobile-compatibility)
9. [Repository Structure & Exact Footprint](#repository-structure--exact-footprint)
10. [Quick Start](#quick-start)

---

## Core Features

- **Zero-Login Garage Customizer:** Enter an optional nickname (or roll a random racer handle), customize **5 Kart Chassis × 6 Cel-Shaded Paints × 6 Driver Hats** live on an HTML5 Canvas preview, and jump straight into a match.
- **Two Multiplayer Modes:**
  - **Play (Quick Match):** Drops players into an open public waiting room with a 15-second matchmaking timer (max 6 players per room; auto-starts immediately if full). Automatically spawns 2 lightweight procedural rival karts (`DriftBot` and `ApexCarl`) if a single player is testing solo.
  - **Create Private Room:** Allocates a 4-character room code (excluding ambiguous `0`/`O`/`1`/`I`), generates a shareable `/room/<CODE>` URL, and renders an **offline inline SVG QR code** on the client with zero external API or CDN requests.
- **Third-Person Pseudo-3D Comic Highway:** Curved sunlit racing track rendered at 60fps on HTML5 Canvas with rolling hills, clouds, alternating rumble curbs, roadside pine trees, rival karts positioned by live relative distance, exhaust flames, and comic overtake speech bubbles.
- **Dual-Lane Floating Gates & Hidden Traps:** Claim approaching Mystery Boxes (`[?]`) and Cursed Mimic Bait Boxes (`[¿]`) purely by typing their floating Grab Word before passing them—hands never leave the keyboard.
- **Sustained-Speed Win Formula:** Uses a Monkeytype-style `O(1)` DOM engine paired with a **3-second rolling WPM window** so players must maintain speed under pressure rather than coast on one lucky burst.
- **Final-15s Rainbow Overdrive:** Shifts the sky to sunset gold and the road to rainbow comic stripes, speeds up gate spawns, boosts throttle, and plays a procedural Web Audio pulse for photo-finish comebacks.
- **Strict Under-2-Minute Self-Destruct (`108s` max):** Every room lives exclusively inside one Node.js `Map()` in RAM and is deleted via `rooms.delete(roomId)` after the 15-second podium, backed by a hard `120s` failsafe TTL timer.

---

## Complete Tool Set & Tech Stack

### Runtime & Core Dependencies

| Tool / Package | Version (Locked) | Role in TYPEKART | Why It Was Chosen |
| :--- | :--- | :--- | :--- |
| **Node.js** | `v22-alpine` (Docker) / `v18+` (Local, tested on `v24.16.0`) | Backend server runtime | Non-blocking event loop ideal for low-latency WebSocket rooms |
| **Express** | `4.22.3` (`^4.21.2`) | HTTP static server, SPA `/room/:code` routing, `/api/status` health endpoint | Minimal, readable routing with zero boilerplate |
| **Socket.io** | `4.8.4` (`^4.8.1`) | Real-time bidirectional room sync & fallback transport | Built-in rooms, reconnection handling, and clean event names |
| **qrcode-generator** | `1.5.2` (`^1.4.4`) | Client-side inline SVG QR code synthesis (served locally from `/vendor/qrcode.js`) | Works 100% offline on closed hackathon Wi-Fi (no external QR API) |

### Frontend & Browser APIs (Zero Build Step, Zero Frameworks)

| Technology / API | Purpose |
| :--- | :--- |
| **HTML5 + CSS3** | Single-page views (Home Garage, Lobby, Live Race, Results Podium, Shred Wipe) with responsive desktop & mobile layouts |
| **Vanilla JavaScript (ES6+)** | Flat, readable modules with no bundler, transpiler, or framework overhead |
| **HTML5 Canvas 2D API** | 60fps pseudo-3D curved highway, cel-shaded customizable karts, overtake quips, shatter sparks, and podium confetti |
| **Inline SVG** | Brand wordmarks, 23 custom comic-ink icons/power-ups/traps (zero Unicode emojis), Ink Blooper splats, and scannable QR codes |
| **Web Audio API** | Real-time synthesized keystroke clicks, chipmunk shrink pitch shift, kart horn, Blue Shell siren, trap slide-whistle, overdrive pulse, and RAM shredder sweep |
| **Visual Viewport API (`window.visualViewport`)** | Dynamically sizes and anchors the mobile layout above Android/iOS soft keyboards |
| **Media Queries & Pointer Detection** | Detects touch-first coarse devices (`pointer: coarse` + `maxTouchPoints > 0`) for Horizontal Tape Mode and `1.35x` Thumb Parity |
| **Mulberry32 Seeded PRNG** | Shared deterministic random generator (`wordGenerator.js`) synchronizing road words and item gate schedules across all players from a single 4-byte integer seed |

### Hosting & Tooling

| Tool | Purpose |
| :--- | :--- |
| **Docker & Docker Compose** | Packages the app into a minimal `node:22-alpine` container (`Dockerfile`, `docker-compose.yml`) with `/api/status` healthchecks |
| **Git / GitHub** | Source control and collaboration |
| **Built-in Node `--watch`** | Lightweight dev hot-reload via `npm run dev` (no `nodemon` dependency needed) |
| **Zero Databases / Zero External CDNs** | No PostgreSQL, MongoDB, Redis, Firebase, image hosting, audio CDNs, or web-font CDNs |

---

## System Architecture

TYPEKART uses a **server-authoritative, zero-database architecture**. One shared procedural generator (`wordGenerator.js`) runs identically in both Node.js and the browser so clients only exchange compact numeric updates and event IDs.

```mermaid
flowchart LR
    subgraph Clients["Clients (Zero Login, Plain HTML/CSS/JS)"]
        PC["Laptop / Desktop Browser (Canvas Race + O(1) Typing Engine)"]
        MOB["Phone Browser (QR Join + Hidden 16px Input + visualViewport)"]
    end

    subgraph Server["Node.js Server (server.js)"]
        EXP["Express Static & SPA Router (/, /room/:code, /vendor/qrcode.js)"]
        SIO["Socket.io Real-Time Hub (120ms Throttled Sync)"]
        RM["In-Memory Room Manager (roomManager.js -> Map)"]
        TTL["Phase Timers + 120s Hard Failsafe Reaper"]
        WG["Shared Generator (wordGenerator.js -> Mulberry32)"]
    end

    PC <-->|"HTTP GET (HTML/CSS/JS)"| EXP
    MOB <-->|"HTTP GET (/room/:code)"| EXP
    PC <-->|"WebSockets (progress, gate:claim, bomb:pass)"| SIO
    MOB <-->|"WebSockets (progress, gate:claim, bomb:pass)"| SIO
    EXP -->|"Serves same module to client"| WG
    SIO <--> RM
    RM <--> TTL
    RM -->|"4-byte seed + authoritative gate claims"| WG
```

### Architectural Highlights

1. **Single Source of Truth (`wordGenerator.js`):** Instead of sending big word lists over WebSockets, the server generates one random integer `seed` per room. Every browser runs `generateRoadWords(seed)` and `generateGateSchedule(seed)` locally and produces the exact same sequence of words, Mystery Boxes, and Cursed Mimic Traps.
2. **Authoritative Server State (`roomManager.js`):** The server owns all phase timers, first-come-first-served `gate:claim` resolution (preventing two players from claiming the same box), leader targeting, Shield deflection, Hot Potato Bomb expiration/passing, and bot simulation.
3. **One `Map()` in Server RAM:** Every room lives as an entry inside `const rooms = new Map()`. Deleting a room cancels all `timeouts` and `intervals`, clears `players` and `claimedGates`, removes sockets from the Socket.io room, and calls `rooms.delete(roomId)`.
4. **Zero-Leak Failsafe:** Even if every player closes their browser tab mid-match, disconnect detection purges empty rooms immediately—and an independent `120s` hard failsafe timeout guarantees orphaned rooms never leak memory.

---

## Match Lifecycle & Self-Destruct Flow

Normal maximum room lifespan is **108 seconds** (`15s + 3s + 75s + 15s`), strictly under the 2-minute limit, guarded by a **120-second hard failsafe TTL**.

```mermaid
flowchart TD
    HOME["Home Garage (/) — Name, Kart Chassis, Paint, Hat"]
    HOME -->|"Quick Match"| PUB["Public Queue (15s Wait, Max 6 Players)"]
    HOME -->|"Create / Code / QR"| PRIV["Private Room (/room/CODE + Offline SVG QR)"]

    PUB -->|"15s ends (2 bots if solo) or 6 players"| CD["3s Starting Lights (READY -> SET -> GO)"]
    PRIV -->|"Host Start Now or 15s timer"| CD

    CD -->|"Broadcast 4-byte seed + circuitIndex"| RACE["60s Main Third-Person Race"]
    RACE -->|"Final 15s Remaining"| OVER["15s Rainbow Overdrive (2x Boost + Faster Gates)"]

    RACE -.->|"Hard [?] Gate"| PWR["Sabotage Leader (Blue Shell / Blooper / Lightning)"]
    RACE -.->|"Easy [¿] Bait Gate"| TRAP["75% Self-Trap (Bomb / Reverse / Flat Tire) or 25% Turbo"]
    OVER -.->|"Gates spawn every ~3.8-5.0s"| PWR

    OVER -->|"0:00 Finish"| POD["15s Podium & Awards (Winner / Most Sabotaged / Trap Victim)"]
    POD -->|"15s timer expires"| WIPE["Cancel Timers + Leave Sockets + rooms.delete(roomId)"]
    WIPE -->|"Emit room:destroy (0.75s Shred Wipe)"| HOME

    TTL["120s Hard Failsafe TTL (Starts at Room Creation)"] -.->|"Orphan Guard"| WIPE
```

### Room Cleanup Sequence (`destroyRoom`)
1. Cancels every pending timeout and interval tracked in `room.timeouts` and `room.intervals` (including the `120s` failsafe handle).
2. Emits `room:destroy` so every client stops its typing engine, plays the procedural shredder audio sweep, shows the 0.75-second shred overlay, and resets the URL to `/`.
3. Removes all sockets from the Socket.io room and clears `socket.data.roomId = null`.
4. Clears `room.players` and `room.claimedGates`, then executes `rooms.delete(roomId)`.

---

## Real-Time WebSocket Protocol & HTTP API

### HTTP Endpoints (`server.js`)

| Method & Route | Description |
| :--- | :--- |
| `GET /` | Serves `public/index.html` (Garage, Lobby, Race, Podium SPA) |
| `GET /room/:code` | Serves `public/index.html`; `app.js` reads `:code` and auto-joins that room over Socket.io |
| `GET /assets-studio.html` | Interactive showcase of all procedural Canvas karts, track states, logos, colors, and SVG icons |
| `GET /js/wordGenerator.js` | Serves the shared Node/Browser `wordGenerator.js` module directly (single source of truth) |
| `GET /vendor/qrcode.js` | Serves `node_modules/qrcode-generator/qrcode.js` locally (zero CDN dependency) |
| `GET /api/status` | Returns JSON health & live RAM telemetry: `{ app, status, activeRooms, memoryMB, uptimeSeconds }` |

### Socket.io Event Contract

```mermaid
sequenceDiagram
    participant P1 as Racer 1 (Laptop)
    participant SRV as Node.js + Socket.io Server
    participant P2 as Racer 2 (Phone via QR)

    P1->>SRV: room:create { name, device, kart }
    SRV-->>P1: room:state { id: "K9P4", phase: "lobby", endsAt }
    P2->>SRV: room:join { code: "K9P4", name, device: "mobile", kart }
    SRV-->>P1: room:state (2 racers)
    SRV-->>P2: room:state (2 racers)

    P1->>SRV: room:start
    SRV-->>P1: room:state { phase: "countdown", seed, circuitIndex }
    SRV-->>P2: room:state { phase: "countdown", seed, circuitIndex }

    SRV-->>P1: room:state { phase: "playing", matchStartedAt, endsAt }
    SRV-->>P2: room:state { phase: "playing", matchStartedAt, endsAt }

    loop Every ~120ms while racing
        P1->>SRV: player:progress { distance, speedKmh, netWpm, rollingWpm, accuracy, streak }
        SRV-->>P1: room:players { overdrive, claimedGateIds, players }
        SRV-->>P2: room:players { overdrive, claimedGateIds, players }
    end

    P2->>SRV: gate:claim { gateId }
    SRV-->>P1: chaos:event { type: "blue_shell", fromName, targetId: P1 }
    SRV-->>P2: chaos:event { type: "blue_shell", fromName, targetId: P1 }
    P1->>SRV: status:clear (after typing "reboot")

    SRV-->>P1: room:state { phase: "results", endsAt: +15s }
    SRV-->>P2: room:state { phase: "results", endsAt: +15s }

    SRV-->>P1: room:destroy { roomId: "K9P4", reason: "self_destruct" }
    SRV-->>P2: room:destroy { roomId: "K9P4", reason: "self_destruct" }
```

| Direction | Event | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| Client → Server | `room:quickplay` | `{ name, device, kart }` | Join open public lobby queue (or create one) |
| Client → Server | `room:create` | `{ name, device, kart }` | Create private 4-char friend room |
| Client → Server | `room:join` | `{ code, name, device, kart }` | Join existing lobby via code or `/room/:code` |
| Client → Server | `room:start` | *(none)* | Private room host skips remaining lobby countdown |
| Client → Server | `player:progress` | `{ distance, speedKmh, netWpm, peakWpm, rollingWpm, accuracy, consistency, streak }` | Throttled (~120ms) live telemetry update |
| Client → Server | `gate:claim` | `{ gateId }` | Claim an approaching floating `[?]` or `[¿]` box |
| Client → Server | `bomb:pass` | *(none)* | Pass held Hot Potato Bomb to nearest rival after 2 clean words |
| Client → Server | `status:clear` | *(none)* | Clear spinout (`reboot`) or flat tire (`patch`) recovery early |
| Server → Room | `room:state` | `{ id, isPrivate, hostId, phase, seed, circuitIndex, overdrive, endsAt, serverNow, claimedGateIds, players }` | Full room snapshot & phase transitions |
| Server → Room | `room:players` | `{ overdrive, claimedGateIds, players }` | Fast mid-race standings & status sync |
| Server → Room | `chaos:event` | `{ type, gateId?, isTrap?, fromId?, fromName?, targetId?, targetIds?, targetName?, durationMs?, message? }` | Sabotage power-ups, cursed traps, bomb events, shield blocks, Overdrive |
| Server → Room | `room:destroy` | `{ roomId, reason }` | Triggers client shred wipe & redirect to `/` |
| Server → Client | `room:error` | `{ message }` | Expired/full/missing room notice on Home screen |

---

## Game Mechanics & Balancing

### Sustained Speed & Distance Formula
Distance is earned only on **cleanly completed words** (standard 5-character word metric, including trailing space):

- **Rolling 3-Second Flow Multiplier** (`getRollingWpm()` + streak check):
  - **Coasting (`0.5x`):** Desktop `< 25 WPM` / Mobile `< 20 WPM`, or paused `> 1.5s`
  - **Steady (`1.0x`):** Baseline active typing
  - **Turbo Drift (`1.5x`):** Desktop `50+ WPM` / Mobile `36+ WPM` + `10`-char clean streak
  - **Full Throttle (`2.0x`):** Desktop `75+ WPM` / Mobile `55+ WPM` + `20`-char clean streak
- **Distance per clean word:** `(word.length + 1) × 4.8 × flowMult × deviceParity × speedFactor` (minimum `8m`, where `deviceParity` is `1.35` on touch mobile and `1.0` on desktop, and `overdrive` multiplies `speedFactor` by `1.45`).
- **Tiebreakers:** Consistency % (Monkeytype-style Coefficient of Variation across per-second raw WPM samples), then Net WPM.

### Dual-Lane Floating Item Gates

When a floating box rushes down the left or right road lane, **start typing its Grab Word** instead of the current center-road word. Because prefix matching checks `!roadWord.startsWith(normalized)`, your kart automatically swerves into that lane while typing the box word.

| Box Type | Visual Tell | Word Difficulty | Outcomes |
| :--- | :--- | :--- | :--- |
| **Hard Mystery Box `[?]`** *(~58% of spawns)* | Golden cube, upright `?` | Hard skill words (`overclock`, `hyperdrift`, `slipstream`, `afterburner`, etc.) | **Blue Shell** (spins out 1st place; recover with `reboot`), **Ink Blooper** (windshield ink splats for 3.8s), **Lightning Shrink** (shrinks karts ahead + chipmunk keystroke pitch for 4.2s). *If 1st place claims it, they also gain a **Shield**.* |
| **Cursed Mimic Trap `[¿]`** *(~42% of spawns)* | Subtle inverted `¿` + occasional plum flicker | Tempting short words (`free`, `win`, `easy`, `loot`, `gold`, etc.) | **75% Self-Sabotage Trap:** **Hot Potato Bomb** (pass to nearest rival with 2 clean words before it booms), **Reverse Curse** (backward driver + wobbling `sPoNgEbOb` words for 4.2s), or **Flat Tire** (slows speed until typing `patch`). <br>**25% Gamble Reward:** **Lucky Turbo Boost** (`+110m` surge + boost speed for 3.5s). |

### Final-15s Rainbow Overdrive
- Automatically activates when `15s` remain (configurable via `OVERDRIVE_MS`).
- Sky turns sunset orange/gold, highway switches to 6-band comic rainbow stripes, gate spawn intervals tighten (`3.8s–5.0s` vs `6.8s–9.0s`), throttle increases, and Web Audio plays a rhythmic driving pulse.

---

## Real-Time Procedural Asset Engine

Every visual and sound effect is generated in code at runtime (**`0 KB` PNG/JPG/GIF/MP3 files** and **zero hardcoded Unicode emojis**). The asset engine (`public/js/assets/*.js`) totals **`54.7 KB` uncompressed JS**:

| Module | Size | What It Generates |
| :--- | ---: | :--- |
| `palette.js` | `3.3 KB` | Sunlit Grand Prix comic palette (`#F4EFE2` Newsprint Cream, `#FFFDF7` Ivory Panel, `#17161B` India Ink, `#DF3B2E` Scuderia Red, `#1E5DD8` Riviera Cobalt, `#F2B705` Trophy Marigold, `#1B9A67` Paddock Emerald, `#7532B8` Mimic Plum), 6 cel-shaded kart paints, and 6-band Overdrive road colors |
| `logoVectors.js` | `5.5 KB` | 3 pure SVG `TYPEKART` logos (Full Wordmark, 100×100 Keycap Emblem, Compact Header Lockup) |
| `iconVectors.js` | `15.6 KB` | Unified `48×48` comic-ink SVG library: **9** power-up/trap/box illustrations + **14** UI icons (23 total) |
| `kartRenderer.js` | `19.2 KB` | Third-person Canvas kart renderer: **5 chassis** (`Grand Prix GT`, `Apex Wedge`, `Banana Buggy`, `Saucer Pod`, `Market Cart`) × **6 paints** × **6 hats** (`GP Visor`, `King Crown`, `Traffic Cone`, `Propeller Cap`, `Cat Helmet`, `Flame Crest`) × **8 status overlays** (`normal`, `boost`, `shield`, `spinout`, `shrunk`, `bomb`, `flat_tire`, `reverse`) |
| `trackProps.js` | `11.0 KB` | OutRun/Mario Kart pseudo-3D perspective highway, clouds, rolling hills, rumble curbs, pine trees, Rainbow Overdrive, and floating 3D `[?]`/`[¿]` boxes with Grab Word keycaps |
| `soundEngine.js` | `4.8 KB` | Web Audio API synthesizer: key ticks (chipmunk-pitched when shrunk), starting lights, overtake horn, claim fanfare, trap trombone, Blue Shell siren, overdrive pulse, and RAM shredder |
| `visuals.js` | `3.9 KB` | Canvas spark bursts, podium confetti, and procedural Ink Blooper windshield splat SVG |

---

## PC + Mobile Compatibility

- **Solves Android's `keyCode: 229` IME Bug:** Mobile soft keyboards (Gboard, Samsung, SwiftKey) mask `keydown` events with `"Unidentified" / 229`. TYPEKART routes all typing through a hidden, focused `16px` `<input>` (preventing iOS Safari auto-zoom) reading the native `input` event.
- **Sentinel Space Word-Buffer:** The hidden `<input>` always keeps a leading `" "` sentinel character so pressing Backspace at position 0 still triggers an event on Android and iOS.
- **`window.visualViewport` Resizing:** On narrow screens (`≤ 720px`), the app shell dynamically locks its height and offset above the phone keyboard, shrinks the racetrack canvas height (`155px`), and switches the typing strip to **single-line Horizontal Tape Mode**.
- **Transparent `1.35x` Thumb Parity:** Detected touch-first mobile devices receive a visible `1.35x` speed scaling and adjusted Flow Tier thresholds (`20 / 36 / 55 WPM` vs `25 / 50 / 75 WPM`) so phone thumb-typers race fairly alongside desktop keyboards.

---

## Repository Structure & Exact Footprint

Total custom application source (`JS/HTML/CSS`, excluding docs, `node_modules/`, and pitch deck): **`206.9 KB` (`211,838` bytes)**.

```text
Car_game/
├── .gitignore                  # Excludes node_modules, .env, logs, OS metadata
├── .dockerignore               # Keeps Docker build context lean
├── Dockerfile                  # node:22-alpine production image (exposes port 3080)
├── docker-compose.yml          # Container config with /api/status healthcheck (private LAN bind)
├── package.json                # Dependencies & start/dev scripts (typekart v2.0.0)
├── package-lock.json           # Locked dependency tree
├── server.js                   # Express server, routes, Socket.io handlers, LAN IP logger (3.4 KB)
├── roomManager.js              # In-memory Map(), matchmaking, bots, gates, 120s failsafe (21.1 KB)
├── wordGenerator.js            # Shared Node+Browser Mulberry32 words & gate schedule (6.5 KB)
├── public/
│   ├── index.html              # 4-view SPA shell (14.0 KB)
│   ├── styles.css              # Sunlit Comic Grand Prix responsive CSS (21.7 KB)
│   ├── assets-studio.html      # Interactive procedural asset showcase (18.2 KB)
│   └── js/
│       ├── app.js              # Client controller, 60fps Canvas loop, chaos handlers (33.2 KB)
│       ├── typingEngine.js     # O(1) dual-lane typing engine + mobile input handler (24.7 KB)
│       ├── soundEngine.js      # Pure Web Audio API SFX synth (4.8 KB)
│       ├── visuals.js          # Canvas particles & Ink Blooper SVG splats (3.9 KB)
│       ├── qrCode.js           # Offline inline SVG QR renderer (0.8 KB)
│       └── assets/
│           ├── palette.js      # Color tokens & 6 kart paints (3.3 KB)
│           ├── logoVectors.js  # Pure SVG brand marks (5.5 KB)
│           ├── iconVectors.js  # 23 comic-ink SVG icons (15.6 KB)
│           ├── kartRenderer.js # Procedural Canvas kart renderer (19.2 KB)
│           └── trackProps.js   # Pseudo-3D highway & floating item boxes (11.0 KB)
├── TYPEKART_Pitch_Deck.pptx    # 7-slide visual pitch deck
├── README.md                   # Complete architecture, toolset & project details
├── INSTRUCTIONS.md             # Setup, PC+Mobile Wi-Fi play, Docker & troubleshooting guide
└── docs/                       # Earlier research & design history (from v1 iteration)
    ├── 01-typing-mechanics-research.md
    ├── 02-gamification-concept.md
    └── ARCHITECTURE.md
```

---

## Quick Start

```bash
git clone https://github.com/Sunayana-005/Car_game.git
cd Car_game
npm install
npm start
```

Open `http://localhost:3000` (or the printed Wi-Fi LAN URL to race simultaneously with a phone). For full step-by-step setup, Docker deployment, customization, and troubleshooting instructions, read [INSTRUCTIONS.md](./INSTRUCTIONS.md).
