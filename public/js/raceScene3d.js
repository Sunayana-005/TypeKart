/**
 * public/js/raceScene3d.js
 * ------------------------
 * Full 3D Cyberpunk Synthwave WebGL Renderer for TYPEKART (Three.js 0.187 + Bloom + GLB).
 * Uses:
 *  - Kenney Car Kit CC0 GLB karts (/models/*.glb)
 *  - 10 CC0 Cyberpunk environment GLB models (/models/cyber/*.glb):
 *    5 skyscraper towers, curved streetlights, sci-fi overhead arches, billboards, flying speeders
 *  - Real half-resolution UnrealBloomPass post-processing (with safe fallback)
 *  - Procedural neon window textures, animated hologram billboards, synthwave sun, rain streaks,
 *    and Overdrive rainbow strobe synced to live race speed & chaos statuses.
 */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Water } from "three/addons/objects/Water.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createExtraThemeWorlds, getGarageThemeStyle } from "./themeWorlds3d.js";

const MODEL_FILES = {
  // Playable Karts
  street: "/models/kart-oobi.glb",
  wedge: "/models/race.glb",
  buggy: "/models/kart-ooli.glb",
  hover: "/models/race-future.glb",
  cart: "/models/kart-oodi.glb",
  oopi: "/models/kart-oopi.glb",
  oozi: "/models/kart-oozi.glb",
  cone: "/models/cone.glb",
  box: "/models/box.glb",
  // Cyberpunk City Environment GLBs (downloaded CC0 from Kenney)
  skyA: "/models/cyber/skyscraper-a.glb",
  skyB: "/models/cyber/skyscraper-b.glb",
  skyC: "/models/cyber/skyscraper-c.glb",
  skyD: "/models/cyber/skyscraper-d.glb",
  skyE: "/models/cyber/skyscraper-e.glb",
  streetLight: "/models/cyber/light-curved.glb",
  cyberGate: "/models/cyber/gate-complex.glb",
  billboard: "/models/cyber/billboard.glb",
  speeder: "/models/cyber/speeder-a.glb",
  craftRacer: "/models/cyber/craft-racer.glb",
  // Antonio-R1/racing-js Valley Shader Tree GLB
  valleyTree: "/models/racingjs/tree.glb",
  // Real photorealistic sports car (Three.js official MIT Ferrari 458)
  realCar: "/models/realcars/ferrari.glb"
};

// Crisp soft elliptical contact-shadow texture (works across all road colors & blending modes)
const carContactShadowTex = (() => {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 118);
  g.addColorStop(0.0, "rgba(8, 10, 14, 0.78)");
  g.addColorStop(0.55, "rgba(8, 10, 14, 0.38)");
  g.addColorStop(1.0, "rgba(8, 10, 14, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(c);
})();
const REAL_CAR_PAINT_HEX = {
  vermilion: 0xd41c1c,
  cobalt: 0x2a69b5,   // Crisp BMW-inspired Laguna/Alpine motorsport blue!
  marigold: 0xe6a60c,
  emerald: 0x157d52,
  tangerine: 0xdc5814,
  plum: 0x6b289c
};

const SKYSCRAPER_KEYS = ["skyA", "skyB", "skyC", "skyD", "skyE"];

const PAINT_HEX = {
  vermilion: 0xff3b52,
  cobalt: 0x22a8ff,
  marigold: 0xffc824,
  emerald: 0x1ee69a,
  tangerine: 0xff7a1f,
  plum: 0xc055ff
};

const NEON_CYAN = 0x00f5ff;
const NEON_MAGENTA = 0xff2a85;
const NEON_VIOLET = 0x8b5cf6;
const NEON_GOLD = 0xffc824;
const OVERDRIVE_BANDS = [0xff2a85, 0xff7a1f, 0xffc824, 0x00f59b, 0x00e5ff, 0xa855f7];

const modelCache = new Map();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/vendor/three/examples/jsm/libs/draco/gltf/");
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);
let preloadPromise = null;

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return maxTex >= 2048;
  } catch (_err) {
    return false;
  }
}

function loadModel(key, explicitUrl = null) {
  if (modelCache.has(key)) return Promise.resolve(modelCache.get(key));
  const url = typeof explicitUrl === "string" ? explicitUrl : MODEL_FILES[key];
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = !SKYSCRAPER_KEYS.includes(key);
            obj.receiveShadow = true;
            if (obj.material && obj.material.map) {
              obj.material.map.colorSpace = THREE.SRGBColorSpace;
            }
          }
        });
        modelCache.set(key, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      () => resolve(null)
    );
  });
}

function preloadAllModels() {
  if (!preloadPromise) {
    preloadPromise = Promise.all(Object.keys(MODEL_FILES).map((k) => loadModel(k)));
  }
  return preloadPromise;
}

// ==================== PROCEDURAL CYBERPUNK TEXTURES ====================

/**
 * Generates a glowing cyberpunk window facade CanvasTexture for skyscrapers.
 */
function createCyberWindowTexture(accentHex, secondaryHex) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#080614";
  ctx.fillRect(0, 0, c.width, c.height);

  // Faint horizontal architectural ribs
  ctx.fillStyle = "#14102a";
  for (let y = 0; y < c.height; y += 16) {
    ctx.fillRect(0, y, c.width, 3);
  }

  // Deterministic pseudo-random glowing window grid (parse CSS hex strings cleanly)
  const aNum = parseInt(String(accentHex).replace("#", ""), 16) || 0x00f5ff;
  const bNum = parseInt(String(secondaryHex).replace("#", ""), 16) || 0xff2a85;
  let seed = (aNum ^ (bNum << 3)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let row = 0; row < 20; row++) {
    const wy = 8 + row * 12;
    const isBand = row % 7 === 3;
    for (let col = 0; col < 8; col++) {
      const wx = 8 + col * 15;
      const r = rand();
      if (isBand) {
        ctx.fillStyle = col % 2 === 0 ? accentHex : secondaryHex;
        ctx.fillRect(wx, wy, 11, 5);
      } else if (r > 0.56) {
        ctx.fillStyle = r > 0.88 ? secondaryHex : r > 0.72 ? accentHex : "#394885";
        ctx.fillRect(wx, wy, 9, 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates a glowing holographic neon billboard texture.
 */
function createBillboardTexture(label, accent = "#00f5ff", bg = "#120628") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle scanlines
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < c.height; y += 6) {
    ctx.fillRect(0, y, c.width, 2);
  }

  // Glowing frame border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  // Neon text
  ctx.font = "900 72px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, c.width / 2, c.height / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the iconic segmented synthwave horizon sun CanvasTexture.
 */
function createSynthwaveSunTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 40, 0, 470);
  grad.addColorStop(0.0, "#fff07c");
  grad.addColorStop(0.38, "#ff9e2c");
  grad.addColorStop(0.72, "#ff2a85");
  grad.addColorStop(1.0, "#7b1fa2");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.fill();

  // Classic retro horizontal slice cutouts across the lower half
  ctx.globalCompositeOperation = "destination-out";
  const slices = [
    [290, 8],
    [320, 12],
    [354, 16],
    [392, 22],
    [434, 28]
  ];
  for (const [y, h] of slices) {
    ctx.fillRect(0, y, 512, h);
  }
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the deep midnight cyberpunk sky backdrop gradient with crisp stars.
 */
function createCyberSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, "#050212");
  grad.addColorStop(0.45, "#0d0628");
  grad.addColorStop(0.76, "#2c0d4d");
  grad.addColorStop(0.92, "#8f1f6d");
  grad.addColorStop(1.0, "#ff4d94");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Distant cyber stars
  let s = 424242;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * c.width;
    const y = rand() * c.height * 0.68;
    const r = rand() > 0.88 ? 2.1 : 1.1;
    ctx.fillStyle = rand() > 0.7 ? "rgba(0,245,255,0.85)" : "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a glowing neon magenta synthwave grid ground tile texture.
 */
function createSynthGridTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#090418";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(255, 42, 133, 0.52)";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(0, 245, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 34);
  return tex;
}

// ==================== ALPINE GP (M / DRIVE INSPIRED) TEXTURES ====================

function createAlpineSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, "#5c88b6");
  grad.addColorStop(0.42, "#8db1d1");
  grad.addColorStop(0.76, "#cdd4d8");
  grad.addColorStop(0.92, "#ead7bf");
  grad.addColorStop(1.0, "#f2c99d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Soft golden-hour sunlit cumulus clouds
  let s = 9091;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 26; i++) {
    const cx = rand() * c.width;
    const cy = 170 + rand() * 210;
    const rw = 46 + rand() * 110;
    const rh = 12 + rand() * 26;
    const cg = ctx.createRadialGradient(cx, cy - rh * 0.2, 4, cx, cy, rw);
    cg.addColorStop(0, "rgba(255, 248, 236, 0.72)");
    cg.addColorStop(0.55, "rgba(236, 224, 210, 0.34)");
    cg.addColorStop(1, "rgba(236, 224, 210, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAlpineTurfTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#7e7856";
  ctx.fillRect(0, 0, 256, 256);

  // Subtle mowed olive-sage speed bands for crisp daylight velocity feel
  ctx.fillStyle = "rgba(92, 108, 68, 0.42)";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "rgba(182, 160, 118, 0.14)";
  for (let i = 0; i < 64; i++) {
    ctx.fillRect((i * 47) % 256, (i * 29) % 256, 18, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 28);
  return tex;
}

function createMotorsportBannerTexture(title = "TYPEKART MOTORSPORT") {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#16191f";
  ctx.fillRect(0, 0, c.width, c.height);

  // Iconic tricolor diagonal motorsport stripes on both ends
  const drawStripes = (ox) => {
    const colors = ["#00a8e8", "#1a3c8b", "#df2a2e"];
    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(ox + i * 28, 0);
      ctx.lineTo(ox + i * 28 + 24, 0);
      ctx.lineTo(ox + i * 28 - 10, c.height);
      ctx.lineTo(ox + i * 28 - 34, c.height);
      ctx.closePath();
      ctx.fill();
    });
  };
  drawStripes(44);
  drawStripes(c.width - 110);

  ctx.font = "italic 900 58px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f7f9fc";
  ctx.fillText(title, c.width / 2, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChevronTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#15181e";
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = "#f5f7fa";
  for (let i = 0; i < 6; i++) {
    const ox = 28 + i * 82;
    ctx.beginPath();
    ctx.moveTo(ox + 26, 12);
    ctx.lineTo(ox + 56, 12);
    ctx.lineTo(ox + 26, 64);
    ctx.lineTo(ox + 56, 116);
    ctx.lineTo(ox + 26, 116);
    ctx.lineTo(ox - 4, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDistanceMarkerTexture(meters) {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 112;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#f5f7fa";
  ctx.fillRect(0, 0, 160, 112);
  ctx.strokeStyle = "#1b1e24";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 152, 104);

  ctx.font = "900 62px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#17191f";
  ctx.fillText(String(meters), 80, 58);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== 3D KART RIGGING ====================

function build3DHat(hatId, paintHex) {
  const group = new THREE.Group();
  if (hatId === "visor") return group;

  if (hatId === "crown") {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.24, 6),
      new THREE.MeshStandardMaterial({
        color: 0xf2b705,
        emissive: 0x6b4700,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.65
      })
    );
    group.add(base);
  } else if (hatId === "cone") {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.62, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff6b1a,
        emissive: 0x662200,
        emissiveIntensity: 0.35,
        roughness: 0.45
      })
    );
    cone.position.y = 0.2;
    group.add(cone);
  } else if (hatId === "propeller") {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1e5dd8, roughness: 0.45 })
    );
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.05, 0.12),
      new THREE.MeshStandardMaterial({
        color: 0xf2b705,
        emissive: 0x7a5900,
        emissiveIntensity: 0.4
      })
    );
    blade.position.y = 0.36;
    blade.name = "propeller-blade";
    group.add(cap, blade);
  } else if (hatId === "cat") {
    const earMat = new THREE.MeshStandardMaterial({
      color: paintHex,
      emissive: paintHex,
      emissiveIntensity: 0.25,
      roughness: 0.4
    });
    [-0.22, 0.22].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), earMat);
      ear.position.set(ex, 0.16, 0);
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      group.add(ear);
    });
  } else if (hatId === "mohawk") {
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.36, 0.62),
      new THREE.MeshStandardMaterial({
        color: 0xff2a85,
        emissive: 0xff2a85,
        emissiveIntensity: 0.65,
        roughness: 0.3
      })
    );
    crest.position.y = 0.14;
    group.add(crest);
  }

  return group;
}

function buildGTWing(colorHex = 0x16181e, accentHex = 0x00f5ff, showGlow = false) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.75 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.38), mat);
  blade.position.set(0, 1.12, 1.62);
  blade.rotation.x = 0.14;
  blade.castShadow = true;
  g.add(blade);
  [-0.55, 0.55].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.22), mat);
    strut.position.set(sx, 0.94, 1.56);
    g.add(strut);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.44), mat);
    endplate.position.set(sx * 1.6, 1.12, 1.62);
    g.add(endplate);
  });
  if (showGlow) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.04, 0.05),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    strip.position.set(0, 1.15, 1.82);
    g.add(strip);
  }
  return g;
}

function buildRacingStripes(stripeHex = 0xf4f7fb) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: stripeHex,
    metalness: 0.15,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06
  });
  [-0.16, 0.16].forEach((sx) => {
    // Low-profile twin hood & engine-deck racing stripes hugging the 458 silhouette
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.95), mat);
    hood.position.set(sx, 0.56, -0.95);
    hood.rotation.x = 0.26;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.78), mat);
    roof.position.set(sx, 0.99, -0.05);
    g.add(hood, roof);
  });
  return g;
}

function createKartRig(config = {}) {
  const chassisId = MODEL_FILES[config.chassis] ? config.chassis : "street";
  const paintId = config.paint || "vermilion";
  const paintHex = REAL_CAR_PAINT_HEX[paintId] || PAINT_HEX[paintId] || PAINT_HEX.vermilion;
  const hatId = config.hat || "visor";

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const realTemplate = modelCache.get("realCar");
  const fallbackTemplate = modelCache.get(chassisId);
  const wheels = [];
  const frontWheels = [];
  let hatY = 1.12;
  let isRealCar = false;

  if (realTemplate) {
    isRealCar = true;
    const carRoot = realTemplate.clone(true);
    // Scale Ferrari 458 cleanly to match road lanes (~3.85m long, ~1.72m wide)
    carRoot.scale.setScalar(0.84);

    // Glossy clearcoat metallic automotive paint + tinted glass + glowing taillights
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.9,
      roughness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x101824,
      metalness: 0.25,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.92
    });
    const detailMat = new THREE.MeshStandardMaterial({
      color: 0x1e2128,
      metalness: 0.85,
      roughness: 0.35
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xcc1118,
      emissive: 0xff1e2d,
      emissiveIntensity: 1.25,
      roughness: 0.2
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xfff2cc,
      emissiveIntensity: 1.15,
      roughness: 0.15
    });

    carRoot.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const n = (child.name || "").toLowerCase();
        const mn = (child.material && child.material.name ? child.material.name : "").toLowerCase();
        if (n === "body" || mn === "body_color" || mn.includes("dodger")) {
          child.material = bodyMat;
        } else if (n === "glass" || mn.includes("glass_gray")) {
          child.material = glassMat;
        } else if (n === "lights_red" || mn.includes("taillight")) {
          child.material = taillightMat;
        } else if (n === "lights" || mn.includes("projector")) {
          child.material = headlightMat;
        } else if (n === "trim" || n === "grills" || n === "carbon_fibre_trim" || n === "carbon fibre") {
          child.material = detailMat;
        }
      }
      if (["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"].includes(child.name)) {
        wheels.push(child);
        if (child.name === "wheel_fl" || child.name === "wheel_fr") frontWheels.push(child);
      }
    });

    // Ground the car firmly onto y = 0
    const box = new THREE.Box3().setFromObject(carRoot);
    carRoot.position.y = -box.min.y;
    hatY = box.max.y - box.min.y + 0.02;
    bodyPivot.add(carRoot);

    // Soft transparent oval ground contact shadow (zero white rectangle artifact!)
    const aoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 4.45),
      new THREE.MeshBasicMaterial({
        map: carContactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.92
      })
    );
    aoMesh.rotation.x = -Math.PI / 2;
    aoMesh.position.y = 0.015;
    root.add(aoMesh);

    // Distinct GT aero/stripe variants so all 5 chassis selections stay visually unique!
    if (chassisId === "wedge") {
      bodyPivot.add(buildGTWing(0x14171d));
      bodyPivot.add(buildRacingStripes(0xf4f7fb)); // Classic dual white M-stripes!
    } else if (chassisId === "buggy") {
      bodyPivot.add(buildGTWing(0x20242c));
    } else if (chassisId === "hover") {
      bodyPivot.add(buildGTWing(0x121521, NEON_CYAN, true));
      bodyPivot.add(buildRacingStripes(0x00f5ff));
    } else if (chassisId === "cart") {
      bodyPivot.add(buildRacingStripes(0xf2b705));
    }
  } else if (fallbackTemplate) {
    const clone = fallbackTemplate.clone(true);
    clone.rotation.y = Math.PI;
    const isFormula = chassisId === "wedge" || chassisId === "hover";
    const s = isFormula ? 1.2 : 1.34;
    clone.scale.set(s, s, s);

    clone.traverse((child) => {
      if (child.name && child.name.includes("wheel")) {
        wheels.push(child);
        if (child.name.includes("front")) frontWheels.push(child);
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    clone.position.y = -box.min.y;
    hatY = box.max.y - box.min.y + 0.05;
    bodyPivot.add(clone);
  } else {
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.7, 2.2),
      new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.45 })
    );
    fallback.position.y = 0.45;
    bodyPivot.add(fallback);
  }

  // Glowing cyberpunk underglow rim (auto-hidden in realistic Valley / Alpine GP modes!)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.02, 1.36, 28),
    new THREE.MeshBasicMaterial({
      color: paintHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = !isRealCar;
  root.add(ring);

  // Compact taillight bar (only for non-Ferrari fallback karts; Ferrari already has real LED taillights!)
  if (!isRealCar) {
    const tailBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.12, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff2a55 })
    );
    tailBar.position.set(0, 0.46, 1.26);
    bodyPivot.add(tailBar);
  }

  // 3D Driver Hat (kept compact on real cars; visor shows clean roof!)
  const hatGroup = build3DHat(hatId, paintHex);
  hatGroup.position.set(0, hatY, 0.05);
  if (isRealCar) hatGroup.scale.setScalar(0.75);
  bodyPivot.add(hatGroup);

  // Twin Exhaust Boost Flame Cones (positioned cleanly at Ferrari's rear quad tips!)
  const flameGroup = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.85 });
  flameMat.name = "flame-inner";
  outerMat.name = "flame-outer";
  const exhaustOffsets = isRealCar ? [-0.32, 0.32] : [-0.32, 0.32];
  const exhaustZ = isRealCar ? 1.88 : 1.42;
  const exhaustY = isRealCar ? 0.24 : 0.34;
  flameGroup.position.set(0, exhaustY, exhaustZ);
  exhaustOffsets.forEach((fx) => {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.58, 8), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(fx, 0, 0.28);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 8), flameMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(fx, 0, 0.18);
    flameGroup.add(outer, inner);
  });
  flameGroup.visible = false;
  bodyPivot.add(flameGroup);

  // Holographic Shield Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 16, 12),
    new THREE.MeshBasicMaterial({ color: NEON_CYAN, wireframe: true, transparent: true, opacity: 0.65 })
  );
  shieldMesh.position.y = 0.75;
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  // Hot Potato Bomb hovering above roof
  const bombGroup = new THREE.Group();
  const bombSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x201c2d, roughness: 0.35, metalness: 0.5 })
  );
  const bombSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc824 })
  );
  bombSpark.position.set(0.2, 0.42, 0);
  bombSpark.name = "bomb-spark";
  bombGroup.add(bombSphere, bombSpark);
  bombGroup.position.set(0, hatY + 0.62, 0.08);
  bombGroup.visible = false;
  bodyPivot.add(bombGroup);

  return {
    root,
    bodyPivot,
    wheels,
    frontWheels,
    hatGroup,
    flameGroup,
    flameMat,
    outerMat,
    ring,
    isRealCar,
    shieldMesh,
    bombGroup,
    configKey: `${chassisId}|${paintId}|${hatId}|${isRealCar ? "real" : "kart"}`,
    hatY
  };
}

function animateKartRig(rig, { speedRatio = 0.5, steer = 0, status = "normal", dt = 0.016, timeSec = 0 }) {
  const wheelSpin = speedRatio * dt * 15;
  for (const w of rig.wheels) {
    w.rotation.x -= wheelSpin;
  }
  for (const fw of rig.frontWheels) {
    fw.rotation.y = THREE.MathUtils.clamp(-steer * 0.45, -0.45, 0.45);
  }

  const prop = rig.hatGroup.getObjectByName("propeller-blade");
  if (prop) prop.rotation.y += dt * (8 + speedRatio * 18);

  const showFlames = speedRatio > 0.45 || status === "boost";
  rig.flameGroup.visible = showFlames;
  if (showFlames) {
    const fScale = (status === "boost" ? 1.65 : 0.72 + speedRatio * 0.55) + Math.sin(timeSec * 36) * 0.16;
    rig.flameGroup.scale.set(1, 1, fScale);
  }

  rig.shieldMesh.visible = status === "shield";
  if (status === "shield") rig.shieldMesh.rotation.y += dt * 1.6;

  rig.bombGroup.visible = status === "bomb";
  if (status === "bomb") {
    rig.bombGroup.position.y = rig.hatY + 0.68 + Math.sin(timeSec * 16) * 0.12;
    const spark = rig.bombGroup.getObjectByName("bomb-spark");
    if (spark) {
      spark.rotation.y += dt * 12;
      const pulse = 0.85 + Math.sin(timeSec * 28) * 0.45;
      spark.scale.set(pulse, pulse, pulse);
    }
  }

  const targetScale = status === "shrunk" ? 0.52 : 1.0;
  rig.root.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);

  rig.bodyPivot.position.y = speedRatio > 0.08 ? Math.abs(Math.sin(timeSec * 22)) * 0.04 : 0;
  if (status === "spinout") {
    rig.bodyPivot.rotation.y += dt * 13;
    rig.bodyPivot.rotation.z = 0;
  } else if (status === "reverse") {
    rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, Math.PI, 0.18);
    rig.bodyPivot.rotation.z = 0;
  } else if (status === "flat_tire") {
    rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, 0.15);
    rig.bodyPivot.rotation.z = 0.24 + Math.sin(timeSec * 18) * 0.06;
  } else {
    rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, -steer * 0.18, 0.15);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, -steer * 0.08, 0.15);
  }
}

// ==================== 1. GARAGE 3D ROTATING LOW-POLY FLOATING ISLAND ====================

function createGarage3D(containerEl) {
  if (!containerEl || !canUseWebGL()) return null;

  const initW = containerEl.clientWidth || window.innerWidth;
  const initH = containerEl.clientHeight || window.innerHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(initW, initH);
  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const gPmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = gPmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(36, initW / Math.max(1, initH), 0.1, 120);
  camera.position.set(0, 6.4, 21.5);
  camera.lookAt(0, 0.15, 0);

  // Soft daylight poly-indie lighting
  const hemi = new THREE.HemisphereLight(0xf6fbff, 0x7d9961, 1.35);
  const sunKey = new THREE.DirectionalLight(0xfff7e6, 2.05);
  sunKey.position.set(11, 18, 12);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.width = 1024;
  sunKey.shadow.mapSize.height = 1024;
  sunKey.shadow.camera.near = 2;
  sunKey.shadow.camera.far = 42;
  const sBound = 9.5;
  sunKey.shadow.camera.left = -sBound;
  sunKey.shadow.camera.right = sBound;
  sunKey.shadow.camera.top = sBound;
  sunKey.shadow.camera.bottom = -sBound;
  sunKey.shadow.bias = -0.0005;

  const skyRim = new THREE.DirectionalLight(0x9bd2ff, 0.85);
  skyRim.position.set(-12, 8, -10);
  scene.add(hemi, sunKey, skyRim);

  // Deterministic pseudo-random helper so the island silhouette is sculpted cleanly
  let seed = 1337;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  const islandGroup = new THREE.Group();
  scene.add(islandGroup);

  const ISLAND_SIDES = 12;
  const TOP_RADIUS = 6.95;
  const ROCK_DEPTH = 4.6;

  // Shared radial rim jitter so grass cap and rocky cone seam match perfectly
  const rimScales = [];
  for (let i = 0; i < ISLAND_SIDES; i++) {
    rimScales.push(0.92 + rand() * 0.15);
  }

  // --- A. Faceted Rocky Cone Underside ---
  const rockBaseGeo = new THREE.CylinderGeometry(TOP_RADIUS * 0.99, 0.35, ROCK_DEPTH, ISLAND_SIDES, 4, false);
  const rockPos = rockBaseGeo.attributes.position;
  for (let i = 0; i < rockPos.count; i++) {
    const x = rockPos.getX(i);
    const y = rockPos.getY(i);
    const z = rockPos.getZ(i);
    const t = (ROCK_DEPTH * 0.5 - y) / ROCK_DEPTH; // 0 = top rim, 1 = bottom tip
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const angle = Math.atan2(z, x);
      const bin = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / ISLAND_SIDES)) % ISLAND_SIDES;
      // Slightly convex shoulder, tapered faceted tip
      const ringTaper = t < 0.08 ? 1.0 : t < 0.36 ? 0.94 : t < 0.7 ? 0.88 : 0.9;
      const jitter = t < 0.05 ? rimScales[bin] : rimScales[bin] * (0.86 + Math.sin(bin * 2.7 + t * 5.2) * 0.12) * ringTaper;
      rockPos.setX(i, x * jitter);
      rockPos.setZ(i, z * jitter);
      if (t > 0.08 && t < 0.98) {
        rockPos.setY(i, y + Math.cos(bin * 3.1 + t * 4.4) * 0.22);
      }
    } else if (y < 0) {
      rockPos.setY(i, y - 0.35);
    }
  }
  const rockGeo = rockBaseGeo.toNonIndexed();
  rockGeo.computeVertexNormals();
  const rockColorAttr = new Float32Array(rockGeo.attributes.position.count * 3);
  rockGeo.setAttribute("color", new THREE.BufferAttribute(rockColorAttr, 3));
  const rockMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true
  });
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.position.y = -ROCK_DEPTH * 0.5 - 0.08;
  rockMesh.receiveShadow = true;
  rockMesh.castShadow = true;
  islandGroup.add(rockMesh);

  // --- B. Faceted Grass Top Plateau ---
  const GRASS_H = 0.44;
  const grassBaseGeo = new THREE.CylinderGeometry(TOP_RADIUS * 1.015, TOP_RADIUS * 0.995, GRASS_H, ISLAND_SIDES, 1, false);
  const gPos = grassBaseGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const y = gPos.getY(i);
    const z = gPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const angle = Math.atan2(z, x);
      const bin = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / ISLAND_SIDES)) % ISLAND_SIDES;
      gPos.setX(i, x * rimScales[bin]);
      gPos.setZ(i, z * rimScales[bin]);
      // Very subtle grass mounding on outer rim, keep center flat for road & car
      if (y > 0) gPos.setY(i, y + Math.sin(bin * 1.9) * 0.045);
    }
  }
  const grassGeo = grassBaseGeo.toNonIndexed();
  grassGeo.computeVertexNormals();
  const grassColorAttr = new Float32Array(grassGeo.attributes.position.count * 3);
  grassGeo.setAttribute("color", new THREE.BufferAttribute(grassColorAttr, 3));
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true
  });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.position.y = GRASS_H * 0.5 - 0.14;
  grassMesh.receiveShadow = true;
  grassMesh.castShadow = true;
  islandGroup.add(grassMesh);

  const surfaceY = GRASS_H - 0.14; // ~0.30

  // --- C. Curved Asphalt Road Ribbon Sweeping Across the Island ---
  const roadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.2, surfaceY + 0.04, -2.5),
    new THREE.Vector3(-3.3, surfaceY + 0.04, -0.35),
    new THREE.Vector3(-0.35, surfaceY + 0.04, 1.55),
    new THREE.Vector3(2.8, surfaceY + 0.04, 1.35),
    new THREE.Vector3(6.2, surfaceY + 0.04, -0.15)
  ]);

  function buildRoadStrip(curve, halfWidth, yOffset, segs) {
    const verts = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const normal = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const l = pt.clone().addScaledVector(normal, -halfWidth);
      const r = pt.clone().addScaledVector(normal, halfWidth);
      verts.push(l.x, yOffset, l.z, r.x, yOffset, r.z);
      if (i < segs) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0xbac2ca, roughness: 0.9, flatShading: true });
  const shoulderMesh = new THREE.Mesh(buildRoadStrip(roadCurve, 1.38, surfaceY + 0.025, 34), shoulderMat);
  shoulderMesh.receiveShadow = true;
  islandGroup.add(shoulderMesh);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.85, flatShading: true });
  const roadMesh = new THREE.Mesh(buildRoadStrip(roadCurve, 1.18, surfaceY + 0.045, 34), roadMat);
  roadMesh.receiveShadow = true;
  islandGroup.add(roadMesh);

  // Subtle dashed center line (visible & extra crisp in Cyber theme)
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe6edf5, transparent: true, opacity: 0.65 });
  const dashGroup = new THREE.Group();
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const pt = roadCurve.getPointAt(t);
    const tan = roadCurve.getTangentAt(t);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.56), dashMat);
    dash.position.set(pt.x, surfaceY + 0.06, pt.z);
    dash.rotation.y = Math.atan2(tan.x, tan.z);
    dashGroup.add(dash);
  }
  islandGroup.add(dashGroup);

  // --- D. Cute Low-Poly Rounded Trees, Bushes, and Pebbles ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8c623c, roughness: 0.95, flatShading: true });
  const leafPaletteValley = [0xa4e650, 0x8fd642, 0xb8f068, 0x77c43c];
  const leafMats = leafPaletteValley.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, metalness: 0.0, flatShading: true })
  );
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x88cf42, roughness: 0.9, flatShading: true });
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xd9e0da, roughness: 0.95, flatShading: true });

  function isSafeFromRoad(x, z, minClearance = 2.0) {
    for (let i = 0; i <= 20; i++) {
      const p = roadCurve.getPointAt(i / 20);
      if (Math.hypot(x - p.x, z - p.z) < minClearance) return false;
    }
    return true;
  }

  function addLowPolyTree(x, z, scale = 1, matIdx = 0) {
    const tree = new THREE.Group();
    const trunkH = 0.95 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, trunkH, 6), trunkMat);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    tree.add(trunk);

    const crownMain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56 * scale, 0), leafMats[matIdx % leafMats.length]);
    crownMain.position.set(0, trunkH + 0.34 * scale, 0);
    crownMain.rotation.set(rand() * 2, rand() * 2, rand() * 2);
    crownMain.castShadow = true;
    crownMain.receiveShadow = true;
    tree.add(crownMain);

    if (scale > 0.88) {
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.36 * scale, 0),
        leafMats[(matIdx + 1) % leafMats.length]
      );
      puff.position.set((rand() - 0.5) * 0.45 * scale, trunkH + 0.14 * scale, (rand() - 0.5) * 0.4 * scale);
      puff.castShadow = true;
      tree.add(puff);
    }

    tree.position.set(x, surfaceY, z);
    islandGroup.add(tree);
  }

  const treeSpots = [
    [-4.3, -4.0, 1.05], [-2.5, -4.4, 0.9], [-0.4, -4.2, 1.18], [1.4, -3.5, 0.85],
    [3.1, -3.8, 1.02], [4.6, -2.5, 0.95], [1.9, -1.6, 1.12], [-1.3, -2.1, 0.92],
    [-3.7, -2.3, 0.8], [-2.8, 2.9, 0.88], [0.4, 4.3, 0.86], [2.9, 4.0, 0.94],
    [4.5, 2.6, 0.78], [-4.4, 2.0, 0.82]
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    if (isSafeFromRoad(tx, tz, 1.95) && Math.hypot(tx, tz) < TOP_RADIUS * 0.84) {
      addLowPolyTree(tx, tz, sc, idx);
    }
  });

  // Scattered low-poly shrubs & pebbles
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 2.0 + rand() * 3.8;
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad;
    if (!isSafeFromRoad(px, pz, 1.65)) continue;
    if (i % 2 === 0) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + rand() * 0.16, 0), bushMat);
      bush.scale.set(1.2, 0.78, 1.0);
      bush.position.set(px, surfaceY + 0.1, pz);
      bush.castShadow = true;
      islandGroup.add(bush);
    } else {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + rand() * 0.14, 0), pebbleMat);
      rock.scale.set(1.3, 0.58, 1.0);
      rock.position.set(px, surfaceY + 0.06, pz);
      rock.rotation.y = rand() * Math.PI;
      islandGroup.add(rock);
    }
  }

  // --- E. Fluffy Low-Poly Floating Clouds ---
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true
  });
  const clouds = [];
  function createLowPolyCloud(x, y, z, s) {
    const g = new THREE.Group();
    const parts = [
      [0, 0, 0, 0.65],
      [-0.58, -0.1, 0.06, 0.45],
      [0.58, -0.08, -0.04, 0.48],
      [0.18, 0.28, 0.05, 0.42]
    ];
    parts.forEach(([ox, oy, oz, r]) => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), cloudMat);
      puff.position.set(ox, oy, oz);
      puff.scale.set(1.15, 0.85, 0.95);
      g.add(puff);
    });
    g.scale.setScalar(s);
    g.position.set(x, y, z);
    scene.add(g);
    clouds.push({ group: g, baseAngle: Math.atan2(z, x), radius: Math.hypot(x, z), baseY: y, speed: 0.04 + rand() * 0.05, phase: rand() * Math.PI * 2 });
  }
  createLowPolyCloud(-6.5, 4.3, -3.8, 1.05);
  createLowPolyCloud(6.2, 4.8, -5.2, 0.92);
  createLowPolyCloud(0.8, 5.4, -7.2, 0.82);

  // --- F. Theme Vertex Painter ---
  function paintFacetedVertices(geo, paletteHexes, heightMin, heightMax, isGrass) {
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const avgY = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const t = Math.max(0, Math.min(1, (avgY - heightMin) / Math.max(0.001, heightMax - heightMin)));
      const pick = isGrass
        ? paletteHexes[Math.floor((Math.sin(i * 0.73) * 0.5 + 0.5) * paletteHexes.length) % paletteHexes.length]
        : paletteHexes[Math.min(paletteHexes.length - 1, Math.floor((1 - t) * paletteHexes.length))];
      c.setHex(pick);
      // Slight per-triangle brightness shift for handcrafted poly-indie pop
      const shift = 0.93 + ((Math.sin(i * 1.91) * 0.5 + 0.5) * 0.14);
      c.multiplyScalar(shift);
      for (let k = 0; k < 3; k++) {
        col.setXYZ(i + k, c.r, c.g, c.b);
      }
    }
    col.needsUpdate = true;
  }

  function setTheme(themeName) {
    if (themeName === "alpine") {
      paintFacetedVertices(rockGeo, [0x7e838c, 0x676d77, 0x4f5661, 0x3f4652], -ROCK_DEPTH * 0.5, ROCK_DEPTH * 0.5, false);
      paintFacetedVertices(grassGeo, [0xdbe8d8, 0xbcd4c2, 0x9ec4ad, 0xeef5ef], -GRASS_H * 0.5, GRASS_H * 0.5, true);
      roadMat.color.setHex(0x5d6673);
      shoulderMat.color.setHex(0xb8c3cf);
      dashMat.color.setHex(0xf4f8fc);
      dashMat.opacity = 0.7;
      leafMats.forEach((m, i) => m.color.setHex([0x6ba68e, 0x558d79, 0x82bba3, 0x467665][i]));
      bushMat.color.setHex(0x5f947e);
      cloudMat.color.setHex(0xf7fbff);
      hemi.color.setHex(0xeaf4ff);
      hemi.groundColor.setHex(0x697685);
      sunKey.color.setHex(0xfff1dc);
      sunKey.intensity = 2.0;
      skyRim.color.setHex(0x88b8ef);
      skyRim.intensity = 1.05;
    } else if (themeName === "cyber") {
      paintFacetedVertices(rockGeo, [0x2a2448, 0x201a3a, 0x17122c, 0x100b21], -ROCK_DEPTH * 0.5, ROCK_DEPTH * 0.5, false);
      paintFacetedVertices(grassGeo, [0x25405c, 0x1e3550, 0x2a4e6b, 0x192e46], -GRASS_H * 0.5, GRASS_H * 0.5, true);
      roadMat.color.setHex(0x1f2233);
      shoulderMat.color.setHex(0x00d9ff);
      dashMat.color.setHex(0xff52c9);
      dashMat.opacity = 0.92;
      leafMats.forEach((m, i) => m.color.setHex([0x00b8d9, 0x5f59ff, 0x2cd4b2, 0x8b46ff][i]));
      bushMat.color.setHex(0x00a896);
      cloudMat.color.setHex(0x514780);
      hemi.color.setHex(0x9ceeff);
      hemi.groundColor.setHex(0x3a1868);
      sunKey.color.setHex(0xd4f7ff);
      sunKey.intensity = 1.65;
      skyRim.color.setHex(NEON_MAGENTA);
      skyRim.intensity = 1.35;
    } else {
      // Default "valley": vibrant low-poly island matching Image 1!
      paintFacetedVertices(rockGeo, [0xc4a57c, 0xa8875f, 0x8b6c48, 0x6f5336], -ROCK_DEPTH * 0.5, ROCK_DEPTH * 0.5, false);
      paintFacetedVertices(grassGeo, [0xbcf065, 0xa8e050, 0x99d643, 0xc9f473], -GRASS_H * 0.5, GRASS_H * 0.5, true);
      roadMat.color.setHex(0x8c959f);
      shoulderMat.color.setHex(0xc2cad1);
      dashMat.color.setHex(0xffffff);
      dashMat.opacity = 0.62;
      leafMats.forEach((m, i) => m.color.setHex(leafPaletteValley[i]));
      bushMat.color.setHex(0x86cf42);
      cloudMat.color.setHex(0xffffff);
      hemi.color.setHex(0xf4fbff);
      hemi.groundColor.setHex(0x829f5e);
      sunKey.color.setHex(0xfff8ea);
      sunKey.intensity = 2.05;
      skyRim.color.setHex(0x9bd2ff);
      skyRim.intensity = 0.9;
    }
  }

  setTheme("valley");

  // --- G. Player Kart Mounted Right on the Curved Road ---
  const kartAnchor = new THREE.Group();
  const roadMidPt = roadCurve.getPointAt(0.5);
  const roadMidTan = roadCurve.getTangentAt(0.5);
  kartAnchor.position.set(roadMidPt.x, surfaceY + 0.055, roadMidPt.z);
  kartAnchor.rotation.y = Math.atan2(roadMidTan.x, roadMidTan.z);
  islandGroup.add(kartAnchor);

  let currentRig = null;
  let lastConfig = null;

  function enableCastShadows(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  function setKart(config) {
    lastConfig = { ...config };
    const keyStr = `${config.chassis}|${config.paint}|${config.hat}`;
    if (currentRig && currentRig.configKey === keyStr) return;
    if (currentRig) kartAnchor.remove(currentRig.root);
    currentRig = createKartRig(config);
    currentRig.root.scale.setScalar(1.06);
    enableCastShadows(currentRig.root);
    kartAnchor.add(currentRig.root);
  }

  preloadAllModels().then(() => {
    if (lastConfig) {
      if (currentRig) kartAnchor.remove(currentRig.root);
      currentRig = createKartRig(lastConfig);
      currentRig.root.scale.setScalar(1.06);
      enableCastShadows(currentRig.root);
      kartAnchor.add(currentRig.root);
    }
  });

  // --- H. Interactive Drag-to-Orbit + Gentle Auto Rotation ---
  let dragActive = false;
  let dragLastX = 0;
  let dragYawOffset = 0;
  let lastInteractionTime = 0;

  renderer.domElement.style.cursor = "grab";
  renderer.domElement.addEventListener("pointerdown", (e) => {
    dragActive = true;
    dragLastX = e.clientX;
    lastInteractionTime = performance.now();
    renderer.domElement.style.cursor = "grabbing";
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragActive) return;
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    dragYawOffset += dx * 0.009;
    lastInteractionTime = performance.now();
  });
  window.addEventListener("pointerup", () => {
    dragActive = false;
    renderer.domElement.style.cursor = "grab";
  });

  function render(timeSec) {
    const w = containerEl.clientWidth || window.innerWidth;
    const h = containerEl.clientHeight || window.innerHeight;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) ||
        renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) {
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    // Offset look-at slightly left on wide screens so island sits nicely beside the left sidebar!
    const wide = w >= 860;
    const camX = wide ? -1.4 : 0;
    const camZ = wide ? 21.2 : 24.5;
    camera.position.set(camX, 6.2, camZ);
    camera.lookAt(wide ? -1.85 : 0, 0.25, 0);

    // Smoothly auto-rotate when user isn't dragging
    const idleFor = (performance.now() - lastInteractionTime) / 1000;
    if (!dragActive && idleFor > 1.2) {
      dragYawOffset += 0.0038;
    }

    islandGroup.rotation.y = dragYawOffset + Math.PI * 0.08;
    islandGroup.position.y = Math.sin(timeSec * 1.15) * 0.16;

    // Drift fluffy clouds gently around the sky
    for (const c of clouds) {
      const a = c.baseAngle + timeSec * c.speed;
      c.group.position.x = Math.cos(a) * c.radius;
      c.group.position.z = Math.sin(a) * c.radius;
      c.group.position.y = c.baseY + Math.sin(timeSec * 0.9 + c.phase) * 0.18;
      c.group.rotation.y = -a;
    }

    if (currentRig) {
      animateKartRig(currentRig, { speedRatio: 0.25, steer: Math.sin(timeSec * 0.7) * 0.08, status: "normal", dt: 0.016, timeSec });
    }
    renderer.render(scene, camera);
  }

  return { setKart, setTheme, render };
}

// ==================== 2. FULL-SCREEN 3D CYBERPUNK RACETRACK ====================

function createRace3D(containerEl) {
  if (!containerEl || !canUseWebGL()) return null;

  let webglLost = false;
  const initW = window.innerWidth;
  const initH = window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(initW, initH);

  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    webglLost = true;
  });

  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  let currentTheme = "cyber"; // "cyber" | "alpine" | "valley"
  const cyberSkyTex = createCyberSkyTexture();
  const alpineSkyTex = createAlpineSkyTexture();
  const fogCyber = new THREE.Color(0x0c0521);
  const fogOverdrive = new THREE.Color(0x3a0730);
  const fogAlert = new THREE.Color(0x450516);
  const fogAlpine = new THREE.Color(0xd5c9b8);
  const fogAlpineOverdrive = new THREE.Color(0xe6a76e);
  const fogValley = new THREE.Color(0x9db3d8); // Exact Antonio-R1/racing-js sky-blue fog
  const fogValleyOverdrive = new THREE.Color(0xe8c48d);
  scene.background = cyberSkyTex;
  scene.fog = new THREE.FogExp2(fogCyber.getHex(), 0.0115);

  // Exact Antonio-R1/racing-js Atmospheric GLSL Sky Dome & Sun Halo Shader
  const valleySunDir = new THREE.Vector3(5000, 3000, -2500).normalize();
  const valleySkyUniforms = {
    sunPosition: { value: valleySunDir.clone().multiplyScalar(5000) },
    uTime: { value: 0 }
  };
  const valleySkyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(195, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      uniforms: valleySkyUniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main () {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        }`,
      fragmentShader: `
        varying vec3 vWorldPosition;
        uniform vec3 sunPosition;
        uniform float uTime;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        void main () {
          vec3 dir = normalize(vWorldPosition - cameraPosition);
          vec3 sunDir = normalize(sunPosition);
          // Exact racing-js sky blue base: vec4(69/255, 69/255, 1.0) blended smoothly into horizon fog
          vec3 baseSky = vec3(69.0/255.0, 92.0/255.0, 1.0);
          vec3 horizonCol = vec3(0.616, 0.702, 0.847); // 0x9db3d8
          vec3 col = mix(horizonCol, baseSky, smoothstep(0.0, 0.55, max(0.0, dir.y)));

          // 5-octave procedural fBm drifting clouds matching sky.js
          if (dir.y > 0.02) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.025, 0.0);
            float f = 0.0;
            float amp = 0.5;
            float freq = 1.0;
            for (int i = 0; i < 5; i++) {
              f += abs(vnoise(uv * freq) * 2.0 - 1.0) * amp;
              freq *= 2.0;
              amp *= 0.5;
            }
            float cloudMask = smoothstep(0.28, 0.78, f) * smoothstep(0.02, 0.25, dir.y);
            col = mix(col, vec3(0.97, 0.98, 1.0), cloudMask * 0.68);
          }

          // Exact sun disc & atmospheric halo from racing-js sky.js
          float cosSun = dot(dir, sunDir);
          float tmp = smoothstep(0.975, 1.0, cosSun);
          float sun = smoothstep(0.9990, 1.0, cosSun);
          col.r += sun + 0.25 * tmp;
          col.g += sun + 0.25 * tmp;
          col.b -= 0.5 * sun + 0.25 * tmp;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`
    })
  );
  valleySkyMesh.visible = false;
  scene.add(valleySkyMesh);

  // Real IBL Environment reflections (gives cars glossy clearcoat sky reflections & sheen on wet asphalt!)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(60, initW / initH, 0.2, 210);
  camera.position.set(0, 3.35, 6.8);
  camera.lookAt(0, 1.6, -24);

  // Real half-resolution UnrealBloomPass so neon glows crisply without lagging phones!
  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, initW >> 1), Math.max(1, initH >> 1)),
      0.58,  // strength — crisp neon glow without washing out foreground
      0.38,  // radius
      0.82   // threshold — only bright emissives, sun, taillights & arches bloom
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (_err) {
    composer = null;
  }

  // Cyberpunk Neon Three-Point Lighting
  const hemi = new THREE.HemisphereLight(0x8be9ff, 0x3b1054, 1.25);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xffd6ec, 1.35);
  keyLight.position.set(10, 22, 18);
  keyLight.castShadow = true;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 34;
  keyLight.shadow.camera.bottom = -20;
  scene.add(keyLight);

  const cyanBounce = new THREE.DirectionalLight(NEON_CYAN, 0.48);
  cyanBounce.position.set(-22, 10, -14);
  const magBounce = new THREE.DirectionalLight(NEON_MAGENTA, 0.52);
  magBounce.position.set(22, 12, -20);
  scene.add(cyanBounce, magBounce);

  // Giant Segmented Synthwave Sun hovering cleanly in the central canyon gap
  const sunGroup = new THREE.Group();
  const sunMat = new THREE.MeshBasicMaterial({
    map: createSynthwaveSunTexture(),
    transparent: true,
    fog: false
  });
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), sunMat);
  sunGroup.add(sunDisc);

  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(19, 22, 48),
    new THREE.MeshBasicMaterial({
      color: NEON_MAGENTA,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      fog: false
    })
  );
  haloRing.position.z = -1;
  sunGroup.add(haloRing);
  sunGroup.position.set(0, 22, -138);
  scene.add(sunGroup);

  // Distant rolling Alpine mountain foothills (smooth rounded ridges matching M / DRIVE)
  const alpineHorizonGroup = new THREE.Group();
  const mtnMatFar = new THREE.MeshLambertMaterial({ color: 0x4c5856 });
  const mtnMatNear = new THREE.MeshLambertMaterial({ color: 0x5d6854 });
  for (let i = 0; i < 11; i++) {
    const rad = 36 + (i % 3) * 14;
    const h = 16 + (i % 4) * 5;
    const ridge = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      i % 2 === 0 ? mtnMatFar : mtnMatNear
    );
    ridge.scale.set(1.45, h / rad, 0.55);
    ridge.position.set(-150 + i * 30, -2, -138 - (i % 2) * 18);
    alpineHorizonGroup.add(ridge);
  }
  alpineHorizonGroup.visible = false;
  scene.add(alpineHorizonGroup);

  // Infinite Scrolling Ground Plane (MeshLambertMaterial receives real shadows from buildings & trees!)
  const gridTex = createSynthGridTexture();
  const alpineTurfTex = createAlpineTurfTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: gridTex, color: 0xffffff });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.06, -90);
  ground.receiveShadow = true;
  scene.add(ground);

  // Alpine Motorsport Shared Materials & Textures
  const motorsportBannerTex = createMotorsportBannerTexture("TYPEKART MOTORSPORT");
  const chevronTex = createChevronTexture();
  const marker50Tex = createDistanceMarkerTexture(50);
  const marker100Tex = createDistanceMarkerTexture(100);
  const armcoMat = new THREE.MeshStandardMaterial({ color: 0xcbd2db, roughness: 0.42, metalness: 0.55 });
  const steelPostMat = new THREE.MeshStandardMaterial({ color: 0x555c66, roughness: 0.6, metalness: 0.4 });
  const alpineCurbRed = new THREE.MeshLambertMaterial({ color: 0xd92f2b });
  const alpineCurbWhite = new THREE.MeshLambertMaterial({ color: 0xf4f5f7 });
  const alpineTrunkMat = new THREE.MeshLambertMaterial({ color: 0x5c4632 });
  const alpineLeafMatA = new THREE.MeshLambertMaterial({ color: 0x4f633b });
  const alpineLeafMatB = new THREE.MeshLambertMaterial({ color: 0x627343 });
  const gantryDarkMat = new THREE.MeshStandardMaterial({ color: 0x191c22, roughness: 0.5, metalness: 0.4 });
  const alpineGroups = [];
  const cyberGroups = [];
  const valleyGroups = [];
  const valleyTreeSlots = [];

  // --- ANTONIO-R1/RACING-JS VALLEY SCENERY, TEXTURES & SHADERS ---
  const texLoader = new THREE.TextureLoader();
  // Seamless photorealistic fine-grain motorsport asphalt CanvasTexture (zero blotchy seams!)
  const rjsTarmacTex = (() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");

    // Clean sunlit warm-gray asphalt base
    ctx.fillStyle = "#52565f";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle darkened tire-wear tracks in all 3 driving lanes (seamlessly vertical!)
    const laneXs = [92, 256, 420];
    laneXs.forEach((lx) => {
      [-28, 28].forEach((off) => {
        const g = ctx.createLinearGradient(lx + off - 22, 0, lx + off + 22, 0);
        g.addColorStop(0.0, "rgba(32, 34, 40, 0)");
        g.addColorStop(0.5, "rgba(32, 34, 40, 0.22)");
        g.addColorStop(1.0, "rgba(32, 34, 40, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(lx + off - 22, 0, 44, 512);
      });
    });

    // Crisp fine-grain mineral aggregate speckle (tile-safe)
    let seed = 13379;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 18000; i++) {
      const x = Math.floor(rand() * 512);
      const y = Math.floor(rand() * 512);
      const bright = rand() > 0.5;
      const v = bright ? 98 + Math.floor(rand() * 34) : 48 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgba(${v},${v},${v + 4},0.28)`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp painted white outer edge lines (continuous vertically -> zero segment gap!)
    ctx.fillStyle = "rgba(238, 241, 246, 0.88)";
    ctx.fillRect(10, 0, 9, 512);
    ctx.fillRect(493, 0, 9, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.repeat.set(1, 1);
    return tex;
  })();

  // Seamless natural sunlit meadow grass texture for the left valley floor
  const valleyMeadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#3c6825";
    ctx.fillRect(0, 0, 256, 256);

    let s = 4421;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 6500; i++) {
      const x = Math.floor(rand() * 256);
      const y = Math.floor(rand() * 256);
      const tone = rand();
      ctx.fillStyle = tone > 0.66
        ? "rgba(96, 134, 48, 0.36)"
        : tone > 0.33
          ? "rgba(44, 82, 26, 0.36)"
          : "rgba(116, 138, 60, 0.25)";
      ctx.fillRect(x, y, 2, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    return tex;
  })();

  const valleyGravelMat = new THREE.MeshLambertMaterial({ color: 0x8a6f4d, side: THREE.DoubleSide });
  const valleyShoulderMat = new THREE.MeshLambertMaterial({ color: 0x6a5d4a, side: THREE.DoubleSide });
  const valleyGrassBaseMat = new THREE.MeshLambertMaterial({ color: 0x2f5e1e });
  const valleyHillMat = new THREE.MeshLambertMaterial({ color: 0x356920 });
  const valleyHouseWalls = [0xeae3d2, 0xd8c6a8, 0xcfd6de, 0xe5c1b3];
  const valleyRoofColors = [0x9e3b2e, 0x4b5563, 0x8a5233];

  // Official Three.js Water Shader (exact params from racing-js race_world.js)
  let valleyWater = null;
  try {
    const waterNormals = texLoader.load("/models/racingjs/waternormals.jpg", (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    valleyWater = new Water(new THREE.PlaneGeometry(340, 280), {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals,
      waterColor: 0x001e0f,
      sunColor: 0xffffff,
      sunDirection: valleySunDir.clone(),
      distortionScale: 3.7,
      fog: true
    });
    valleyWater.rotation.x = -Math.PI / 2;
    valleyWater.position.set(175, -0.35, -75); // Scenic river/lake flanking right side of highway
    valleyWater.visible = false;
    scene.add(valleyWater);
  } catch (_err) {
    valleyWater = null;
  }

  // Lush rolling green valley hills (left side + far horizon) matching racing-js
  const valleyHorizonGroup = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const rad = 32 + (i % 4) * 12;
    const h = 18 + (i % 3) * 10;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      valleyHillMat
    );
    hill.scale.set(1.5, h / rad, 0.72);
    hill.position.set(-155 + i * 24, -1.5, -138 - (i % 2) * 16);
    valleyHorizonGroup.add(hill);
  }
  valleyHorizonGroup.visible = false;
  scene.add(valleyHorizonGroup);

  // Exact Wind-Swaying Grass Blade Shader (from Antonio-R1/racing-js scenery.js!)
  const grassUniforms = {
    time: { value: 0 },
    fadeDistance: { value: 68 },
    fogColor: { value: new THREE.Color(0x9db3d8) },
    fogNear: { value: 28 },
    fogFar: { value: 145 },
    colorBase: { value: new THREE.Color(0.16, 0.31, 0.09) },
    colorTip1: { value: new THREE.Color(0.28, 0.44, 0.14) },
    colorTip2: { value: new THREE.Color(0.36, 0.50, 0.18) }
  };
  const bladeGeo = new THREE.BufferGeometry();
  const bladeVerts = new Float32Array([
    -0.09, 0.0, 0.0,   0.09, 0.0, 0.0,   0.0, 0.68, 0.0,
     0.0, 0.0, -0.09,  0.0, 0.0, 0.09,   0.0, 0.56, 0.0
  ]);
  const bladeBend = new Float32Array([0, 0, 1, 0, 0, 1]);
  bladeGeo.setAttribute("position", new THREE.BufferAttribute(bladeVerts, 3));
  bladeGeo.setAttribute("bend", new THREE.BufferAttribute(bladeBend, 1));
  bladeGeo.computeVertexNormals();

  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float time;
      uniform float fadeDistance;
      uniform vec3 colorBase;
      uniform vec3 colorTip1;
      uniform vec3 colorTip2;
      attribute float bend;
      varying vec3 vColor;
      varying float vFogDepth;
      void main () {
        vec4 origin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float camDist = distance(origin.xyz, cameraPosition);
        float fade = 1.0 - smoothstep(0.55 * fadeDistance, fadeDistance, camDist);
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position * fade, 1.0);
        float phase = 0.35 * origin.x + 0.45 * origin.z;
        float gust = 0.6 + 0.4 * sin(0.4 * time + 0.03 * origin.x + 0.05 * origin.z);
        float swayX = sin(1.7 * time + phase) + 0.4 * sin(3.9 * time + 1.7 * phase);
        float swayZ = 0.8 * sin(1.4 * time + 1.3 * phase + 1.0);
        float amp = 0.16 * bend * fade * gust;
        worldPos.x += amp * (swayX + 0.5);
        worldPos.z += amp * (swayZ + 0.3);
        vec4 mvPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
        vFogDepth = -mvPos.z;
        float h = fract(sin(dot(origin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vColor = mix(colorBase, mix(colorTip1, colorTip2, h), 0.25 + 0.75 * bend);
      }`,
    fragmentShader: `
      uniform vec3 fogColor;
      uniform float fogNear;
      uniform float fogFar;
      varying vec3 vColor;
      varying float vFogDepth;
      void main () {
        float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
        gl_FragColor = vec4(mix(vColor, fogColor, fogFactor), 1.0);
      }`
  });

  const GRASS_COUNT = 520;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
  const grassSeeds = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < GRASS_COUNT; i++) {
    // Keep swaying grass blades on the LEFT green meadow bank (lake is on the right!)
    const gx = -(10.2 + Math.random() * 26);
    const gz = 14 - Math.random() * 110;
    const gs = 0.55 + Math.random() * 0.65;
    grassSeeds.push({ x: gx, z: gz, s: gs, r: Math.random() * Math.PI });
    dummy.position.set(gx, 0, gz);
    dummy.rotation.y = grassSeeds[i].r;
    dummy.scale.setScalar(gs);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  grassMesh.visible = false;
  scene.add(grassMesh);

  function buildValleyHouse(idx) {
    const g = new THREE.Group();
    const w = 4.2 + (idx % 3) * 1.1;
    const h = 3.2 + (idx % 2) * 1.3;
    const d = 4.5;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: valleyHouseWalls[idx % valleyHouseWalls.length] })
    );
    body.position.y = h / 2;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.76, 2.2, 4),
      new THREE.MeshLambertMaterial({ color: valleyRoofColors[idx % valleyRoofColors.length] })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 1.05;
    g.add(body, roof);
    return g;
  }

  function buildAlpineTree(scale = 1.0) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.2, 6), alpineTrunkMat);
    trunk.position.y = 1.1;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), alpineLeafMatA);
    crown.scale.set(1.15, 0.85, 1.15);
    crown.position.y = 3.1;
    const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), alpineLeafMatB);
    sub.position.set(1.1, 2.7, 0.4);
    t.add(trunk, crown, sub);
    t.scale.setScalar(scale);
    return t;
  }

  // Shared Neon Window Materials for real downloaded Kenney Skyscraper GLBs!
  const cyberTowerMats = [
    new THREE.MeshStandardMaterial({
      color: 0x0a071b,
      emissive: 0xffffff,
      emissiveMap: createCyberWindowTexture("#00f5ff", "#ff2a85"),
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.85
    }),
    new THREE.MeshStandardMaterial({
      color: 0x0d061f,
      emissive: 0xffffff,
      emissiveMap: createCyberWindowTexture("#ff2a85", "#ffc824"),
      emissiveIntensity: 0.68,
      roughness: 0.22,
      metalness: 0.85
    }),
    new THREE.MeshStandardMaterial({
      color: 0x080a20,
      emissive: 0xffffff,
      emissiveMap: createCyberWindowTexture("#8b5cf6", "#00f5ff"),
      emissiveIntensity: 0.76,
      roughness: 0.28,
      metalness: 0.82
    })
  ];

  const billboardTextures = [
    createBillboardTexture("TYPEKART", "#00f5ff", "#09041f"),
    createBillboardTexture("OVERDRIVE", "#ff2a85", "#1f0418"),
    createBillboardTexture("APEX GP", "#ffc824", "#1b1203"),
    createBillboardTexture("BOOST!", "#00f59b", "#041c13")
  ];

  // Shared Highway Materials
  const SEG_LEN = 7;
  const SEG_COUNT = 24;
  const roadW = 14.0;

  const asphaltMatA = new THREE.MeshStandardMaterial({ color: 0x262b42, roughness: 0.22, metalness: 0.68 });
  const asphaltMatB = new THREE.MeshStandardMaterial({ color: 0x1f2438, roughness: 0.24, metalness: 0.68 });
  const railCyanMat = new THREE.MeshBasicMaterial({ color: NEON_CYAN });
  const railMagMat = new THREE.MeshBasicMaterial({ color: NEON_MAGENTA });
  const laneGlowMat = new THREE.MeshBasicMaterial({ color: 0xb9f7ff });
  const archDarkMat = new THREE.MeshStandardMaterial({ color: 0x120f24, roughness: 0.35, metalness: 0.8 });
  const neonStripMats = [];

  const segments = [];
  const citySlots = []; // Populated with real skyscraper GLBs once loaded!
  const archSlots = []; // Populated with gate-complex.glb once loaded!
  const lightSlots = []; // Populated with light-curved.glb once loaded!
  const billboardSlots = []; // Populated with billboard.glb once loaded!

  function addFallbackTower(parent, side, idx) {
    const h = 18 + (idx % 5) * 9;
    const w = 6 + (idx % 3) * 2.5;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), cyberTowerMats[idx % cyberTowerMats.length]);
    box.position.set(side * (roadW / 2 + 12 + (idx % 3) * 4), h / 2, 0);
    box.name = "fallback-tower";
    parent.add(box);
  }

  for (let i = 0; i < SEG_COUNT; i++) {
    const seg = new THREE.Group();
    const isAlt = i % 2 === 0;

    // Wet reflective dark asphalt deck (switches material in Alpine GP mode)
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roadW, SEG_LEN + 0.08),
      (isAlt ? asphaltMatA : asphaltMatB).clone()
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.receiveShadow = true;
    seg.add(roadMesh);

    const segCyber = new THREE.Group();
    const segAlpine = new THREE.Group();
    const segValley = new THREE.Group();
    seg.add(segCyber, segAlpine, segValley);
    cyberGroups.push(segCyber);
    alpineGroups.push(segAlpine);
    valleyGroups.push(segValley);

    // --- ANTONIO-R1/RACING-JS VALLEY SEGMENT PROPS ---
    [-1, 1].forEach((side) => {
      // Seamless overlapping gravel shoulder & embankment (zero notch gaps between segments!)
      const gravel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, SEG_LEN + 0.45), valleyGravelMat);
      gravel.position.set(side * (roadW / 2 + 1.05), 0.01, 0);
      gravel.receiveShadow = true;
      segValley.add(gravel);

      const emb = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, SEG_LEN + 0.45), valleyShoulderMat);
      emb.position.set(side * (roadW / 2 + 2.85), -0.06, 0);
      emb.rotation.z = side * -0.16;
      segValley.add(emb);
    });

    // Real racing-js tree.glb mount points on left green bank & lakeside margin
    if (i % 2 === 0) {
      const tSlotL = new THREE.Group();
      tSlotL.position.set(-(roadW / 2 + 7.5 + (i % 4) * 4.5), 0, 0);
      segValley.add(tSlotL);
      valleyTreeSlots.push({ group: tSlotL, scale: 0.9 + (i % 3) * 0.35, rot: i * 1.3 });
    }
    if (i % 4 === 1) {
      // Keep shoreline edge trees off the water surface (on the narrow right bank)
      const tSlotR = new THREE.Group();
      tSlotR.position.set(roadW / 2 + 2.9, 0, 0);
      segValley.add(tSlotR);
      valleyTreeSlots.push({ group: tSlotR, scale: 0.78 + (i % 2) * 0.2, rot: i * 2.1 });
    }
    // Village houses on the left valley bank matching scenery.js
    if (i % 8 === 3) {
      const house = buildValleyHouse(i);
      house.position.set(-(roadW / 2 + 18 + (i % 3) * 4), 0, 0);
      house.rotation.y = 0.25;
      segValley.add(house);
    }

    // --- CYBERPUNK SEGMENT PROPS ---
    const curbMat = isAlt ? railCyanMat : railMagMat;
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, SEG_LEN), curbMat);
      curb.position.set(side * (roadW / 2 + 0.22), 0.14, 0);
      segCyber.add(curb);

      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, SEG_LEN), archDarkMat);
      shoulder.position.set(side * (roadW / 2 + 1.05), 0.06, 0);
      segCyber.add(shoulder);
    });

    // Crisp dashed lane dividers (shared across both themes)
    if (isAlt) {
      [-2.35, 2.35].forEach((lx) => {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, SEG_LEN * 0.56), laneGlowMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.02, 0);
        seg.add(dash);
      });
    }

    // --- ALPINE GP (M / DRIVE) SEGMENT PROPS ---
    [-1, 1].forEach((side) => {
      // Crisp motorsport white track edge line
      const edgeLine = new THREE.Mesh(new THREE.PlaneGeometry(0.24, SEG_LEN + 0.05), alpineCurbWhite);
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(side * (roadW / 2 - 0.35), 0.015, 0);
      segAlpine.add(edgeLine);

      // Thin alternating red/white motorsport apex curb
      const aCurb = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.09, SEG_LEN),
        isAlt ? alpineCurbRed : alpineCurbWhite
      );
      aCurb.position.set(side * (roadW / 2 + 0.36), 0.045, 0);
      segAlpine.add(aCurb);

      // Double-bar Armco steel guardrail + fence posts
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, SEG_LEN + 0.08), armcoMat);
      railBar.position.set(side * (roadW / 2 + 2.2), 0.72, 0);
      segAlpine.add(railBar);

      if (isAlt) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), steelPostMat);
        post.position.set(side * (roadW / 2 + 2.25), 0.52, 0);
        segAlpine.add(post);
      }

      // Clustered Alpine trees outside the circuit guardrails
      if (i % 2 === 0) {
        const tree = buildAlpineTree(0.9 + ((i + (side > 0 ? 1 : 0)) % 3) * 0.25);
        tree.position.set(side * (roadW / 2 + 12 + (i % 4) * 5.2), 0, 0);
        segAlpine.add(tree);
      }
      if (i % 3 === 1) {
        const farTree = buildAlpineTree(1.25 + (i % 2) * 0.35);
        farTree.position.set(side * (roadW / 2 + 28 + (i % 3) * 6.5), 0, 0);
        segAlpine.add(farTree);
      }
    });

    // Black/White <<< Chevron Corner Board every 6 segments
    if (i % 6 === 2) {
      const side = i % 12 === 2 ? -1 : 1;
      const chevBoard = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 1.25, 0.18),
        new THREE.MeshBasicMaterial({ map: chevronTex })
      );
      chevBoard.position.set(side * (roadW / 2 + 2.9), 1.95, 0);
      chevBoard.rotation.y = side < 0 ? 0.38 : -0.38;
      segAlpine.add(chevBoard);
    }

    // Crisp 50 / 100 Distance Marker Boards on right shoulder
    if (i % 8 === 4) {
      const markerTex = i % 16 === 4 ? marker100Tex : marker50Tex;
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.98, 0.12),
        new THREE.MeshBasicMaterial({ map: markerTex })
      );
      marker.position.set(roadW / 2 + 2.95, 1.5, 0);
      segAlpine.add(marker);
    }

    // Sleek Motorsport Overhead Banner Gantry every 10 segments
    if (i % 10 === 5) {
      [-1, 1].forEach((side) => {
        const gPost = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.8, 0.45), gantryDarkMat);
        gPost.position.set(side * (roadW / 2 + 2.1), 3.4, 0);
        segAlpine.add(gPost);
      });
      const gBanner = new THREE.Mesh(
        new THREE.BoxGeometry(roadW + 4.8, 1.65, 0.42),
        new THREE.MeshBasicMaterial({ map: motorsportBannerTex })
      );
      gBanner.position.set(0, 6.45, 0);
      segAlpine.add(gBanner);
    }

    // Skyscraper GLB mount points (wide central canyon so the synthwave sun glows unobstructed!)
    [-1, 1].forEach((side) => {
      const slot = new THREE.Group();
      addFallbackTower(slot, side, i + (side > 0 ? 2 : 0));
      segCyber.add(slot);
      citySlots.push({ group: slot, side, index: i, scaleMul: 1.0 + (i % 3) * 0.28, xDist: roadW / 2 + 16 + (i % 3) * 4.0 });

      // Taller outer skyline row every 2nd segment for parallax depth!
      if (i % 2 === 0) {
        const backSlot = new THREE.Group();
        addFallbackTower(backSlot, side, i + 4);
        segCyber.add(backSlot);
        citySlots.push({ group: backSlot, side, index: i + 3, scaleMul: 1.55 + (i % 4) * 0.25, xDist: roadW / 2 + 32 + (i % 2) * 5 });
      }
    });

    // Curved Cyberpunk Streetlight GLB mount points every 2 segments
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        const lSlot = new THREE.Group();
        lSlot.position.set(side * (roadW / 2 + 1.6), 0, 0);
        lSlot.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        segCyber.add(lSlot);
        lightSlots.push({ group: lSlot, side, index: i });
      });
    }

    // Massive Overhead Sci-Fi Cyber Arch every 6 segments
    if (i % 6 === 3) {
      const archSlot = new THREE.Group();
      const stripMat = new THREE.MeshBasicMaterial({ color: i % 12 === 3 ? NEON_CYAN : NEON_MAGENTA });
      neonStripMats.push(stripMat);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(roadW + 2.8, 0.28, 0.34), stripMat);
      strip.position.set(0, 7.6, 0);
      archSlot.add(strip);

      // Left/right glowing pylon accent bars
      [-1, 1].forEach((side) => {
        const pBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 7.6, 0.26), stripMat);
        pBar.position.set(side * (roadW / 2 + 1.45), 3.8, 0);
        archSlot.add(pBar);
      });

      segCyber.add(archSlot);
      archSlots.push({ group: archSlot, index: i, stripMat });
    }

    // Trackside Glowing Hologram Billboards every 8 segments
    if (i % 8 === 1) {
      const side = i % 16 === 1 ? -1 : 1;
      const bSlot = new THREE.Group();
      bSlot.position.set(side * (roadW / 2 + 5.8), 0, 0);
      bSlot.rotation.y = side < 0 ? 0.35 : -0.35;

      const screenMat = new THREE.MeshBasicMaterial({
        map: billboardTextures[Math.floor(i / 8) % billboardTextures.length],
        side: THREE.DoubleSide
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.7), screenMat);
      screen.position.set(0, 5.4, 0.85);
      bSlot.add(screen);

      segCyber.add(bSlot);
      billboardSlots.push({ group: bSlot, index: i });
    }

    seg.position.z = 22 - i * SEG_LEN;
    seg.userData = {
      index: i,
      roadMesh,
      baseColor: isAlt ? 0x262b42 : 0x1f2438,
      alpineColor: isAlt ? 0x525761 : 0x484d57
    };
    scene.add(seg);
    segments.push(seg);
  }

  // Animated Flying Cyberpunk Traffic (Speeders & Hover Racers swooping between towers!)
  const flyers = [];
  const flyerGroup = new THREE.Group();
  scene.add(flyerGroup);
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Group();
    const trailMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? NEON_CYAN : NEON_MAGENTA });
    const trail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 4.2), trailMat);
    trail.position.z = 2.4;
    f.add(trail);

    const dir = i % 2 === 0 ? 1 : -1; // half fly toward horizon, half fly past camera!
    f.position.set(
      (i % 2 === 0 ? -1 : 1) * (10 + (i % 4) * 5.5),
      9 + (i % 3) * 5.5,
      -10 - i * 18
    );
    f.rotation.y = dir > 0 ? Math.PI : 0;
    flyerGroup.add(f);
    flyers.push({ group: f, dir, speed: 24 + (i % 3) * 11, baseY: f.position.y, phase: i * 1.1 });
  }

  // Floating Cyber Rain / Energy Sparks streaming toward the camera
  const RAIN_COUNT = 260;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 44;
    rainPos[i * 3 + 1] = 0.8 + Math.random() * 18;
    rainPos[i * 3 + 2] = 10 - Math.random() * 130;
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({
      color: NEON_CYAN,
      size: 0.22,
      transparent: true,
      opacity: 0.72
    })
  );
  scene.add(rainPoints);

  // Swap fallback boxes with ALL 10 real downloaded CC0 Cyberpunk GLB models once loaded!
  preloadAllModels().then(() => {
    // 1. Skyscraper towers
    const towerTemplates = SKYSCRAPER_KEYS.map((k) => modelCache.get(k)).filter(Boolean);
    if (towerTemplates.length > 0) {
      citySlots.forEach((slot) => {
        const old = slot.group.getObjectByName("fallback-tower");
        if (old) slot.group.remove(old);

        const tpl = towerTemplates[slot.index % towerTemplates.length];
        const tower = tpl.clone(true);
        const box = new THREE.Box3().setFromObject(tower);
        const sizeY = Math.max(0.1, box.max.y - box.min.y);
        const normScale = (16 * slot.scaleMul) / sizeY;
        tower.scale.setScalar(normScale);

        const mat = cyberTowerMats[slot.index % cyberTowerMats.length];
        tower.traverse((child) => {
          if (child.isMesh) {
            child.material = mat;
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });

        const fitted = new THREE.Box3().setFromObject(tower);
        tower.position.set(slot.side * slot.xDist, -fitted.min.y, 0);
        tower.rotation.y = (slot.index % 4) * (Math.PI / 2);
        slot.group.add(tower);
      });
    }

    // 2. Curved Streetlights with glowing cyan tips
    const lightTpl = modelCache.get("streetLight");
    if (lightTpl) {
      lightSlots.forEach((slot) => {
        const lamp = lightTpl.clone(true);
        lamp.scale.setScalar(4.4);
        const bulbMat = new THREE.MeshBasicMaterial({ color: slot.side < 0 ? NEON_CYAN : NEON_MAGENTA });
        lamp.traverse((child) => {
          if (child.isMesh) {
            child.material = archDarkMat;
          }
        });
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.28), bulbMat);
        tip.position.set(0, 5.2, 1.3);
        lamp.add(tip);
        slot.group.add(lamp);
      });
    }

    // 3. Sci-Fi Overhead Cyber Gate Arches
    const gateTpl = modelCache.get("cyberGate");
    if (gateTpl) {
      archSlots.forEach((slot) => {
        const gate = gateTpl.clone(true);
        gate.scale.set(5.4, 3.6, 2.2);
        gate.traverse((child) => {
          if (child.isMesh) {
            child.material = archDarkMat;
          }
        });
        const fitted = new THREE.Box3().setFromObject(gate);
        gate.position.y = -fitted.min.y;
        slot.group.add(gate);
      });
    }

    // 4. Trackside Billboards
    const bbTpl = modelCache.get("billboard");
    if (bbTpl) {
      billboardSlots.forEach((slot) => {
        const bb = bbTpl.clone(true);
        bb.scale.setScalar(2.6);
        bb.traverse((child) => {
          if (child.isMesh) child.material = archDarkMat;
        });
        slot.group.add(bb);
      });
    }

    // 5. Flying Cyberpunk Hovercraft / Speeders
    const speederTpl = modelCache.get("speeder");
    const racerTpl = modelCache.get("craftRacer");
    flyers.forEach((flyer, idx) => {
      const tpl = idx % 2 === 0 ? speederTpl : racerTpl;
      if (!tpl) return;
      const ship = tpl.clone(true);
      ship.scale.setScalar(1.35);
      const glowHex = idx % 2 === 0 ? NEON_CYAN : NEON_MAGENTA;
      ship.traverse((child) => {
        if (child.isMesh) {
          child.material = new THREE.MeshStandardMaterial({
            color: 0x16112b,
            emissive: glowHex,
            emissiveIntensity: 0.45,
            roughness: 0.2,
            metalness: 0.85
          });
        }
      });
      flyer.group.add(ship);
    });

    // 6. Antonio-R1/racing-js real tree.glb models for Valley Shader theme
    const vTreeTpl = modelCache.get("valleyTree");
    if (vTreeTpl) {
      valleyTreeSlots.forEach((slot) => {
        const tree = vTreeTpl.clone(true);
        const box = new THREE.Box3().setFromObject(tree);
        const h = Math.max(0.1, box.max.y - box.min.y);
        tree.scale.setScalar((7.2 * slot.scale) / h);
        const fitted = new THREE.Box3().setFromObject(tree);
        tree.position.y = -fitted.min.y;
        tree.rotation.y = slot.rot;
        slot.group.add(tree);
      });
    }
  });

  // Floating 3D Neon Mystery / Cursed Mimic Cube ahead of the player
  const itemBoxGroup = new THREE.Group();
  const itemCubeMat = new THREE.MeshStandardMaterial({
    color: NEON_GOLD,
    roughness: 0.2,
    metalness: 0.4,
    emissive: NEON_GOLD,
    emissiveIntensity: 0.85
  });
  const itemCube = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.55), itemCubeMat);
  const itemWire = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 1.74, 1.74),
    new THREE.MeshBasicMaterial({ color: NEON_CYAN, wireframe: true })
  );
  itemBoxGroup.add(itemCube, itemWire);
  itemBoxGroup.visible = false;
  scene.add(itemBoxGroup);

  let playerRig = null;
  const rivalRigs = new Map();
  let scrollZ = 0;

  // Wire all 6 custom Blender 5.3 PBR theme worlds with enhanced backgrounds!
  const extraWorlds = createExtraThemeWorlds({
    scene,
    segments,
    roadW,
    SEG_LEN,
    SEG_COUNT,
    loadModel,
    valleyWater,
    ground,
    groundMat,
    hemi,
    keyLight,
    cyanBounce,
    magBounce,
    renderer,
    bloomPass,
    rjsTarmacTex
  });

  function ensurePlayerRig(kartConfig) {
    const key = `${kartConfig.chassis}|${kartConfig.paint}|${kartConfig.hat}|${modelCache.has("realCar") ? "real" : "kart"}`;
    if (playerRig && playerRig.configKey === key) return;
    if (playerRig) scene.remove(playerRig.root);
    playerRig = createKartRig(kartConfig);
    if (playerRig.ring) playerRig.ring.visible = currentTheme === "cyber" || currentTheme === "orbital";
    scene.add(playerRig.root);
  }

  function resize(w, h) {
    const width = Math.max(1, w || window.innerWidth);
    const height = Math.max(1, h || window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (composer) composer.setSize(width, height);
    if (bloomPass) bloomPass.resolution.set(Math.max(1, width >> 1), Math.max(1, height >> 1));
  }

  function applyTheme(themeName) {
    const isExtra = extraWorlds.isExtraTheme(themeName);
    currentTheme = isExtra
      ? themeName
      : themeName === "alpine" ? "alpine" : themeName === "valley" ? "valley" : "cyber";
    const isAlpine = currentTheme === "alpine";
    const isValley = currentTheme === "valley";
    const isCyber = currentTheme === "cyber";

    for (const g of cyberGroups) g.visible = isCyber;
    for (const g of alpineGroups) g.visible = isAlpine;
    for (const g of valleyGroups) g.visible = isValley;

    valleySkyMesh.visible = isValley;
    valleyHorizonGroup.visible = isValley;
    grassMesh.visible = isValley;
    sunGroup.visible = isCyber;
    alpineHorizonGroup.visible = isAlpine;
    flyerGroup.visible = isCyber;
    rainPoints.visible = isCyber;

    if (isExtra) {
      extraWorlds.applyExtraTheme(currentTheme);
    } else {
      extraWorlds.hideAllExtraThemes();
      ground.visible = true;
      if (valleyWater) {
        valleyWater.visible = isValley;
        if (isValley) {
          valleyWater.position.set(175, -0.35, -75);
          valleyWater.material.uniforms.waterColor.value.setHex(0x001e0f);
        }
      }

      scene.background = isValley ? fogValley : isAlpine ? alpineSkyTex : cyberSkyTex;
      scene.fog.density = isValley ? 0.0058 : isAlpine ? 0.0068 : 0.0115;
      scene.fog.color.copy(isValley ? fogValley : isAlpine ? fogAlpine : fogCyber);

      if (isValley) {
        groundMat.map = valleyMeadowTex;
        groundMat.color.setHex(0xffffff);
        groundMat.emissive.setHex(0x000000);
        groundMat.emissiveMap = null;
        groundMat.emissiveIntensity = 0;
        ground.position.x = -175;
      } else {
        groundMat.map = isAlpine ? alpineTurfTex : gridTex;
        groundMat.color.setHex(0xffffff);
        groundMat.emissive.setHex(isCyber ? 0xffffff : 0x000000);
        groundMat.emissiveMap = isCyber ? gridTex : null;
        groundMat.emissiveIntensity = isCyber ? 0.65 : 0;
        ground.position.x = 0;
      }
      groundMat.needsUpdate = true;

      if (isValley) {
        hemi.color.setHex(0xd7e4f8);
        hemi.groundColor.setHex(0x4c6b3a);
        hemi.intensity = 0.55;
        keyLight.color.setHex(0xfff9ee);
        keyLight.intensity = 2.25;
        keyLight.position.set(28, 34, -14);
        cyanBounce.intensity = 0.0;
        magBounce.intensity = 0.0;
        scene.environmentIntensity = 0.85;
        renderer.toneMappingExposure = 1.04;
      } else {
        hemi.color.setHex(isAlpine ? 0xeaf2fb : 0x8be9ff);
        hemi.groundColor.setHex(isAlpine ? 0x7c765a : 0x3b1054);
        hemi.intensity = isAlpine ? 1.15 : 1.3;
        keyLight.color.setHex(isAlpine ? 0xffe6c2 : 0xffd6ec);
        keyLight.intensity = isAlpine ? 2.15 : 1.55;
        keyLight.position.set(isAlpine ? -26 : 10, isAlpine ? 15 : 22, isAlpine ? 12 : 18);
        cyanBounce.color.setHex(NEON_CYAN);
        magBounce.color.setHex(NEON_MAGENTA);
        cyanBounce.intensity = isAlpine ? 0.15 : 0.55;
        magBounce.intensity = isAlpine ? 0.1 : 0.6;
        scene.environmentIntensity = isAlpine ? 0.72 : 0.65;
        renderer.toneMappingExposure = isAlpine ? 0.96 : 1.12;
      }

      for (const seg of segments) {
        const m = seg.userData.roadMesh.material;
        m.map = isValley ? rjsTarmacTex : null;
        m.roughness = isValley ? 0.82 : isAlpine ? 0.74 : 0.22;
        m.metalness = isValley ? 0.05 : isAlpine ? 0.1 : 0.72;
        m.envMapIntensity = isValley ? 0.22 : isAlpine ? 0.32 : 1.25;
        m.needsUpdate = true;
      }
    }

    const extraFlame = extraWorlds.getFlameColors(currentTheme);
    const syncRigTheme = (rig) => {
      if (!rig) return;
      if (rig.flameMat && rig.outerMat) {
        if (extraFlame) {
          rig.flameMat.color.setHex(extraFlame[0]);
          rig.outerMat.color.setHex(extraFlame[1]);
        } else {
          rig.flameMat.color.setHex(isCyber ? 0x00f5ff : isValley ? 0xfff0aa : 0xe8fbff);
          rig.outerMat.color.setHex(isCyber ? 0xff2a85 : isValley ? 0xff7b29 : 0x00a8e8);
        }
      }
      if (rig.ring) rig.ring.visible = isCyber || currentTheme === "orbital";
    };
    syncRigTheme(playerRig);
    for (const rig of rivalRigs.values()) syncRigTheme(rig);
  }

  // Initialize default theme visibility
  applyTheme(currentTheme);

  function renderFrame(state) {
    if (webglLost) return { ok: false, labels: [] };

    // Keep WebGL viewport tightly matched to container dimensions on resize/mobile
    const cw = containerEl.clientWidth || window.innerWidth;
    const ch = containerEl.clientHeight || window.innerHeight;
    if (cw > 0 && ch > 0) {
      const targetW = Math.round(cw * renderer.getPixelRatio());
      const targetH = Math.round(ch * renderer.getPixelRatio());
      if (renderer.domElement.width !== targetW || renderer.domElement.height !== targetH) {
        resize(cw, ch);
      }
    }

    const {
      dt = 0.016,
      timeSec = 0,
      overdrive = false,
      myKartConfig,
      myDistance = 0,
      mySpeedKmh = 0,
      myStatus = "normal",
      mySteer = 0,
      myLaneX = 0,
      rivals = [],
      activeSpecial = null
    } = state;

    ensurePlayerRig(myKartConfig || { chassis: "street", paint: "vermilion", hat: "visor" });
    const isExtra = extraWorlds.isExtraTheme(currentTheme);
    const isAlpine = currentTheme === "alpine";
    const isValley = currentTheme === "valley";
    const isCyber = currentTheme === "cyber";
    const extraFlame = extraWorlds.getFlameColors(currentTheme);
    if (playerRig && playerRig.flameMat && playerRig.outerMat) {
      if (extraFlame) {
        playerRig.flameMat.color.setHex(extraFlame[0]);
        playerRig.outerMat.color.setHex(extraFlame[1]);
      } else {
        playerRig.flameMat.color.setHex(isCyber ? 0x00f5ff : isValley ? 0xfff0aa : 0xe8fbff);
        playerRig.outerMat.color.setHex(isCyber ? 0xff2a85 : isValley ? 0xff7b29 : 0x00a8e8);
      }
    }

    // Reactive fog & bloom scaled cleanly per theme
    const isHit = myStatus === "spinout" || myStatus === "bomb" || myStatus === "reverse";
    const speedRatio = Math.max(0.06, Math.min(1.5, mySpeedKmh / 138));
    const worldStep = speedRatio * dt * 38;
    scrollZ += worldStep;
    const curve = Math.sin(scrollZ * 0.022) * 0.72;

    if (isExtra) {
      extraWorlds.updateExtraTheme(currentTheme, {
        dt, timeSec, worldStep, speedRatio, curve, overdrive, isHit, fogAlert, myStatus
      });
    } else {
      const targetFog = isValley
        ? (isHit ? fogAlert : overdrive ? fogValleyOverdrive : fogValley)
        : isAlpine
          ? (isHit ? fogAlert : overdrive ? fogAlpineOverdrive : fogAlpine)
          : (isHit ? fogAlert : overdrive ? fogOverdrive : fogCyber);
      scene.fog.color.lerp(targetFog, 0.08);
      if (bloomPass) {
        bloomPass.strength = isValley
          ? (overdrive ? 0.14 : 0.03)
          : isAlpine
            ? (overdrive ? 0.18 : myStatus === "boost" ? 0.08 : 0.04)
            : (overdrive ? 0.88 : myStatus === "boost" ? 0.72 : 0.56);
      }
    }

    // Lock ground plane texture scroll 1:1 to physical worldStep (+Z) so ground NEVER slips against buildings!
    // PlaneGeometry(380, 380) rotated -PI/2 maps +Y UV -> -Z world; +Z travel requires offset.y += worldStep * repeat.y / 380.
    gridTex.offset.y += (worldStep * gridTex.repeat.y) / 380;
    alpineTurfTex.offset.y += (worldStep * alpineTurfTex.repeat.y) / 380;
    if (isValley) {
      valleyMeadowTex.offset.y += (worldStep * valleyMeadowTex.repeat.y) / 380;
      valleySkyUniforms.uTime.value = timeSec;
      grassUniforms.time.value = timeSec;
      grassUniforms.fogColor.value.copy(scene.fog.color);
      if (valleyWater && valleyWater.material && valleyWater.material.uniforms.time) {
        valleyWater.material.uniforms.time.value += dt * 0.75;
      }
      // Recycle instanced grass tufts along the scrolling valley banks
      for (let i = 0; i < GRASS_COUNT; i++) {
        const gs = grassSeeds[i];
        gs.z += worldStep;
        if (gs.z > 16) gs.z -= 115;
        dummy.position.set(gs.x, 0, gs.z);
        dummy.rotation.y = gs.r;
        dummy.scale.setScalar(gs.s);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
      }
      grassMesh.instanceMatrix.needsUpdate = true;
    }

    // Advance endless treadmill road segments
    for (const seg of segments) {
      seg.position.z += worldStep;
      if (seg.position.z > 24) {
        seg.position.z -= SEG_COUNT * SEG_LEN;
      }
      const depthFactor = Math.max(0, -seg.position.z / 100);
      seg.position.x = curve * depthFactor * depthFactor * 14;

      const baseHex = (isValley || isExtra) ? 0xffffff : isAlpine ? seg.userData.alpineColor : seg.userData.baseColor;
      const targetRoadHex = overdrive
        ? OVERDRIVE_BANDS[(seg.userData.index + Math.floor(timeSec * 6)) % OVERDRIVE_BANDS.length]
        : baseHex;
      seg.userData.roadMesh.material.color.setHex(targetRoadHex);
      seg.userData.roadMesh.material.emissive.setHex(overdrive ? targetRoadHex : 0x000000);
      seg.userData.roadMesh.material.emissiveIntensity = overdrive ? (isCyber || currentTheme === "orbital" ? 0.35 : 0.16) : 0;
    }

    // Track horizon curve on distant ridges
    alpineHorizonGroup.position.x = curve * 16;
    valleyHorizonGroup.position.x = curve * 14;

    // Pulse overhead cyber arch neon strips!
    neonStripMats.forEach((m, idx) => {
      if (overdrive) {
        m.color.setHex(OVERDRIVE_BANDS[(idx + Math.floor(timeSec * 8)) % OVERDRIVE_BANDS.length]);
      } else {
        m.color.setHex((idx + Math.floor(timeSec * 1.4)) % 2 === 0 ? NEON_CYAN : NEON_MAGENTA);
      }
    });

    // Keep segmented synthwave sun dead-center at the canyon vanishing point!
    const farCurveX = curve * 1.45 * 1.45 * 14;
    sunGroup.position.x = farCurveX * 0.6;
    haloRing.rotation.z = timeSec * 0.25;

    // Animate flying hovercraft traffic between the skyscrapers
    for (const f of flyers) {
      f.group.position.z += (f.dir * f.speed + worldStep * 32) * dt;
      f.group.position.y = f.baseY + Math.sin(timeSec * 2.2 + f.phase) * 0.85;
      if (f.group.position.z > 24) f.group.position.z = -140 - Math.random() * 20;
      if (f.group.position.z < -165) f.group.position.z = 22;
    }

    // Stream glowing cyber rain / energy particles past the camera
    const posArr = rainGeo.attributes.position.array;
    const rainStep = (18 + speedRatio * 55) * dt;
    for (let i = 0; i < RAIN_COUNT; i++) {
      let rz = posArr[i * 3 + 2] + rainStep;
      if (rz > 12) {
        rz = -125;
        posArr[i * 3] = (Math.random() - 0.5) * 44;
        posArr[i * 3 + 1] = 0.8 + Math.random() * 18;
      }
      posArr[i * 3 + 2] = rz;
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Update player kart in foreground
    const targetPlayerX = THREE.MathUtils.clamp(myLaneX * 3.4, -4.4, 4.4);
    playerRig.root.position.x = THREE.MathUtils.lerp(playerRig.root.position.x, targetPlayerX, 0.14);
    playerRig.root.position.z = 0;
    animateKartRig(playerRig, { speedRatio, steer: mySteer + curve * 0.3, status: myStatus, dt, timeSec });

    // Dynamic FOV punch & subtle shake when sabotaged
    const shake = isHit ? Math.sin(timeSec * 52) * 0.14 : 0;
    const targetFov = 58 + Math.min(18, speedRatio * 12) + (myStatus === "boost" ? 6 : 0) + (overdrive ? 4 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.08);
    camera.updateProjectionMatrix();
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, playerRig.root.position.x * 0.65, 0.1) + shake;
    camera.position.y = 3.35 + Math.sin(timeSec * 14) * (speedRatio * 0.03) + shake * 0.4;
    camera.lookAt(playerRig.root.position.x * 0.4 + curve * 2.2, 1.8, -24);

    // Floating Neon Mystery / Mimic Box ahead of the player
    if (activeSpecial && activeSpecial.fuseRatio > 0) {
      itemBoxGroup.visible = true;
      const isBait = activeSpecial.kind === "bait";
      const zPos = -5.5 - activeSpecial.fuseRatio * 16;
      const depth = Math.max(0, -zPos / 100);
      itemBoxGroup.position.set(
        (activeSpecial.lane || 0) * 2.4 + curve * depth * depth * 14,
        1.75 + Math.sin(timeSec * 7) * 0.25,
        zPos
      );
      itemBoxGroup.rotation.y += dt * 3.0;
      itemBoxGroup.rotation.x = Math.sin(timeSec * 3.2) * 0.24;

      const flicker = isBait && Math.sin(timeSec * 12) > 0.55;
      itemCubeMat.color.setHex(flicker ? NEON_VIOLET : NEON_GOLD);
      itemCubeMat.emissive.setHex(flicker ? NEON_MAGENTA : NEON_GOLD);
    } else {
      itemBoxGroup.visible = false;
    }

    // Update Rival 3D Karts & project nameplates
    const activeIds = new Set(rivals.map((r) => r.id));
    for (const [id, rig] of rivalRigs.entries()) {
      if (!activeIds.has(id)) {
        scene.remove(rig.root);
        rivalRigs.delete(id);
      }
    }

    const projectedLabels = [];
    const width = renderer.domElement.clientWidth || window.innerWidth;
    const height = renderer.domElement.clientHeight || window.innerHeight;

    rivals.forEach((rival, idx) => {
      const kCfg = rival.kart || { chassis: "wedge", paint: "cobalt", hat: "cone" };
      const key = `${kCfg.chassis}|${kCfg.paint}|${kCfg.hat}|${modelCache.has("realCar") ? "real" : "kart"}`;
      let rig = rivalRigs.get(rival.id);
      if (!rig || rig.configKey !== key) {
        if (rig) scene.remove(rig.root);
        rig = createKartRig(kCfg);
        scene.add(rig.root);
        rivalRigs.set(rival.id, rig);
      }
      if (rig.ring) rig.ring.visible = isCyber || currentTheme === "orbital";
      if (rig.flameMat && rig.outerMat) {
        if (extraFlame) {
          rig.flameMat.color.setHex(extraFlame[0]);
          rig.outerMat.color.setHex(extraFlame[1]);
        } else {
          rig.flameMat.color.setHex(isCyber ? 0x00f5ff : isValley ? 0xfff0aa : 0xe8fbff);
          rig.outerMat.color.setHex(isCyber ? 0xff2a85 : isValley ? 0xff7b29 : 0x00a8e8);
        }
      }

      const deltaM = (rival.distance || 0) - myDistance;
      const targetZ = THREE.MathUtils.clamp(-deltaM * 0.24, -76, 8);
      const laneOffsets = [-3.6, 3.6, -1.9, 1.9, -4.4, 4.4];
      const baseLaneX = laneOffsets[idx % laneOffsets.length];
      const depth = Math.max(0, -targetZ / 100);
      const targetX = baseLaneX + curve * depth * depth * 14;

      rig.root.position.z = THREE.MathUtils.lerp(rig.root.position.z, targetZ, 0.14);
      rig.root.position.x = THREE.MathUtils.lerp(rig.root.position.x, targetX, 0.12);
      rig.root.visible = rig.root.position.z < 5.5;

      animateKartRig(rig, {
        speedRatio: Math.min(1.3, (rival.speedKmh || 45) / 140),
        steer: curve * 0.35,
        status: rival.status || "normal",
        dt,
        timeSec
      });

      if (rig.root.visible && rig.root.position.z > -62) {
        const anchor = new THREE.Vector3(rig.root.position.x, rig.hatY + 1.05, rig.root.position.z);
        anchor.project(camera);
        if (anchor.z < 1) {
          projectedLabels.push({
            id: rival.id,
            name: rival.name,
            paint: kCfg.paint,
            status: rival.status,
            distance: rival.distance,
            x: (anchor.x * 0.5 + 0.5) * width,
            y: (-anchor.y * 0.5 + 0.5) * height
          });
        }
      }
    });

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    return { ok: true, labels: projectedLabels };
  }

  return {
    preloadAllModels,
    setTheme: applyTheme,
    resize,
    renderFrame,
    isLost: () => webglLost
  };
}

preloadAllModels();

window.TypeKart3D = {
  canUseWebGL,
  preloadAllModels,
  createGarage3D,
  createRace3D
};
window.dispatchEvent(new Event("typekart3d:ready"));
