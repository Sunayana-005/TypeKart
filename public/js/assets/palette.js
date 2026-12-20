/**
 * public/js/assets/palette.js
 * ---------------------------
 * TYPEKART Comic Grand Prix Design System — zero cheap neon, zero dark-mode AI slop.
 * Inspired by vintage European Grand Prix posters, warm Risograph comic ink, and
 * sunlit arcade kart tracks. Every surface, outline, and paint finish comes from here.
 */

(function () {
  const UI_TOKENS = {
    // Warm sunlit paper & comic ink neutral ramp
    paperBg: "#F4EFE2",       // Warm cream canvas backdrop
    paperCard: "#FFFDF7",     // Crisp ivory comic panel
    paperTint: "#EAE2CF",     // Recessed secondary tray / track slot
    ink: "#17161B",           // Deep India-ink outlines & primary text
    inkSoft: "#44414D",       // Secondary body copy
    inkMuted: "#747080",      // Quiet metadata & labels

    // Signature Grand Prix comic accents (high contrast, ink-friendly)
    vermilion: "#DF3B2E",     // Primary racing red
    vermilionDark: "#A62218",
    cobalt: "#1E5DD8",        // Classic kart blue / Blue Shell
    cobaltDark: "#123C91",
    marigold: "#F2B705",      // Trophy gold / Mystery Box
    marigoldDark: "#B88400",
    emerald: "#1B9A67",       // Paddock green / Play action
    emeraldDark: "#116B46",
    plum: "#7532B8",          // Reserved strictly for Cursed Mimic Traps
    plumDark: "#4B1B7D",

    // Sunlit racetrack surface colors
    skyTop: "#4B97E8",
    skyHorizon: "#C9E8FF",
    hillFar: "#7BB68D",
    hillNear: "#539B6D",
    turfLight: "#49AE6A",
    turfDark: "#3C995B",
    asphaltLight: "#444956",
    asphaltDark: "#3A3F4B",
    curbRed: "#DF3B2E",
    curbCream: "#FFF9EB",
    laneLine: "#F8F3E6"
  };

  // 6 Curated Cel-Shaded Kart Paint Finishes (each with base, shadow, glossy highlight, stripe)
  const KART_PAINTS = [
    {
      id: "vermilion",
      name: "Scuderia Red",
      primary: "#DF3B2E",
      shade: "#9E1F16",
      highlight: "#FF8B7D",
      stripe: "#FFFDF7",
      accent: "#F2B705"
    },
    {
      id: "cobalt",
      name: "Riviera Blue",
      primary: "#1E5DD8",
      shade: "#123A8C",
      highlight: "#7CB2FF",
      stripe: "#FFFDF7",
      accent: "#F2B705"
    },
    {
      id: "marigold",
      name: "Marigold GP",
      primary: "#F0AE0F",
      shade: "#B37A00",
      highlight: "#FFE587",
      stripe: "#17161B",
      accent: "#DF3B2E"
    },
    {
      id: "emerald",
      name: "Paddock Green",
      primary: "#1B9A67",
      shade: "#0F6643",
      highlight: "#74E0B1",
      stripe: "#FFFDF7",
      accent: "#F2B705"
    },
    {
      id: "tangerine",
      name: "Tangerine Rally",
      primary: "#E96820",
      shade: "#A53F0A",
      highlight: "#FFB382",
      stripe: "#FFFDF7",
      accent: "#1E5DD8"
    },
    {
      id: "plum",
      name: "Velvet Plum",
      primary: "#7D3AC1",
      shade: "#4F1D82",
      highlight: "#C99CF5",
      stripe: "#F2B705",
      accent: "#FFFDF7"
    }
  ];

  // Rich sunset-comic Rainbow Road stripe sequence for Final-15s Overdrive (zero harsh neon)
  const OVERDRIVE_ROAD_BANDS = [
    "#DF3B2E",
    "#E96820",
    "#F2B705",
    "#1B9A67",
    "#1E5DD8",
    "#7D3AC1"
  ];

  const CHASSIS_LIST = [
    { id: "street", name: "Oobi Kart" },
    { id: "wedge", name: "Scuderia F1" },
    { id: "buggy", name: "Ooli Kart" },
    { id: "hover", name: "Cyber Formula" },
    { id: "cart", name: "Oodi Kart" },
    { id: "oopi", name: "Oopi Kart" },
    { id: "oozi", name: "Oozi Kart" }
  ];

  function getPaintById(paintId) {
    return KART_PAINTS.find((p) => p.id === paintId) || KART_PAINTS[0];
  }

  window.TypeKartPalette = {
    UI_TOKENS,
    KART_PAINTS,
    CHASSIS_LIST,
    OVERDRIVE_ROAD_BANDS,
    getPaintById
  };
})();
