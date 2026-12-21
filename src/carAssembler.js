import * as THREE from 'three';
import { createMaterialLibrary } from './materials.js';
import { buildCarBody } from './parts/bodies.js';
import { buildWheelSet } from './parts/wheels.js';
import { buildEnginePackage } from './parts/engines.js';
import { getItemById } from './parts/registry.js';

function disposeObjectTree(obj, sharedMaterials) {
  if (!obj) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  obj.traverse((child) => {
    if (!child.isMesh) return;
    if (child.geometry && !disposedGeos.has(child.geometry)) {
      disposedGeos.add(child.geometry);
      child.geometry.dispose();
    }
    const matList = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of matList) {
      if (mat && !sharedMaterials.has(mat) && !disposedMats.has(mat)) {
        disposedMats.add(mat);
        if (mat.map) mat.map.dispose();
        if (mat.emissiveMap && mat.emissiveMap !== mat.map) mat.emissiveMap.dispose();
        mat.dispose();
      }
    }
  });
}

/**
 * Modular Car Assembler: swaps Bodies, Wheels, Engines, and Paint live in the scene
 * while keeping all 4 wheels grounded on Y=0 and updating dynamic POI camera anchors.
 */
export function createCarAssembler() {
  const mats = createMaterialLibrary();
  const root = new THREE.Group();
  root.name = 'CarAssemblyRoot';

  const state = {
    bodyId: 'sports',
    wheelId: 'street',
    engineId: 'twin_turbo',
    paintId: 'silver'
  };

  let bodySpec = null;
  let wheelSet = null;
  let engineGroup = null;
  let bodyYShift = 0;

  const lastArticulation = { hoodOpen: 0, leftDoorOpen: 0, rightDoorOpen: 0, wheelHighlight: 0 };

  function syncGroundHeight() {
    if (!bodySpec || !wheelSet) return;
    // Shift body & attached engine vertically so every wheel touches Y=0 cleanly
    bodyYShift = wheelSet.effectiveRadius - bodySpec.defaultAxleY;
    bodySpec.root.position.y = bodyYShift;
    if (engineGroup) engineGroup.position.y = bodyYShift;
  }

  function rebuildBody() {
    if (bodySpec) {
      root.remove(bodySpec.root);
      disposeObjectTree(bodySpec.root, mats.sharedMaterials);
    }
    bodySpec = buildCarBody(state.bodyId, mats);
    root.add(bodySpec.root);
    bodySpec.updateArticulation(lastArticulation);
  }

  function rebuildWheels() {
    if (wheelSet) {
      root.remove(wheelSet.group);
      disposeObjectTree(wheelSet.group, mats.sharedMaterials);
    }
    wheelSet = buildWheelSet(state.wheelId, bodySpec, mats);
    root.add(wheelSet.group);
    syncGroundHeight();
  }

  function rebuildEngine() {
    if (engineGroup) {
      root.remove(engineGroup);
      disposeObjectTree(engineGroup, mats.sharedMaterials);
    }
    engineGroup = buildEnginePackage(state.engineId, bodySpec, mats);
    engineGroup.position.y = bodyYShift;
    root.add(engineGroup);
  }

  function setConfig(patch) {
    const bodyChanged = Boolean(patch.bodyId && patch.bodyId !== state.bodyId);
    const wheelChanged = Boolean(patch.wheelId && patch.wheelId !== state.wheelId);
    const engineChanged = Boolean(patch.engineId && patch.engineId !== state.engineId);
    const paintChanged = Boolean(patch.paintId && patch.paintId !== state.paintId);

    const anyGeometryChange = bodyChanged || wheelChanged || engineChanged || !bodySpec || !wheelSet || !engineGroup;
    if (!anyGeometryChange && !paintChanged) {
      return { changed: false, geometryChanged: false };
    }

    Object.assign(state, patch);

    if (paintChanged) {
      mats.setPaintPreset(state.paintId);
    }
    if (bodyChanged || !bodySpec) {
      rebuildBody();
      rebuildWheels();
      rebuildEngine();
    } else {
      if (wheelChanged || !wheelSet) rebuildWheels();
      if (engineChanged || !engineGroup) rebuildEngine();
    }

    return { changed: true, geometryChanged: anyGeometryChange };
  }

  function updateArticulation(hoodOpen, leftDoorOpen, rightDoorOpen, wheelHighlight) {
    const artChanged =
      hoodOpen !== lastArticulation.hoodOpen ||
      leftDoorOpen !== lastArticulation.leftDoorOpen ||
      rightDoorOpen !== lastArticulation.rightDoorOpen;
    const highlightChanged = wheelHighlight !== lastArticulation.wheelHighlight;

    if (!artChanged && !highlightChanged) return;

    lastArticulation.hoodOpen = hoodOpen;
    lastArticulation.leftDoorOpen = leftDoorOpen;
    lastArticulation.rightDoorOpen = rightDoorOpen;
    lastArticulation.wheelHighlight = wheelHighlight;

    if (artChanged && bodySpec) {
      bodySpec.updateArticulation(lastArticulation);
    }
    if (highlightChanged) {
      mats.setWheelHighlight(wheelHighlight);
    }
  }

  /**
   * Computes exact POI camera positions, look targets, and 3D hotspot anchors
   * tailored dynamically to the currently equipped body, wheel radius, and engine!
   */
  function getDynamicPOIs() {
    const fl = bodySpec.wheelMounts[0];
    const axleY = wheelSet.effectiveRadius;
    const bayY = bodySpec.engineBayPos[1] + bodyYShift;
    const bayZ = bodySpec.engineBayPos[2];
    const intY = (bodySpec.interiorYOffset || 0) + bodyYShift;

    const bodyItem = getItemById('bodies', state.bodyId);
    const wheelItem = getItemById('wheels', state.wheelId);
    const engineItem = getItemById('engines', state.engineId);

    return {
      overview: {
        id: 'overview',
        tag: `${bodyItem.archetype.toUpperCase()}`,
        title: `${bodyItem.name} · 360°`,
        description: `Equipped with ${wheelItem.name} wheels and ${engineItem.name}. Drag to orbit 360°, swap parts in the Garage, or click hotspots to inspect.`,
        camPos: new THREE.Vector3(4.60, 1.98 + bodyYShift * 0.5, 4.92),
        camTarget: new THREE.Vector3(0.0, 0.58 + bodyYShift + (bodySpec.interiorYOffset || 0) * 0.45, 0.08),
        fov: 42,
        parts: { hood: 0, leftDoor: 0, rightDoor: 0 },
        hint: 'Drag to orbit 360° · Scroll to zoom · Customize parts on the left'
      },
      wheel: {
        id: 'wheel',
        tag: 'FRONT-LEFT AXLE',
        title: wheelItem.name,
        description: wheelItem.summary,
        hotspotLabel: 'Wheels',
        hotspotPos: new THREE.Vector3(fl.x + 0.19 * bodySpec.wheelScale, axleY + 0.06, fl.z),
        camPos: new THREE.Vector3(fl.x + 1.25 * bodySpec.wheelScale, axleY + 0.10, fl.z + 0.68 * bodySpec.wheelScale),
        camTarget: new THREE.Vector3(fl.x, axleY, fl.z),
        fov: 38,
        parts: { hood: 0, leftDoor: 0, rightDoor: 0 },
        hint: 'Swap wheels live from the Garage · Click Reset View to return'
      },
      engine: {
        id: 'engine',
        tag: 'POWERTRAIN BAY',
        title: engineItem.name,
        description: engineItem.summary,
        hotspotLabel: 'Engine Bay',
        hotspotPos: new THREE.Vector3(0.0, bayY + 0.56, bayZ + 0.04),
        camPos: new THREE.Vector3(0.68, bayY + 1.54, bayZ + 1.38),
        camTarget: new THREE.Vector3(0.0, bayY + 0.22, bayZ - 0.02),
        fov: 42,
        parts: { hood: 1, leftDoor: 0, rightDoor: 0 },
        hint: 'Swap engines live with the hood open · Click Reset View to close'
      },
      interior: {
        id: 'interior',
        tag: 'DRIVER POV',
        title: "Driver's Cockpit",
        description: `Front-hinged door swings open into the ${bodyItem.name} cabin with sport bucket seats, steering wheel, illuminated gauges, and infotainment display.`,
        hotspotLabel: 'Interior',
        hotspotPos: new THREE.Vector3(fl.x + 0.14, 0.72 + intY, 0.08),
        camPos: new THREE.Vector3(0.39, 1.03 + intY, -0.32),
        camTarget: new THREE.Vector3(0.24, 0.78 + intY, 0.72),
        fov: 54,
        parts: { hood: 0, leftDoor: 1, rightDoor: 0 },
        hint: 'Drag gently to look around the cockpit · Click Reset View to exit'
      }
    };
  }

  function getLightAnchors() {
    const fl = bodySpec.wheelMounts[0];
    const axleY = wheelSet.effectiveRadius;
    const bayY = bodySpec.engineBayPos[1] + bodyYShift;
    const bayZ = bodySpec.engineBayPos[2];
    const intY = (bodySpec.interiorYOffset || 0) + bodyYShift;
    return {
      engineLightPos: [0, bayY + 0.98, bayZ],
      cabinLightPos: [0.18, 1.14 + intY, 0.14],
      wheelTargetPos: [fl.x, axleY, fl.z],
      wheelSpotPos: [fl.x + 1.5, axleY + 0.7, fl.z + 0.8]
    };
  }

  // Initial build
  setConfig(state);

  return {
    root,
    getState: () => ({ ...state }),
    setConfig,
    updateArticulation,
    getDynamicPOIs,
    getLightAnchors
  };
}
