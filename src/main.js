import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildCarModel, PAINT_PRESETS } from './carModel.js';
import { buildStudioEnvironment, buildShowroom } from './showroom.js';

// =============================================================================
// 1. Points of Interest (POIs) & Camera Presets
// =============================================================================
const POIS = {
  overview: {
    id: 'overview',
    tag: 'SHOWROOM OVERVIEW',
    title: 'Exterior 360°',
    description: 'Drag freely to orbit around the sculpted Aero GT-8 coupe, zoom to inspect clearcoat details, or click any hotspot on the car.',
    camPos: new THREE.Vector3(4.15, 1.82, 4.45),
    camTarget: new THREE.Vector3(0.0, 0.56, 0.08),
    fov: 42,
    parts: { hood: 0, leftDoor: 0, rightDoor: 0 },
    hint: 'Drag to orbit 360° · Scroll to zoom · Click hotspots to inspect'
  },
  wheel: {
    id: 'wheel',
    tag: 'FRONT-LEFT AXLE',
    title: 'Wheel & Brakes',
    description: '20-inch forged split Y-spoke alloy rim paired with cross-drilled ventilated rotors and 6-piston anodized crimson brake calipers.',
    hotspotLabel: 'Wheel & Brakes',
    hotspotPos: new THREE.Vector3(1.04, 0.42, 1.36),
    camPos: new THREE.Vector3(2.04, 0.46, 2.02),
    camTarget: new THREE.Vector3(0.85, 0.37, 1.36),
    fov: 38,
    parts: { hood: 0, leftDoor: 0, rightDoor: 0 },
    hint: 'Drag slightly to inspect rim & caliper · Click Reset View to return'
  },
  engine: {
    id: 'engine',
    tag: 'UNDER THE HOOD',
    title: 'V8 Twin-Turbo Engine Bay',
    description: 'Rear-hinged hood lifts smoothly on hydraulic struts to reveal the 4.0L V8 bi-turbo block, carbon intake plenum, front radiator, and 12V battery.',
    hotspotLabel: 'Engine Bay',
    hotspotPos: new THREE.Vector3(0.0, 0.88, 1.54),
    camPos: new THREE.Vector3(0.68, 1.82, 2.86),
    camTarget: new THREE.Vector3(0.0, 0.52, 1.48),
    fov: 42,
    parts: { hood: 1, leftDoor: 0, rightDoor: 0 },
    hint: 'Drag to inspect engine components · Click Reset View to close hood'
  },
  interior: {
    id: 'interior',
    tag: 'DRIVER POV',
    title: "Driver's Interior",
    description: 'Front-hinged driver door swings open to glide into the cockpit, revealing the sport steering wheel, illuminated digital gauges, infotainment display, and center console.',
    hotspotLabel: "Driver's Interior",
    hotspotPos: new THREE.Vector3(0.99, 0.72, 0.08),
    camPos: new THREE.Vector3(0.39, 1.03, -0.32),
    camTarget: new THREE.Vector3(0.24, 0.78, 0.72),
    fov: 54,
    parts: { hood: 0, leftDoor: 1, rightDoor: 0 },
    hint: 'Drag gently to look around the cockpit · Click Reset View to exit'
  }
};

// Waypoint outside the open driver door so the camera NEVER clips through the door or A-pillar
const DOOR_ENTRY_WAYPOINT = new THREE.Vector3(2.05, 1.12, -0.24);
const ENGINE_ARC_WAYPOINT = new THREE.Vector3(1.65, 2.15, 3.35);

// =============================================================================
// 2. Renderer, Scene, Camera & OrbitControls
// =============================================================================
const canvas = document.getElementById('showroom-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.environment = buildStudioEnvironment(renderer);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 60);
camera.position.copy(POIS.overview.camPos);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 2.4;
controls.maxDistance = 10.5;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minPolarAngle = 0.14;
controls.target.copy(POIS.overview.camTarget);
controls.update();

let needsRender = true;
let settleFrames = 12;
function requestRender(frames = 8) {
  needsRender = true;
  if (frames > settleFrames) settleFrames = frames;
}
controls.addEventListener('change', () => requestRender(4));

// Build Showroom & Car
const showroom = buildShowroom(scene);
const car = buildCarModel();
scene.add(car.root);

// =============================================================================
// 3. State & Choreographed Camera + Articulation Controller
// =============================================================================
const state = {
  activePoi: 'overview',
  previousPoi: 'overview',
  // Current animated articulation progress (0..1)
  hood: 0,
  leftDoor: 0,
  rightDoor: 0,
  // Desired articulation targets (controlled by choreography)
  hoodTarget: 0,
  leftDoorTarget: 0,
  rightDoorTarget: 0,
  wheelHighlight: 0,
  // Camera transition state
  transition: null,
  // Subtle driver head-look offsets when inside the cabin
  cabinLook: { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, dragging: false, lastX: 0, lastY: 0 }
};

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function evalQuadBezier(p0, p1, p2, t, out) {
  const u = 1 - t;
  out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
  return out;
}

function goToPOI(poiId) {
  const targetPoi = POIS[poiId];
  if (!targetPoi) return;

  const fromId = state.activePoi;
  state.previousPoi = fromId;
  state.activePoi = poiId;

  // Reset cabin head-look when switching POIs
  state.cabinLook.yaw = 0;
  state.cabinLook.pitch = 0;
  state.cabinLook.targetYaw = 0;
  state.cabinLook.targetPitch = 0;

  // Determine curved waypoint & staged timing so parts open BEFORE camera glides in,
  // and camera backs OUT BEFORE doors close!
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const startFov = camera.fov;

  let waypoint = null;
  let camDelay = 0.0;
  let duration = 1.15;
  let closeDoorAfterExit = false;

  if (poiId === 'interior') {
    // Open driver door immediately, pause briefly so door swings wide, then arc in smoothly
    state.hoodTarget = 0;
    state.rightDoorTarget = 0;
    state.leftDoorTarget = 1;
    waypoint = DOOR_ENTRY_WAYPOINT.clone();
    camDelay = state.leftDoor < 0.6 ? 0.42 : 0.05;
    duration = 1.35;
  } else if (poiId === 'engine') {
    // Open hood immediately, then arc cleanly up into the front-top engine bay POV
    state.hoodTarget = 1;
    state.rightDoorTarget = 0;
    if (fromId === 'interior') {
      // Back out of cabin while keeping door open first
      waypoint = DOOR_ENTRY_WAYPOINT.clone();
      closeDoorAfterExit = true;
      duration = 1.45;
    } else {
      state.leftDoorTarget = 0;
      waypoint = ENGINE_ARC_WAYPOINT.clone();
      camDelay = state.hood < 0.5 ? 0.35 : 0.0;
      duration = 1.25;
    }
  } else {
    // Overview or Wheel
    state.hoodTarget = targetPoi.parts.hood;
    state.rightDoorTarget = targetPoi.parts.rightDoor;
    if (fromId === 'interior') {
      // Glide cleanly out through the open driver door before swinging it shut!
      waypoint = DOOR_ENTRY_WAYPOINT.clone();
      closeDoorAfterExit = true;
      duration = 1.35;
    } else {
      state.leftDoorTarget = targetPoi.parts.leftDoor;
      duration = 1.05;
    }
  }

  // Temporarily disable OrbitControls during scripted glide
  controls.enabled = false;

  state.transition = {
    startTime: performance.now(),
    elapsed: 0,
    delay: camDelay,
    duration,
    startPos,
    endPos: targetPoi.camPos.clone(),
    waypoint,
    startTarget,
    endTarget: targetPoi.camTarget.clone(),
    startFov,
    endFov: targetPoi.fov,
    closeDoorAfterExit,
    targetPoiId: poiId
  };

  updateHUD();
  requestRender(8);
}

function configureControlsForPOI(poiId) {
  if (poiId === 'overview') {
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 2.4;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minPolarAngle = 0.14;
  } else if (poiId === 'wheel') {
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 0.85;
    controls.maxDistance = 2.6;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.25;
  } else if (poiId === 'engine') {
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 1.1;
    controls.maxDistance = 3.2;
    controls.maxPolarAngle = 1.15;
    controls.minPolarAngle = 0.22;
  } else if (poiId === 'interior') {
    // Keep camera anchored inside the driver's seat; use subtle head-look pointer drag instead
    controls.enabled = false;
  }
}

// Subtle constrained head-look when seated in the Driver's Interior POV
canvas.addEventListener('pointerdown', (e) => {
  if (state.activePoi === 'interior' && !state.transition) {
    state.cabinLook.dragging = true;
    state.cabinLook.lastX = e.clientX;
    state.cabinLook.lastY = e.clientY;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!state.cabinLook.dragging || state.activePoi !== 'interior') return;
  const dx = e.clientX - state.cabinLook.lastX;
  const dy = e.clientY - state.cabinLook.lastY;
  state.cabinLook.lastX = e.clientX;
  state.cabinLook.lastY = e.clientY;
  state.cabinLook.targetYaw = THREE.MathUtils.clamp(state.cabinLook.targetYaw - dx * 0.0028, -0.52, 0.42);
  state.cabinLook.targetPitch = THREE.MathUtils.clamp(state.cabinLook.targetPitch - dy * 0.0022, -0.22, 0.20);
});

window.addEventListener('pointerup', () => {
  state.cabinLook.dragging = false;
});

// =============================================================================
// 4. 3D Clickable Hotspot Markers & Minimal HUD Binding
// =============================================================================
const hotspotsLayer = document.getElementById('hotspots-layer');
const hotspotIds = ['wheel', 'engine', 'interior'];
const hotspotEls = new Map();

for (const id of hotspotIds) {
  const poi = POIS[id];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hotspot-marker';
  btn.dataset.poi = id;
  btn.setAttribute('aria-label', `Inspect ${poi.title}`);
  btn.innerHTML = `<span class="hotspot-dot" aria-hidden="true"></span><span>${poi.hotspotLabel}</span>`;
  btn.addEventListener('click', () => goToPOI(id));
  hotspotsLayer.appendChild(btn);
  hotspotEls.set(id, btn);
}

// Paint swatches
const paintSwatchesEl = document.getElementById('paint-swatches');
const paintNameEl = document.getElementById('paint-name');
let activePaintId = PAINT_PRESETS[0].id;

function renderPaintSwatches() {
  paintSwatchesEl.innerHTML = '';
  for (const preset of PAINT_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `paint-swatch${preset.id === activePaintId ? ' is-active' : ''}`;
    btn.style.backgroundColor = `#${preset.color.toString(16).padStart(6, '0')}`;
    btn.title = preset.name;
    btn.setAttribute('aria-label', preset.name);
    btn.addEventListener('click', () => {
      activePaintId = preset.id;
      car.setPaintPreset(preset.id);
      paintNameEl.textContent = preset.name;
      renderPaintSwatches();
      requestRender(4);
    });
    paintSwatchesEl.appendChild(btn);
  }
}
renderPaintSwatches();

// Dock buttons & Reset View button
const dockBtns = Array.from(document.querySelectorAll('.dock-btn'));
dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => goToPOI(btn.dataset.poi));
});

const resetBtn = document.getElementById('btn-reset-view');
resetBtn.addEventListener('click', () => goToPOI('overview'));

// Keyboard shortcuts (Escape = Reset View, 1-4 = POIs)
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === '1') goToPOI('overview');
  else if (e.key === '2') goToPOI('wheel');
  else if (e.key === '3') goToPOI('engine');
  else if (e.key === '4') goToPOI('interior');
});

function updateHUD() {
  const poi = POIS[state.activePoi];
  document.getElementById('poi-tag').textContent = poi.tag;
  document.getElementById('poi-title').textContent = poi.title;
  document.getElementById('poi-desc').textContent = poi.description;
  document.getElementById('controls-hint').textContent = poi.hint;

  dockBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.poi === state.activePoi);
  });

  resetBtn.classList.toggle('is-emphasized', state.activePoi !== 'overview');
}
updateHUD();

// Expose clean debug/testing hook on window for verification
window.__SHOWROOM__ = {
  goToPOI,
  setPaint: (id) => {
    activePaintId = id;
    car.setPaintPreset(id);
    const p = PAINT_PRESETS.find((x) => x.id === id);
    if (p) paintNameEl.textContent = p.name;
    renderPaintSwatches();
  },
  getState: () => ({
    activePoi: state.activePoi,
    hood: state.hood,
    leftDoor: state.leftDoor,
    rightDoor: state.rightDoor,
    transitioning: Boolean(state.transition),
    camPos: camera.position.toArray(),
    camTarget: controls.target.toArray()
  })
};

// =============================================================================
// 5. Resize Handling & Main Animation Loop
// =============================================================================
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  requestRender(4);
}
window.addEventListener('resize', onResize);

const clock = new THREE.Clock();
const projVec = new THREE.Vector3();
const bezierOut = new THREE.Vector3();

let lastFrameMs = performance.now();

function animate(nowMs = performance.now()) {
  requestAnimationFrame(animate);
  const rawDt = Math.max(0.001, Math.min(0.45, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  // 1. Smoothly animate articulated car parts (hood & doors) using wall-clock time
  const partSpeed = 4.6;
  const factor = 1 - Math.exp(-partSpeed * rawDt);
  const stepPart = (cur, tgt) => {
    const diff = tgt - cur;
    if (Math.abs(diff) <= 0.008) return { val: tgt, moved: cur !== tgt };
    return { val: cur + diff * factor, moved: true };
  };

  const hRes = stepPart(state.hood, state.hoodTarget);
  const lRes = stepPart(state.leftDoor, state.leftDoorTarget);
  const rRes = stepPart(state.rightDoor, state.rightDoorTarget);
  state.hood = hRes.val;
  state.leftDoor = lRes.val;
  state.rightDoor = rRes.val;

  if (hRes.moved || lRes.moved || rRes.moved) {
    renderer.shadowMap.needsUpdate = true;
    requestRender(2);
  }

  // Subtle rim & caliper highlight when Wheel POI is active
  const wantWheelHighlight = state.activePoi === 'wheel' ? 0.85 : 0.0;
  const wRes = stepPart(state.wheelHighlight, wantWheelHighlight);
  state.wheelHighlight = wRes.val;
  if (wRes.moved) requestRender(2);

  car.updateArticulation({
    hoodOpen: state.hood,
    leftDoorOpen: state.leftDoor,
    rightDoorOpen: state.rightDoor,
    wheelHighlight: state.wheelHighlight
  });

  // 2. Smoothly adjust dynamic studio inspection lights
  showroom.updateLights({
    engineIntensity: state.hood * 2.8,
    cabinIntensity: 0.35 + state.leftDoor * 0.95 + (state.activePoi === 'interior' ? 0.55 : 0),
    wheelIntensity: state.wheelHighlight * 4.5
  });

  // 3. Advance scripted POI camera transition using wall-clock elapsed time
  if (state.transition) {
    requestRender(2);
    const tr = state.transition;
    tr.elapsed = (nowMs - tr.startTime) / 1000;
    const activeTime = Math.max(0, tr.elapsed - tr.delay);
    const rawT = Math.min(1, activeTime / tr.duration);
    const t = easeInOutCubic(rawT);

    // If backing out of interior, close driver door once camera has cleared the door threshold
    if (tr.closeDoorAfterExit && rawT > 0.45) {
      state.leftDoorTarget = 0;
    }

    if (tr.waypoint) {
      evalQuadBezier(tr.startPos, tr.waypoint, tr.endPos, t, bezierOut);
      camera.position.copy(bezierOut);
    } else {
      camera.position.lerpVectors(tr.startPos, tr.endPos, t);
    }

    controls.target.lerpVectors(tr.startTarget, tr.endTarget, t);
    camera.fov = THREE.MathUtils.lerp(tr.startFov, tr.endFov, t);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);

    if (rawT >= 1) {
      const donePoi = tr.targetPoiId;
      state.transition = null;
      configureControlsForPOI(donePoi);
      renderer.shadowMap.needsUpdate = true;
      requestRender(3);
    }
  } else if (state.activePoi === 'interior') {
    const lookK = 1 - Math.exp(-8.0 * rawDt);
    const dYaw = state.cabinLook.targetYaw - state.cabinLook.yaw;
    const dPitch = state.cabinLook.targetPitch - state.cabinLook.pitch;
    if (Math.abs(dYaw) > 0.001 || Math.abs(dPitch) > 0.001) {
      state.cabinLook.yaw += dYaw * lookK;
      state.cabinLook.pitch += dPitch * lookK;
      requestRender(2);
    }

    const baseTarget = POIS.interior.camTarget;
    const lookOffset = new THREE.Vector3(
      Math.sin(state.cabinLook.yaw) * 0.95,
      Math.sin(state.cabinLook.pitch) * 0.65,
      (Math.cos(state.cabinLook.yaw) - 1) * 0.35
    );
    controls.target.copy(baseTarget).add(lookOffset);
    camera.lookAt(controls.target);
  } else {
    if (controls.update()) requestRender(2);
  }

  // 4. Render Scene only when active or settling (keeps compositor responsive everywhere)
  if (!needsRender && settleFrames <= 0) return;
  if (settleFrames > 0) settleFrames--;
  needsRender = false;

  renderer.render(scene, camera);

  // 5. Project 3D Hotspot Markers onto Screen
  const showHotspots = state.activePoi === 'overview' && !state.transition;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  for (const id of hotspotIds) {
    const el = hotspotEls.get(id);
    const poi = POIS[id];
    projVec.copy(poi.hotspotPos).project(camera);
    const inFront = projVec.z >= -1 && projVec.z <= 1;
    const onScreen = projVec.x >= -0.95 && projVec.x <= 0.95 && projVec.y >= -0.95 && projVec.y <= 0.95;

    if (showHotspots && inFront && onScreen) {
      el.classList.remove('is-hidden');
      el.style.left = `${(projVec.x * 0.5 + 0.5) * vw}px`;
      el.style.top = `${(-projVec.y * 0.5 + 0.5) * vh}px`;
    } else {
      el.classList.add('is-hidden');
    }
  }
}

animate();
