import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCarAssembler } from './carAssembler.js';
import { buildStudioEnvironment, buildShowroom } from './showroom.js';
import { initGarageUI } from './garageUI.js';
import { engineSound } from './sound.js';

// =============================================================================
// 1. Renderer, Scene, Camera & OrbitControls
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

const showroom = buildShowroom(scene);
const assembler = createCarAssembler();
scene.add(assembler.root);

let activePOIs = assembler.getDynamicPOIs();
showroom.updateLightAnchors(assembler.getLightAnchors());

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 60);
camera.position.copy(activePOIs.overview.camPos);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 2.4;
controls.maxDistance = 10.8;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minPolarAngle = 0.14;
controls.target.copy(activePOIs.overview.camTarget);
controls.update();

let needsRender = true;
let settleFrames = 12;
function requestRender(frames = 8) {
  needsRender = true;
  if (frames > settleFrames) settleFrames = frames;
}
controls.addEventListener('change', () => requestRender(4));

// =============================================================================
// 2. State, Swap Bounce & Choreographed POI Transitions
// =============================================================================
const DOOR_ENTRY_WAYPOINT = new THREE.Vector3(2.15, 1.16, -0.24);
const ENGINE_ARC_WAYPOINT = new THREE.Vector3(1.65, 2.25, 3.45);

const state = {
  activePoi: 'overview',
  previousPoi: 'overview',
  hood: 0,
  leftDoor: 0,
  rightDoor: 0,
  hoodTarget: 0,
  leftDoorTarget: 0,
  rightDoorTarget: 0,
  wheelHighlight: 0,
  swapBounce: 0, // Subtle spring settle bounce when swapping parts
  transition: null,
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

function goToPOI(poiId, { instant = false } = {}) {
  activePOIs = assembler.getDynamicPOIs();
  const targetPoi = activePOIs[poiId];
  if (!targetPoi) return;

  const fromId = state.activePoi;
  state.previousPoi = fromId;
  state.activePoi = poiId;

  state.cabinLook.yaw = 0;
  state.cabinLook.pitch = 0;
  state.cabinLook.targetYaw = 0;
  state.cabinLook.targetPitch = 0;

  if (instant) {
    state.hoodTarget = targetPoi.parts.hood;
    state.leftDoorTarget = targetPoi.parts.leftDoor;
    state.rightDoorTarget = targetPoi.parts.rightDoor;
    camera.position.copy(targetPoi.camPos);
    controls.target.copy(targetPoi.camTarget);
    camera.fov = targetPoi.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    state.transition = null;
    configureControlsForPOI(poiId);
    updateHUD();
    requestRender(6);
    return;
  }

  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const startFov = camera.fov;

  let waypoint = null;
  let camDelay = 0.0;
  let duration = 1.05;
  let closeDoorAfterExit = false;

  if (poiId === 'interior') {
    state.hoodTarget = 0;
    state.rightDoorTarget = 0;
    state.leftDoorTarget = 1;
    waypoint = DOOR_ENTRY_WAYPOINT.clone();
    waypoint.y = Math.max(1.12, targetPoi.camPos.y + 0.12);
    camDelay = state.leftDoor < 0.6 ? 0.38 : 0.05;
    duration = 1.25;
  } else if (poiId === 'engine') {
    state.hoodTarget = 1;
    state.rightDoorTarget = 0;
    if (fromId === 'interior') {
      waypoint = DOOR_ENTRY_WAYPOINT.clone();
      closeDoorAfterExit = true;
      duration = 1.35;
    } else {
      state.leftDoorTarget = 0;
      waypoint = ENGINE_ARC_WAYPOINT.clone();
      camDelay = state.hood < 0.5 ? 0.30 : 0.0;
      duration = 1.15;
    }
  } else {
    state.hoodTarget = targetPoi.parts.hood;
    state.rightDoorTarget = targetPoi.parts.rightDoor;
    if (fromId === 'interior') {
      waypoint = DOOR_ENTRY_WAYPOINT.clone();
      closeDoorAfterExit = true;
      duration = 1.25;
    } else {
      state.leftDoorTarget = targetPoi.parts.leftDoor;
      duration = 0.95;
    }
  }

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
    controls.maxDistance = 10.8;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minPolarAngle = 0.14;
  } else if (poiId === 'wheel') {
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 0.9;
    controls.maxDistance = 3.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.22;
  } else if (poiId === 'engine') {
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 1.1;
    controls.maxDistance = 3.4;
    controls.maxPolarAngle = 1.18;
    controls.minPolarAngle = 0.20;
  } else if (poiId === 'interior') {
    controls.enabled = false;
  }
}

// Gentle constrained head-look inside Driver's Cockpit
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
  requestRender(4);
});

window.addEventListener('pointerup', () => {
  state.cabinLook.dragging = false;
});

// =============================================================================
// 3. Hotspots, HUD & Garage Customization Bindings
// =============================================================================
const hotspotsLayer = document.getElementById('hotspots-layer');
const hotspotIds = ['wheel', 'engine', 'interior'];
const hotspotEls = new Map();

for (const id of hotspotIds) {
  const poi = activePOIs[id];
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

const dockBtns = Array.from(document.querySelectorAll('.dock-btn'));
dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => goToPOI(btn.dataset.poi));
});

const resetBtn = document.getElementById('btn-reset-view');
resetBtn.addEventListener('click', () => goToPOI('overview'));

function updateHUD() {
  activePOIs = assembler.getDynamicPOIs();
  const poi = activePOIs[state.activePoi];
  document.getElementById('poi-tag').textContent = poi.tag;
  document.getElementById('poi-title').textContent = poi.title;
  document.getElementById('poi-desc').textContent = poi.description;
  document.getElementById('controls-hint').textContent = poi.hint;

  dockBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.poi === state.activePoi);
  });
  resetBtn.classList.toggle('is-emphasized', state.activePoi !== 'overview');

  for (const id of hotspotIds) {
    const btn = hotspotEls.get(id);
    if (btn && activePOIs[id]) {
      btn.setAttribute('aria-label', `Inspect ${activePOIs[id].title}`);
    }
  }
}

// Handle live part swapping from Garage UI
function handlePartSwap(stateKey, itemId, categoryId) {
  assembler.setConfig({ [stateKey]: itemId });
  activePOIs = assembler.getDynamicPOIs();
  showroom.updateLightAnchors(assembler.getLightAnchors());

  // Tactile suspension settle bounce on part swap
  state.swapBounce = 1.0;
  renderer.shadowMap.needsUpdate = true;

  // If currently focused on a specific POI, smoothly re-frame to the newly swapped body/wheel/engine anchor
  if (state.activePoi !== 'overview') {
    const poi = activePOIs[state.activePoi];
    controls.target.copy(poi.camTarget);
    if (state.activePoi === 'interior') {
      camera.position.copy(poi.camPos);
      camera.lookAt(poi.camTarget);
    }
  }

  // Optional engine rev audio preview when selecting an engine
  if (categoryId === 'engines') {
    engineSound.playPreview(itemId);
  }

  updateHUD();
  requestRender(12);
}

const garageUI = initGarageUI({
  getConfig: () => assembler.getState(),
  onSelectPart: handlePartSwap,
  onSelectPaint: (paintId) => {
    assembler.setConfig({ paintId });
    requestRender(4);
  },
  onPreviewSound: (engineId) => engineSound.playPreview(engineId),
  onToggleSound: () => engineSound.setEnabled(!engineSound.enabled),
  isSoundEnabled: () => engineSound.enabled
});

updateHUD();

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === '1') goToPOI('overview');
  else if (e.key === '2') goToPOI('wheel');
  else if (e.key === '3') goToPOI('engine');
  else if (e.key === '4') goToPOI('interior');
});

// Clean debug/verification API
window.__GARAGE__ = {
  selectPart: (catId, itemId) => {
    const keyMap = { bodies: 'bodyId', wheels: 'wheelId', engines: 'engineId' };
    if (keyMap[catId]) {
      garageUI.selectTab(catId);
      handlePartSwap(keyMap[catId], itemId, catId);
      garageUI.syncAll();
    }
  },
  selectTab: (tabId) => garageUI.selectTab(tabId),
  setPaint: (paintId) => {
    assembler.setConfig({ paintId });
    garageUI.syncAll();
    requestRender(4);
  },
  goToPOI,
  getState: () => ({
    ...assembler.getState(),
    activePoi: state.activePoi,
    hood: state.hood,
    leftDoor: state.leftDoor
  })
};

// =============================================================================
// 4. Resize & Main Render Loop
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

const projVec = new THREE.Vector3();
const bezierOut = new THREE.Vector3();
let lastFrameMs = performance.now();

function animate(nowMs = performance.now()) {
  requestAnimationFrame(animate);
  const rawDt = Math.max(0.001, Math.min(0.45, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  // 1. Articulated hood & doors (wall-clock timing with clean snap)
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

  const wantWheelHighlight = state.activePoi === 'wheel' ? 0.85 : 0.0;
  const wRes = stepPart(state.wheelHighlight, wantWheelHighlight);
  state.wheelHighlight = wRes.val;
  if (wRes.moved) requestRender(2);

  // Subtle swap settle bounce
  if (state.swapBounce > 0.004) {
    state.swapBounce *= Math.exp(-9.5 * rawDt);
    assembler.root.position.y = Math.sin(state.swapBounce * Math.PI * 2.2) * state.swapBounce * 0.032;
    requestRender(2);
  } else if (assembler.root.position.y !== 0) {
    state.swapBounce = 0;
    assembler.root.position.y = 0;
    requestRender(2);
  }

  assembler.updateArticulation({
    hoodOpen: state.hood,
    leftDoorOpen: state.leftDoor,
    rightDoorOpen: state.rightDoor,
    wheelHighlight: state.wheelHighlight
  });

  // 2. Dynamic studio inspection lights
  showroom.updateLights({
    engineIntensity: state.hood * 2.8,
    cabinIntensity: 0.35 + state.leftDoor * 0.95 + (state.activePoi === 'interior' ? 0.55 : 0),
    wheelIntensity: state.wheelHighlight * 4.5
  });

  // 3. Scripted POI Camera Transitions
  if (state.transition) {
    requestRender(2);
    const tr = state.transition;
    tr.elapsed = (nowMs - tr.startTime) / 1000;
    const activeTime = Math.max(0, tr.elapsed - tr.delay);
    const rawT = Math.min(1, activeTime / tr.duration);
    const t = easeInOutCubic(rawT);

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

    const baseTarget = activePOIs.interior.camTarget;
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

  // 4. On-demand Render (keeps 60fps when interacting, responsive compositor when settled)
  if (!needsRender && settleFrames <= 0) return;
  if (settleFrames > 0) settleFrames--;
  needsRender = false;

  renderer.render(scene, camera);

  // 5. Project 3D Hotspot Markers
  const showHotspots = state.activePoi === 'overview' && !state.transition;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  for (const id of hotspotIds) {
    const el = hotspotEls.get(id);
    const poi = activePOIs[id];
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
