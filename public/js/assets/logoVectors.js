/**
 * public/js/assets/logoVectors.js
 * -------------------------------
 * Synthesizes pure SVG vector brand marks for TYPEKART in real time.
 * Signature visual idea: Mechanical Keycap ("T") + Checkered Grand Prix Pennant
 * paired with crisp comic-ink typography and hard editorial drop shadows.
 */

(function () {
  /**
   * Compact geometric emblem (viewBox 0 0 100 100):
   * A sculpted mechanical keycap with a racing checkered top bar and bold "T" steering stem.
   */
  function getEmblemSvg(size = 64) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="TYPEKART Emblem">
        <!-- Soft poly indie base shadow -->
        <rect x="12" y="15" width="76" height="76" rx="22" fill="#1B2A44" opacity="0.18"/>
        <!-- Outer keycap housing -->
        <rect x="10" y="10" width="76" height="76" rx="22" fill="#FF9EC1" stroke="#1B2A44" stroke-width="3.2"/>
        <!-- Faceted corner highlight -->
        <polygon points="18,12 72,12 42,42 12,34" fill="#FFD1E2" opacity="0.55"/>
        <!-- Inner keycap top face -->
        <rect x="19" y="17" width="58" height="54" rx="15" fill="#FFFFFF" stroke="#1B2A44" stroke-width="2.6"/>
        <!-- Checkered racing strip across top of keycap -->
        <clipPath id="tkKeyClip"><rect x="21" y="19" width="54" height="14" rx="8"/></clipPath>
        <g clip-path="url(#tkKeyClip)">
          <rect x="21" y="19" width="54" height="14" fill="#FFFFFF"/>
          <rect x="21" y="19" width="9" height="7" fill="#1B2A44"/>
          <rect x="39" y="19" width="9" height="7" fill="#1B2A44"/>
          <rect x="57" y="19" width="9" height="7" fill="#1B2A44"/>
          <rect x="30" y="26" width="9" height="7" fill="#1B2A44"/>
          <rect x="48" y="26" width="9" height="7" fill="#1B2A44"/>
          <rect x="66" y="26" width="9" height="7" fill="#1B2A44"/>
        </g>
        <line x1="20" y1="33" x2="76" y2="33" stroke="#1B2A44" stroke-width="2"/>
        <!-- Bold geometric T -->
        <path d="M31 42 H65 V50 H52.5 V65 H43.5 V50 H31 Z" fill="#1E5AB8"/>
        <!-- Butter yellow turbo pip -->
        <circle cx="65" cy="60" r="5" fill="#FFE24A" stroke="#1B2A44" stroke-width="2"/>
      </svg>
    `;
  }

  /**
   * Full horizontal comic Grand Prix wordmark + emblem (crisp vector text & badge).
   */
  function getFullLogoSvg(width = 360) {
    const height = Math.round(width * 0.29);
    return `
      <svg width="${width}" height="${height}" viewBox="0 0 420 122" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="TYPEKART">
        <!-- Tilted racing pennant backing strip -->
        <path d="M18 30 L398 16 L408 92 L28 106 Z" fill="#17161B"/>
        <path d="M12 24 L392 10 L402 86 L22 100 Z" fill="#FFFDF7" stroke="#17161B" stroke-width="4.5" stroke-linejoin="round"/>

        <!-- Left checkered flag accent stripe -->
        <g transform="translate(22, 26) rotate(-2)">
          <rect x="0" y="0" width="12" height="12" fill="#17161B"/>
          <rect x="12" y="12" width="12" height="12" fill="#17161B"/>
          <rect x="0" y="24" width="12" height="12" fill="#17161B"/>
          <rect x="12" y="36" width="12" height="12" fill="#17161B"/>
          <rect x="0" y="48" width="12" height="12" fill="#17161B"/>
        </g>

        <!-- Keycap icon tile -->
        <g transform="translate(52, 22) scale(0.76)">
          <rect x="10" y="10" width="76" height="76" rx="18" fill="#DF3B2E" stroke="#17161B" stroke-width="5"/>
          <rect x="19" y="18" width="58" height="52" rx="12" fill="#F2B705" stroke="#17161B" stroke-width="4"/>
          <path d="M31 32 H65 V41 H53 V61 H43 V41 H31 Z" fill="#17161B"/>
        </g>

        <!-- TYPE (Cobalt ink-block letters) + KART (Vermilion ink-block letters) -->
        <g transform="rotate(-2 230 60)">
          <!-- Hard offset shadow behind letters -->
          <text x="131" y="75" font-family="'Arial Black', 'Impact', system-ui, sans-serif" font-weight="900" font-size="47" letter-spacing="-1.5" fill="#17161B">TYPEKART</text>
          <!-- Main crisp outlined letters -->
          <text x="127" y="71" font-family="'Arial Black', 'Impact', system-ui, sans-serif" font-weight="900" font-size="47" letter-spacing="-1.5" stroke="#17161B" stroke-width="4" paint-order="stroke" fill="#1E5DD8">TYPE<tspan fill="#DF3B2E">KART</tspan></text>
        </g>

        <!-- Small Grand Prix subtitle tag -->
        <rect x="254" y="83" width="132" height="24" rx="6" fill="#F2B705" stroke="#17161B" stroke-width="3"/>
        <text x="320" y="99" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="11.5" letter-spacing="0.8" fill="#17161B">60s CHAOS GP</text>
      </svg>
    `;
  }

  /**
   * Compact header pill logo for lobby & in-match top bars.
   */
  function getCompactLogoSvg(height = 36) {
    const width = Math.round(height * 4.2);
    return `
      <svg width="${width}" height="${height}" viewBox="0 0 210 50" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="TYPEKART">
        <rect x="4" y="5" width="38" height="38" rx="12" fill="#FF9EC1" stroke="#1B2A44" stroke-width="2.4"/>
        <rect x="9" y="9" width="28" height="26" rx="8" fill="#FFE24A" stroke="#1B2A44" stroke-width="2"/>
        <path d="M15 16 H31 V20.5 H25.2 V30 H20.8 V20.5 H15 Z" fill="#1B2A44"/>
        <text x="52" y="34" font-family="'Fredoka', 'Nunito', 'Arial Rounded MT Bold', system-ui, sans-serif" font-weight="800" font-size="25" letter-spacing="0.5" fill="#1E5AB8">TYPE<tspan fill="#E5483B">KART</tspan></text>
      </svg>
    `;
  }

  window.TypeKartLogos = {
    getEmblemSvg,
    getFullLogoSvg,
    getCompactLogoSvg
  };
})();
