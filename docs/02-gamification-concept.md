# Gamification & Full-Stack Game Design Plan

> **Builds on:** [01-typing-mechanics-research.md](./01-typing-mechanics-research.md)  
> **Target Problem Statement:** *The 60-Second Chaos Engine* — zero-login, real-time multiplayer, strictly under 2 minutes, self-destructing from RAM.

---

## 1. Brainstorming: 3 Original Everyday-Chaos Concepts

To avoid generic car-racing typing clones (like Nitro Type), here are three original themes rooted in relatable social awkwardness and shared-room panic:

1. **`TYPING...` (The Group Chat Alibi Panic)** *(Selected!)*
   - **The Moment:** Someone just caused a hilarious group disaster (*"WHO PUSHED TO PROD AT 11:59 PM?"*, *"WHO ATE THE BOSS'S LABELED LUNCH?"*), and now everyone in the burner group chat is frantically typing an airtight excuse while `5 people are typing...` flashes on screen.
   - **The Hook:** Your sustained typing speed builds your **Credibility Score** and fires completed excuses into the live shared chat feed. Slow down, and your `typing...` bubble stalls—making you look guilty before the chat self-destructs!

2. **`SPLIT THE BILL!` (Receipt Roulette)**
   - **The Moment:** Dinner is over, the waiter is walking over with the card machine, and everyone is scrambling to type why they *"only had tap water and two fries."*
   - **The Hook:** Players race to type itemized disputes to pass the hot-potato restaurant check to someone else before the timer hits zero and locks in who pays the tip.

3. **`11:59 PM` (The Group Project Meltdown)**
   - **The Moment:** Five teammates realize a major presentation is due in 75 seconds and the slide deck is completely blank—while the teacher tracks individual contribution scores live.
   - **The Hook:** Everyone furiously types buzzword-filled report paragraphs into a shared doc while dodging fake "Wi-Fi Reconnecting" flickers and stealing each other's bullet-point streaks.

### Why We Chose Concept #1: `TYPING...` (Group Chat Alibi Panic)

| Criteria | Why `TYPING...` Wins for a Hackathon Demo |
| :--- | :--- |
| **Instant "Aha!" Factor** | Everyone has felt the adrenaline of seeing `... is typing` in a heated group chat. Zero tutorial needed. |
| **Typing *Is* the Theme** | You aren't typing random words to move a car—you are *literally* typing frantic excuses in a live chat thread. |
| **Built-In Live Presence** | Watching rivals' `typing...` dots bounce faster/slower in real time and seeing their hilarious excuses pop into the shared feed makes multiplayer energy immediately visible on a projector. |
| **Natural Self-Destruct Lore** | Framing the match as a **"Burner Group Chat"** makes the 15-second post-game wipe (`SHREDDING EVIDENCE FROM RAM...`) feel like an intentional, comedic core feature. |

---

## 2. Core Game Loop & Win Condition

### The Premise
Every round opens with a **procedurally generated Crisis Prompt** pinned at the top of the burner chat, such as:
- *"ALERT: Someone accidentally replied-all with a meme to the entire company. The CEO enters the chat in 75 seconds!"*
- *"ALERT: The office microwave just exploded. HR is asking who put foil inside!"*
- *"ALERT: Production went down during the live hackathon demo. Blame someone else fast!"*

Every player receives the **exact same procedural stream of escalating excuses** (via a shared integer seed—see [Section 4 of our research](./01-typing-mechanics-research.md#4-lightweight-procedural-text-generation)) and races to type them cleanly under pressure.

### Win Condition: Speed **AND** Sustained Flow Under Pressure

To prevent someone from winning by mashing one lucky burst and stalling, **Credibility Points** reward **both** fast Net WPM and **sustained rolling speed**:

$$\text{Points per Completed Word} = (\text{Word Length} + 1) \times \text{Flow Multiplier} \times \text{Device Parity} \times \text{Overdrive Bonus}$$

1. **Accuracy Gate (from Monkeytype):** Only cleanly completed words (all letters correct before pressing Space) award full Credibility Points and add to Net WPM. Words with uncorrected typos earn `0` Credibility Points and break your streak.
2. **Sustained Speed = Flow Multiplier (from our 3-Second Rolling WPM Window):**
   - Your **rolling 3-second WPM** (`getRollingWpm()` from `01-typing-mechanics-research.md`) drives a live **Flow Tier**:
     - **Stalling** (`< 25 WPM` or paused `> 1.5s`): `0.5x` multiplier — your avatar shows a nervous sweat pulse (`stalling...`).
     - **Steady** (`25–49 WPM`): `1.0x` multiplier.
     - **Smooth Talker** (`50–74 WPM` + 15-char clean streak): `1.5x` multiplier.
     - **Alibi God** (`75+ WPM` + 30-char clean streak): `2.0x` multiplier.
   - If you stop typing to catch your breath, your rolling 3-second speed drops within 2 seconds and your multiplier collapses!
3. **Final Winner:** When the 75-second match clock hits `0:00`, the player with the highest **Credibility Score** wins **"Master of Alibis"** (tiebreaker: highest **Consistency %**). The lowest-scoring player is playfully dubbed **"Prime Suspect"** on the 15-second results screen.

---

## 3. Strict Under-2-Minute Ephemeral Lifecycle

Total maximum room lifespan from creation to total RAM deletion is **108 seconds** (strictly under the 2-minute limit):

| Phase | Duration | What Players See & Do | Server RAM Action |
| :--- | :--- | :--- | :--- |
| **1. Lobby / Matchmaking** | **15 sec** *(max)* | **Quick Play:** Auto-groups waiting players into a burner room with a live `15s` countdown. <br>**Private Room:** Shows 4-letter code, Copy Link button, and procedural SVG QR code (host can click **Start Now** early, or auto-starts at `15s`). | Creates temporary room object inside `rooms = new Map()`. If Quick Play hits `0s` with only 1 human, spawns 1–2 lightweight **Bot Rivals** so solo demos never stall. |
| **2. Countdown** | **3 sec** | Crisis banner flashes (`"3... 2... 1... START TYPING!"`). Hidden `<input>` prompts mobile tap-to-focus. | Generates 1 random integer `seed` and broadcasts `{ seed, crisisTitle, players }` to the room. Locks room from late joins. |
| **3. Chaotic Match** | **75 sec** | Live typing engine + live Credibility Bars + shared chat feed of completed excuse lines + **3 Chaos Mechanics**. Final 20s triggers **"READ RECEIPT OVERDRIVE (2x)"**. | Broadcasts lightweight player snapshots every ~150ms (`{ id, score, rollingWpm, netWpm, streak, isTyping }`) and chaos events. |
| **4. Results & Awards** | **15 sec** | Podium (**Master of Alibis** vs **Prime Suspect**), Net WPM, Accuracy %, Consistency %, and the funniest auto-picked excuse line. Live red bar: *"Burner chat self-destructing in 15s..."* | Freezes scores and starts a hard 15-second self-destruct `setTimeout`. |
| **5. Hard Self-Destruct** | **0 sec** *(instant)* | 0.8s procedural "shred/static wipe" animation + Web Audio shred sound → **automatic redirect of every player back to the Home page (`/`)**. | Clears all timers, disconnects room listeners, runs `rooms.delete(roomId)` so **zero bytes remain in RAM**. |

> **Hard Safety Guard:** Every room also has a failsafe TTL ceiling of `120s` from creation—even if everyone closes their browser tabs mid-match, the server automatically purges the room from `Map` memory.

---

## 4. Zero-Login, Zero-Database Architecture & Two Play Modes

### Zero-Login Identity
- No accounts, no emails, no passwords, no cookies, no database.
- When a player lands on `/`, they get a pre-filled random funny burner handle (e.g., `SneakyIntern`, `WiFiGoblin`, `CoffeeGremlin`) that they can optionally edit in 1 second before clicking play.
- Each player also gets a procedurally assigned neon accent color (derived from their socket ID) so their avatar dot and chat messages pop visually.

### Mode A: Random Public Matchmaking (`Quick Play`)
- Clicking **Quick Play** drops the player into the single active **Public Waiting Room** (max 6 players per room; if a room fills to 6, it starts immediately and a fresh waiting room opens for the next wave).
- A **15-second matchmaking timer** counts down as soon as the first player enters.
- **Solo-Demo Fallback Bot (Demo-Proofing):** If the 15-second matchmaking timer expires and only 1 human player is in the room (e.g., a judge testing alone at 2 AM or a quick stage test), the server automatically injects **2 lightweight in-memory bots** (`[BOT] PanicBot` at ~45 WPM and `[BOT] FastCarl` at ~68 WPM). Bots tick on a simple server interval using realistic variance—zero AI/LLM calls, ~50 bytes of RAM each—so a solo session still feels chaotic and competitive!

### Mode B: Custom Friend Rooms (`Create Private Room`)
- Clicking **Create Private Room** allocates a 4-character alphanumeric code (e.g., `K9P4`) in the server `Map` and opens `/room/K9P4`.
- The lobby displays:
  1. Big readable room code (`K9P4`)
  2. One-click **Copy Invite Link** (`https://your-app.com/room/K9P4`)
  3. **Scannable SVG QR Code** generated on the fly in JS (so judges/friends point their phone camera and drop right into the lobby without typing a URL!).
- Host can click **Start Match** as soon as 2+ friends join (or wait for the 15-second auto-start timer; solo host can also click **Start with Bots**).

---

## 5. 100% Real-Time Procedural Generation (Tiny Footprint & Low RAM)

No stored `.png`, `.jpg`, `.mp3`, `.wav`, or static text databases. Everything is synthesized live in the browser:

| Asset Type | Procedural Implementation | Footprint |
| :--- | :--- | :--- |
| **Typing Prompts & Crisis Scenarios** | Tiny JS word/phrase banks + Mad-Libs excuse templates driven by a deterministic `mulberry32(seed)` PRNG (from `01-typing-mechanics-research.md`). Every player gets identical humorous excuses from a single 4-byte seed. | **~3 KB** |
| **Visuals & Animations** | Pure CSS + lightweight **HTML5 Canvas / Inline SVG**: <br>• Animated SVG `typing...` bounce bubbles whose bounce frequency scales with each player's live rolling WPM. <br>• Canvas particle sparks on 20+ streaks & confetti burst on the Results podium. <br>• Procedural SVG QR code in Private Room lobbies. | **~4 KB** |
| **Sound Effects (Web Audio API)** | Zero audio files! Built-in `AudioContext` synthesizer with a simple Mute toggle: <br>• **Soft Key Tick:** 15ms filtered triangle wave (`600–800 Hz`, slight pitch climb as streak grows!). <br>• **Typo Thud:** 40ms low sawtooth (`140 Hz`). <br>• **`@PING FLOOD` Bloop:** Classic two-tone chat notification chime (`880 Hz → 1320 Hz`). <br>• **Overdrive Heartbeat:** Subtle low bass thump every 600ms in the final 20s. <br>• **Self-Destruct Shred:** 400ms filtered white-noise sweep when the room deletes. | **~2 KB** |

---

## 6. Three Playful Real-Time Chaos Mechanics

All 3 mechanics are **readable in 1 second**, **never break the typing engine**, and make players directly feel each other in the room:

| Chaos Mechanic | How It Triggers | What Happens in Real Time | Why It's Fun & Fair |
| :--- | :--- | :--- | :--- |
| **1. `@PING FLOOD`** *(Target Sabotage)* | Player completes a highlighted **amber `@WORD`** (appears every ~12 words) OR hits a **25-char clean streak**. | Sends a hilarious fake notification toast to the **current 1st-place leader** (or random rival if you *are* 1st): e.g. `"Boss: got a sec?"`, `"Battery 2%"`, `"Mom: ???"` + plays a loud synthetic chat ping! | Appears in the **top corner** so it never covers the leader's active letters—pure psychological distraction and laughs. |
| **2. `AUTOCORRECT GLITCH`** *(Visual Chaos)* | Player cleanly types a highlighted **magenta `GLITCH` word** (appears every ~18 words). | For **4 seconds**, rivals' *next 2 upcoming words* visually turn into wobbly **`sPoNgEbOb CaSe`** with a subtle CSS wave wobble and a `"⚡ AUTOCORRECTED BY [Name]!"` badge. | Visually hilarious and disrupts eye rhythm, yet **still accepts normal lowercase keystrokes** so nobody gets stuck fighting Shift keys on mobile! |
| **3. `READ RECEIPT OVERDRIVE`** *(Shared-Room Climax)* | Automatically triggers during the **final 20 seconds** (or earlier if the whole room's combined WPM fills the shared **Panic Meter**). | Banner flashes `"👀 BOSS IS READING — 2x CREDIBILITY!"`. Prompts switch to ultra-short punchy panic excuses, background border pulses crimson, Web Audio heartbeat kicks in, and maintaining `Smooth Talker` speed grants **2x points**! | Guarantees an unforgettable, high-adrenaline finale in every single match where comebacks happen right before `0:00`. |

---

## 7. PC + Mobile Friendly Design & Cross-Device Fairness

### Responsive Layout (Built on `visualViewport` + Hidden `<input>`)
Directly applying Section 5 of [01-typing-mechanics-research.md](./01-typing-mechanics-research.md):

- **On Desktop / Laptop (`> 640px`):**
  - **Top Bar:** Crisis Headline + Big Countdown Clock + Live **Rolling 3s Flow Meter** (`1.0x → 2.0x`).
  - **Main Split Stage:**
    - *Left (65%):* **3-Line Monkeytype-Style Typing Box** with smooth GPU caret (`translate3d`), color-coded chaos trigger words (`amber` / `magenta`), and micro-shake error feedback.
    - *Right (35%):* **Live Burner Chat Feed** showing rivals' live Credibility progress bars, bouncing `typing...` indicators, and completed excuse snippets flying in!
- **On Mobile Phones (`≤ 640px`):**
  - Container height dynamically locks to `window.visualViewport.height` so **nothing ever hides behind the Android/iOS keyboard**.
  - **Top Compact Strip:** Timer + Mini Rank Pill (`#2 of 5`) + Thin Rolling Speed Glow Bar + Mini Rival Dots.
  - **Upper-Center Focus Zone:** **Single-Line Horizontal Tape Mode** (`white-space: nowrap` sliding smoothly left) taking only ~60px height—tapping anywhere focuses the invisible `16px` `<input>` with the **Word-Buffer + Sentinel Space** handler.
  - **Chat Toasts:** Latest rival excuse / chaos alert slides as a sleek 1-line ticker right above the typing tape.

### Fair Cross-Device Mechanic: Transparent **Thumb Parity (`1.35x`)**
Laptop keyboards naturally average ~55–70 WPM, while fast phone thumb-typers average ~35–48 WPM. Without adjustment, mobile players scanning the demo QR code would always lose to laptop players.

**Our Simple, Transparent Solution:**
1. **Automatic Device Detection:** On join, the client detects touch-first mobile keyboards via `window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0` and tags the player as `📱 Thumb` or `⌨️ Key`.
2. **Fair `1.35x` Parity Boost for `📱 Thumb` Players:**
   - Mobile players receive a **`1.35x` Credibility Score multiplier** and **lower Flow Tier thresholds** (`Steady` at 20 WPM, `Smooth Talker` at 36 WPM, `Alibi God` at 55 WPM instead of 25 / 50 / 75 WPM).
   - **Why it works:** A strong `48 WPM` phone typist generates roughly the same Credibility Score and Overdrive energy as a `65 WPM` laptop typist!
3. **Full Transparency:** Everyone sees the tiny `📱` or `⌨️` icon next to each player's name along with their real Net WPM, so judges immediately notice and appreciate the thoughtful cross-platform balancing.

---

## 8. Lightweight In-Memory Server Model (Preview for Implementation)

To keep RAM near zero and code beginner-friendly, the entire backend needs only **one `Map`** and **6 WebSocket events**:

### Temporary In-Memory Room Shape (RAM Only)
```javascript
// Stored in: const rooms = new Map();
const room = {
  id: "K9P4",                 // 4-char code (or "PUB-12")
  isPrivate: true,
  phase: "lobby",             // "lobby" | "countdown" | "playing" | "results"
  seed: 482910,               // Shared integer seed for procedural excuses
  crisisIndex: 3,             // Index into tiny crisis prompt array
  endsAt: Date.now() + 15000, // Exact server timestamp for current phase end
  players: new Map(),         // socketId -> { name, device, color, score, netWpm, rollingWpm, accuracy, consistency, streak, isBot }
  timers: [],                 // Cleared & deleted on self-destruct
};
```

### Minimal WebSocket Event Contract

| Direction | Event Name | Tiny Payload | Purpose |
| :--- | :--- | :--- | :--- |
| Client → Server | `room:quickplay` / `room:create` / `room:join` | `{ name, device, roomId? }` | Enter public queue or private room |
| Server → Room | `room:state` | `{ id, phase, endsAt, seed, crisisIndex, players[] }` | Sync lobby, countdown, and phase transitions |
| Client → Server | `player:progress` | `{ score, netWpm, rollingWpm, accuracy, streak, completedWord? }` | Throttled (~150ms) live typing sync |
| Client → Server | `chaos:trigger` | `{ type: "ping" \| "glitch" }` | Trigger `@PING FLOOD` or `AUTOCORRECT GLITCH` |
| Server → Room | `chaos:event` | `{ type, fromName, targetId?, message? }` | Deliver live sabotage or Overdrive wave |
| Server → Room | `room:destroy` | `{ reason: "self_destruct" }` | Trigger shred animation + redirect all clients to `/` |

---

## Summary Checklist Against All Mandatory Constraints

- [x] **Original Theme (Non-Racing):** `TYPING...` — Group Chat Alibi Panic rooted in everyday social awkwardness.
- [x] **Sustained Speed Win Condition:** Credibility Score = Accurate Words × Rolling 3-Second Flow Multiplier.
- [x] **Strictly Under 2 Minutes:** `15s` lobby + `3s` countdown + `75s` match + `15s` results = **108s max**, then hard `Map.delete()` + auto-redirect to Home.
- [x] **Zero Login & Zero Database:** Auto-generated burner handles + pure in-memory `Map`.
- [x] **Two Play Modes:** Random Public Matchmaking (with solo fallback bots) + Private Friend Rooms (short code, URL, procedural SVG QR).
- [x] **100% Procedural:** Seeded text generator, Canvas/SVG visuals, Web Audio API synth sounds (~9 KB total).
- [x] **3 Playful Chaos Mechanics:** `@PING FLOOD`, `AUTOCORRECT GLITCH`, and `READ RECEIPT OVERDRIVE`.
- [x] **PC + Mobile Parity:** Hidden `<input>` + `visualViewport` + Mobile Tape Mode + transparent `1.35x` Thumb Parity scaling.
