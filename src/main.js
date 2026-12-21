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
  stencil: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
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

// Handle live part swapping from Garage UI (skips no-op re-selection)
function handlePartSwap(stateKey, itemId, categoryId) {
  const res = assembler.setConfig({ [stateKey]: itemId });
  if (!res.changed) {
    // Still allow revving sound if user re-clicks currently equipped engine
    if (categoryId === 'engines') engineSound.playPreview(itemId);
    return;
  }

  activePOIs = assembler.getDynamicPOIs();
  showroom.updateLightAnchors(assembler.getLightAnchors());

  // Tactile suspension settle bounce on geometry swap
  state.swapBounce = 1.0;
  if (res.geometryChanged) {
    renderer.shadowMap.needsUpdate = true;
  }

  // If currently focused on a specific POI, re-frame to the newly swapped body/wheel/engine anchor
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
    const res = assembler.setConfig({ paintId });
    if (res.changed) requestRender(2);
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
    const res = assembler.setConfig({ paintId });
    garageUI.syncAll();
    if (res.changed) requestRender(2);
  },
  goToPOI,
  getState: () => ({
    ...assembler.getState(),
    activePoi: state.activePoi,
    hood: state.hood,
    leftDoor: state.leftDoor
  }),
  getPerfStats: () => ({
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs ? renderer.info.programs.length : 0,
    pixelRatio: renderer.getPixelRatio()
  })
};

// =============================================================================
// 4. Resize & Main Render Loop (Zero-Allocation, GPU-Composited Hotspots)
// =============================================================================
let viewportW = window.innerWidth;
let viewportH = window.innerHeight;

function onResize() {
  viewportW = window.innerWidth;
  viewportH = window.innerHeight;
  camera.aspect = viewportW / Math.max(1, viewportH);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(viewportW, viewportH, false);
  requestRender(3);
}
window.addEventListener('resize', onResize);

const projVec = new THREE.Vector3();
const bezierOut = new THREE.Vector3();
const lookOffsetVec = new THREE.Vector3();
const hotspotCache = new Map();
for (const id of hotspotIds) {
  hotspotCache.set(id, { visible: false, x: -9999, y: -9999 });
}

let lastFrameMs = performance.now();

function stepScalar(cur, tgt, factor) {
  const diff = tgt - cur;
  if (Math.abs(diff) <= 0.008) return tgt;
  return cur + diff * factor;
}

function animate(nowMs = performance.now()) {
  requestAnimationFrame(animate);
  const rawDt = Math.max(0.001, Math.min(0.45, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  // 1. Articulated hood & doors (wall-clock timing, zero per-frame allocations)
  const factor = 1 - Math.exp(-4.6 * rawDt);
  const nextHood = stepScalar(state.hood, state.hoodTarget, factor);
  const nextLeft = stepScalar(state.leftDoor, state.leftDoorTarget, factor);
  const nextRight = stepScalar(state.rightDoor, state.rightDoorTarget, factor);

  if (nextHood !== state.hood || nextLeft !== state.leftDoor || nextRight !== state.rightDoor) {
    state.hood = nextHood;
    state.leftDoor = nextLeft;
    state.rightDoor = nextRight;
    renderer.shadowMap.needsUpdate = true;
    requestRender(2);
  }

  const wantWheelHighlight = state.activePoi === 'wheel' ? 0.85 : 0.0;
  const nextWheelHighlight = stepScalar(state.wheelHighlight, wantWheelHighlight, factor);
  if (nextWheelHighlight !== state.wheelHighlight) {
    state.wheelHighlight = nextWheelHighlight;
    requestRender(2);
  }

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

  // Dirty-checked articulation & unified studio inspection light
  assembler.updateArticulation(state.hood, state.leftDoor, state.rightDoor, state.wheelHighlight);
  showroom.updateLights(state.activePoi, state.hood, state.leftDoor, state.wheelHighlight);

  // 2. Scripted POI Camera Transitions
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
      lookOffsetVec.set(
        Math.sin(state.cabinLook.yaw) * 0.95,
        Math.sin(state.cabinLook.pitch) * 0.65,
        (Math.cos(state.cabinLook.yaw) - 1) * 0.35
      );
      controls.target.copy(activePOIs.interior.camTarget).add(lookOffsetVec);
      camera.lookAt(controls.target);
      requestRender(2);
    }
  } else {
    if (controls.update()) requestRender(2);
  }

  // 3. On-demand Render (silky 60fps when interacting, 0% GPU load when idle)
  if (!needsRender && settleFrames <= 0) return;
  if (settleFrames > 0) settleFrames--;
  needsRender = false;

  renderer.render(scene, camera);

  // 4. Project 3D Hotspot Markers (GPU-composited translate3d + pixel-cached writes)
  const showHotspots = state.activePoi === 'overview' && !state.transition;

  for (const id of hotspotIds) {
    const el = hotspotEls.get(id);
    const cache = hotspotCache.get(id);
    const poi = activePOIs[id];
    projVec.copy(poi.hotspotPos).project(camera);
    const inFront = projVec.z >= -1 && projVec.z <= 1;
    const onScreen = projVec.x >= -0.95 && projVec.x <= 0.95 && projVec.y >= -0.95 && projVec.y <= 0.95;
    const visible = showHotspots && inFront && onScreen;

    if (visible) {
      const px = Math.round((projVec.x * 0.5 + 0.5) * viewportW * 2) * 0.5;
      const py = Math.round((-projVec.y * 0.5 + 0.5) * viewportH * 2) * 0.5;
      if (!cache.visible) {
        el.classList.remove('is-hidden');
        cache.visible = true;
      }
      if (px !== cache.x || py !== cache.y) {
        el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
        cache.x = px;
        cache.y = py;
      }
    } else if (cache.visible) {
      el.classList.add('is-hidden');
      cache.visible = false;
    }
  }
}

animate();
