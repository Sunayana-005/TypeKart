/**
 * public/js/assets/iconVectors.js
 * -------------------------------
 * Zero hardcoded Unicode emojis! Every power-up, cursed trap, mystery cube,
 * podium trophy, device indicator, and control button is synthesized live as
 * crisp comic-ink SVG (unified 48x48 viewBox, 2.6px #17161B ink outlines).
 */

(function () {
  const INK = "#17161B";

  // Unified comic-ink vector icon dictionary (inner SVG paths inside 48x48 viewBox)
  const ICONS = {
    // ==================== POWER-UP EMBLEMS ====================

    // 1. Blue Shell — Winged Spiked Cobalt Shell
    blue_shell: `
      <ellipse cx="24" cy="40" rx="14" ry="3.5" fill="rgba(23,22,27,0.18)"/>
      <!-- Left & right white wings -->
      <path d="M12 24 C4 20, 3 12, 10 13 C12 13, 14 16, 15 19 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M36 24 C44 20, 45 12, 38 13 C36 13, 34 16, 33 19 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Cobalt shell dome -->
      <path d="M11 31 C11 18, 17 12, 24 12 C31 12, 37 18, 37 31 Z" fill="#1E5DD8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Cel highlight crescent -->
      <path d="M16 25 C16 19, 19 16, 23 15" stroke="#7CB2FF" stroke-width="3" stroke-linecap="round"/>
      <!-- Ivory spikes -->
      <path d="M21 12 L24 4 L27 12 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M12 20 L8 15 L15 17 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M36 20 L40 15 L33 17 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Cream shell rim -->
      <rect x="9" y="29" width="30" height="7" rx="3.5" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6"/>
      <line x1="15" y1="32.5" x2="33" y2="32.5" stroke="#DF3B2E" stroke-width="2.2" stroke-linecap="round"/>
    `,

    // 2. Ink Blooper — Mischievous Comic Ink Squid
    ink_blooper: `
      <ellipse cx="24" cy="42" rx="12" ry="3" fill="rgba(23,22,27,0.18)"/>
      <!-- Tentacles -->
      <path d="M15 29 C12 34, 10 38, 13 40 C16 40, 17 35, 19 32" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M21 31 C20 36, 20 40, 24 40 C28 40, 28 36, 27 31" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M33 29 C36 34, 38 38, 35 40 C32 40, 31 35, 29 32" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Mantle head -->
      <path d="M24 6 L37 22 C39 27, 34 32, 24 32 C14 32, 9 27, 11 22 Z" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Comic ink mask & fierce eyes -->
      <path d="M15 22 Q24 19 33 22 Q32 28 24 27 Q16 28 15 22 Z" fill="${INK}"/>
      <circle cx="20" cy="23.5" r="2.2" fill="#F2B705"/>
      <circle cx="28" cy="23.5" r="2.2" fill="#F2B705"/>
      <!-- Flying ink droplets -->
      <circle cx="8" cy="14" r="3" fill="${INK}"/>
      <circle cx="40" cy="16" r="2.4" fill="${INK}"/>
      <circle cx="41" cy="26" r="1.8" fill="${INK}"/>
    `,

    // 3. Lightning Shrink — Jagged Marigold Comic Bolt
    lightning_shrink: `
      <polygon points="28,4 12,26 23,26 18,44 37,20 26,20" fill="${INK}" transform="translate(2.5, 2.5)"/>
      <polygon points="28,4 12,26 23,26 18,44 37,20 26,20" fill="#F2B705" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M25 11 L17 23 H23" stroke="#FFFDF7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Comic spark lines -->
      <line x1="8" y1="14" x2="12" y2="16" stroke="#DF3B2E" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="37" y1="32" x2="42" y2="34" stroke="#DF3B2E" stroke-width="2.6" stroke-linecap="round"/>
    `,

    // 4. Turbo Boost — Layered Grand Prix Exhaust Flame
    turbo_boost: `
      <path d="M24 5 C33 13, 39 22, 36 33 C34 40, 29 43, 24 43 C19 43, 14 40, 12 33 C9 22, 15 13, 24 5 Z" fill="#DF3B2E" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M24 14 C30 20, 32 27, 30 34 C29 38, 26.5 40, 24 40 C21.5 40, 19 38, 18 34 C16 27, 18 20, 24 14 Z" fill="#F2B705" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M24 25 C27 28, 27.5 33, 24 37 C20.5 33, 21 28, 24 25 Z" fill="#FFFDF7"/>
    `,

    // ==================== CURSED TRAP SELF-SABOTAGES ====================

    // 5. Hot Potato Bomb — Cast-Iron Cartoon Bomb with Lit Spark Fuse
    curse_bomb: `
      <ellipse cx="22" cy="42" rx="12" ry="3" fill="rgba(23,22,27,0.18)"/>
      <!-- Fuse cord -->
      <path d="M27 14 C30 9, 34 8, 38 11" stroke="${INK}" stroke-width="3" stroke-linecap="round" fill="none"/>
      <!-- Spark star -->
      <polygon points="39,5 40.5,9.5 45,10 41,12.8 42.5,17 38.5,14 34.5,16.5 36,12 33,9.5 37.5,9.5" fill="#F2B705" stroke="#DF3B2E" stroke-width="1.6" stroke-linejoin="round"/>
      <!-- Bomb collar -->
      <rect x="18" y="12" width="10" height="6" rx="2" fill="#7532B8" stroke="${INK}" stroke-width="2.4"/>
      <!-- Cast-iron sphere -->
      <circle cx="22" cy="29" r="13" fill="#2B2936" stroke="${INK}" stroke-width="2.8"/>
      <!-- Glossy comic specular highlight -->
      <path d="M15 24 C15 21, 18 19, 21 19" stroke="#C99CF5" stroke-width="2.8" stroke-linecap="round"/>
      <!-- Danger exclamation pip on bomb -->
      <line x1="22" y1="24" x2="22" y2="31" stroke="#F2B705" stroke-width="3" stroke-linecap="round"/>
      <circle cx="22" cy="35.5" r="1.8" fill="#F2B705"/>
    `,

    // 6. Reverse / Mirror Curse — Dizzy Swirl Steering Arrows
    curse_reverse: `
      <circle cx="24" cy="24" r="17" fill="#7532B8" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="24" cy="24" r="11" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4"/>
      <!-- Opposite curved swap arrows -->
      <path d="M16 20 A9 9 0 0 1 31 18" stroke="#DF3B2E" stroke-width="3" stroke-linecap="round" fill="none"/>
      <polygon points="33,14 33,22 26,19" fill="#DF3B2E" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 28 A9 9 0 0 1 17 30" stroke="#1E5DD8" stroke-width="3" stroke-linecap="round" fill="none"/>
      <polygon points="15,34 15,26 22,29" fill="#1E5DD8" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    `,

    // 7. Flat Tire — Deflated Squished Racing Tire + Comic Hiss
    curse_flat_tire: `
      <ellipse cx="24" cy="40" rx="16" ry="3.5" fill="rgba(23,22,27,0.2)"/>
      <!-- Squished tire body -->
      <path d="M8 29 C8 16, 15 11, 24 11 C33 11, 40 16, 40 29 C40 35, 35 38, 24 38 C13 38, 8 35, 8 29 Z" fill="#2B2936" stroke="${INK}" stroke-width="2.8"/>
      <!-- Alloy rim -->
      <ellipse cx="24" cy="26" rx="8.5" ry="7.5" fill="#EAE2CF" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="24" cy="26" r="3" fill="#DF3B2E" stroke="${INK}" stroke-width="2"/>
      <!-- Air leak hiss puffs -->
      <path d="M37 33 L44 31 M38 37 L44 38" stroke="#7532B8" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Cracked wedge notch -->
      <polygon points="12,35 16,32 18,37" fill="#F2B705"/>
    `,

    // ==================== TRACK MYSTERY BOXES ====================

    // 8. Legit Mystery Box ([ ? ])
    mystery_box: `
      <rect x="9" y="9" width="32" height="32" rx="7" fill="${INK}"/>
      <rect x="6" y="6" width="32" height="32" rx="7" fill="#F2B705" stroke="${INK}" stroke-width="2.8"/>
      <rect x="10" y="10" width="24" height="24" rx="4" fill="#FFE587" stroke="${INK}" stroke-width="2"/>
      <!-- Corner rivets -->
      <circle cx="13" cy="13" r="1.4" fill="${INK}"/>
      <circle cx="31" cy="13" r="1.4" fill="${INK}"/>
      <circle cx="13" cy="31" r="1.4" fill="${INK}"/>
      <circle cx="31" cy="31" r="1.4" fill="${INK}"/>
      <!-- Bold Question Mark -->
      <path d="M18.5 18.5 C18.5 15.5, 21 14, 23 14 C25.5 14, 27 15.6, 27 17.8 C27 20, 24 20.5, 22.5 22.5 V24" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <circle cx="22.5" cy="28.5" r="2" fill="${INK}"/>
    `,

    // 9. Cursed Mimic Trap Box ([ ¿ ] — subtle inverted question mark & plum glint!)
    mimic_box: `
      <rect x="9" y="9" width="32" height="32" rx="7" fill="${INK}"/>
      <rect x="6" y="6" width="32" height="32" rx="7" fill="#E8A917" stroke="${INK}" stroke-width="2.8"/>
      <rect x="10" y="10" width="24" height="24" rx="4" fill="#F5D7F7" stroke="#7532B8" stroke-width="2.2"/>
      <!-- Inverted Question Mark (¿) tell -->
      <circle cx="22.5" cy="15.5" r="2" fill="#7532B8"/>
      <path d="M22.5 20 V21.5 C21 23.5, 18 24, 18 26.2 C18 28.4, 19.5 30, 22 30 C24 30, 26.5 28.5, 26.5 25.5" stroke="#7532B8" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <!-- Tiny mischievous spark on top-right -->
      <polygon points="38,5 39.5,9 43,10 39.5,11 38,15 36.5,11 33,10 36.5,9" fill="#7532B8"/>
    `,

    // ==================== CUSTOM UI VECTOR ICONS (ZERO EMOJIS!) ====================

    keyboard: `
      <rect x="5" y="13" width="38" height="24" rx="6" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6"/>
      <rect x="10" y="18" width="5" height="4.5" rx="1" fill="#1E5DD8"/>
      <rect x="17" y="18" width="5" height="4.5" rx="1" fill="${INK}"/>
      <rect x="24" y="18" width="5" height="4.5" rx="1" fill="${INK}"/>
      <rect x="31" y="18" width="7" height="4.5" rx="1" fill="#DF3B2E"/>
      <rect x="10" y="25" width="6" height="4.5" rx="1" fill="${INK}"/>
      <rect x="18" y="25" width="14" height="4.5" rx="1" fill="#F2B705" stroke="${INK}" stroke-width="1.4"/>
      <rect x="34" y="25" width="4" height="4.5" rx="1" fill="${INK}"/>
    `,

    mobile: `
      <rect x="13" y="6" width="22" height="36" rx="5" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6"/>
      <rect x="17" y="11" width="14" height="22" rx="2" fill="#C9E8FF" stroke="${INK}" stroke-width="2"/>
      <circle cx="24" cy="37" r="2" fill="${INK}"/>
      <circle cx="24" cy="22" r="4" fill="#1B9A67" stroke="${INK}" stroke-width="1.8"/>
    `,

    crown: `
      <path d="M8 35 L6 16 L16 23 L24 10 L32 23 L42 16 L40 35 Z" fill="#F2B705" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="8" y="34" width="32" height="5" rx="2" fill="#DF3B2E" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="24" cy="25" r="2.6" fill="#1E5DD8" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="15" cy="28" r="2" fill="#FFFDF7"/>
      <circle cx="33" cy="28" r="2" fill="#FFFDF7"/>
    `,

    trophy: `
      <path d="M13 10 H35 V21 C35 28, 30 32, 24 32 C18 32, 13 28, 13 21 Z" fill="#F2B705" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M13 13 H7 C7 21, 10 24, 14 24" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M35 13 H41 C41 21, 38 24, 34 24" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <rect x="21" y="32" width="6" height="6" fill="#E8A308" stroke="${INK}" stroke-width="2.4"/>
      <rect x="14" y="38" width="20" height="5" rx="2" fill="#DF3B2E" stroke="${INK}" stroke-width="2.4"/>
      <path d="M18 15 V22" stroke="#FFFDF7" stroke-width="2.4" stroke-linecap="round"/>
    `,

    trap_victim: `
      <circle cx="24" cy="24" r="16" fill="#7532B8" stroke="${INK}" stroke-width="2.6"/>
      <!-- Comic X eyes -->
      <path d="M15 18 L20 23 M20 18 L15 23" stroke="#FFFDF7" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M28 18 L33 23 M33 18 L28 23" stroke="#FFFDF7" stroke-width="2.8" stroke-linecap="round"/>
      <!-- Squiggly dizzy mouth -->
      <path d="M16 31 Q20 28 24 31 Q28 34 32 31" stroke="#F2B705" stroke-width="2.8" stroke-linecap="round" fill="none"/>
    `,

    dice: `
      <rect x="10" y="10" width="30" height="30" rx="6" fill="${INK}"/>
      <rect x="7" y="7" width="30" height="30" rx="6" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="15" cy="15" r="2.6" fill="${INK}"/>
      <circle cx="29" cy="15" r="2.6" fill="${INK}"/>
      <circle cx="22" cy="22" r="2.8" fill="#DF3B2E"/>
      <circle cx="15" cy="29" r="2.6" fill="${INK}"/>
      <circle cx="29" cy="29" r="2.6" fill="${INK}"/>
    `,

    sound_on: `
      <path d="M9 19 H16 L26 11 V37 L16 29 H9 Z" fill="#1E5DD8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 17 C35 20, 35 28, 32 31" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <path d="M37 12 C42 18, 42 30, 37 36" stroke="#1B9A67" stroke-width="2.8" stroke-linecap="round" fill="none"/>
    `,

    sound_off: `
      <path d="M9 19 H16 L26 11 V37 L16 29 H9 Z" fill="#EAE2CF" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 18 L42 28 M42 18 L32 28" stroke="#DF3B2E" stroke-width="3.2" stroke-linecap="round"/>
    `,

    flag_checkered: `
      <line x1="11" y1="8" x2="11" y2="41" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="12" y="9" width="27" height="19" rx="2" fill="#FFFDF7" stroke="${INK}" stroke-width="2.6"/>
      <rect x="13" y="10" width="6.5" height="6" fill="${INK}"/>
      <rect x="26" y="10" width="6.5" height="6" fill="${INK}"/>
      <rect x="19.5" y="16" width="6.5" height="6" fill="${INK}"/>
      <rect x="32.5" y="16" width="5.5" height="6" fill="${INK}"/>
      <rect x="13" y="22" width="6.5" height="5" fill="${INK}"/>
      <rect x="26" y="22" width="6.5" height="5" fill="${INK}"/>
    `,

    shield: `
      <path d="M24 6 L39 12 V23 C39 33, 32 39, 24 42 C16 39, 9 33, 9 23 V12 Z" fill="#1E5DD8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M24 11 L34 15 V23 C34 30, 29 34, 24 36.5" fill="#7CB2FF" opacity="0.45"/>
      <path d="M18 24 L22.5 28.5 L31 19" stroke="#F2B705" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    `,

    qr_scan: `
      <path d="M8 16 V9 H16 M32 9 H40 V16 M40 32 V39 H32 M16 39 H8 V32" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <rect x="14" y="14" width="8" height="8" rx="1.5" fill="#1E5DD8" stroke="${INK}" stroke-width="2"/>
      <rect x="26" y="14" width="8" height="8" rx="1.5" fill="#DF3B2E" stroke="${INK}" stroke-width="2"/>
      <rect x="14" y="26" width="8" height="8" rx="1.5" fill="#1B9A67" stroke="${INK}" stroke-width="2"/>
      <rect x="27" y="27" width="6" height="6" rx="1" fill="${INK}"/>
    `,

    shredder: `
      <rect x="8" y="17" width="32" height="14" rx="4" fill="#DF3B2E" stroke="${INK}" stroke-width="2.6"/>
      <rect x="13" y="8" width="22" height="10" rx="2" fill="#FFFDF7" stroke="${INK}" stroke-width="2.4"/>
      <line x1="17" y1="13" x2="31" y2="13" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <!-- Shredded paper strips falling out -->
      <path d="M14 31 V40 M20 31 V42 M26 31 V39 M32 31 V42" stroke="#FFFDF7" stroke-width="3" stroke-linecap="round"/>
      <path d="M14 31 V40 M20 31 V42 M26 31 V39 M32 31 V42" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    `,

    chevron_left: `
      <polygon points="31,10 14,24 31,38 31,30 23,24 31,18" fill="#FFFDF7" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    `,

    chevron_right: `
      <polygon points="17,10 34,24 17,38 17,30 25,24 17,18" fill="#FFFDF7" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    `
  };

  /**
   * Returns a crisp inline SVG string for any icon in the TYPEKART library.
   */
  function getIconSvg(name, size = 24, className = "") {
    const body = ICONS[name] || ICONS.flag_checkered;
    const cls = className ? ` class="${className}"` : "";
    return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  }

  function listIconNames() {
    return Object.keys(ICONS);
  }

  window.TypeKartIcons = {
    getIconSvg,
    listIconNames
  };
})();
