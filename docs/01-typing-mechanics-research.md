# Browser Typing Engine Research: Fast, Responsive PC + Mobile Mechanics

> **Purpose:** Focused technical blueprint distilled from **Monkeytype** (ultra-low-latency DOM architecture & metrics) and **TypingMaster** (speed, pacing, and rhythm feedback) for building a lightweight, beginner-friendly hackathon typing game in plain JavaScript.

---

## Quick Comparison: Monkeytype vs. TypingMaster

| Engineering Area | Monkeytype Approach | TypingMaster Approach | Best Choice for a 60-Second Hackathon Game |
| :--- | :--- | :--- | :--- |
| **Core Philosophy** | Minimalist, zero-lag flow state for fast typists | Guided coaching, steady cadence, and immediate error awareness | **Hybrid:** Monkeytype's zero-lag engine + TypingMaster's lively speed/rhythm juice |
| **WPM Penalty Style** | Whole-word accuracy (a word with any uncorrected typo gives 0 Net WPM) | Gross WPM minus uncorrected errors per minute | **Monkeytype-style** (or character-based Net WPM)—simple, fair, and instant to compute |
| **DOM Strategy** | Pre-render words as `<span>` letters; only toggle CSS classes per keystroke | Highlight next target key/letter + visual pacing bars | **Pre-rendered `<span>` letters** with $O(1)$ class toggling |
| **Input Capture** | Hidden focused `<input>` (`#wordsInput`) + `input` event | Hardware key tracking + lesson validation | **Hidden `<input>` + `input` event** (mandatory for Android & iOS support) |
| **Rhythm & Feedback** | Smooth gliding caret, subtle red typo tint, post-test consistency graph | Live speed meter, visual pacing cues, instant audio/visual error alerts | **Live 3-second rolling speed bar + smooth caret + subtle shake/tick on errors** |

---

## 1. Core Metrics & Math

### The Universal "5-Character Word" Rule
Typing engines do **not** count literal English words because `"a"` and `"extraordinarily"` take very different times to type. Instead, both Monkeytype and TypingMaster standardize **1 word = 5 characters** (including spaces).

### Exact Formulas

| Metric | Plain-English Meaning | Formula |
| :--- | :--- | :--- |
| **Raw WPM** (Gross WPM) | How fast your fingers are moving, *ignoring* mistakes. | $\text{Raw WPM} = \dfrac{\text{Total Typed Characters} / 5}{\text{Elapsed Minutes}}$ |
| **Net WPM** (True WPM) | Your *useful* typing speed after removing mistakes. | **Monkeytype-style:** $\dfrac{\text{Correct Word Chars (incl. spaces)} / 5}{\text{Elapsed Minutes}}$ <br>**Classic (TypingMaster-style):** $\max\!\left(0,\ \text{Raw WPM} - \dfrac{\text{Uncorrected Errors}}{\text{Elapsed Minutes}}\right)$ |
| **Accuracy %** | Percentage of keystrokes that were right on the first try. | $\text{Accuracy} = \left(\dfrac{\text{Correct Keystrokes}}{\text{Total Keystrokes}}\right) \times 100$ |

> **Beginner Tip for Judges:** Always guard against division by zero in the first millisecond of a game (e.g., only calculate WPM once `elapsedSeconds >= 0.5`, or clamp `elapsedMinutes = Math.max(elapsedMs / 60000, 1 / 60)`).

### Measuring Sustained Speed & Consistency (Anti-Burst Mechanics)

Overall WPM averages the entire round, so a player can mash fast for 3 seconds and coast. For a fast-paced game (like keeping a bomb defused or charging a chaos meter), you need **sustained speed**:

1. **Rolling 3-Second WPM Window (Best for Live Gameplay)**
   - Store the timestamp (`performance.now()`) of every **correct** keystroke in a tiny queue/array.
   - Whenever you update the HUD (e.g., every 100ms), drop timestamps older than `now - 3000`.
   - Count how many correct keystrokes remain in the last 3 seconds and convert that to WPM.
   - **Why it feels great:** If a player stops typing for 2 seconds, their live speed gauge immediately drops—creating thrilling real-time tension!
2. **Streak Stability (Combo Multiplier)**
   - Track `currentStreak` (consecutive correct characters without an error).
   - Reward steady streaks (e.g., `15+` chars = "In Flow", `40+` chars = "Overdrive") and reset or decay on typos or pauses longer than `1.2s`.
3. **Consistency % (Monkeytype-Style End-of-Round Stat)**
   - Once per second, push the player's current 1-second Raw WPM into an array `perSecondWpm`.
   - Compute the **Mean** ($\mu$) and **Standard Deviation** ($\sigma$), then the **Coefficient of Variation** ($\text{CV} = \sigma / \mu$).
   - Map lower variation to a score near `100%` (steady robot) and erratic start-stop typing to a lower score.

### JavaScript Pseudo-Code: Core Metrics & Rolling 3-Second Speed

```javascript
const stats = {
  startTime: null,          // Set on first keystroke via performance.now()
  totalKeystrokes: 0,       // Every character typed (not counting backspace)
  correctKeystrokes: 0,     // Characters that matched expected letter
  correctCharsInWords: 0,   // Characters in correctly typed words (including spaces)
  recentCorrectTimes: [],   // Timestamps (ms) of correct keystrokes for rolling window
  perSecondWpm: [],         // Sampled once per second for Consistency %
};

// 1. Standard Net WPM, Raw WPM, and Accuracy
function getCoreMetrics(now = performance.now()) {
  if (!stats.startTime) return { netWpm: 0, rawWpm: 0, accuracy: 100 };

  const elapsedMinutes = Math.max((now - stats.startTime) / 60000, 0.01);

  const rawWpm = Math.round((stats.totalKeystrokes / 5) / elapsedMinutes);
  const netWpm = Math.round((stats.correctCharsInWords / 5) / elapsedMinutes);

  const accuracy = stats.totalKeystrokes === 0
    ? 100
    : Math.round((stats.correctKeystrokes / stats.totalKeystrokes) * 100);

  return { netWpm, rawWpm, accuracy };
}

// 2. Rolling 3-Second Sustained WPM (call on each keystroke & every 100ms tick)
function getRollingWpm(windowMs = 3000, now = performance.now()) {
  const cutoff = now - windowMs;

  // Discard timestamps older than 3 seconds
  while (stats.recentCorrectTimes.length > 0 && stats.recentCorrectTimes[0] < cutoff) {
    stats.recentCorrectTimes.shift();
  }

  const charsInWindow = stats.recentCorrectTimes.length;
  const windowMinutes = windowMs / 60000; // 3000ms = 0.05 minutes
  return Math.round((charsInWindow / 5) / windowMinutes);
}

// 3. Consistency % (based on Monkeytype's Coefficient of Variation approach)
function getConsistency(samples) {
  if (samples.length < 2) return 100;

  const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
  if (mean === 0) return 0;

  const variance = samples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / samples.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean; // 0 = perfectly steady, higher = more erratic

  // Simple beginner-friendly inverse mapping to 0–100%
  return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
}
```

---

## 2. Typing Engine Internals (Monkeytype-Style)

### Zero-Lag DOM Representation

**The #1 beginner mistake** is re-rendering the entire prompt with `container.innerHTML = ...` on every keystroke. That destroys and recreates hundreds of DOM nodes 10+ times per second, causing stutter and dropped frames on phones.

**The Monkeytype pattern:**
1. **Render once** when a round starts (or append new words in small batches).
2. Structure the prompt cleanly as nested elements:
   ```html
   <div id="wordsWrapper">
     <div id="caret"></div>
     <div id="words">
       <div class="word active">
         <span class="letter correct">f</span>
         <span class="letter incorrect">a</span>
         <span class="letter current">s</span>
         <span class="letter untyped">t</span>
       </div>
       <div class="word">
         <span class="letter untyped">g</span>
         <span class="letter untyped">o</span>
       </div>
     </div>
   </div>
   ```
3. **Update in $O(1)$ time per keystroke:** When a key is pressed, only touch the CSS class of the **single letter `<span>`** at `[activeWordIndex][activeCharIndex]` (`untyped` → `correct` or `incorrect`).
4. **State CSS Classes:**
   - `.untyped`: muted gray (`opacity: 0.45`)
   - `.correct`: crisp bright white/green
   - `.incorrect`: high-contrast red (with optional subtle red underline for colorblind accessibility)
   - `.current`: highlights the exact next character (optional when using a separate `#caret`)
   - `.extra`: optional dark-red overflow `<span>` appended if the player keeps typing past the end of a word

### Smooth Caret / Cursor Tracking

Never rely on the browser's native blinking text cursor inside a `<textarea>`—it feels rigid and jumps awkwardly. Instead, Monkeytype uses **one absolute-positioned `<div id="caret">`** layered inside `#wordsWrapper`:

- On each keystroke, find the target letter `<span>` (or the right edge of the last letter if at the end of a word).
- Read its position relative to `#words` (`letterEl.offsetLeft` and `letterEl.offsetTop`—fast and clean when `#words` is `position: relative`).
- Move `#caret` with **GPU-accelerated CSS `transform`**:
  ```css
  #caret {
    position: absolute;
    width: 2px;
    height: 1.4em;
    background: #facc15;
    border-radius: 2px;
    pointer-events: none;
    transition: transform 80ms ease-out; /* Smooth gliding feel */
    will-change: transform;
  }
  ```
  ```javascript
  caretEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
  ```
  > **Why `transform` instead of `left`/`top`?** Changing `left`/`top` forces the browser to recalculate page layout every frame. `translate3d` runs directly on the GPU compositor thread at a locked 60fps.

### Auto-Scrolling: Line-by-Line vs. Horizontal Tape Mode

| Mode | How It Works | Best For |
| :--- | :--- | :--- |
| **3-Line Window (Monkeytype Default)** | Lock `#wordsWrapper` height to `3 * lineHeight` with `overflow: hidden`. Track the current word's `offsetTop`. When the user advances onto line 3 (or line 2), shift `#words` upward by `-1 * lineHeight` via `transform: translateY(...)` with a `150ms` transition. | Desktop & tablet; gives great lookahead for upcoming words. |
| **Horizontal Tape Mode (Single Line)** | Put all words on one non-wrapping row (`white-space: nowrap`). On every keystroke, shift `#words` horizontally via `translateX` so the active letter stays pinned ~30% from the left edge. | **Mobile phones!** Only uses ~50px of vertical height, leaving plenty of room above the phone keyboard. |

### Clean Rules for Typos, Backspace, and Word Completion

Choose one clear rule set and stick to it so the game feels crisp and predictable:

| Mechanic | Arcade / Hackathon-Friendly Rule (Recommended) | Why It Works Best |
| :--- | :--- | :--- |
| **Typing a wrong letter** | Mark letter `.incorrect`, flash/shake slightly, and **let the player keep moving forward** (or block progress in "Strict Mode"). | Free-flow feels faster and less frustrating; players choose whether to backspace or power through. |
| **Pressing Space (Word Completion)** | Only allow Space to advance to the next word if the player has typed at least 1 character in the current word (prevents accidental double-space skips). Mark any skipped trailing letters as missed/incorrect. | Prevents a single stray double-space from destroying the player's alignment. |
| **Word Score Lock-in** | When Space completes a word, check if every letter matches the target word with zero extras. If perfect, lock it in and add `(word.length + 1)` to `correctCharsInWords`. | Mirrors Monkeytype's exact Net WPM rule with ~3 lines of code. |
| **Backspace Rule** | Allow backspacing freely inside the **current word**. Only allow backspacing into the **previous word** if that previous word had an error (or disable going back to completed words completely for fast arcade pacing). | Locking completed words eliminates complex undo bugs and keeps 60-second rounds moving forward. |

---

## 3. Speed & Rhythm Feedback (TypingMaster-Style)

Monkeytype proves that **minimalism prevents distraction**, while TypingMaster proves that **real-time pacing cues keep players locked into a high-speed flow state**. Blending both gives your game unmistakable "arcade juice":

### 1. Visual Pacing Cues
- **Live Speed Zone Bar / Meter:** Map `getRollingWpm()` to a slim horizontal energy bar right above the prompt (e.g., Gray `< 30 WPM` → Cyan `30–60 WPM` → Amber `60–85 WPM` → Neon Pink/Pulse `85+ WPM`).
- **Ghost / Target Pace Caret:** Render a second faint caret (`opacity: 0.35`) moving automatically at a constant target speed (e.g., 55 WPM or the room leader's live position). Humans naturally accelerate when racing a visible visual target right next to their cursor.
- **High-Contrast Lookahead:** Keep already-typed words slightly dimmed, the active word crisp and bright, and the next 2–3 upcoming words clearly readable so eyes stay 1 word ahead of fingers.

### 2. Instant, Non-Disruptive Error Feedback
- **Never show modal popups or big red banners**—they break eye contact with the text line.
- **Micro-shake on the active word:** Trigger a tiny `120ms` horizontal CSS `@keyframes` shake (`±3px`) on `.word.active` when a typo happens.
- **Zero-Asset Web Audio Clicks:** Use the browser's built-in `AudioContext` to play a crisp 15ms soft click on correct keys and a dull low thud on typos—no `.mp3` files to load, zero network delay.

### 3. Rhythm & Cadence Indicators
- **Inter-Keystroke Interval (IKI) Rhythm:** Track `delta = now - lastKeyTime`. Even spacing (e.g., steady 120–160ms gaps) feels effortless and builds a **Rhythm Streak**; sudden freezes (`> 800ms`) dim the glow around the speed bar, nudging the player to keep moving.
- **Visual Heartbeat / Combo Glow:** Subtly increase border glow or streak pill scale at combo milestones (`10x`, `25x`, `50x`) so players *feel* their momentum without reading numbers mid-sentence.

---

## 4. Lightweight Procedural Text Generation

You do **not** need a database, an API, or a 5 MB dictionary to keep prompts fresh. A **2–5 KB JavaScript module** can generate thousands of varied, fun prompts instantaneously offline.

### Three Lightweight Strategies

1. **Curated Word Pool (~200–400 words ≈ 2–3 KB)**
   - Store high-frequency, rhythmic words grouped by difficulty (`easy`, `medium`, `chaos`).
   - Sample randomly with a **no-immediate-repeat check** (never pick the same word twice in a row).
2. **Procedural Sentence Templates ("Mad-Libs" Engine ≈ 2–3 KB)**
   - Combine tiny arrays of `subjects`, `verbs`, `adjectives`, `objects`, and `twists` into grammatical, funny, theme-matched sentences!
   - Example: `20 subjects × 20 verbs × 20 adjectives × 20 objects = 160,000` unique sentences from ~1.5 KB of text.
3. **Seeded PRNG for Multiplayer Sync (0 Bytes of Text Over the Network!)**
   - In a real-time multiplayer hackathon game, you don't need to send big text payloads over WebSockets.
   - The server sends **one integer seed** (e.g., `seed: 918273`) to all players in the room.
   - Every browser runs the same tiny 6-line seeded RNG (`mulberry32`), guaranteeing **every player gets the exact same words in the exact same order**.

### JavaScript Pseudo-Code: Tiny Seeded Procedural Prompt Generator

```javascript
// Tiny deterministic RNG (Mulberry32) — same seed = same text on every player's device
function createRng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BANK = {
  who: ["the intern", "our server", "a stray cat", "the dj", "my laptop", "the judge"],
  verb: ["accidentally deleted", "remixed", "overclocked", "set fire to", "leaked", "rebooted"],
  adj: ["chaotic", "cursed", "untested", "golden", "spicy", "glitchy"],
  thing: ["production database", "group bill", "wifi router", "slide deck", "coffee machine", "live demo"],
  ending: ["before midnight", "during the pitch", "in sixty seconds", "without a backup"],
};

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

// Generates a fresh stream of lowercase words from a tiny ~1 KB bank
function generatePromptWords(seed, sentenceCount = 12) {
  const rng = createRng(seed);
  const words = [];

  for (let i = 0; i < sentenceCount; i++) {
    const sentence = `${pick(BANK.who, rng)} ${pick(BANK.verb, rng)} the ${pick(BANK.adj, rng)} ${pick(BANK.thing, rng)} ${pick(BANK.ending, rng)}`;
    words.push(...sentence.split(" "));
  }
  return words;
}
```

---

## 5. PC + Mobile Compatibility (Critical)

If your hackathon demo uses a QR code so judges can join on their phones, **mobile typing compatibility will make or break the demo**.

### Why `window.addEventListener("keydown", ...)` Fails on Mobile

1. **The Virtual Keyboard Never Opens:** Android and iOS only open the on-screen keyboard when a real editable element (`<input>` or `<textarea>`) receives focus from a direct user tap. Listening to `window` `keydown` leaves phone users staring at a screen with no keyboard!
2. **Android's Infamous `keyCode: 229` / `"Unidentified"` Bug:** Soft keyboards (Gboard, Samsung Keyboard, SwiftKey) run through an **IME (Input Method Editor)** to support predictive text, swipe typing, and autocorrect. Because the OS doesn't finalize the letter at `keydown` time, Chrome on Android fires `e.key === "Unidentified"` and `e.keyCode === 229` for almost every letter!
3. **Swipe & Autocorrect Bursts:** Mobile keyboards can insert multiple characters at once (or replace a whole word), which single-character `keydown` listeners completely miss.

### The Cleanest Beginner-Friendly Pattern: Hidden Focused `<input>` + `input` Event

#### Step 1: The Hidden `<input>` Markup & CSS
```html
<input
  id="typingInput"
  type="text"
  autocomplete="off"
  autocorrect="off"
  autocapitalize="off"
  spellcheck="false"
  inputmode="text"
  aria-label="Type the prompt here"
/>
```
```css
#typingInput {
  position: fixed;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  opacity: 0;
  border: 0;
  padding: 0;
  font-size: 16px; /* CRITICAL: prevents iOS Safari from auto-zooming on focus! */
}
```
> **Two Critical iOS Gotchas:**
> 1. **Never use `display: none` or `visibility: hidden`**—mobile browsers refuse to focus hidden inputs and won't open the keyboard. Use `opacity: 0` with `1px × 1px`.
> 2. **Always keep `font-size: 16px` (or larger)** on the `<input>`—if it's smaller than 16px, iOS Safari zooms the whole page in when the user taps to type!

#### Step 2: Sync via the `input` Event (Word-Buffer Pattern)
Instead of clearing `input.value = ""` after every single letter (which breaks Backspace on Android/iOS because pressing Backspace on an empty input often fires **zero events**!), **let `input.value` hold the currently typed word** (prefixed with a single invisible sentinel space `" "` if you want Backspace detection even at character 0):

```javascript
const typingInput = document.getElementById("typingInput");
const promptBox = document.getElementById("wordsWrapper");
const SENTINEL = " "; // Keeps input non-empty so mobile Backspace always fires!

function resetInputForCurrentWord(existingTypedText = "") {
  typingInput.value = SENTINEL + existingTypedText;
  // Keep caret at the end so mobile keyboards don't edit mid-word unexpectedly
  const end = typingInput.value.length;
  typingInput.setSelectionRange(end, end);
}

// 1. Open mobile keyboard on any direct user tap/click on the typing area
promptBox.addEventListener("pointerdown", (e) => {
  e.preventDefault(); // Prevents accidental text selection
  typingInput.focus({ preventScroll: true });
});

// 2. Process ALL typing (PC keys, Android Gboard, iOS keyboard, swipe input) via `input`
typingInput.addEventListener("input", () => {
  const raw = typingInput.value;

  // Case A: User pressed Backspace when at the start of the word (deleted sentinel)
  if (raw.length === 0) {
    handleBackspaceToPreviousWord(); // Optional: step back if allowed
    resetInputForCurrentWord(getCurrentWordTypedText());
    return;
  }

  // Strip the leading sentinel character
  const typed = raw.startsWith(SENTINEL) ? raw.slice(1) : raw;

  // Case B: User pressed Space (or swiped a word ending in space) -> finish word
  if (typed.endsWith(" ")) {
    const submittedWord = typed.trim();
    if (submittedWord.length > 0) {
      completeCurrentWord(submittedWord);
    }
    resetInputForCurrentWord("");
    return;
  }

  // Case C: Normal letter typing, autocorrect burst, or in-word Backspace
  updateCurrentWordState(typed); // Re-diff only the current word's spans (5–10 spans max!)
});

// Initialize once at game start
resetInputForCurrentWord("");
```

> **Why this Word-Buffer + Sentinel pattern is gold for beginners:**
> - Works identically on **Windows, macOS, Linux, Android (Gboard/Samsung), and iOS Safari**.
> - Automatically handles **Backspace**, **fast typing**, and **multi-character swipe/paste bursts** without fragile `keyCode` hacks.
> - Because `updateCurrentWordState(typed)` only updates the `<span>` letters of the **one active word** (~5–8 characters), it stays effortlessly 60fps.

### Keeping the Typing Area Visible Above the Phone Keyboard (`visualViewport`)

When the soft keyboard slides up on a phone, it covers the bottom 40–50% of the screen. On iOS Safari, `window.innerHeight` often **does not shrink**, so a vertically centered game layout ends up hidden behind the keyboard.

The modern browser solution is the **`window.visualViewport` API**, which reports the exact visible height *above* the keyboard:

```javascript
const appShell = document.getElementById("gameShell");

function syncViewportToKeyboard() {
  if (!window.visualViewport) return;

  const { height, offsetTop } = window.visualViewport;

  // Shrink the game container to fit strictly above the mobile keyboard
  appShell.style.height = `${height}px`;
  appShell.style.transform = `translateY(${offsetTop}px)`;
}

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncViewportToKeyboard);
  window.visualViewport.addEventListener("scroll", syncViewportToKeyboard);
  syncViewportToKeyboard();
}
```

**Mobile Layout Tips to Pair with `visualViewport`:**
- Pin the **Countdown Timer + Rolling Speed Bar + Typing Prompt** near the **top** of `#gameShell` (never centered at the bottom).
- On narrow viewports (`max-width: 640px`), switch the prompt to **Horizontal Tape Mode** or a compact **2-line window** so the prompt, live leaderboard/chaos status, and keyboard all fit comfortably at once.

---

## 6. Hackathon Judge Cheat Sheet (30-Second Talking Points)

If a judge asks *"How did you make the typing feel so fast and work on both laptops and phones?"*, you can explain the entire architecture in 5 crisp points:

1. **Zero-Lag $O(1)$ DOM Updates:** *"We pre-render the prompt as individual letter spans and only toggle CSS classes on the active word—never re-rendering the whole text block on keystrokes."*
2. **GPU-Accelerated Smooth Caret:** *"Instead of a native cursor, we glide a single caret element using CSS `translate3d`, keeping animations locked at 60fps."*
3. **Rolling 3-Second Speed Engine:** *"Alongside standard 5-char Net WPM and Accuracy, we track a 3-second rolling keystroke window so players have to sustain speed under pressure rather than coast on one lucky burst."*
4. **Zero-Database Seeded Prompts:** *"We generate varied prompts procedurally from a ~2 KB word/template bank using a deterministic seed—so multiplayer rooms stay 100% synchronized by sharing a single number."*
5. **True Cross-Platform Input:** *"We avoided `keydown` because Android soft keyboards report `Unidentified / 229` through IMEs. Instead, we capture input via a focused invisible `<input>` with a sentinel space and resize our layout dynamically with `visualViewport` so the game never hides behind phone keyboards."*
