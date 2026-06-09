const canvas = document.querySelector("#game-canvas");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best-score");
const overlay = document.querySelector("#overlay");
const statusText = document.querySelector("#status-text");
const startButton = document.querySelector("#start-button");
const buttonLabel = document.querySelector("#button-label");
const soundButton = document.querySelector("#sound-button");

const STORAGE_KEY = "aurora-wings-best";
const GAP = 3.7;
const GATE_DISTANCE = 9.2;
const GATE_COUNT = 7;
const WORLD_SPEED = 6.4;
const GRAVITY = -18.5;
const FLAP = 7.3;
const BIRD_X = -3.85;
const PALETTE = {
  skyTop: "#4fc3f7",
  skyMid: "#81d4fa",
  skyLow: "#ffe082",
  skyHorizon: "#ffb74d",
  birdBody: 0xff3d00,
  birdBelly: 0xffea00,
  birdWing: 0x2979ff,
  birdWingTrim: 0x00e676,
  beak: 0xff9100,
  gateBody: 0x4caf50,
  gateSide: 0x2e7d32,
  gateTrim: 0xa5d6a7,
  gateGlow: 0x69f0ae,
  runway: 0x81c784,
  cityNear: 0x26c6da,
  cityFar: 0xba68c8,
};

let width = window.innerWidth;
let height = window.innerHeight;
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
let velocity = 0;
let gameState = "ready";
let muted = false;
let lastTime = 0;

bestEl.textContent = bestScore;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb3e5fc);
scene.fog = new THREE.FogExp2(0xb3e5fc, 0.012);

const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 120);
camera.position.set(-0.7, 2.1, 12.2);
camera.lookAt(-1.2, 1.45, 0);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setSize(width, height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;

const ambient = new THREE.HemisphereLight(0xe0f7fa, 0x1a237e, 0.55);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff8e1, 1.85);
sun.position.set(-6, 12, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -25;
sun.shadow.camera.right = 25;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -10;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0015;
scene.add(sun);

const rim = new THREE.PointLight(0x00f5d4, 18, 26);
rim.position.set(3.5, 2.2, 6);
scene.add(rim);

const background = makeBackground();
const bird = makeBird();
const gates = Array.from({ length: GATE_COUNT }, (_, index) => makeGate(index));
const particles = makeParticles();

scene.add(background, bird, particles);
gates.forEach((gate) => scene.add(gate.group));

const audio = {
  context: null,
  play(type) {
    if (muted) return;
    this.context ||= new AudioContext();
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const settings = {
      flap: [510, 0.055, "triangle", 0.045],
      score: [840, 0.09, "sine", 0.06],
      crash: [90, 0.22, "sawtooth", 0.08],
    }[type];

    osc.frequency.setValueAtTime(settings[0], now);
    osc.type = settings[2];
    gain.gain.setValueAtTime(settings[3], now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + settings[1]);
    osc.connect(gain).connect(this.context.destination);
    osc.start(now);
    osc.stop(now + settings[1]);
  },
};

function makeWing(isLeft, wingMat, trimMat) {
  const wingGroup = new THREE.Group();
  const zSign = isLeft ? -1 : 1;
  const feathers = [];

  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), trimMat);
  shoulder.scale.set(1.3, 0.34, 0.18);
  shoulder.position.set(-0.05, 0.05, zSign * 0.02);
  shoulder.castShadow = true;
  wingGroup.add(shoulder);

  const featherGeo = new THREE.ConeGeometry(0.12, 0.86, 18);
  featherGeo.rotateZ(-Math.PI / 2);
  featherGeo.translate(0.38, 0, 0);

  for (let i = 0; i < 6; i += 1) {
    const feather = new THREE.Mesh(featherGeo, i < 2 ? trimMat : wingMat);
    feather.scale.set(1.12 - i * 0.07, 0.8 - i * 0.055, 0.22);
    feather.position.set(0.08 + i * 0.015, -0.03 - i * 0.055, zSign * (0.04 + i * 0.075));
    feather.rotation.set(0.12 - i * 0.015, zSign * (-0.1 - i * 0.045), -0.17 - i * 0.065);
    feather.userData.baseRotationX = feather.rotation.x;
    feather.castShadow = true;
    wingGroup.add(feather);
    feathers.push(feather);
  }

  return { group: wingGroup, feathers };
}

function makeTail(tailMat, trimMat) {
  const group = new THREE.Group();
  const featherGeo = new THREE.ConeGeometry(0.115, 0.85, 16);
  featherGeo.rotateZ(Math.PI / 2);
  featherGeo.translate(-0.32, 0, 0);

  [-0.22, 0, 0.22].forEach((z, index) => {
    const feather = new THREE.Mesh(featherGeo, index === 1 ? trimMat : tailMat);
    feather.position.set(-0.74, -0.04 - Math.abs(z) * 0.14, z);
    feather.rotation.set(0, z * 0.35, z * 0.35);
    feather.scale.set(1, 0.8, 0.22);
    feather.castShadow = true;
    group.add(feather);
  });

  return group;
}

function makeBird() {
  const group = new THREE.Group();
  group.position.set(BIRD_X, 1.6, 0);
  group.scale.setScalar(1.28);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: PALETTE.birdBody,
    roughness: 0.48,
    metalness: 0.03,
    emissive: 0x061416,
    emissiveIntensity: 0.08,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: PALETTE.birdBelly,
    roughness: 0.56,
    metalness: 0.02,
    emissive: 0x201409,
    emissiveIntensity: 0.04,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: PALETTE.birdWing,
    roughness: 0.44,
    metalness: 0.06,
    emissive: 0x02070a,
    emissiveIntensity: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: PALETTE.birdWingTrim,
    roughness: 0.5,
    metalness: 0.04,
    emissive: 0x07100d,
    emissiveIntensity: 0.05,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x142633,
    roughness: 0.48,
    metalness: 0.04,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.26 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.44 });
  const beakMat = new THREE.MeshStandardMaterial({
    color: PALETTE.beak,
    roughness: 0.42,
    emissive: 0x2a0b02,
    emissiveIntensity: 0.08,
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 28), bodyMat);
  body.scale.set(1.24, 0.86, 0.78);
  body.castShadow = true;
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.37, 28, 18), bellyMat);
  belly.scale.set(0.92, 0.66, 0.18);
  belly.position.set(0.22, -0.19, 0.44);
  belly.rotation.y = -0.06;
  group.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), bodyMat);
  head.position.set(0.54, 0.24, 0);
  head.scale.set(1.04, 0.92, 0.9);
  head.castShadow = true;
  group.add(head);

  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 14), crownMat);
  crown.scale.set(1.04, 0.34, 0.72);
  crown.position.set(0.5, 0.51, 0);
  crown.rotation.z = -0.06;
  group.add(crown);

  const cheekGeo = new THREE.SphereGeometry(0.13, 18, 10);
  const rightCheek = new THREE.Mesh(cheekGeo, bellyMat);
  rightCheek.scale.set(1.12, 0.7, 0.22);
  rightCheek.position.set(0.79, 0.22, 0.31);
  group.add(rightCheek);

  const leftCheek = rightCheek.clone();
  leftCheek.position.z = -0.31;
  group.add(leftCheek);

  const rightWingObj = makeWing(false, wingMat, trimMat);
  const leftWingObj = makeWing(true, wingMat, trimMat);

  rightWingObj.group.position.set(-0.12, 0.04, 0.52);
  rightWingObj.group.rotation.set(0.1, 0, -0.2); 
  leftWingObj.group.position.set(-0.12, 0.04, -0.52);
  leftWingObj.group.rotation.set(-0.1, Math.PI, 0.2);

  group.add(rightWingObj.group);
  group.add(leftWingObj.group);

  group.userData.rightWingGroup = rightWingObj.group;
  group.userData.leftWingGroup = leftWingObj.group;
  group.userData.rightFeathers = rightWingObj.feathers;
  group.userData.leftFeathers = leftWingObj.feathers;

  const tail = makeTail(wingMat, trimMat);
  tail.position.set(-0.48, -0.05, 0);
  tail.rotation.z = 0.03;
  group.add(tail);

  const halo = new THREE.PointLight(0xffd6a0, 2.6, 4.4);
  halo.position.set(0.15, 0.1, 0.2);
  group.add(halo);

  const eyeGeo = new THREE.SphereGeometry(0.09, 18, 12);
  const rightEye = new THREE.Mesh(eyeGeo, whiteMat);
  rightEye.position.set(0.79, 0.36, 0.27);
  group.add(rightEye);

  const leftEye = rightEye.clone();
  leftEye.position.z = -0.27;
  group.add(leftEye);

  const pupilGeo = new THREE.SphereGeometry(0.039, 12, 8);
  const rightPupil = new THREE.Mesh(pupilGeo, blackMat);
  rightPupil.position.set(0.85, 0.36, 0.32);
  group.add(rightPupil);

  const leftPupil = rightPupil.clone();
  leftPupil.position.z = -0.32;
  group.add(leftPupil);

  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), beakMat);
  upperBeak.scale.set(1, 0.56, 0.72);
  upperBeak.position.set(1.0, 0.23, 0);
  upperBeak.rotation.set(0, 0, -Math.PI / 2);
  upperBeak.castShadow = true;
  group.add(upperBeak);

  const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.39, 6), beakMat);
  lowerBeak.scale.set(1, 0.4, 0.62);
  lowerBeak.position.set(0.95, 0.14, 0);
  lowerBeak.rotation.set(0, 0, -Math.PI / 2);
  lowerBeak.castShadow = true;
  group.add(lowerBeak);

  return group;
}

function makeGate(index) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.gateBody,
    roughness: 0.3,
    metalness: 0.15,
    emissive: 0x1b5e20,
    emissiveIntensity: 0.2,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: PALETTE.gateSide,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x0f3813,
    emissiveIntensity: 0.15,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: PALETTE.gateTrim,
    roughness: 0.2,
    metalness: 0.3,
    emissive: 0x69f0ae,
    emissiveIntensity: 0.25,
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: PALETTE.gateGlow });
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.28, 8.5, 1.16), mat);
  const lower = upper.clone();
  const upperSide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.48, 1.18), sideMat);
  const lowerSide = upperSide.clone();
  upperSide.position.x = -0.55;
  lowerSide.position.x = -0.55;
  const capGeo = new THREE.BoxGeometry(1.62, 0.34, 1.34);
  const capTop = new THREE.Mesh(capGeo, capMat);
  const capBottom = capTop.clone();
  const topLine = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.055, 1.42), lineMat);
  const bottomLine = topLine.clone();

  [upper, lower, upperSide, lowerSide, capTop, capBottom, topLine, bottomLine].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  const glow = new THREE.PointLight(PALETTE.gateGlow, 6.0, 7.5);
  group.add(glow);

  const gate = {
    group,
    upper,
    lower,
    upperSide,
    lowerSide,
    capTop,
    capBottom,
    topLine,
    bottomLine,
    glow,
    scored: false,
  };
  resetGate(gate, 10 + index * GATE_DISTANCE);
  return gate;
}

function makeBuilding(w, h, d, baseColor, neonColor) {
  const group = new THREE.Group();
  
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.55,
    metalness: 0.12,
    flatShading: true,
  });
  
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  
  if (Math.random() > 0.45) {
    const capMat = new THREE.MeshBasicMaterial({ color: neonColor });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), capMat);
    cap.position.y = h / 2 + 0.04;
    group.add(cap);
  }
  
  if (Math.random() > 0.55) {
    const stripeMat = new THREE.MeshBasicMaterial({ color: neonColor });
    const stripeGeo = new THREE.BoxGeometry(0.03, h * 0.8, 0.03);
    
    const stripe1 = new THREE.Mesh(stripeGeo, stripeMat);
    stripe1.position.set(w / 2, 0, d / 2);
    group.add(stripe1);
    
    const stripe2 = new THREE.Mesh(stripeGeo, stripeMat);
    stripe2.position.set(-w / 2, 0, -d / 2);
    group.add(stripe2);
  }
  
  return group;
}

function makeBackground() {
  const group = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(70, 48, 32);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(),
    side: THREE.BackSide,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  const sunDisk = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  sunDisk.position.set(-17, 5.8, -35);
  group.add(sunDisk);

  const cloudMat = new THREE.MeshBasicMaterial({
    map: createCloudTexture(),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const cloudPositions = [
    [-18, 4.2, -26, 9],
    [5, 5.3, -31, 12],
    [22, 3.8, -28, 8],
  ];
  cloudPositions.forEach(([x, y, z, scale]) => {
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.36), cloudMat);
    cloud.position.set(x, y, z);
    cloud.scale.set(scale, scale, 1);
    group.add(cloud);
  });

  const mountainMatFar = new THREE.MeshStandardMaterial({
    color: 0x9fa8da,
    roughness: 0.8,
    metalness: 0.1,
    flatShading: true,
  });
  
  const mountainMatNear = new THREE.MeshStandardMaterial({
    color: 0x80c9a5,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });

  for (let i = 0; i < 7; i += 1) {
    const h = 7.0 + (i % 3) * 1.5;
    const w = 6.0 + (i % 4) * 2.0;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(w, h, 4), mountainMatFar);
    mountain.position.set(-36 + i * 12.0, -4.2 + h / 2, -28);
    mountain.rotation.y = Math.PI / 4;
    mountain.castShadow = true;
    mountain.receiveShadow = true;
    group.add(mountain);
  }

  for (let i = 0; i < 9; i += 1) {
    const h = 4.5 + (i % 2) * 1.0;
    const w = 4.0 + (i % 3) * 1.2;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(w, h, 4), mountainMatNear);
    mountain.position.set(-32 + i * 8.5, -4.2 + h / 2, -20);
    mountain.rotation.y = Math.PI / 6;
    mountain.castShadow = true;
    mountain.receiveShadow = true;
    group.add(mountain);
  }

  const floorMat = new THREE.MeshStandardMaterial({
    color: PALETTE.runway,
    roughness: 0.6,
    metalness: 0.1,
    emissive: 0x1b5e20,
    emissiveIntensity: 0.15,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.2;
  floor.receiveShadow = true;
  group.add(floor);

  const buildingColors = [0x00bcd4, 0x0097a7, 0xba68c8, 0x8e24aa, 0x4fbc7e];
  const neonColors = [0x00ffff, 0xff00ff, 0xffea00, 0x00e676];

  for (let i = 0; i < 34; i += 1) {
    const h = 1.5 + Math.random() * 5.0;
    const w = 1.0 + Math.random() * 0.8;
    const d = 1.0 + Math.random() * 0.8;
    const baseColor = buildingColors[i % buildingColors.length];
    const neonColor = neonColors[i % neonColors.length];
    
    const building = makeBuilding(w, h, d, baseColor, neonColor);
    building.position.set(-31 + i * 1.9, -4.15 + h / 2, -14 - Math.random() * 6);
    group.add(building);
  }

  const railMat = new THREE.MeshStandardMaterial({
    color: PALETTE.gateGlow,
    emissive: 0xff8f00,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  for (let i = 0; i < 5; i += 1) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(160, 0.035, 0.035), railMat);
    rail.position.set(0, -3.95 + i * 0.16, -5.5 - i * 1.1);
    group.add(rail);
  }

  return group;
}

function createSkyTexture() {
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 16;
  skyCanvas.height = 256;
  const context = skyCanvas.getContext("2d");
  const gradient = context.createLinearGradient(0, 0, 0, skyCanvas.height);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.4, PALETTE.skyMid);
  gradient.addColorStop(0.75, PALETTE.skyLow);
  gradient.addColorStop(1, PALETTE.skyHorizon);
  context.fillStyle = gradient;
  context.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
  const texture = new THREE.CanvasTexture(skyCanvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function createCloudTexture() {
  const cloudCanvas = document.createElement("canvas");
  cloudCanvas.width = 512;
  cloudCanvas.height = 160;
  const context = cloudCanvas.getContext("2d");
  const gradient = context.createRadialGradient(210, 78, 10, 210, 78, 230);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  gradient.addColorStop(0.5, "rgba(255, 248, 240, 0.5)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, cloudCanvas.width, cloudCanvas.height);
  context.fillStyle = "rgba(255, 255, 255, 0.88)";
  context.beginPath();
  context.ellipse(160, 78, 120, 36, 0, 0, Math.PI * 2);
  context.ellipse(270, 74, 150, 42, 0, 0, Math.PI * 2);
  context.ellipse(355, 88, 96, 28, 0, 0, Math.PI * 2);
  context.fill();
  const texture = new THREE.CanvasTexture(cloudCanvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function makeParticles() {
  const count = 650;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const confettiColors = [
    new THREE.Color(0xff1744),
    new THREE.Color(0x2979ff),
    new THREE.Color(0x00e676),
    new THREE.Color(0xffea00),
    new THREE.Color(0xff00ff),
    new THREE.Color(0x00ffff),
  ];
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 75;
    positions[i * 3 + 1] = Math.random() * 22 - 5;
    positions[i * 3 + 2] = Math.random() * -44;

    const randomColor = confettiColors[Math.floor(Math.random() * confettiColors.length)];
    colors[i * 3] = randomColor.r;
    colors[i * 3 + 1] = randomColor.g;
    colors[i * 3 + 2] = randomColor.b;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.16,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
  });
  return new THREE.Points(geometry, material);
}

function resetGate(gate, x) {
  const center = THREE.MathUtils.randFloat(-1.25, 3.0);
  gate.group.position.x = x;
  gate.group.position.z = THREE.MathUtils.randFloat(-0.65, 0.65);
  gate.scored = false;
  gate.upper.position.y = center + GAP / 2 + 4.25;
  gate.lower.position.y = center - GAP / 2 - 4.25;
  gate.upperSide.position.y = gate.upper.position.y;
  gate.lowerSide.position.y = gate.lower.position.y;
  gate.capTop.position.y = center + GAP / 2;
  gate.capBottom.position.y = center - GAP / 2;
  gate.topLine.position.y = gate.capTop.position.y - 0.22;
  gate.bottomLine.position.y = gate.capBottom.position.y + 0.22;
  gate.glow.position.set(0, center, 0);
}

function startGame() {
  score = 0;
  velocity = 0;
  scoreEl.textContent = "0";
  gameState = "playing";
  overlay.classList.add("hidden");
  bird.position.set(BIRD_X, 1.6, 0);
  bird.rotation.set(0, 0, 0);
  gates.forEach((gate, index) => resetGate(gate, 10 + index * GATE_DISTANCE));
  flap();
}

function flap() {
  if (gameState === "ready" || gameState === "over") {
    startGame();
    return;
  }
  velocity = FLAP;
  audio.play("flap");
}

function endGame() {
  gameState = "over";
  audio.play("crash");
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(STORAGE_KEY, String(bestScore));
    bestEl.textContent = bestScore;
  }
  statusText.textContent = `Flight ended at ${score}. Best run: ${bestScore}.`;
  buttonLabel.textContent = "Fly Again";
  overlay.classList.remove("hidden");
}

function update(delta, elapsed) {
  particles.rotation.y += delta * 0.025;
  background.position.x = Math.sin(elapsed * 0.08) * 0.3;

  let wingBeat = 0;
  let flexFactor = 0;
  if (gameState === "playing") {
    if (velocity > 0) {
      wingBeat = Math.sin(elapsed * 44);
      flexFactor = Math.cos(elapsed * 44);
    } else {
      wingBeat = 0.25;
      flexFactor = 0;
    }
  } else {
    wingBeat = Math.sin(elapsed * 12);
    flexFactor = Math.cos(elapsed * 12);
  }

  bird.userData.rightWingGroup.rotation.z = -0.2 + wingBeat * 0.62;
  bird.userData.rightWingGroup.rotation.x = 0.1 + Math.abs(wingBeat) * 0.28;
  bird.userData.leftWingGroup.rotation.z = 0.2 - wingBeat * 0.62;
  bird.userData.leftWingGroup.rotation.x = -0.1 - Math.abs(wingBeat) * 0.28;

  bird.userData.rightFeathers.forEach((feather, i) => {
    feather.rotation.x = feather.userData.baseRotationX + flexFactor * (0.15 - i * 0.04);
  });
  bird.userData.leftFeathers.forEach((feather, i) => {
    feather.rotation.x = feather.userData.baseRotationX - flexFactor * (0.15 - i * 0.04);
  });
  bird.position.y += Math.sin(elapsed * 2.4) * 0.002;

  if (gameState !== "playing") {
    bird.rotation.z = Math.sin(elapsed * 2.1) * 0.08;
    return;
  }

  velocity += GRAVITY * delta;
  bird.position.y += velocity * delta;
  bird.rotation.z = THREE.MathUtils.clamp(velocity * 0.08, -0.9, 0.45);
  camera.position.y = 2.1 + (bird.position.y - 1.5) * 0.08;

  gates.forEach((gate) => {
    gate.group.position.x -= WORLD_SPEED * delta;
    gate.group.rotation.y = Math.sin(elapsed * 1.3 + gate.group.position.x) * 0.045;

    if (gate.group.position.x < -12) {
      const farthestX = Math.max(...gates.map((item) => item.group.position.x));
      resetGate(gate, farthestX + GATE_DISTANCE);
    }

    if (!gate.scored && gate.group.position.x < BIRD_X - 0.55) {
      gate.scored = true;
      score += 1;
      scoreEl.textContent = score;
      audio.play("score");
    }

    if (collidesWithGate(gate)) endGame();
  });

  if (bird.position.y < -3.35 || bird.position.y > 6.9) endGame();
}

function collidesWithGate(gate) {
  const dx = Math.abs(gate.group.position.x - BIRD_X);
  if (dx > 0.88) return false;

  const center = (gate.capTop.position.y + gate.capBottom.position.y) / 2;
  const halfGap = GAP / 2 - 0.42;
  return bird.position.y > center + halfGap || bird.position.y < center - halfGap;
}

function animate(time = 0) {
  const delta = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;
  update(delta, time / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    flap();
  }
});
canvas.addEventListener("pointerdown", flap);
startButton.addEventListener("click", flap);
soundButton.addEventListener("click", () => {
  muted = !muted;
  soundButton.classList.toggle("muted", muted);
  soundButton.setAttribute("aria-label", muted ? "Unmute sound" : "Toggle sound");
});

animate();
