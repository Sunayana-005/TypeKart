/**
 * wordGenerator.js
 * ----------------
 * Shared procedural generator for TYPEKART (runs identically in Node.js and the browser).
 * Generates:
 *  - Flowing rhythmic racing sentences with INLINE timed Special Ability ([?]) & Cursed Bait ([¿]) words
 *  - Deterministic output from a single 4-byte integer seed (Mulberry32) so server & all browsers match 100%
 *  - Random racer handles and overtake quips
 */

function createRng(seed) {
  let state = seed | 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CIRCUITS = [
  "Neo-Tokyo Synthwave Highway",
  "Emerald Valley Lakeway",
  "Alpine Motorsport Circuit",
  "Riviera Sunburst GP",
  "Orbital Starway",
  "Alpine Frost Circuit",
  "Haunted Pumpkin Turnpike",
  "Corsair Lagoon Causeway",
  "Royal Castle Courtyard"
];

const THEME_KEYS = [
  "cyber",
  "valley",
  "alpine",
  "riviera",
  "orbital",
  "frost",
  "haunted",
  "corsair",
  "castle"
];

// Punchy, rhythmic racing sentence chunks that read naturally floating above the karts!
const SENTENCE_CHUNKS = [
  "floor the pedal down the sunny straight",
  "hug the inner curb around the sharp bend",
  "catch the slipstream right behind first place",
  "shift into top gear before the final crest",
  "hold your nerve through the double chicane",
  "burn clean rubber past the checkered arch",
  "keep your hands steady on the hairpin turn",
  "draft close behind the leader for extra pace",
  "snap past the cones with zero wasted motion",
  "stay locked in flow to keep your turbo hot",
  "cut across the apex while the pack slides wide",
  "push the engine hard up the canyon climb",
  "dodge the flying sparks on the outer lane",
  "race the clock before the burner grid wipes",
  "lean into the drift and take the inside line",
  "watch out for tricky bait boxes on the bend",
  "keep typing clean to charge your boost gauge",
  "sprint toward the finish flag at full speed"
];

// Harder inline Power-Up words — tight fuse, big reward (sabotages 1st place!)
const HARD_POWERUP_WORDS = [
  "overclock", "hyperdrift", "slipstream", "turbocharge", "afterburner",
  "championship", "aerodynamic", "supercharger", "checkered", "downforce",
  "speedometer", "tachometer", "horsepower", "switchback", "thunderbolt",
  "acceleration", "victorylap", "grandprix"
];

// Suspiciously short tempting inline Bait words — 75% Self-Trap, 25% Lucky Turbo!
// Players can tap SPACE at char 0 to swerve/dodge them!
const EASY_BAIT_WORDS = [
  "free", "win", "easy", "gold", "loot", "gift", "fast", "perk", "mine", "grab"
];

const POWERUP_OUTCOMES = ["blue_shell", "ink_blooper", "lightning_shrink"];
const CURSE_OUTCOMES = ["curse_bomb", "curse_reverse", "curse_flat_tire"];

const RACER_ADJ = [
  "Turbo", "Apex", "Drift", "Sunny", "Checkered", "Spicy",
  "Quick", "Breezy", "Hyper", "Velvet", "Bold", "Swift"
];
const RACER_NOUN = [
  "Kart", "Pigeon", "Helmet", "Piston", "Bumper", "Spoiler",
  "Noodle", "Bandit", "Driver", "Spark", "Wheel", "Rocket"
];

const PASS_QUIPS = ["LATER", "EAT DUST", "MY LANE", "ZOOM", "SEE YA", "CLEAR"];

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function getCircuitName(circuitIndex) {
  return CIRCUITS[Math.abs(circuitIndex | 0) % CIRCUITS.length];
}

function getThemeByCircuitIndex(circuitIndex) {
  return THEME_KEYS[Math.abs(circuitIndex | 0) % THEME_KEYS.length];
}

function generateRacerName() {
  const adj = RACER_ADJ[Math.floor(Math.random() * RACER_ADJ.length)];
  const noun = RACER_NOUN[Math.floor(Math.random() * RACER_NOUN.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj}${noun}${num}`;
}

function getRandomPassQuip() {
  return PASS_QUIPS[Math.floor(Math.random() * PASS_QUIPS.length)];
}

/**
 * Generates a deterministic stream of flowing sentence word tokens with INLINE
 * big timed Power-Up ([?]) and Cursed Bait ([¿]) words woven right into the sentence!
 *
 * Each token has:
 *   { id, text, kind: "road" | "powerup" | "bait", fuseMs, outcome, isTrap, lane }
 */
function generateInlineWordStream(seed, targetCount = 260) {
  const rng = createRng(seed);
  const tokens = [];
  let prevChunk = "";
  let specialIndex = 1;
  let nextSpecialAt = 6; // First special timed word arrives quickly (~6 words in)

  while (tokens.length < targetCount) {
    let chunk = pick(SENTENCE_CHUNKS, rng);
    if (chunk === prevChunk) {
      chunk = SENTENCE_CHUNKS[(SENTENCE_CHUNKS.indexOf(chunk) + 3) % SENTENCE_CHUNKS.length];
    }
    prevChunk = chunk;

    const words = chunk.split(" ");
    for (let i = 0; i < words.length && tokens.length < targetCount; i++) {
      if (tokens.length === nextSpecialAt) {
        const isBait = rng() < 0.42;
        const lane = rng() < 0.5 ? -0.75 : 0.75;
        let outcome = null;
        let isTrap = false;

        if (isBait) {
          if (rng() < 0.75) {
            outcome = pick(CURSE_OUTCOMES, rng);
            isTrap = true;
          } else {
            outcome = "turbo_boost";
            isTrap = false;
          }
        } else {
          outcome = pick(POWERUP_OUTCOMES, rng);
          isTrap = false;
        }

        tokens.push({
          id: `sp-${specialIndex++}`,
          text: isBait ? pick(EASY_BAIT_WORDS, rng) : pick(HARD_POWERUP_WORDS, rng),
          kind: isBait ? "bait" : "powerup",
          // Tight chaotic fuse timers! (Hard power-up: 3.1s, Tempting easy bait: 2.0s)
          fuseMs: isBait ? 2100 : 3200,
          outcome,
          isTrap,
          lane
        });

        // Next inline special word appears every 7–10 words
        nextSpecialAt = tokens.length + 7 + Math.floor(rng() * 4);
      }

      tokens.push({
        id: `w-${tokens.length}`,
        text: words[i],
        kind: "road",
        fuseMs: 0,
        outcome: null,
        isTrap: false,
        lane: 0
      });
    }
  }

  return tokens;
}

// Backward-compatible helper wrappers
function generateRoadWords(seed, count = 240) {
  return generateInlineWordStream(seed, count).map((t) => t.text);
}

function generateGateSchedule(seed) {
  return generateInlineWordStream(seed, 260).filter((t) => t.kind !== "road");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    CIRCUITS,
    THEME_KEYS,
    createRng,
    getCircuitName,
    getThemeByCircuitIndex,
    generateRacerName,
    getRandomPassQuip,
    generateInlineWordStream,
    generateRoadWords,
    generateGateSchedule
  };
} else if (typeof window !== "undefined") {
  window.WordGenerator = {
    CIRCUITS,
    THEME_KEYS,
    createRng,
    getCircuitName,
    getThemeByCircuitIndex,
    generateRacerName,
    getRandomPassQuip,
    generateInlineWordStream,
    generateRoadWords,
    generateGateSchedule
  };
}
