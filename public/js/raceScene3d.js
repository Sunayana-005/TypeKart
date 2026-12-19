/**
 * public/js/raceScene3d.js
 * ------------------------
 * Hybrid Three.js 3D WebGL Renderer for TYPEKART using lightweight CC0 Kenney GLB models.
 * Automatically probes WebGL capability and gracefully falls back to 2D Canvas on
 * low-end or non-WebGL devices with zero crashes.
 */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_FILES = {
  street: "/models/kart-oobi.glb",
  wedge: "/models/race.glb",
  buggy: "/models/kart-ooli.glb",
  hover: "/models/race-future.glb",
  cart: "/models/kart-oodi.glb",
  oopi: "/models/kart-oopi.glb",
  oozi: "/models/kart-oozi.glb",
  cone: "/models/cone.glb",
  box: "/models/box.glb"
};

const PAINT_HEX = {
  vermilion: 0xdf3b2e,
  cobalt: 0x1e5dd8,
  marigold: 0xf2b705,
  emerald: 0x1b9a67,
  tangerine: 0xe96820,
  plum: 0x7d3ac1
};

const OVERDRIVE_BANDS = [0xdf3b2e, 0xe96820, 0xf2b705, 0x1b9a67, 0x1e5dd8, 0x7d3ac1];

// Shared GLB template cache across Garage turntable and Live Race scene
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
  const url = MODEL_FILES[key] || MODEL_FILES.street;
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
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

/**
 * Builds a clean 3D hat accessory mounted on top of the driver's head.
 */
function build3DHat(hatId, paintHex) {
  const group = new THREE.Group();
  if (hatId === "visor") return group;

  if (hatId === "crown") {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.3, metalness: 0.35 })
    );
    group.add(base);
  } else if (hatId === "cone") {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.62, 10),
      new THREE.MeshStandardMaterial({ color: 0xe96820, roughness: 0.5 })
    );
    cone.position.y = 0.2;
    group.add(cone);
  } else if (hatId === "propeller") {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1e5dd8, roughness: 0.5 })
    );
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.05, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.35 })
    );
    blade.position.y = 0.36;
    blade.name = "propeller-blade";
    group.add(cap, blade);
  } else if (hatId === "cat") {
    const earMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.45 });
    [-0.22, 0.22].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), earMat);
      ear.position.set(ex, 0.16, 0);
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      group.add(ear);
    });
  } else if (hatId === "mohawk") {
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.36, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xdf3b2e, roughness: 0.4 })
    );
    crest.position.y = 0.14;
    group.add(crest);
  }

  return group;
}

/**
 * Wraps a cloned Kenney GLB vehicle in a rig with spinning wheels, exhaust boost cones,
 * underglow paint rim, 3D hat, and chaos status visuals (shield dome / hot potato bomb).
 */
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
    // Kenney cars face +Z; rotate 180deg so they drive forward toward -Z!
    clone.rotation.y = Math.PI;
    const isFormula = chassisId === "wedge" || chassisId === "hover";
    const s = isFormula ? 1.18 : 1.32;
    clone.scale.set(s, s, s);

    // Subtle paint-matched material accent ring + find separate wheel child nodes
    clone.traverse((child) => {
      if (child.name && child.name.includes("wheel")) {
        wheels.push(child);
        if (child.name.includes("front")) frontWheels.push(child);
      }
    });

    // Ground the model cleanly onto y = 0
    const box = new THREE.Box3().setFromObject(clone);
    clone.position.y = -box.min.y;
    hatY = box.max.y - box.min.y + 0.05;
    bodyPivot.add(clone);
  } else {
    // Instant fallback boxy toy kart while GLB finishes loading
    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.7, 2.2),
      new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.45 })
    );
    fallback.position.y = 0.45;
    bodyPivot.add(fallback);
  }

  // Paint-matched racing under-ring so players immediately spot their chosen paint finish
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.32, 24),
    new THREE.MeshBasicMaterial({ color: paintHex, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  // 3D Driver Hat mounted cleanly above roof/head
  const hatGroup = build3DHat(hatId, paintHex);
  hatGroup.position.set(0, hatY, 0.08);
  bodyPivot.add(hatGroup);

  // Twin 3D Exhaust Boost Flame Cones
  const flameGroup = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf2b705 });
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xdf3b2e, transparent: true, opacity: 0.85 });
  [-0.36, 0.36].forEach((fx) => {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 8), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(fx, 0.36, 1.55);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.65, 8), flameMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(fx, 0.36, 1.45);
    flameGroup.add(outer, inner);
  });
  flameGroup.visible = false;
  bodyPivot.add(flameGroup);

  // Shield Dome (shown when 1st-place player earns Shield)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x1e5dd8, wireframe: true, transparent: true, opacity: 0.55 })
  );
  shieldMesh.position.y = 0.95;
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  // Hot Potato Bomb hovering right above the kart roof!
  const bombGroup = new THREE.Group();
  const bombSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x262530, roughness: 0.4, metalness: 0.4 })
  );
  const bombSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xf2b705 })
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
  // Spin all 4 real 3D wheels proportional to live speed!
  const wheelSpin = speedRatio * dt * 14;
  for (const w of rig.wheels) {
    w.rotation.x -= wheelSpin;
  }
  for (const fw of rig.frontWheels) {
    fw.rotation.y = THREE.MathUtils.clamp(-steer * 0.45, -0.45, 0.45);
  }

  // Spin propeller cap if equipped
  const prop = rig.hatGroup.getObjectByName("propeller-blade");
  if (prop) prop.rotation.y += dt * (8 + speedRatio * 18);

  // Dynamic exhaust boost flames
  const showFlames = speedRatio > 0.55 || status === "boost";
  rig.flameGroup.visible = showFlames;
  if (showFlames) {
    const fScale = (status === "boost" ? 1.55 : 0.75 + speedRatio * 0.5) + Math.sin(timeSec * 36) * 0.15;
    rig.flameGroup.scale.set(1, 1, fScale);
  }

  // Status effects
  rig.shieldMesh.visible = status === "shield";
  if (status === "shield") rig.shieldMesh.rotation.y += dt * 1.4;

  rig.bombGroup.visible = status === "bomb";
  if (status === "bomb") {
    rig.bombGroup.position.y = rig.hatY + 0.68 + Math.sin(timeSec * 16) * 0.12;
    const spark = rig.bombGroup.getObjectByName("bomb-spark");
    if (spark) {
      spark.rotation.y += dt * 12;
      const pulse = 0.8 + Math.sin(timeSec * 28) * 0.45;
      spark.scale.set(pulse, pulse, pulse);
    }
  }

  const targetScale = status === "shrunk" ? 0.52 : 1.0;
  rig.root.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);

  // Chassis rotation & bounce
  rig.bodyPivot.position.y = speedRatio > 0.08 ? Math.abs(Math.sin(timeSec * 20)) * 0.04 : 0;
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

/**
 * 1. Interactive 3D Garage Turntable Renderer (replaces 2D preview on Home Screen)
 */
function createGarage3D(containerEl) {
  if (!containerEl || !canUseWebGL()) return null;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(containerEl.clientWidth || 240, containerEl.clientHeight || 180);
  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, (containerEl.clientWidth || 240) / (containerEl.clientHeight || 180), 0.1, 50);
  camera.position.set(0, 2.3, 4.9);
  camera.lookAt(0, 0.65, 0);

  scene.add(new THREE.HemisphereLight(0xfffdf7, 0x7cb2ff, 1.4));
  const dir = new THREE.DirectionalLight(0xfff5d6, 1.9);
  dir.position.set(4, 7, 5);
  scene.add(dir);

  // Sunlit checkered turntable plinth
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.9, 0.28, 28),
    new THREE.MeshStandardMaterial({ color: 0xeae2cf, roughness: 0.7 })
  );
  plinth.position.y = -0.14;
  scene.add(plinth);

  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  let currentRig = null;
  let lastConfig = null;

  function setKart(config) {
    lastConfig = { ...config };
    const key = `${config.chassis}|${config.paint}|${config.hat}`;
    if (currentRig && currentRig.configKey === key) return;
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
      animateKartRig(currentRig, { speedRatio: 0.35, steer: 0, status: "normal", dt: 0.016, timeSec });
    }
    renderer.render(scene, camera);
  }

  return { setKart, render };
}

/**
 * 2. Full-Screen 3D Third-Person Racetrack Engine
 */
function createRace3D(containerEl) {
  if (!containerEl || !canUseWebGL()) return null;

  let webglLost = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight);

  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    webglLost = true;
  });

  containerEl.innerHTML = "";
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyDay = new THREE.Color(0x6db8f5);
  const fogDay = new THREE.Color(0xc9e8ff);
  const skyOverdrive = new THREE.Color(0xe87342);
  const fogOverdrive = new THREE.Color(0xf6b97a);

  scene.background = skyDay.clone();
  scene.fog = new THREE.Fog(fogDay.clone(), 42, 128);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 160);
  camera.position.set(0, 3.4, 6.4);
  camera.lookAt(0, 1.3, -16);

  // Bright Mario Kart daylight lighting (clean shadow bias prevents self-shadow striping)
  const hemi = new THREE.HemisphereLight(0xfffdf7, 0x49ae6a, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff5d6, 1.9);
  sun.position.set(16, 28, 14);
  sun.castShadow = true;
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 0.035;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 24;
  sun.shadow.camera.bottom = -24;
  scene.add(sun);

  // Endless emerald ground plane
  const groundMat = new THREE.MeshLambertMaterial({ color: 0x49ae6a });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -55);
  ground.receiveShadow = true;
  scene.add(ground);

  // Distant comic clouds
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xfffdf7 });
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), cloudMat);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 6), cloudMat);
    s2.position.set(2.1, -0.4, 0);
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), cloudMat);
    s3.position.set(-2.0, -0.5, 0);
    cg.add(s1, s2, s3);
    cg.position.set(-45 + i * 13, 18 + (i % 3) * 4, -75 - (i % 2) * 18);
    cloudGroup.add(cg);
  }
  scene.add(cloudGroup);

  // Scrolling Road Segments (treadmill pool of 24 segments x 6m = 144m visible highway)
  const SEG_LEN = 6;
  const SEG_COUNT = 24;
  const segments = [];
  const roadW = 13.5;

  const asphaltMatA = new THREE.MeshLambertMaterial({ color: 0x3f4552 });
  const asphaltMatB = new THREE.MeshLambertMaterial({ color: 0x353a46 });
  const curbRedMat = new THREE.MeshLambertMaterial({ color: 0xdf3b2e });
  const curbCreamMat = new THREE.MeshLambertMaterial({ color: 0xfff9eb });
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xf8f3e6 });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7d4e2d });
  const pineMatA = new THREE.MeshLambertMaterial({ color: 0x1b9a67 });
  const pineMatB = new THREE.MeshLambertMaterial({ color: 0x2bb67e });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x17161b });
  const bannerMat = new THREE.MeshLambertMaterial({ color: 0xf2b705 });

  function buildPineTree() {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.3, 6), trunkMat);
    trunk.position.y = 0.65;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.8, 7), pineMatA);
    c1.position.y = 2.4;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.3, 7), pineMatB);
    c2.position.y = 4.0;
    t.add(trunk, c1, c2);
    return t;
  }

  for (let i = 0; i < SEG_COUNT; i++) {
    const seg = new THREE.Group();
    const isAlt = i % 2 === 0;

    // Road tile
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roadW, SEG_LEN + 0.08),
      (isAlt ? asphaltMatA : asphaltMatB).clone()
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.receiveShadow = true;
    seg.add(roadMesh);

    // Alternating Red/Cream 3D rumble curbs
    const curbMat = isAlt ? curbRedMat : curbCreamMat;
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, SEG_LEN), curbMat);
      curb.position.set(side * (roadW / 2 + 0.55), 0.11, 0);
      seg.add(curb);
    });

    // Dashed lane dividers (3-lane road)
    if (isAlt) {
      [-2.25, 2.25].forEach((lx) => {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, SEG_LEN * 0.55), laneMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.02, 0);
        seg.add(dash);
      });
    }

    // Roadside pine trees every 2nd segment
    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        const tree = buildPineTree();
        tree.position.set(side * (roadW / 2 + 4.8 + (i % 3) * 1.4), 0, 0);
        seg.add(tree);
      });
    }

    // Grand Prix overhead gantry arch every 12 segments
    if (i % 12 === 6) {
      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.2, 0.55), postMat);
      leftPost.position.set(-(roadW / 2 + 1.3), 3.6, 0);
      const rightPost = leftPost.clone();
      rightPost.position.x = roadW / 2 + 1.3;
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(roadW + 3.2, 1.15, 0.6), bannerMat);
      crossBeam.position.set(0, 7.2, 0);
      seg.add(leftPost, rightPost, crossBeam);
    }

    seg.position.z = 12 - i * SEG_LEN;
    seg.userData = { index: i, roadMesh, baseColor: isAlt ? 0x3f4552 : 0x353a46 };
    scene.add(seg);
    segments.push(seg);
  }

  // Floating 3D Mystery / Cursed Mimic Cube right ahead of the player when a timed inline word is active!
  const itemBoxGroup = new THREE.Group();
  const itemCubeMat = new THREE.MeshStandardMaterial({
    color: 0xf2b705,
    roughness: 0.25,
    metalness: 0.2,
    emissive: 0x442200,
    emissiveIntensity: 0.25
  });
  const itemCube = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.55), itemCubeMat);
  const itemWire = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 1.66, 1.66),
    new THREE.MeshBasicMaterial({ color: 0x17161b, wireframe: true })
  );
  itemBoxGroup.add(itemCube, itemWire);
  itemBoxGroup.visible = false;
  scene.add(itemBoxGroup);

  // Player & Rival 3D Kart Rigs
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
  }

  function renderFrame(state) {
    if (webglLost) return { ok: false, labels: [] };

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
      activeSpecial = null // { kind: "powerup" | "bait", fuseRatio: 0..1, lane: -0.75..0.75 }
    } = state;

    ensurePlayerRig(myKartConfig || { chassis: "street", paint: "vermilion", hat: "visor" });

    // Sky & road Overdrive transition
    scene.background.lerp(overdrive ? skyOverdrive : skyDay, 0.06);
    scene.fog.color.lerp(overdrive ? fogOverdrive : fogDay, 0.06);
    groundMat.color.lerp(new THREE.Color(overdrive ? 0x3b2259 : 0x49ae6a), 0.06);

    const speedRatio = Math.max(0.05, Math.min(1.45, mySpeedKmh / 140));
    const worldStep = speedRatio * dt * 36;
    scrollZ += worldStep;
    const curve = Math.sin(scrollZ * 0.025) * 0.9;

    // Advance endless treadmill road segments
    for (const seg of segments) {
      seg.position.z += worldStep;
      if (seg.position.z > 18) {
        seg.position.z -= SEG_COUNT * SEG_LEN;
      }
      // Subtle visual curve shift into the horizon
      const depthFactor = Math.max(0, -seg.position.z / 95);
      seg.position.x = curve * depthFactor * depthFactor * 14;

      // Rainbow Road bands during Final-15s Overdrive
      const targetRoadHex = overdrive
        ? OVERDRIVE_BANDS[seg.userData.index % OVERDRIVE_BANDS.length]
        : seg.userData.baseColor;
      seg.userData.roadMesh.material.color.setHex(targetRoadHex);
    }

    // Update player kart in foreground
    const targetPlayerX = THREE.MathUtils.clamp(myLaneX * 3.4, -4.4, 4.4);
    playerRig.root.position.x = THREE.MathUtils.lerp(playerRig.root.position.x, targetPlayerX, 0.14);
    playerRig.root.position.z = 0;
    animateKartRig(playerRig, { speedRatio, steer: mySteer + curve * 0.3, status: myStatus, dt, timeSec });

    // Dynamic FOV & subtle camera chase banking for genuine sense of speed!
    const targetFov = 58 + Math.min(16, speedRatio * 12) + (overdrive ? 4 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.08);
    camera.updateProjectionMatrix();
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, playerRig.root.position.x * 0.65, 0.1);
    camera.position.y = 3.35 + Math.sin(timeSec * 14) * (speedRatio * 0.03);
    camera.lookAt(playerRig.root.position.x * 0.4 + curve * 2.2, 1.45, -18);

    // Floating 3D Mystery / Mimic Box hovering ahead while an inline timed word is active!
    if (activeSpecial && activeSpecial.fuseRatio > 0) {
      itemBoxGroup.visible = true;
      const isBait = activeSpecial.kind === "bait";
      const zPos = -5.2 - activeSpecial.fuseRatio * 15; // Rushes smoothly toward the player as fuse drains!
      const depth = Math.max(0, -zPos / 95);
      itemBoxGroup.position.set(
        (activeSpecial.lane || 0) * 2.4 + curve * depth * depth * 14,
        1.75 + Math.sin(timeSec * 7) * 0.25,
        zPos
      );
      itemBoxGroup.rotation.y += dt * 2.8;
      itemBoxGroup.rotation.x = Math.sin(timeSec * 3) * 0.22;

      const flicker = isBait && Math.sin(timeSec * 12) > 0.55;
      itemCubeMat.color.setHex(flicker ? 0xc99cf5 : 0xf2b705);
      itemCubeMat.emissive.setHex(flicker ? 0x7532b8 : 0x553300);
    } else {
      itemBoxGroup.visible = false;
    }

    // Update Rival 3D Karts & project their roof positions for floating HTML name tags!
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

      // Map relative track distance (meters) directly into 3D Z space ahead/behind player!
      const deltaM = (rival.distance || 0) - myDistance;
      const targetZ = THREE.MathUtils.clamp(-deltaM * 0.24, -76, 8);
      const laneOffsets = [-3.6, 3.6, -1.9, 1.9, -4.4, 4.4];
      const baseLaneX = laneOffsets[idx % laneOffsets.length];
      const depth = Math.max(0, -targetZ / 95);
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

      // Project roof world coordinates to 2D screen pixels for crisp floating nameplates
      if (rig.root.visible && rig.root.position.z > -62) {
        const anchor = new THREE.Vector3(
          rig.root.position.x,
          rig.hatY + 1.05,
          rig.root.position.z
        );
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

    renderer.render(scene, camera);
    return { ok: true, labels: projectedLabels };
  }

  return {
    preloadAllModels,
    resize,
    renderFrame,
    isLost: () => webglLost
  };
}

// Preload Kenney GLBs quietly in the background right on landing!
preloadAllModels();

window.TypeKart3D = {
  canUseWebGL,
  preloadAllModels,
  createGarage3D,
  createRace3D
};
window.dispatchEvent(new Event("typekart3d:ready"));
