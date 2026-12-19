# TYPEKART — Setup, Play & Deployment Instructions

Step-by-step guide to install, run, play on laptop + phone, customize assets, verify RAM cleanup, and deploy **TYPEKART** with Docker.

For architecture diagrams, the full tool set, and technical details, see [README.md](./README.md).

---

## 1. Prerequisites

- **Node.js `18+`** (recommended: Node `20` or `22` LTS; tested on `v24.16.0`)
- **npm** (included with Node.js)
- Optional: **Docker & Docker Compose** (for containerized / homelab hosting)
- A modern browser (Chrome, Edge, Firefox, Safari on desktop, Android, or iOS)

Verify your versions:
```bash
node -v
npm -v
```

---

## 2. Local Installation & Running

```bash
# 1. Clone the private repository
git clone https://github.com/Sunayana-005/Car_game.git
cd Car_game

# 2. Install the 3 lightweight dependencies (express, socket.io, qrcode-generator)
npm install

# 3. Start the server (default port 3000)
npm start
```

For auto-restart on file changes while editing backend files:
```bash
npm run dev
```

When started, the server prints both URLs:
```text
====================================================
  TYPEKART — 60-Second Kart Chaos Engine is LIVE!
  Local:    http://localhost:3000
  LAN/WiFi: http://192.168.x.x:3000
  Studio:   http://192.168.x.x:3000/assets-studio.html
  Storage:  100% In-Memory RAM (Zero DB)
====================================================
```

- **Game:** `http://localhost:3000`
- **Asset Studio (preview all karts, paints, hats, tracks, icons & colors):** `http://localhost:3000/assets-studio.html`
- **Health & RAM Telemetry:** `http://localhost:3000/api/status`

---

## 3. Environment Variables (Optional)

All timings and the server port can be overridden via environment variables—useful for quick demo runs or automated testing.

| Variable | Default (ms) | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3000` *(Docker: `3080`)* | HTTP & Socket.io listening port |
| `LOBBY_MS` | `15000` | Max matchmaking / private lobby wait before auto-starting |
| `COUNTDOWN_MS` | `3000` | `READY -> SET -> GO` starting lights duration |
| `MATCH_MS` | `75000` | Total live race duration (includes final Overdrive window) |
| `OVERDRIVE_MS` | `15000` | Final Rainbow Overdrive window at the end of the race |
| `RESULTS_MS` | `15000` | Podium / awards countdown before hard RAM wipe |
| `FAILSAFE_MS` | `120000` | Hard maximum room TTL ceiling from creation |

Example (PowerShell — fast 30-second test run on port `3055`):
```powershell
$env:PORT='3055'
$env:LOBBY_MS='10000'
$env:MATCH_MS='20000'
$env:OVERDRIVE_MS='6000'
$env:RESULTS_MS='5000'
node server.js
```

Example (macOS / Linux):
```bash
PORT=3055 LOBBY_MS=10000 MATCH_MS=20000 OVERDRIVE_MS=6000 RESULTS_MS=5000 node server.js
```

---

## 4. Playing Together: Laptop + Mobile Phone (Same Wi-Fi)

1. Connect your **laptop** and **phone(s)** to the **same Wi-Fi network**.
2. Start the server (`npm start`) and note the **`LAN/WiFi`** URL printed in the terminal (e.g., `http://192.168.1.42:3000`).
3. **Important:** Open that **`http://<LAN_IP>:3000`** address on your laptop—**not** `localhost`—so the generated QR code points to your reachable Wi-Fi IP instead of the phone's own `localhost`.
4. Customize your kart on the Home screen and click **Create Private Room**.
5. Scan the **QR code** on the laptop screen with any phone camera and tap the link:
   - The phone automatically joins `/room/<CODE>` with **Thumb Mode (`1.35x` Parity)** active.
6. On the laptop (Host), click **Start Race Now** (or let the 15-second timer expire).
7. On the phone, tap **Tap Here to Ready Mobile Keyboard** during the `READY -> SET -> GO` countdown so the soft keyboard opens cleanly below the single-line typing strip.
8. Race for 75 seconds, watch the 15-second podium, and see both devices shred and auto-redirect back to `/`.

> **Solo Testing:** Click **Play (Quick Match)** (or wait 15 seconds in a private lobby alone) and two procedural bots (`DriftBot` and `ApexCarl`) automatically join so the race stays competitive.

---

## 5. How to Play (Quick Rules)

- **Drive:** Type the center road words followed by `Space`. Your **3-second rolling WPM** sets your kart speed and **Flow Multiplier** (`0.5x` Coasting → `1.0x` Steady → `1.5x` Turbo Drift → `2.0x` Full Throttle).
- **Claim Floating Mystery Boxes (`[?]`):** When a golden `[?]` box appears on the left or right lane with a longer word (like `OVERCLOCK` or `HYPERDRIFT`), simply start typing that word instead of the road word. Finish it before passing the box to launch **Blue Shell**, **Ink Blooper**, or **Lightning Shrink** at the leader (or earn a **Shield** if you are already 1st).
- **Risk Cursed Bait Boxes (`[¿]`):** Short tempting words (`FREE`, `WIN`, `EASY`) appear on boxes with a subtle inverted `¿` and occasional plum flicker. **75%** of the time they backfire with a self-trap (**Hot Potato Bomb**, **Reverse Curse**, or **Flat Tire**); **25%** of the time they grant a **Lucky Turbo Boost**.
- **Recover / Counter:**
  - **Blue Shell spinout:** Type `reboot` to clear it early.
  - **Flat Tire:** Type `patch` to repair it early.
  - **Hot Potato Bomb:** Type **2 clean road words** to pass the bomb to the nearest rival before it explodes.
  - **Reverse Curse:** Words visually wobble in alternating case for ~4 seconds, but **normal lowercase typing still counts**.
- **Toggle Sound:** Click the speaker button in the top-right bar during a race to mute/unmute Web Audio SFX.

---

## 6. Running with Docker

### A. Generic Local / LAN Docker Setup
In `docker-compose.yml`, the default port mapping binds specifically to the author's private homelab IP (`192.168.29.145:3080:3080`). On **any other machine**, change the `ports:` section in `docker-compose.yml` to:

```yaml
    ports:
      - "3080:3080"
```

Then build and start:
```bash
docker compose up -d --build
```

Check health and logs:
```bash
docker ps --filter name=typekart
docker logs -f typekart
```

Stop and remove the container:
```bash
docker compose down
```

### B. Private Homelab Deployment Reference
On the private Debian homelab (`homeserver`), TYPEKART runs inside `/opt/homelab/typekart`, bound strictly to `127.0.0.1:3080` and `192.168.29.145:3080` (LAN-only, not exposed to the internet):
- **Game URL:** `http://192.168.29.145:3080`
- **Asset Studio:** `http://192.168.29.145:3080/assets-studio.html`
- **Health Check:** `http://192.168.29.145:3080/api/status`

> **Note:** Inside Docker, the startup log prints the container's internal bridge IP (e.g., `172.x.x.x`). Always open the **host's LAN IP** (`http://<HOST_IP>:3080`) in your browser so QR codes embed the reachable host address.

---

## 7. Verifying Health, Syntax & Zero RAM Leaks

1. **Syntax-check all JavaScript files:**
   ```bash
   node --check server.js
   node --check roomManager.js
   node --check wordGenerator.js
   node --check public/js/app.js
   node --check public/js/typingEngine.js
   node --check public/js/soundEngine.js
   node --check public/js/visuals.js
   node --check public/js/qrCode.js
   node --check public/js/assets/palette.js
   node --check public/js/assets/logoVectors.js
   node --check public/js/assets/iconVectors.js
   node --check public/js/assets/kartRenderer.js
   node --check public/js/assets/trackProps.js
   ```
2. **Verify automatic RAM cleanup:**
   - Open `http://localhost:3000/api/status` (or `:3080` in Docker).
   - Start a race → `activeRooms` becomes `1`.
   - Finish the podium countdown (or close all tabs in that room) → `activeRooms` drops right back to **`0`**.

---

## 8. Customizing the Game

| What to Change | File to Edit |
| :--- | :--- |
| Road words, hard gate words, bait words, circuit names, racer names | `wordGenerator.js` |
| Race timers, max players (`MAX_PLAYERS_PER_ROOM`), bot WPM profiles, trap probabilities | `roomManager.js` (and `wordGenerator.js` for trap ratio) |
| Color palette & kart paint finishes | `public/js/assets/palette.js` |
| Kart chassis shapes, driver hats & status animations | `public/js/assets/kartRenderer.js` |
| Custom SVG icons & power-up artwork | `public/js/assets/iconVectors.js` |
| Track hills, road colors, Overdrive bands, box labels | `public/js/assets/trackProps.js` |
| Synthesized Web Audio sound effects | `public/js/soundEngine.js` |
| Thumb Parity multiplier (`1.35`) & Flow Tier thresholds | `public/js/typingEngine.js` |

*(No build step required: refresh the browser for `public/` edits, or restart `node server.js` for backend edits.)*

---

## 9. Troubleshooting

| Problem | Fix |
| :--- | :--- |
| **Phone opens a blank/unreachable page after scanning QR** | Make sure the laptop opened `http://<LAN_IP>:3000` (not `localhost`), both devices are on the same Wi-Fi, and the host firewall allows inbound TCP traffic on port `3000` (or `3080` for Docker). On Windows, allow Node.js on **Private Networks** in Windows Defender Firewall. |
| **Port `3000` already in use** | Run with another port: `PORT=3080 npm start` (PowerShell: `$env:PORT='3080'; npm start`). |
| **Phone keyboard doesn't open during the race** | Tap **Tap Here to Ready Mobile Keyboard** during the countdown, or tap directly inside the road typing strip. |
| **No sound effects** | Browsers block Web Audio until a user gesture occurs. Click any button (Play / Create / Start) first and verify the top-right mute icon is unmuted. |
| **Docker compose fails to bind `192.168.29.145`** | That IP belongs to the author's homelab host. Edit `docker-compose.yml` `ports:` to `"3080:3080"` for your own machine. |
| **QR code says `QR unavailable`** | Confirm `npm install` completed and `node_modules/qrcode-generator/qrcode.js` exists, then open `/vendor/qrcode.js` to verify HTTP `200`. |
