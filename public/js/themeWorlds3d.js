/**
 * public/js/themeWorlds3d.js
 * --------------------------
 * Modular 3D Theme Worlds for TYPEKART using our 36 custom Blender 5.3 PBR .glb assets
 * across 6 distinct worlds with rich procedural backgrounds, horizons, skies, lighting,
 * water/aurora/planet/moon centerpieces, and live ambient particle systems:
 *   - riviera : Riviera Sunburst GP (Mediterranean Sea Water + Limestone Cliffs + Grandstands)
 *   - orbital : Orbital Starway (Cosmic Nebula + Ringed Gas Giant + Starfighters + Warp Streaks)
 *   - frost   : Winter Frost Circuit (Christmas Night + Aurora Borealis + Snow Peaks + Santa Sleigh)
 *   - haunted : Haunted Pumpkin Turnpike (Glowing Harvest Moon + Eerie Mist + Green Fireflies)
 *   - corsair : Corsair Lagoon Causeway (Dual-Side Ocean Water + Wooden Pier + Bobbing Galleons)
 *   - castle  : Royal Castle Courtyard (Golden-Hour Kingdom Sunset + Distant Turrets + Embers)
 */

import * as THREE from "three";

export const EXTRA_THEMES = ["riviera", "orbital", "frost", "haunted", "corsair", "castle"];

export const EXTRA_THEME_MODELS = {
  riviera: {
    riv_grandstand: "/models/riviera/grandstand.glb",
    riv_villa: "/models/riviera/villa-tower.glb",
    riv_arch: "/models/riviera/gp-arch.glb",
    riv_tree: "/models/riviera/cypress-tree.glb",
    riv_tires: "/models/riviera/tire-barrier.glb",
    riv_flag: "/models/riviera/flag-pole.glb"
  },
  orbital: {
    orb_station: "/models/orbital/station-tower.glb",
    orb_radar: "/models/orbital/radar-dish.glb",
    orb_gate: "/models/orbital/plasma-gate.glb",
    orb_beacon: "/models/orbital/beacon-pylon.glb",
    orb_asteroid: "/models/orbital/crystal-asteroid.glb",
    orb_fighter: "/models/orbital/starfighter.glb"
  },
  frost: {
    frs_chalet: "/models/alpine/chalet.glb",
    frs_pine: "/models/alpine/snow-pine.glb",
    frs_arch: "/models/alpine/lodge-arch.glb",
    frs_lamp: "/models/alpine/frost-lamp.glb",
    frs_ice: "/models/alpine/ice-spire.glb",
    frs_snowman: "/models/alpine/snowman.glb"
  },
  haunted: {
    hnt_crypt: "/models/haunted/crypt.glb",
    hnt_arch: "/models/haunted/gothic-arch.glb",
    hnt_tree: "/models/haunted/gnarled-tree.glb",
    hnt_pumpkin: "/models/haunted/pumpkin-cluster.glb",
    hnt_lantern: "/models/haunted/iron-lantern.glb",
    hnt_grave: "/models/haunted/gravestone.glb"
  },
  corsair: {
    cor_galleon: "/models/corsair/pirate-galleon.glb",
    cor_cannon: "/models/corsair/cannon-tower.glb",
    cor_arch: "/models/corsair/boardwalk-arch.glb",
    cor_palm: "/models/corsair/palm-tree.glb",
    cor_lamp: "/models/corsair/harbor-lantern.glb",
    cor_chest: "/models/corsair/treasure-crates.glb"
  },
  castle: {
    cas_tower: "/models/castle/castle-tower.glb",
    cas_windmill: "/models/castle/windmill.glb",
    cas_arch: "/models/castle/gatehouse-arch.glb",
    cas_cottage: "/models/castle/fantasy-cottage.glb",
    cas_banner: "/models/castle/banner-pole.glb",
    cas_brazier: "/models/castle/fire-brazier.glb"
  }
};

export function getGarageThemeStyle(themeName) {
  const styles = {
    riviera: { plinth: 0xdcccb3, metal: 0.15, rough: 0.72, rim: 0xdf3b2e, c1: 0xfff0c2, c2: 0x5cb8ff, key: 1.9 },
    orbital: { plinth: 0x101830, metal: 0.8, rough: 0.25, rim: 0x00f0ff, c1: 0x00e5ff, c2: 0xa855f7, key: 1.35 },
    frost:   { plinth: 0xcbe3f7, metal: 0.22, rough: 0.45, rim: 0x38bdf8, c1: 0x9be7ff, c2: 0x4ade80, key: 1.7 },
    haunted: { plinth: 0x221d33, metal: 0.35, rough: 0.75, rim: 0x30f59e, c1: 0x30f59e, c2: 0xff8c1a, key: 1.1 },
    corsair: { plinth: 0x784c28, metal: 0.12, rough: 0.8, rim: 0xf2b705, c1: 0xffe0a3, c2: 0x2ec4b6, key: 1.85 },
    castle:  { plinth: 0x8b867d, metal: 0.2, rough: 0.82, rim: 0xf2b705, c1: 0xffcb80, c2: 0xdf3b2e, key: 1.75 }
  };
  return styles[themeName] || null;
}

// ==================== ENHANCED PROCEDURAL SKY, ROAD & GROUND TEXTURES ====================

function makeSkyTexture(stops, opts = {}) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  let s = opts.seed || 77123;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  if (opts.nebula) {
    for (let i = 0; i < 6; i++) {
      const nx = rand() * c.width;
      const ny = 60 + rand() * 240;
      const nr = 120 + rand() * 190;
      const ng = ctx.createRadialGradient(nx, ny, 8, nx, ny, nr);
      ng.addColorStop(0, i % 2 === 0 ? "rgba(168, 85, 247, 0.34)" : "rgba(0, 229, 255, 0.28)");
      ng.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (opts.stars) {
    for (let i = 0; i < opts.stars; i++) {
      const x = rand() * c.width;
      const y = rand() * c.height * 0.78;
      const r = rand() > 0.88 ? 2.2 : 1.05;
      ctx.fillStyle = rand() > 0.72 ? "rgba(165, 243, 252, 0.9)" : "rgba(255, 255, 255, 0.85)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (opts.clouds) {
    const cloudCol = opts.cloudColor || "rgba(255, 252, 245, 0.72)";
    const cloudEdge = opts.cloudEdge || "rgba(255, 252, 245, 0)";
    for (let i = 0; i < opts.clouds; i++) {
      const cx = rand() * c.width;
      const cy = 95 + rand() * 230;
      const rw = 55 + rand() * 120;
      const rh = 14 + rand() * 30;
      const cg = ctx.createRadialGradient(cx, cy - rh * 0.2, 4, cx, cy, rw);
      cg.addColorStop(0, cloudCol);
      cg.addColorStop(1, cloudEdge);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePatternGroundTexture(baseHex, stripeHex, speckHex, repeatX = 32, repeatY = 32) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 256, 128);

  let s = 8841;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.fillStyle = speckHex;
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 5, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makeWoodPlankRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#6c4324";
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 32;
  for (let row = 0; row < 16; row++) {
    const y = row * plankH;
    ctx.fillStyle = row % 2 === 0 ? "#7a4d2a" : "#683f20";
    ctx.fillRect(0, y + 2, 512, plankH - 4);
    ctx.fillStyle = "#3a1f0e";
    ctx.fillRect(0, y, 512, 3);
    // Plank nail heads & subtle grain
    ctx.fillStyle = "rgba(42, 22, 10, 0.45)";
    for (let x = 22; x < 500; x += 120) {
      ctx.fillRect(x, y + 12, 6, 6);
    }
  }
  // Golden edge trim beams
  ctx.fillStyle = "#4c2c15";
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCobbleRoadTexture(baseHex = "#625e58", mortarHex = "#393632", accentHex = "#78736a") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 10;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      ctx.fillStyle = (r * 7 + col * 3) % 3 === 0 ? accentHex : baseHex;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeIcyRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  // Deep slate-blue packed winter tarmac so shadows and festive lights pop cleanly
  ctx.fillStyle = "#2b3b52";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle gritty tire-track contrast bands
  ctx.fillStyle = "rgba(18, 26, 38, 0.35)";
  ctx.fillRect(108, 0, 96, 512);
  ctx.fillRect(308, 0, 96, 512);

  // Soft snowbank edges (cooler blue-tinted so never blown-out pure white)
  const gL = ctx.createLinearGradient(0, 0, 74, 0);
  gL.addColorStop(0, "rgba(168, 204, 236, 0.65)");
  gL.addColorStop(1, "rgba(168, 204, 236, 0)");
  ctx.fillStyle = gL;
  ctx.fillRect(0, 0, 74, 512);

  const gR = ctx.createLinearGradient(438, 0, 512, 0);
  gR.addColorStop(0, "rgba(168, 204, 236, 0)");
  gR.addColorStop(1, "rgba(168, 204, 236, 0.65)");
  ctx.fillStyle = gR;
  ctx.fillRect(438, 0, 74, 512);

  // Subtle crisp lane dashes & delicate frost flecks
  ctx.fillStyle = "rgba(218, 236, 252, 0.42)";
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(252, y, 8, 56);
  }
  ctx.fillStyle = "rgba(160, 210, 245, 0.14)";
  for (let i = 0; i < 28; i++) {
    ctx.fillRect(80 + ((i * 53) % 350), (i * 41) % 512, 3, 52);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeOrbitalRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  // Deep gunmetal-indigo deck so directional shadows from cars & plasma gates read crisply
  ctx.fillStyle = "#1c243b";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle metallic deck plate panels & longitudinal wear tracks
  ctx.fillStyle = "rgba(10, 14, 26, 0.38)";
  ctx.fillRect(72, 0, 76, 512);
  ctx.fillRect(218, 0, 76, 512);
  ctx.fillRect(364, 0, 76, 512);

  ctx.strokeStyle = "rgba(0, 210, 240, 0.22)";
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(0, 215, 245, 0.72)";
  ctx.fillRect(10, 0, 8, 512);
  ctx.fillRect(494, 0, 8, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeAuroraTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");

  // Soft vertical aurora fade
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "rgba(56, 189, 248, 0)");
  g.addColorStop(0.28, "rgba(139, 92, 246, 0.28)");
  g.addColorStop(0.58, "rgba(45, 212, 191, 0.42)");
  g.addColorStop(0.8, "rgba(74, 222, 128, 0.28)");
  g.addColorStop(1.0, "rgba(74, 222, 128, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Delicate vertical curtain rays
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * 512;
    const w = 4 + (i % 3) * 4;
    const rg = ctx.createLinearGradient(x, 0, x, 256);
    rg.addColorStop(0, "rgba(186, 255, 232, 0)");
    rg.addColorStop(0.55, i % 2 === 0 ? "rgba(167, 243, 208, 0.22)" : "rgba(196, 181, 253, 0.14)");
    rg.addColorStop(1, "rgba(186, 255, 232, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(x, 0, w, 256);
  }

  // Feather BOTH left and right edges to zero opacity so there are no harsh rectangular cutoffs!
  ctx.globalCompositeOperation = "destination-in";
  const maskH = ctx.createLinearGradient(0, 0, 512, 0);
  maskH.addColorStop(0.0, "rgba(255, 255, 255, 0)");
  maskH.addColorStop(0.18, "rgba(255, 255, 255, 0.85)");
  maskH.addColorStop(0.5, "rgba(255, 255, 255, 1)");
  maskH.addColorStop(0.82, "rgba(255, 255, 255, 0.85)");
  maskH.addColorStop(1.0, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = maskH;
  ctx.fillRect(0, 0, 512, 256);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeCandyCaneTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2f6fb";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 20;
  for (let i = -128; i < 256; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.2);
  return tex;
}

function makeWinterMoonTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const halo = ctx.createRadialGradient(128, 128, 48, 128, 128, 126);
  halo.addColorStop(0.0, "rgba(244, 249, 255, 0.98)");
  halo.addColorStop(0.45, "rgba(204, 228, 255, 0.42)");
  halo.addColorStop(1.0, "rgba(120, 175, 255, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "#f2f7ff";
  ctx.beginPath();
  ctx.arc(128, 128, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(155, 180, 212, 0.28)";
  [[112, 114, 10], [142, 138, 13], [128, 152, 7]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHarvestMoonTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const halo = ctx.createRadialGradient(256, 256, 130, 256, 256, 252);
  halo.addColorStop(0.0, "rgba(255, 232, 165, 1.0)");
  halo.addColorStop(0.68, "rgba(255, 190, 92, 0.85)");
  halo.addColorStop(0.82, "rgba(168, 85, 247, 0.28)");
  halo.addColorStop(1.0, "rgba(168, 85, 247, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = "#fff1c2";
  ctx.beginPath();
  ctx.arc(256, 256, 168, 0, Math.PI * 2);
  ctx.fill();

  // Subtle stylized craters
  ctx.fillStyle = "rgba(196, 152, 92, 0.26)";
  [[205, 215, 36], [305, 275, 48], [260, 175, 24], [190, 310, 26]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== MAIN EXTRA THEME WORLDS BUILDER ====================

export function createExtraThemeWorlds(ctx) {
  const {
    scene,
    segments,
    roadW,
    SEG_LEN,
    loadModel,
    worldWater,
    ground,
    groundMat,
    hemi,
    keyLight,
    cyanBounce,
    magBounce,
    renderer,
    bloomPass,
    rjsTarmacTex
  } = ctx;

  // 1. Rich Per-Theme Sky, Ground & Road Textures
  const skies = {
    riviera: makeSkyTexture(
      [[0, "#2484e5"], [0.46, "#65bcf7"], [0.82, "#c8ecff"], [1.0, "#ffefc8"]],
      { clouds: 22, seed: 101 }
    ),
    orbital: makeSkyTexture(
      [[0, "#02030e"], [0.42, "#070b24"], [0.76, "#171140"], [1.0, "#2d145c"]],
      { stars: 360, nebula: true, seed: 202 }
    ),
    frost: makeSkyTexture(
      [[0, "#020614"], [0.38, "#061129"], [0.74, "#0d2244"], [1.0, "#19355c"]],
      { stars: 340, clouds: 8, cloudColor: "rgba(110, 148, 198, 0.14)", seed: 303 }
    ),
    haunted: makeSkyTexture(
      [[0, "#090414"], [0.45, "#1b0d30"], [0.78, "#2e1a4a"], [1.0, "#1d4a3c"]],
      { stars: 180, clouds: 14, cloudColor: "rgba(92, 62, 138, 0.34)", seed: 404 }
    ),
    corsair: makeSkyTexture(
      [[0, "#1c92d2"], [0.48, "#58c4e8"], [0.84, "#ffe2b0"], [1.0, "#ffbc75"]],
      { clouds: 18, cloudColor: "rgba(255, 248, 232, 0.78)", seed: 505 }
    ),
    castle: makeSkyTexture(
      [[0, "#3d5fa8"], [0.42, "#878dc9"], [0.75, "#eba078"], [1.0, "#ffd88a"]],
      { clouds: 20, cloudColor: "rgba(255, 235, 200, 0.68)", seed: 606 }
    )
  };

  const grounds = {
    riviera: makePatternGroundTexture("#499e57", "rgba(54, 132, 68, 0.45)", "rgba(235, 215, 165, 0.22)", 34, 34),
    orbital: makePatternGroundTexture("#050817", "rgba(0, 229, 255, 0.14)", "rgba(168, 85, 247, 0.25)", 46, 46),
    frost:   makePatternGroundTexture("#7d9ec2", "rgba(92, 124, 160, 0.58)", "rgba(202, 224, 246, 0.36)", 36, 36),
    haunted: makePatternGroundTexture("#221e30", "rgba(38, 52, 46, 0.42)", "rgba(52, 211, 153, 0.12)", 32, 32),
    corsair: makePatternGroundTexture("#178fa3", "rgba(32, 178, 195, 0.35)", "rgba(255, 255, 255, 0.18)", 32, 32),
    castle:  makePatternGroundTexture("#4e7c38", "rgba(64, 104, 42, 0.45)", "rgba(196, 174, 118, 0.22)", 34, 34)
  };

  const roadTextures = {
    riviera: rjsTarmacTex,
    orbital: makeOrbitalRoadTexture(),
    frost:   makeIcyRoadTexture(),
    haunted: makeCobbleRoadTexture("#3f3c4c", "#1d1a28", "#504a61"),
    corsair: makeWoodPlankRoadTexture(),
    castle:  makeCobbleRoadTexture("#8c8273", "#524a40", "#a69b88")
  };

  const fogConfigs = {
    riviera: { base: new THREE.Color(0xbce3fa), over: new THREE.Color(0xf7c38a), density: 0.0052 },
    orbital: { base: new THREE.Color(0x090822), over: new THREE.Color(0x360a47), density: 0.0072 },
    frost:   { base: new THREE.Color(0x0c1b33), over: new THREE.Color(0x28194a), density: 0.0056 },
    haunted: { base: new THREE.Color(0x1f1936), over: new THREE.Color(0x164a3b), density: 0.0105 },
    corsair: { base: new THREE.Color(0x88d4e8), over: new THREE.Color(0xf7b97c), density: 0.0054 },
    castle:  { base: new THREE.Color(0xdcb48c), over: new THREE.Color(0xe88a58), density: 0.0058 }
  };

  // 2. Enhanced Iconic Horizon Centerpieces per World!
  const horizonGroups = {};
  const auroraMats = [];

  function createHorizonRidge(colors, count, peakMode = "round", yOffset = -2) {
    const g = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: colors[i % colors.length] });
      let m;
      if (peakMode === "jagged") {
        const rad = 22 + (i % 4) * 9;
        const h = 28 + (i % 3) * 14;
        m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5), mat);
        m.position.set(-165 + i * 28, h * 0.42 + yOffset, -135 - (i % 2) * 18);
      } else {
        const rad = 32 + (i % 3) * 14;
        const h = 16 + (i % 4) * 6;
        m = new THREE.Mesh(new THREE.SphereGeometry(rad, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
        m.scale.set(1.45, h / rad, 0.58);
        m.position.set(-155 + i * 28, yOffset, -138 - (i % 2) * 16);
      }
      g.add(m);
    }
    return g;
  }

  // Riviera: Warm coastal Mediterranean cliffs + glowing bright sun
  const rivHorizon = createHorizonRidge([0x8fb08e, 0xc9b492, 0x739c79], 12, "round");
  const rivSun = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff5c0, fog: false })
  );
  rivSun.position.set(-34, 34, -142);
  rivHorizon.add(rivSun);
  horizonGroups.riviera = rivHorizon;

  // Orbital: Massive glowing ringed gas giant planet + companion moon!
  const orbHorizon = new THREE.Group();
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(24, 28, 20),
    new THREE.MeshStandardMaterial({
      color: 0x5c3dc9,
      emissive: 0x2b126b,
      emissiveIntensity: 0.75,
      roughness: 0.55,
      fog: false
    })
  );
  planet.position.set(16, 30, -145);
  const planetRing = new THREE.Mesh(
    new THREE.RingGeometry(29, 44, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.58,
      fog: false
    })
  );
  planetRing.position.copy(planet.position);
  planetRing.rotation.set(1.22, 0.25, -0.35);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xffc864, fog: false })
  );
  moon.position.set(-34, 38, -140);
  orbHorizon.add(planet, planetRing, moon);
  horizonGroups.orbital = orbHorizon;

  // Frost: Deep twilight glacier mountains + softly feathered low-opacity Aurora + Moon + Flying Santa Sleigh!
  const frostHorizon = createHorizonRidge([0x1d3252, 0x29446b, 0x3b5c8a], 13, "jagged");
  const auroraTex = makeAuroraTexture();
  const auroraMeshes = [];
  for (let a = 0; a < 2; a++) {
    const aMat = new THREE.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      opacity: a === 0 ? 0.28 : 0.19,
      side: THREE.DoubleSide,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    auroraMats.push(aMat);
    const cGeo = new THREE.PlaneGeometry(195, 26, 28, 3);
    const cPos = cGeo.attributes.position;
    for (let vi = 0; vi < cPos.count; vi++) {
      const vx = cPos.getX(vi);
      cPos.setZ(vi, Math.sin(vx * 0.045 + a * 1.4) * 10);
      cPos.setY(vi, cPos.getY(vi) + Math.cos(vx * 0.03 + a) * 2.5);
    }
    cGeo.computeVertexNormals();
    const curtain = new THREE.Mesh(cGeo, aMat);
    curtain.position.set(a === 0 ? -10 : 18, 34 + a * 9, -138 - a * 14);
    curtain.rotation.y = a === 0 ? 0.12 : -0.14;
    frostHorizon.add(curtain);
    auroraMeshes.push({ mesh: curtain, baseY: curtain.position.y, phase: a * 1.7 });
  }

  // Crisp glowing winter full moon in upper left sky
  const winterMoon = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshBasicMaterial({ map: makeWinterMoonTexture(), transparent: true, fog: false, depthWrite: false })
  );
  winterMoon.position.set(-54, 44, -148);
  frostHorizon.add(winterMoon);

  // Handcrafted 3D Santa in His Sleigh Pulled by 4 Flying Reindeer (with glowing Rudolph nose!)
  const santaSleighGroup = new THREE.Group();
  const sRed = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.42, emissive: 0x3b0808, emissiveIntensity: 0.4 });
  const sGold = new THREE.MeshStandardMaterial({ color: 0xf6c445, roughness: 0.3, metalness: 0.72, emissive: 0x5c3e08, emissiveIntensity: 0.45 });
  const sBrown = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.8 });
  const sDarkBrown = new THREE.MeshStandardMaterial({ color: 0x4f2c14, roughness: 0.85 });
  const sWhite = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.75, emissive: 0xcfe4ff, emissiveIntensity: 0.25 });
  const sSkin = new THREE.MeshStandardMaterial({ color: 0xfcd5b5, roughness: 0.7 });
  const sBag = new THREE.MeshStandardMaterial({ color: 0x8d5a2b, roughness: 0.88 });
  const sNose = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const sHarness = new THREE.MeshBasicMaterial({ color: 0xffdf7a, transparent: true, opacity: 0.78 });

  // Sleigh body + runners (faces +X so it flies left-to-right across the sky)
  const sleighGroup = new THREE.Group();
  const sleighHull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.0, 3.0), sRed);
  sleighHull.position.y = 1.4;
  const sleighBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 3.1), sRed);
  sleighBack.position.set(-2.5, 2.2, 0);
  const sleighBackTrim = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.38, 3.28), sGold);
  sleighBackTrim.position.set(-2.5, 3.85, 0);
  const sleighTrimL = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.32, 0.24), sGold);
  sleighTrimL.position.set(0, 2.42, 1.54);
  const sleighTrimR = sleighTrimL.clone();
  sleighTrimR.position.z = -1.54;
  sleighGroup.add(sleighHull, sleighBack, sleighBackTrim, sleighTrimL, sleighTrimR);

  // Golden curled runners
  [-1.35, 1.35].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 0.26), sGold);
    rail.position.set(0.2, 0.12, rz);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.13, 6, 12, Math.PI * 1.1), sGold);
    curl.position.set(3.85, 0.72, rz);
    curl.rotation.z = -Math.PI * 0.45;
    const strutA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.2), sGold);
    strutA.position.set(-1.6, 0.5, rz);
    const strutB = strutA.clone();
    strutB.position.x = 1.6;
    sleighGroup.add(rail, curl, strutA, strutB);
  });

  // Gift sack + wrapped presents in the back
  const giftBag = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), sBag);
  giftBag.position.set(-1.25, 3.0, -0.35);
  const miniGift1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x0b4a22, emissiveIntensity: 0.35 }));
  miniGift1.position.set(-1.1, 2.85, 0.9);
  const miniGift2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x102e70, emissiveIntensity: 0.35 }));
  miniGift2.position.set(-0.2, 2.65, 0.55);
  sleighGroup.add(giftBag, miniGift1, miniGift2);

  // Santa seated inside!
  const santaTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.98, 1.85, 8), sRed);
  santaTorso.position.set(1.0, 2.95, 0);
  const santaBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.28, 8), new THREE.MeshBasicMaterial({ color: 0x18181b }));
  santaBelt.position.set(1.0, 2.65, 0);
  const santaBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.42), sGold);
  santaBuckle.position.set(1.8, 2.65, 0);
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), sSkin);
  santaHead.position.set(1.05, 4.25, 0);
  const santaBeard = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.92, 8), sWhite);
  santaBeard.position.set(1.42, 3.85, 0);
  santaBeard.rotation.x = Math.PI;
  santaBeard.rotation.z = -0.35;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 10), sWhite);
  hatBrim.position.set(1.05, 4.72, 0);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.25, 8), sRed);
  hatCone.position.set(0.82, 5.32, 0);
  hatCone.rotation.z = 0.32;
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), sWhite);
  hatPom.position.set(0.45, 5.82, 0);
  const waveArm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.15, 6), sRed);
  waveArm.position.set(1.25, 4.05, 0.95);
  waveArm.rotation.x = 0.5;
  waveArm.rotation.z = -0.35;
  sleighGroup.add(santaTorso, santaBelt, santaBuckle, santaHead, santaBeard, hatBrim, hatCone, hatPom, waveArm);
  santaSleighGroup.add(sleighGroup);

  // 4 Flying Reindeer (2 pairs, front-right = Rudolph with glowing red nose!)
  const reindeerRig = [];
  function createReindeer(x, y, z, isRudolph) {
    const rg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.96), sBrown);
    body.position.y = 1.65;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.7), sBrown);
    neck.position.set(1.18, 2.4, 0);
    neck.rotation.z = -0.35;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 0.62), sBrown);
    head.position.set(1.75, 2.95, 0);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), sWhite);
    tail.position.set(-1.38, 1.85, 0);

    // Antlers
    [-0.22, 0.22].forEach((az) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.95, 5), sDarkBrown);
      ant.position.set(1.55, 3.6, az);
      ant.rotation.x = az > 0 ? 0.35 : -0.35;
      ant.rotation.z = 0.28;
      rg.add(ant);
    });

    if (isRudolph) {
      const rudolphNose = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), sNose);
      rudolphNose.position.set(2.38, 2.98, 0);
      rg.add(rudolphNose);
    }

    // Slender galloping legs
    const legOffsets = [[0.9, 0.35], [0.9, -0.35], [-0.95, 0.35], [-0.95, -0.35]];
    const legs = [];
    legOffsets.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), sDarkBrown);
      leg.position.set(lx, 0.72, lz);
      rg.add(leg);
      legs.push(leg);
    });

    rg.add(body, neck, head, tail);
    rg.position.set(x, y, z);
    santaSleighGroup.add(rg);
    reindeerRig.push({ group: rg, legs, baseY: y, phase: x * 0.4 + z });
  }

  createReindeer(8.5, 0.35, -1.2, false);
  createReindeer(8.5, 0.35, 1.2, false);
  createReindeer(14.0, 0.65, -1.2, false);
  createReindeer(14.0, 0.65, 1.2, true); // Rudolph leading!

  // Glowing golden harness reins connecting sleigh to reindeer
  [-1.2, 1.2].forEach((hz) => {
    const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 12.2, 5), sHarness);
    rein.rotation.z = Math.PI / 2;
    rein.position.set(8.2, 2.25, hz);
    santaSleighGroup.add(rein);
  });

  // Shimmering stardust sparkle trail behind the sleigh!
  const trailCount = 26;
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(trailCount * 3);
  for (let i = 0; i < trailCount; i++) {
    trailPos[i * 3] = -4.2 - i * 1.15;
    trailPos[i * 3 + 1] = 0.6 + Math.sin(i * 0.9) * 0.85;
    trailPos[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
  }
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trailMat = new THREE.PointsMaterial({ color: 0xffe994, size: 1.55, transparent: true, opacity: 0.72, fog: false, depthWrite: false });
  const sleighTrail = new THREE.Points(trailGeo, trailMat);
  santaSleighGroup.add(sleighTrail);

  santaSleighGroup.scale.setScalar(1.28);
  santaSleighGroup.position.set(-22, 32, -108);
  frostHorizon.add(santaSleighGroup);

  horizonGroups.frost = frostHorizon;

  // Haunted: Giant luminous full harvest moon + eerie silhouette ridge
  const hauntedHorizon = createHorizonRidge([0x1f1930, 0x2b2042], 11, "jagged", -4);
  const harvestMoon = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    new THREE.MeshBasicMaterial({ map: makeHarvestMoonTexture(), transparent: true, fog: false })
  );
  harvestMoon.position.set(0, 27, -142);
  hauntedHorizon.add(harvestMoon);
  horizonGroups.haunted = hauntedHorizon;

  // Corsair: Distant sunlit tropical volcanic islands & warm golden sun
  const corsairHorizon = createHorizonRidge([0x2d8a68, 0x45a375, 0xc7a76c], 10, "jagged", -3);
  const tropSun = new THREE.Mesh(
    new THREE.CircleGeometry(16, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe494, fog: false })
  );
  tropSun.position.set(22, 30, -144);
  corsairHorizon.add(tropSun);
  horizonGroups.corsair = corsairHorizon;

  // Castle: Warm golden-hour sunset sun + misty royal mountain ridge
  const castleHorizon = createHorizonRidge([0x7d6575, 0x997970, 0x675b78], 12, "round");
  const castleSun = new THREE.Mesh(
    new THREE.CircleGeometry(18, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false })
  );
  castleSun.position.set(0, 24, -144);
  castleHorizon.add(castleSun);
  horizonGroups.castle = castleHorizon;

  for (const g of Object.values(horizonGroups)) {
    g.visible = false;
    scene.add(g);
  }

  // 3. Dedicated Ambient Particle System for Extra Themes (Snow / Fireflies / Warp Streaks / Embers / Sea Spray)
  const PARTICLE_COUNT = 220;
  const pGeo = new THREE.BufferGeometry();
  const pArr = new Float32Array(PARTICLE_COUNT * 3);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pArr[i * 3] = (Math.random() - 0.5) * 48;
    pArr[i * 3 + 1] = 0.6 + Math.random() * 19;
    pArr[i * 3 + 2] = 12 - Math.random() * 125;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.8 });
  const themeParticles = new THREE.Points(pGeo, pMat);
  themeParticles.visible = false;
  scene.add(themeParticles);

  // 4. Orbital Patrolling Starfighter Squadron (animated flyers using our Blender starfighter.glb!)
  const orbitalFlyers = [];
  const orbitalFlyerGroup = new THREE.Group();
  orbitalFlyerGroup.visible = false;
  scene.add(orbitalFlyerGroup);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Group();
    const dir = i % 2 === 0 ? 1 : -1;
    f.position.set((i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 6), 8.5 + (i % 3) * 4.5, -14 - i * 22);
    f.rotation.y = dir > 0 ? Math.PI : 0;
    orbitalFlyerGroup.add(f);
    orbitalFlyers.push({ group: f, dir, speed: 26 + (i % 3) * 12, baseY: f.position.y, phase: i * 1.3 });
  }

  // 5. Per-Segment Theme Groups, Curbs & Lazy-Populated Blender GLB Prop Slots
  const themeSegmentGroups = {};
  const themeSlots = {};
  const bobbingGalleons = [];
  const loadedThemes = new Set();
  const loadingPromises = new Map();

  for (const t of EXTRA_THEMES) {
    themeSegmentGroups[t] = [];
    themeSlots[t] = [];
  }

  const curbMaterials = {
    rivA: new THREE.MeshLambertMaterial({ color: 0xdf3b2e }),
    rivB: new THREE.MeshLambertMaterial({ color: 0xfff8eb }),
    orbA: new THREE.MeshStandardMaterial({ color: 0x0099c4, emissive: 0x006e99, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.6 }),
    orbB: new THREE.MeshStandardMaterial({ color: 0x6d35b8, emissive: 0x4b1d8c, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.6 }),
    frsA: new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.58, metalness: 0.08 }),
    frsB: new THREE.MeshStandardMaterial({ color: 0xc8d9ea, roughness: 0.72, metalness: 0.05 }),
    hntA: new THREE.MeshBasicMaterial({ color: 0x28f59b }),
    hntB: new THREE.MeshBasicMaterial({ color: 0xff8c1a }),
    corWood: new THREE.MeshLambertMaterial({ color: 0x523118 }),
    casA: new THREE.MeshLambertMaterial({ color: 0xc92434 }),
    casB: new THREE.MeshLambertMaterial({ color: 0xf2b705 })
  };

  function addCurbPair(parent, isAlt, matA, matB, height = 0.22, width = 0.65) {
    const m = isAlt ? matA : matB;
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(width, height, SEG_LEN + 0.05), m);
      curb.position.set(side * (roadW / 2 + width * 0.5), height * 0.5, 0);
      parent.add(curb);
    });
  }

  segments.forEach((seg, i) => {
    const isAlt = i % 2 === 0;

    for (const t of EXTRA_THEMES) {
      const g = new THREE.Group();
      g.visible = false;
      seg.add(g);
      themeSegmentGroups[t].push(g);
    }

    // --- RIVIERA SUNBURST GP SLOTS ---
    const gRiv = themeSegmentGroups.riviera[i];
    addCurbPair(gRiv, isAlt, curbMaterials.rivA, curbMaterials.rivB, 0.16, 0.72);
    if (i % 8 === 3) themeSlots.riviera.push({ parent: gRiv, key: "riv_arch", pos: [0, 0, 0], rotY: 0, scale: 1.0 });
    if (i % 6 === 1) themeSlots.riviera.push({ parent: gRiv, key: "riv_grandstand", pos: [-(roadW / 2 + 8.5), 0, 0], rotY: Math.PI * 0.5, scale: 1.25 });
    if (i % 7 === 4) themeSlots.riviera.push({ parent: gRiv, key: "riv_villa", pos: [-(roadW / 2 + 16), 0, 0], rotY: 0.4, scale: 1.25 });
    if (i % 2 === 0) themeSlots.riviera.push({ parent: gRiv, key: "riv_tree", pos: [-(roadW / 2 + 12 + (i % 3) * 4), 0, 0], rotY: i * 1.1, scale: 1.15 });
    if (i % 3 === 0) themeSlots.riviera.push({ parent: gRiv, key: "riv_tires", pos: [roadW / 2 + 1.8, 0, 0], rotY: Math.PI * 0.5, scale: 1.05 });
    if (i % 4 === 2) themeSlots.riviera.push({ parent: gRiv, key: "riv_flag", pos: [roadW / 2 + 2.6, 0, 0], rotY: -0.4, scale: 1.1 });

    // --- ORBITAL STARWAY SLOTS ---
    const gOrb = themeSegmentGroups.orbital[i];
    addCurbPair(gOrb, isAlt, curbMaterials.orbA, curbMaterials.orbB, 0.28, 0.44);
    if (i % 6 === 2) themeSlots.orbital.push({ parent: gOrb, key: "orb_gate", pos: [0, 0, 0], rotY: 0, scale: 1.02 });
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        themeSlots.orbital.push({ parent: gOrb, key: "orb_beacon", pos: [side * (roadW / 2 + 1.4), 0, 0], rotY: side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, scale: 1.1 });
      });
    }
    if (i % 4 === 1) {
      const side = i % 8 === 1 ? -1 : 1;
      themeSlots.orbital.push({ parent: gOrb, key: "orb_station", pos: [side * (roadW / 2 + 14 + (i % 3) * 3), 0, 0], rotY: i * 0.8, scale: 1.45 });
    }
    if (i % 5 === 3) {
      const side = i % 10 === 3 ? 1 : -1;
      themeSlots.orbital.push({ parent: gOrb, key: "orb_radar", pos: [side * (roadW / 2 + 10.5), 0, 0], rotY: side < 0 ? -0.6 : 0.6, scale: 1.2 });
    }
    if (i % 3 === 0) {
      const side = i % 6 === 0 ? -1 : 1;
      themeSlots.orbital.push({ parent: gOrb, key: "orb_asteroid", pos: [side * (roadW / 2 + 9.5 + (i % 3) * 4), 2.5 + (i % 3) * 1.8, 0], rotY: i * 1.4, scale: 1.2 });
    }

    // --- WINTER FROST CIRCUIT SLOTS (CHRISTMAS NIGHT!) ---
    const gFrs = themeSegmentGroups.frost[i];
    addCurbPair(gFrs, isAlt, curbMaterials.frsA, curbMaterials.frsB, 0.2, 0.68);
    if (i % 8 === 4) {
      themeSlots.frost.push({ parent: gFrs, key: "frs_arch", pos: [0, 0, 0], rotY: 0, scale: 0.98 });
      // Festive glowing holiday wreath hanging from the center of the arch!
      const wreathGroup = new THREE.Group();
      const wreathRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.26, 7, 14),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 })
      );
      wreathRing.castShadow = true;
      const bow = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.36, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, emissive: 0x450a0a, emissiveIntensity: 0.45 })
      );
      bow.position.set(0, -0.92, 0.16);
      wreathGroup.add(wreathRing, bow);
      [0, 1.05, 2.1, 3.15, 4.2, 5.25].forEach((ang, bi) => {
        const berry = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 6, 6),
          new THREE.MeshBasicMaterial({ color: bi % 2 === 0 ? 0xff4d4d : 0xffdf6b })
        );
        berry.position.set(Math.cos(ang) * 0.95, Math.sin(ang) * 0.95, 0.24);
        wreathGroup.add(berry);
      });
      wreathGroup.position.set(0, 6.2, 0.55);
      gFrs.add(wreathGroup);
    }
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        themeSlots.frost.push({ parent: gFrs, key: "frs_pine", pos: [side * (roadW / 2 + 6.5 + (i % 4) * 3.5), 0, 0], rotY: i * 1.3, scale: 1.15 + (i % 3) * 0.2 });
      });
    }
    if (i % 6 === 1) {
      const side = i % 12 === 1 ? -1 : 1;
      themeSlots.frost.push({ parent: gFrs, key: "frs_chalet", pos: [side * (roadW / 2 + 11.5), 0, 0], rotY: side < 0 ? -Math.PI * 0.45 : Math.PI * 0.45, scale: 1.3 });
    }
    if (i % 3 === 2) {
      const side = i % 6 === 2 ? -1 : 1;
      themeSlots.frost.push({ parent: gFrs, key: "frs_lamp", pos: [side * (roadW / 2 + 1.5), 0, 0], rotY: side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, scale: 1.05 });
    }
    if (i % 5 === 0) {
      const side = i % 10 === 0 ? 1 : -1;
      themeSlots.frost.push({ parent: gFrs, key: "frs_ice", pos: [side * (roadW / 2 + 7.2), 0, 0], rotY: i * 0.9, scale: 1.3 });
    }
    if (i % 7 === 3) {
      themeSlots.frost.push({ parent: gFrs, key: "frs_snowman", pos: [-(roadW / 2 + 4.0), 0, 0], rotY: -0.6, scale: 0.9 });
    }

    // Festive Roadside Christmas Props (built procedurally with crisp shadows!)
    if (!curbMaterials.candyMat) {
      curbMaterials.candyMat = new THREE.MeshStandardMaterial({ map: makeCandyCaneTexture(), roughness: 0.38, metalness: 0.05 });
      curbMaterials.xmasTreeMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
      curbMaterials.xmasTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
      curbMaterials.xmasStarMat = new THREE.MeshBasicMaterial({ color: 0xffe26b });
      curbMaterials.giftRed = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.45 });
      curbMaterials.giftGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48 });
      curbMaterials.giftBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
      curbMaterials.giftGoldRibbon = new THREE.MeshStandardMaterial({ color: 0xf6c445, roughness: 0.3, metalness: 0.65 });
      curbMaterials.baubleColors = [0xff4d4f, 0xffd666, 0x40a9ff, 0x73d13d].map((c) => new THREE.MeshBasicMaterial({ color: c }));
    }

    // Giant Candy Cane roadside poles every 3 segments
    if (i % 3 === 1) {
      [-1, 1].forEach((side) => {
        const cc = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.1, 10), curbMaterials.candyMat);
        post.position.y = 1.55;
        post.castShadow = true;
        post.receiveShadow = true;
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.18, 8, 12, Math.PI), curbMaterials.candyMat);
        hook.position.set(side < 0 ? 0.56 : -0.56, 3.1, 0);
        hook.castShadow = true;
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.28), curbMaterials.giftRed);
        bow.position.set(0, 2.35, 0.18);
        cc.add(post, hook, bow);
        cc.position.set(side * (roadW / 2 + 2.2), 0, side < 0 ? -1.4 : 1.4);
        gFrs.add(cc);
      });
    }

    // Decorated Christmas Tree with twinkling baubles & glowing star topper!
    if (i % 4 === 0) {
      const side = i % 8 === 0 ? -1 : 1;
      const xTree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.0, 6), curbMaterials.xmasTrunkMat);
      trunk.position.y = 0.5;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.2, 8), curbMaterials.xmasTreeMat);
      c1.position.y = 2.0; c1.castShadow = true; c1.receiveShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.28, 1.9, 8), curbMaterials.xmasTreeMat);
      c2.position.y = 3.25; c2.castShadow = true; c2.receiveShadow = true;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.86, 1.5, 8), curbMaterials.xmasTreeMat);
      c3.position.y = 4.3; c3.castShadow = true; c3.receiveShadow = true;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), curbMaterials.xmasStarMat);
      star.position.y = 5.25;
      xTree.add(trunk, c1, c2, c3, star);

      // Ornament lights around tiers
      [[1.38, 1.45, 6], [1.02, 2.75, 5], [0.65, 3.85, 4]].forEach(([rad, ty, cnt], tier) => {
        for (let b = 0; b < cnt; b++) {
          const ang = (b / cnt) * Math.PI * 2 + tier * 0.6;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), curbMaterials.baubleColors[(b + tier) % 4]);
          orb.position.set(Math.cos(ang) * rad, ty, Math.sin(ang) * rad);
          xTree.add(orb);
        }
      });

      xTree.position.set(side * (roadW / 2 + 4.3), 0, 0.8);
      gFrs.add(xTree);
    }

    // Wrapped Christmas Gift Box Stacks along the road edge
    if (i % 5 === 2) {
      const side = i % 10 === 2 ? 1 : -1;
      const gifts = new THREE.Group();
      const boxMats = [curbMaterials.giftRed, curbMaterials.giftGreen, curbMaterials.giftBlue];
      [[0, 0, 0.95], [0.92, -0.25, 0.72], [-0.28, 0.82, 0.65]].forEach(([gx, gz, s], gi) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), boxMats[(gi + i) % 3]);
        box.position.set(gx, s * 0.5, gz);
        box.rotation.y = gi * 0.45;
        box.castShadow = true;
        box.receiveShadow = true;
        const ribA = new THREE.Mesh(new THREE.BoxGeometry(s + 0.04, s + 0.03, s * 0.2), curbMaterials.giftGoldRibbon);
        ribA.position.copy(box.position);
        ribA.rotation.y = box.rotation.y;
        const ribB = new THREE.Mesh(new THREE.BoxGeometry(s * 0.2, s + 0.03, s + 0.04), curbMaterials.giftGoldRibbon);
        ribB.position.copy(box.position);
        ribB.rotation.y = box.rotation.y;
        gifts.add(box, ribA, ribB);
      });
      gifts.position.set(side * (roadW / 2 + 2.8), 0, -1.2);
      gFrs.add(gifts);
    }

    // --- HAUNTED PUMPKIN TURNPIKE SLOTS ---
    const gHnt = themeSegmentGroups.haunted[i];
    addCurbPair(gHnt, isAlt, curbMaterials.hntA, curbMaterials.hntB, 0.24, 0.48);
    if (i % 7 === 3) themeSlots.haunted.push({ parent: gHnt, key: "hnt_arch", pos: [0, 0, 0], rotY: 0, scale: 1.0 });
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        themeSlots.haunted.push({ parent: gHnt, key: "hnt_tree", pos: [side * (roadW / 2 + 7.5 + (i % 3) * 4), 0, 0], rotY: i * 1.7, scale: 1.2 });
      });
    }
    if (i % 6 === 1) {
      const side = i % 12 === 1 ? -1 : 1;
      themeSlots.haunted.push({ parent: gHnt, key: "hnt_crypt", pos: [side * (roadW / 2 + 12.5), 0, 0], rotY: side < 0 ? -Math.PI * 0.42 : Math.PI * 0.42, scale: 1.3 });
    }
    if (i % 3 === 1) {
      const side = i % 6 === 1 ? -1 : 1;
      themeSlots.haunted.push({ parent: gHnt, key: "hnt_lantern", pos: [side * (roadW / 2 + 1.5), 0, 0], rotY: side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, scale: 1.1 });
    }
    if (i % 3 === 2) {
      const side = i % 6 === 2 ? 1 : -1;
      themeSlots.haunted.push({ parent: gHnt, key: "hnt_pumpkin", pos: [side * (roadW / 2 + 3.2), 0, 0], rotY: side < 0 ? -0.5 : 0.5, scale: 1.1 });
    }
    if (i % 4 === 0) {
      const side = i % 8 === 0 ? -1 : 1;
      themeSlots.haunted.push({ parent: gHnt, key: "hnt_grave", pos: [side * (roadW / 2 + 4.8), 0, 0], rotY: side < 0 ? -0.45 : 0.45, scale: 1.05 });
    }

    // --- CORSAIR LAGOON CAUSEWAY SLOTS (Wooden Boardwalk Pier over Shimmering Ocean!) ---
    const gCor = themeSegmentGroups.corsair[i];
    addCurbPair(gCor, isAlt, curbMaterials.corWood, curbMaterials.corWood, 0.36, 0.55);
    if (i % 8 === 2) themeSlots.corsair.push({ parent: gCor, key: "cor_arch", pos: [0, 0, 0], rotY: 0, scale: 0.98 });
    if (i % 3 === 0) {
      [-1, 1].forEach((side) => {
        themeSlots.corsair.push({ parent: gCor, key: "cor_lamp", pos: [side * (roadW / 2 + 0.8), 0, 0], rotY: side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, scale: 1.05 });
      });
    }
    if (i % 4 === 1) {
      const side = i % 8 === 1 ? -1 : 1;
      themeSlots.corsair.push({ parent: gCor, key: "cor_palm", pos: [side * (roadW / 2 + 3.6), -0.35, 0], rotY: side < 0 ? 0.4 : -2.6, scale: 1.15 });
    }
    if (i % 8 === 5) {
      const side = i % 16 === 5 ? -1 : 1;
      themeSlots.corsair.push({ parent: gCor, key: "cor_galleon", pos: [side * (roadW / 2 + 16), -0.55, 0], rotY: side < 0 ? 0.25 : -0.25, scale: 1.55, bob: true });
    }
    if (i % 9 === 3) {
      const side = i % 18 === 3 ? 1 : -1;
      themeSlots.corsair.push({ parent: gCor, key: "cor_cannon", pos: [side * (roadW / 2 + 12.5), -0.35, 0], rotY: 0, scale: 1.35 });
    }
    if (i % 5 === 4) {
      const side = i % 10 === 4 ? -1 : 1;
      // Add a small weathered wooden side-pier landing platform so treasure chests sit solidly above the waves!
      const dock = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 3.8), curbMaterials.corWood);
      dock.position.set(side * (roadW / 2 + 2.1), -0.18, 0);
      gCor.add(dock);
      themeSlots.corsair.push({ parent: gCor, key: "cor_chest", pos: [side * (roadW / 2 + 2.2), 0.04, 0], rotY: side < 0 ? -0.6 : 0.6, scale: 0.95 });
    }

    // --- ROYAL CASTLE COURTYARD SLOTS ---
    const gCas = themeSegmentGroups.castle[i];
    addCurbPair(gCas, isAlt, curbMaterials.casA, curbMaterials.casB, 0.2, 0.68);
    if (i % 8 === 4) themeSlots.castle.push({ parent: gCas, key: "cas_arch", pos: [0, 0, 0], rotY: 0, scale: 1.0 });
    if (i % 5 === 1) {
      const side = i % 10 === 1 ? -1 : 1;
      themeSlots.castle.push({ parent: gCas, key: "cas_tower", pos: [side * (roadW / 2 + 11.5), 0, 0], rotY: i * 0.7, scale: 1.35 });
    }
    if (i % 8 === 6) {
      const side = i % 16 === 6 ? 1 : -1;
      themeSlots.castle.push({ parent: gCas, key: "cas_windmill", pos: [side * (roadW / 2 + 15.5), 0, 0], rotY: side < 0 ? -0.45 : 0.45, scale: 1.35 });
    }
    if (i % 6 === 2) {
      const side = i % 12 === 2 ? -1 : 1;
      themeSlots.castle.push({ parent: gCas, key: "cas_cottage", pos: [side * (roadW / 2 + 11.0), 0, 0], rotY: side < 0 ? -Math.PI * 0.45 : Math.PI * 0.45, scale: 1.25 });
    }
    if (i % 3 === 0) {
      [-1, 1].forEach((side) => {
        themeSlots.castle.push({ parent: gCas, key: "cas_banner", pos: [side * (roadW / 2 + 2.2), 0, 0], rotY: side < 0 ? -0.35 : 0.35, scale: 1.05 });
      });
    }
    if (i % 4 === 2) {
      [-1, 1].forEach((side) => {
        themeSlots.castle.push({ parent: gCas, key: "cas_brazier", pos: [side * (roadW / 2 + 1.9), 0, 0], rotY: 0, scale: 0.95 });
      });
    }
  });

  // 6. Lazy-Load & Mount Theme Blender GLBs on Demand (zero startup stall!)
  function ensureThemeModels(themeName) {
    if (!EXTRA_THEME_MODELS[themeName]) return Promise.resolve();
    if (loadedThemes.has(themeName)) return Promise.resolve();
    if (loadingPromises.has(themeName)) return loadingPromises.get(themeName);

    const map = EXTRA_THEME_MODELS[themeName];
    const p = Promise.all(
      Object.entries(map).map(([key, url]) => loadModel(key, url).then((tpl) => [key, tpl]))
    ).then((entries) => {
      const loadedMap = Object.fromEntries(entries);
      for (const slot of themeSlots[themeName]) {
        const tpl = loadedMap[slot.key];
        if (!tpl) continue;
        const clone = tpl.clone(true);
        clone.scale.setScalar(slot.scale || 1.0);
        clone.position.set(slot.pos[0], slot.pos[1], slot.pos[2]);
        clone.rotation.y = slot.rotY || 0;
        // Enable crisp shadow casting on roadside structures & tame overly hot emissives in Orbital
        clone.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (themeName === "orbital" && child.material && child.material.emissiveIntensity > 1.0) {
              child.material = child.material.clone();
              child.material.emissiveIntensity = Math.min(1.15, child.material.emissiveIntensity * 0.48);
            }
          }
        });
        slot.parent.add(clone);
        if (slot.bob) {
          bobbingGalleons.push({ obj: clone, baseY: slot.pos[1], phase: Math.random() * Math.PI * 2 });
        }
      }
      // Attach Blender starfighters to Orbital patrolling flyer slots!
      if (themeName === "orbital" && loadedMap.orb_fighter) {
        orbitalFlyers.forEach((f) => {
          const ship = loadedMap.orb_fighter.clone(true);
          ship.scale.setScalar(1.05);
          f.group.add(ship);
        });
      }
      loadedThemes.add(themeName);
    });

    loadingPromises.set(themeName, p);
    return p;
  }

  function isExtraTheme(name) {
    return EXTRA_THEMES.includes(name);
  }

  function hideAllExtraThemes() {
    for (const t of EXTRA_THEMES) {
      if (horizonGroups[t]) horizonGroups[t].visible = false;
      for (const g of themeSegmentGroups[t]) g.visible = false;
    }
    themeParticles.visible = false;
    orbitalFlyerGroup.visible = false;
  }

  function applyExtraTheme(themeName) {
    hideAllExtraThemes();
    if (!isExtraTheme(themeName)) return false;

    ensureThemeModels(themeName);

    const fog = fogConfigs[themeName];
    scene.background = skies[themeName];
    scene.fog.color.copy(fog.base);
    scene.fog.density = fog.density;

    if (horizonGroups[themeName]) horizonGroups[themeName].visible = true;
    for (const g of themeSegmentGroups[themeName]) g.visible = true;

    // Ground & Real Animated Water Integration (Riviera coastline & Corsair dual-side lagoon!)
    if (worldWater) {
      if (themeName === "riviera") {
        worldWater.visible = true;
        worldWater.position.set(175, -0.32, -75);
        worldWater.material.uniforms.waterColor.value.setHex(0x006994);
        ground.position.x = -175;
        ground.visible = true;
      } else if (themeName === "corsair") {
        worldWater.visible = true;
        worldWater.position.set(0, -0.35, -75); // Sparkling ocean beneath BOTH sides of the wooden pier!
        worldWater.material.uniforms.waterColor.value.setHex(0x007c92);
        ground.visible = false;
      } else {
        worldWater.visible = false;
        ground.position.x = 0;
        ground.visible = true;
      }
    } else {
      ground.position.x = 0;
      ground.visible = true;
    }

    groundMat.map = grounds[themeName];
    groundMat.color.setHex(0xffffff);
    const isOrb = themeName === "orbital";
    groundMat.emissive.setHex(isOrb ? 0xffffff : 0x000000);
    groundMat.emissiveMap = isOrb ? grounds[themeName] : null;
    groundMat.emissiveIntensity = isOrb ? 0.28 : 0;
    groundMat.needsUpdate = true;

    // Theme-Tuned PBR Road Surface (rougher Orbital deck so shadows read vividly!)
    for (const seg of segments) {
      const m = seg.userData.roadMesh.material;
      m.map = roadTextures[themeName];
      m.roughness = themeName === "orbital" ? 0.52 : themeName === "frost" ? 0.56 : 0.78;
      m.metalness = themeName === "orbital" ? 0.38 : themeName === "frost" ? 0.16 : 0.08;
      m.envMapIntensity = themeName === "orbital" ? 0.45 : themeName === "frost" ? 0.28 : 0.35;
      m.needsUpdate = true;
    }

    // Theme-Specific Cinema Lighting
    if (themeName === "riviera") {
      hemi.color.setHex(0xdff4ff); hemi.groundColor.setHex(0x7ca66c); hemi.intensity = 1.25;
      keyLight.color.setHex(0xfff6dc); keyLight.intensity = 2.2; keyLight.position.set(-22, 30, 14);
      cyanBounce.intensity = 0.0; magBounce.intensity = 0.0;
      scene.environmentIntensity = 0.85; renderer.toneMappingExposure = 1.06;
    } else if (themeName === "orbital") {
      // Moody deep-space lighting with strong angled key light for crisp cast shadows!
      hemi.color.setHex(0x3a64a8); hemi.groundColor.setHex(0x0b071c); hemi.intensity = 0.42;
      keyLight.color.setHex(0xcce6ff); keyLight.intensity = 1.18; keyLight.position.set(-22, 22, 10);
      cyanBounce.color.setHex(0x00c8ff); cyanBounce.intensity = 0.22;
      magBounce.color.setHex(0x7c3aed); magBounce.intensity = 0.2;
      scene.environmentIntensity = 0.36; renderer.toneMappingExposure = 0.88;
      orbitalFlyerGroup.visible = true;
    } else if (themeName === "frost") {
      // Moody dark starry winter night with crisp angled moonlight shadows!
      hemi.color.setHex(0x4c73a8); hemi.groundColor.setHex(0x162238); hemi.intensity = 0.52;
      keyLight.color.setHex(0xdceeff); keyLight.intensity = 1.48; keyLight.position.set(-28, 22, 12);
      cyanBounce.color.setHex(0x38bdf8); cyanBounce.intensity = 0.18;
      magBounce.color.setHex(0xf59e0b); magBounce.intensity = 0.16;
      scene.environmentIntensity = 0.32; renderer.toneMappingExposure = 0.92;
    } else if (themeName === "haunted") {
      hemi.color.setHex(0x8c70c9); hemi.groundColor.setHex(0x172b24); hemi.intensity = 0.95;
      keyLight.color.setHex(0xd9ccff); keyLight.intensity = 1.25; keyLight.position.set(0, 26, -18);
      cyanBounce.color.setHex(0x28f59b); cyanBounce.intensity = 0.55;
      magBounce.color.setHex(0xff8c1a); magBounce.intensity = 0.45;
      scene.environmentIntensity = 0.55; renderer.toneMappingExposure = 1.05;
    } else if (themeName === "corsair") {
      hemi.color.setHex(0xfff0cc); hemi.groundColor.setHex(0x1f8da0); hemi.intensity = 1.25;
      keyLight.color.setHex(0xffe9b5); keyLight.intensity = 2.15; keyLight.position.set(22, 26, -12);
      cyanBounce.color.setHex(0x38d9e8); cyanBounce.intensity = 0.22; magBounce.intensity = 0.0;
      scene.environmentIntensity = 0.85; renderer.toneMappingExposure = 1.05;
    } else if (themeName === "castle") {
      hemi.color.setHex(0xffddb0); hemi.groundColor.setHex(0x526b38); hemi.intensity = 1.18;
      keyLight.color.setHex(0xffcf88); keyLight.intensity = 2.05; keyLight.position.set(-14, 20, -16);
      cyanBounce.color.setHex(0xff9436); cyanBounce.intensity = 0.25; magBounce.intensity = 0.0;
      scene.environmentIntensity = 0.78; renderer.toneMappingExposure = 1.04;
    }

    // Ambient Theme Particles Styling
    themeParticles.visible = true;
    const pStyle = {
      riviera: { color: 0xfff6d6, size: 0.18, opacity: 0.48 },
      orbital: { color: 0x67f5ff, size: 0.24, opacity: 0.85 },
      frost:   { color: 0xf4faff, size: 0.34, opacity: 0.88 },
      haunted: { color: 0x35ff9e, size: 0.30, opacity: 0.82 },
      corsair: { color: 0xe6fbff, size: 0.20, opacity: 0.55 },
      castle:  { color: 0xffbe3b, size: 0.26, opacity: 0.75 }
    }[themeName];
    pMat.color.setHex(pStyle.color);
    pMat.size = pStyle.size;
    pMat.opacity = pStyle.opacity;

    return true;
  }

  function updateExtraTheme(themeName, { dt, timeSec, worldStep, speedRatio, curve, overdrive, isHit, fogAlert, myStatus }) {
    if (!isExtraTheme(themeName)) return;

    const fog = fogConfigs[themeName];
    const targetFog = isHit ? fogAlert : overdrive ? fog.over : fog.base;
    scene.fog.color.lerp(targetFog, 0.08);

    if (bloomPass) {
      const baseBloom = {
        riviera: 0.05,
        orbital: 0.26,
        frost:   0.14,
        haunted: 0.40,
        corsair: 0.05,
        castle:  0.15
      }[themeName] || 0.16;
      bloomPass.strength = overdrive ? Math.min(0.75, baseBloom + 0.22) : myStatus === "boost" ? baseBloom + 0.08 : baseBloom;
    }

    // Lock ground plane texture scroll 1:1 to physical worldStep (+Z) so ground matches buildings & road speed!
    const gTex = grounds[themeName];
    gTex.offset.y += (worldStep * gTex.repeat.y) / 380;
    if ((themeName === "riviera" || themeName === "corsair") && worldWater && worldWater.material.uniforms.time) {
      worldWater.material.uniforms.time.value += dt * (themeName === "corsair" ? 0.95 : 0.65);
    }

    // Track gentle horizon parallax + special animations
    if (horizonGroups[themeName]) {
      horizonGroups[themeName].position.x = curve * 15;
    }
    if (themeName === "frost") {
      // Gentle sinusoidal sway so feathered aurora edges never clip or slide off-screen!
      for (const am of auroraMeshes) {
        am.mesh.position.y = am.baseY + Math.sin(timeSec * 0.55 + am.phase) * 1.8;
        am.mesh.position.x = (am.phase === 0 ? -10 : 18) + Math.sin(timeSec * 0.28 + am.phase) * 6;
      }
      // Animate Santa & flying reindeer soaring left-to-right across the dark sky!
      const flightSpan = 170;
      const fx = ((timeSec * 8.2 + 65) % flightSpan) - flightSpan * 0.5;
      santaSleighGroup.position.x = fx;
      santaSleighGroup.position.y = 32 + Math.sin(timeSec * 0.85) * 3.0;
      santaSleighGroup.position.z = -108 + Math.cos(timeSec * 0.45) * 5;
      santaSleighGroup.rotation.z = Math.cos(timeSec * 0.85) * 0.06;
      santaSleighGroup.rotation.y = 0.08 + Math.sin(timeSec * 0.45) * 0.08;
      // Subtle galloping legs & bobbing reindeer
      for (const r of reindeerRig) {
        r.group.position.y = r.baseY + Math.sin(timeSec * 4.5 + r.phase) * 0.32;
        const swing = Math.sin(timeSec * 8.5 + r.phase) * 0.55;
        r.legs[0].rotation.z = swing;
        r.legs[1].rotation.z = -swing;
        r.legs[2].rotation.z = -swing * 0.9;
        r.legs[3].rotation.z = swing * 0.9;
      }
    }
    if (themeName === "orbital") {
      for (const f of orbitalFlyers) {
        f.group.position.z += (f.dir * f.speed + worldStep * 28) * dt;
        f.group.position.y = f.baseY + Math.sin(timeSec * 2.4 + f.phase) * 0.9;
        if (f.group.position.z > 24) f.group.position.z = -140 - Math.random() * 20;
        if (f.group.position.z < -165) f.group.position.z = 22;
      }
    }
    if (themeName === "corsair") {
      for (const g of bobbingGalleons) {
        g.obj.position.y = g.baseY + Math.sin(timeSec * 1.9 + g.phase) * 0.24;
        g.obj.rotation.z = Math.sin(timeSec * 1.5 + g.phase) * 0.05;
      }
    }

    // Animate theme-specific ambient particles
    const arr = pGeo.attributes.position.array;
    const isSnow = themeName === "frost";
    const isFloat = themeName === "haunted" || themeName === "castle";
    const zStep = (isSnow ? 10 + speedRatio * 28 : isFloat ? 8 + speedRatio * 24 : 20 + speedRatio * 55) * dt;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let px = arr[i * 3];
      let py = arr[i * 3 + 1];
      let pz = arr[i * 3 + 2] + zStep;
      if (isSnow) {
        py -= 2.4 * dt;
        px += Math.sin(timeSec * 1.8 + i) * 0.7 * dt;
        if (py < 0.2) py = 18;
      } else if (isFloat) {
        py += Math.sin(timeSec * 2.2 + i) * 0.9 * dt;
      }
      if (pz > 14) {
        pz = -120;
        px = (Math.random() - 0.5) * 48;
        py = 0.8 + Math.random() * 17;
      }
      arr[i * 3] = px;
      arr[i * 3 + 1] = py;
      arr[i * 3 + 2] = pz;
    }
    pGeo.attributes.position.needsUpdate = true;
  }

  function getFlameColors(themeName) {
    if (themeName === "orbital") return [0x00f5ff, 0xa855f7];
    if (themeName === "frost")   return [0xe0faff, 0x38bdf8];
    if (themeName === "haunted") return [0x6effc4, 0x28f59b];
    if (themeName === "riviera" || themeName === "corsair" || themeName === "castle") return [0xfff0aa, 0xff6b24];
    return null;
  }

  return {
    isExtraTheme,
    hideAllExtraThemes,
    applyExtraTheme,
    updateExtraTheme,
    ensureThemeModels,
    getFlameColors
  };
}
