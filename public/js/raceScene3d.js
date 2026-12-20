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
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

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
  craftRacer: "/models/cyber/craft-racer.glb"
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
const loader = new GLTFLoader();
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

function loadModel(key) {
  if (modelCache.has(key)) return Promise.resolve(modelCache.get(key));
  const url = MODEL_FILES[key];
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
    preloadPromise = Promise.all(Object.keys(MODEL_FILES).map(loadModel));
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

  // Deterministic pseudo-random glowing window grid
  let seed = (accentHex ^ (secondaryHex << 3)) >>> 0;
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

function createKartRig(config = {}) {
  const chassisId = MODEL_FILES[config.chassis] ? config.chassis : "street";
  const paintHex = PAINT_HEX[config.paint] || PAINT_HEX.vermilion;
  const hatId = config.hat || "visor";

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const template = modelCache.get(chassisId);
  const wheels = [];
  const frontWheels = [];
  let hatY = 1.45;

  if (template) {
    const clone = template.clone(true);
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

  // Glowing cyberpunk underglow rim beneath each kart
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.02, 1.36, 28),
    new THREE.MeshBasicMaterial({
      color: paintHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  // Subtle emissive rear taillight glow bar
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.12, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2a55 })
  );
  tailBar.position.set(0, 0.46, 1.26);
  bodyPivot.add(tailBar);

  // 3D Driver Hat
  const hatGroup = build3DHat(hatId, paintHex);
  hatGroup.position.set(0, hatY, 0.08);
  bodyPivot.add(hatGroup);

  // Twin Neon Exhaust Boost Flame Cones
  const flameGroup = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.85 });
  [-0.32, 0.32].forEach((fx) => {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 8), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(fx, 0.34, 1.42);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 8), flameMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(fx, 0.34, 1.32);
    flameGroup.add(outer, inner);
  });
  flameGroup.visible = false;
  bodyPivot.add(flameGroup);

  // Holographic Shield Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: NEON_CYAN, wireframe: true, transparent: true, opacity: 0.7 })
  );
  shieldMesh.position.y = 0.95;
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  // Hot Potato Bomb hovering above roof
  const bombGroup = new THREE.Group();
  const bombSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x201c2d, roughness: 0.35, metalness: 0.5 })
  );
  const bombSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc824 })
  );
  bombSpark.position.set(0.22, 0.45, 0);
  bombSpark.name = "bomb-spark";
  bombGroup.add(bombSphere, bombSpark);
  bombGroup.position.set(0, hatY + 0.68, 0.1);
  bombGroup.visible = false;
  bodyPivot.add(bombGroup);

  return {
    root,
    bodyPivot,
    wheels,
    frontWheels,
    hatGroup,
    flameGroup,
    shieldMesh,
    bombGroup,
    configKey: `${chassisId}|${config.paint || "vermilion"}|${hatId}`,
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

// ==================== 1. GARAGE 3D CYBER TURNTABLE ====================

function createGarage3D(containerEl) {
  if (!containerEl || !canUseWebGL()) return null;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(containerEl.clientWidth || 240, containerEl.clientHeight || 180);
  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    40,
    (containerEl.clientWidth || 240) / (containerEl.clientHeight || 180),
    0.1,
    50
  );
  camera.position.set(0, 2.25, 4.9);
  camera.lookAt(0, 0.65, 0);

  scene.add(new THREE.HemisphereLight(0xd9f7ff, 0x3b1866, 1.35));
  const cyanRim = new THREE.DirectionalLight(NEON_CYAN, 1.4);
  cyanRim.position.set(-4, 5, 4);
  const magRim = new THREE.DirectionalLight(NEON_MAGENTA, 1.3);
  magRim.position.set(5, 4, -3);
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(0, 7, 5);
  scene.add(cyanRim, magRim, key);

  // Dark obsidian cyber turntable plinth with glowing neon ring
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.9, 0.28, 32),
    new THREE.MeshStandardMaterial({ color: 0x161229, roughness: 0.35, metalness: 0.7 })
  );
  plinth.position.y = -0.14;
  scene.add(plinth);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.05, 8, 48),
    new THREE.MeshBasicMaterial({ color: NEON_CYAN })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.0;
  scene.add(rim);

  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  let currentRig = null;
  let lastConfig = null;

  function setKart(config) {
    lastConfig = { ...config };
    const keyStr = `${config.chassis}|${config.paint}|${config.hat}`;
    if (currentRig && currentRig.configKey === keyStr) return;
    if (currentRig) stageGroup.remove(currentRig.root);
    currentRig = createKartRig(config);
    stageGroup.add(currentRig.root);
  }

  preloadAllModels().then(() => {
    if (lastConfig) {
      if (currentRig) stageGroup.remove(currentRig.root);
      currentRig = createKartRig(lastConfig);
      stageGroup.add(currentRig.root);
    }
  });

  function render(timeSec) {
    const w = containerEl.clientWidth || 240;
    const h = containerEl.clientHeight || 180;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio())) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    stageGroup.rotation.y = timeSec * 0.75 + Math.PI * 0.85;
    if (currentRig) {
      animateKartRig(currentRig, { speedRatio: 0.4, steer: 0, status: "normal", dt: 0.016, timeSec });
    }
    renderer.render(scene, camera);
  }

  return { setKart, render };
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
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(initW, initH);

  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    webglLost = true;
  });

  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fogCyber = new THREE.Color(0x0c0521);
  const fogOverdrive = new THREE.Color(0x3a0730);
  const fogAlert = new THREE.Color(0x450516);
  scene.background = createCyberSkyTexture();
  scene.fog = new THREE.FogExp2(fogCyber.getHex(), 0.0115);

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
  keyLight.shadow.bias = -0.0015;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 90;
  keyLight.shadow.camera.left = -22;
  keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 24;
  keyLight.shadow.camera.bottom = -24;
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

  // Infinite Scrolling Synthwave Grid Ground Plane beneath the skyscrapers (extends well past camera)
  const gridTex = createSynthGridTexture();
  const groundMat = new THREE.MeshBasicMaterial({ map: gridTex, color: 0xffffff });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.06, -90);
  scene.add(ground);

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

  const asphaltMatA = new THREE.MeshStandardMaterial({ color: 0x111322, roughness: 0.24, metalness: 0.72 });
  const asphaltMatB = new THREE.MeshStandardMaterial({ color: 0x0c0e1c, roughness: 0.26, metalness: 0.72 });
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

    // Wet reflective dark asphalt deck
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roadW, SEG_LEN + 0.08),
      (isAlt ? asphaltMatA : asphaltMatB).clone()
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.receiveShadow = true;
    seg.add(roadMesh);

    // Alternating glowing Cyan / Magenta energy guard rails
    const curbMat = isAlt ? railCyanMat : railMagMat;
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, SEG_LEN), curbMat);
      curb.position.set(side * (roadW / 2 + 0.22), 0.14, 0);
      seg.add(curb);

      // Sleek dark shoulder apron
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, SEG_LEN), archDarkMat);
      shoulder.position.set(side * (roadW / 2 + 1.05), 0.06, 0);
      seg.add(shoulder);
    });

    // Crisp glowing lane dashes
    if (isAlt) {
      [-2.35, 2.35].forEach((lx) => {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, SEG_LEN * 0.56), laneGlowMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.02, 0);
        seg.add(dash);
      });
    }

    // Skyscraper GLB mount points (wide central canyon so the synthwave sun glows unobstructed!)
    [-1, 1].forEach((side) => {
      const slot = new THREE.Group();
      addFallbackTower(slot, side, i + (side > 0 ? 2 : 0));
      seg.add(slot);
      citySlots.push({ group: slot, side, index: i, scaleMul: 1.0 + (i % 3) * 0.28, xDist: roadW / 2 + 16 + (i % 3) * 4.0 });

      // Taller outer skyline row every 2nd segment for parallax depth!
      if (i % 2 === 0) {
        const backSlot = new THREE.Group();
        addFallbackTower(backSlot, side, i + 4);
        seg.add(backSlot);
        citySlots.push({ group: backSlot, side, index: i + 3, scaleMul: 1.55 + (i % 4) * 0.25, xDist: roadW / 2 + 32 + (i % 2) * 5 });
      }
    });

    // Curved Cyberpunk Streetlight GLB mount points every 2 segments
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        const lSlot = new THREE.Group();
        lSlot.position.set(side * (roadW / 2 + 1.6), 0, 0);
        lSlot.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        seg.add(lSlot);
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

      seg.add(archSlot);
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

      seg.add(bSlot);
      billboardSlots.push({ group: bSlot, index: i });
    }

    seg.position.z = 22 - i * SEG_LEN;
    seg.userData = { index: i, roadMesh, baseColor: isAlt ? 0x111322 : 0x0c0e1c };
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

  function ensurePlayerRig(kartConfig) {
    const key = `${kartConfig.chassis}|${kartConfig.paint}|${kartConfig.hat}`;
    if (playerRig && playerRig.configKey === key) return;
    if (playerRig) scene.remove(playerRig.root);
    playerRig = createKartRig(kartConfig);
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

    // Reactive cyberpunk fog & glow for Overdrive / Sabotage Alert
    const isHit = myStatus === "spinout" || myStatus === "bomb" || myStatus === "reverse";
    const targetFog = isHit ? fogAlert : overdrive ? fogOverdrive : fogCyber;
    scene.fog.color.lerp(targetFog, 0.08);
    if (bloomPass) {
      bloomPass.strength = overdrive ? 0.88 : myStatus === "boost" ? 0.72 : 0.56;
    }

    const speedRatio = Math.max(0.06, Math.min(1.5, mySpeedKmh / 138));
    const worldStep = speedRatio * dt * 38;
    scrollZ += worldStep;
    const curve = Math.sin(scrollZ * 0.022) * 0.72;

    // Scroll synthwave ground grid texture in sync with highway speed
    gridTex.offset.y -= worldStep * 0.065;

    // Advance endless treadmill road + skyscraper city segments
    for (const seg of segments) {
      seg.position.z += worldStep;
      if (seg.position.z > 24) {
        seg.position.z -= SEG_COUNT * SEG_LEN;
      }
      const depthFactor = Math.max(0, -seg.position.z / 100);
      seg.position.x = curve * depthFactor * depthFactor * 14;

      const targetRoadHex = overdrive
        ? OVERDRIVE_BANDS[(seg.userData.index + Math.floor(timeSec * 6)) % OVERDRIVE_BANDS.length]
        : seg.userData.baseColor;
      seg.userData.roadMesh.material.color.setHex(targetRoadHex);
      seg.userData.roadMesh.material.emissive.setHex(overdrive ? targetRoadHex : 0x000000);
      seg.userData.roadMesh.material.emissiveIntensity = overdrive ? 0.35 : 0;
    }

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
      const key = `${kCfg.chassis}|${kCfg.paint}|${kCfg.hat}`;
      let rig = rivalRigs.get(rival.id);
      if (!rig || rig.configKey !== key) {
        if (rig) scene.remove(rig.root);
        rig = createKartRig(kCfg);
        scene.add(rig.root);
        rivalRigs.set(rival.id, rig);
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
