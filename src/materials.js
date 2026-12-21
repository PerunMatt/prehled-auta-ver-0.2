import * as THREE from 'three';
import {
  createBrakeRotorTexture,
  createInstrumentClusterTexture,
  createInfotainmentTexture
} from './textures.js';

export const PAINT_PRESETS = [
  { id: 'silver',   name: 'Liquid Titanium',  color: 0xbec7d5, metalness: 0.82, roughness: 0.20, clearcoat: 1.0 },
  { id: 'obsidian', name: 'Obsidian Stealth', color: 0x181c24, metalness: 0.72, roughness: 0.22, clearcoat: 1.0 },
  { id: 'crimson',  name: 'Corsa Crimson',    color: 0xa61723, metalness: 0.68, roughness: 0.20, clearcoat: 1.0 },
  { id: 'arctic',   name: 'Glacier White',    color: 0xe6ebf2, metalness: 0.30, roughness: 0.18, clearcoat: 1.0 },
  { id: 'emerald',  name: 'British Emerald',  color: 0x10382c, metalness: 0.76, roughness: 0.21, clearcoat: 1.0 },
  { id: 'cobalt',   name: 'Apex Cobalt',      color: 0x1d4ed8, metalness: 0.78, roughness: 0.20, clearcoat: 1.0 },
  { id: 'solar',    name: 'Solar Amber',      color: 0xd97706, metalness: 0.72, roughness: 0.22, clearcoat: 1.0 }
];

/**
 * Shared PBR material library reused across all swappable bodies, wheels, and engines
 * so part swaps allocate ZERO new materials or textures and trigger zero shader recompiles.
 */
export function createMaterialLibrary() {
  // Primary automotive clearcoat paint stays MeshPhysicalMaterial for showroom luster
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: PAINT_PRESETS[0].color,
    metalness: PAINT_PRESETS[0].metalness,
    roughness: PAINT_PRESETS[0].roughness,
    clearcoat: PAINT_PRESETS[0].clearcoat,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0
  });

  // Secondary trim/accent materials use lightweight MeshStandardMaterial (cuts shader variants & fragment cost)
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    metalness: 0.38,
    roughness: 0.30
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x12151b,
    metalness: 0.18,
    roughness: 0.68
  });

  const matteChassisMat = new THREE.MeshStandardMaterial({
    color: 0x0e1015,
    metalness: 0.15,
    roughness: 0.82
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1522,
    metalness: 0.15,
    roughness: 0.06,
    transparent: true,
    opacity: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.12
  });

  const brushedAluMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.88,
    roughness: 0.28
  });

  const castMetalMat = new THREE.MeshStandardMaterial({
    color: 0x4b5360,
    metalness: 0.78,
    roughness: 0.44
  });

  const titaniumBlueMat = new THREE.MeshStandardMaterial({
    color: 0x7aa2d4,
    metalness: 0.92,
    roughness: 0.22
  });

  const bronzeRimMat = new THREE.MeshStandardMaterial({
    color: 0xb68b4c,
    metalness: 0.86,
    roughness: 0.24
  });

  const valveCoverMat = new THREE.MeshStandardMaterial({
    color: 0xb81d24,
    metalness: 0.58,
    roughness: 0.28
  });

  const blueAccentMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    metalness: 0.62,
    roughness: 0.26
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e25,
    metalness: 0.05,
    roughness: 0.76
  });

  const seatBolsterMat = new THREE.MeshStandardMaterial({
    color: 0x262b35,
    metalness: 0.08,
    roughness: 0.66
  });

  const accentStitchMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.3
  });

  const electricGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.6,
    roughness: 0.15
  });

  const sciFiNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 2.8,
    roughness: 0.15
  });

  const headlightLEDMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f4ff,
    emissiveIntensity: 3.2,
    roughness: 0.1
  });

  const amberLEDMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.6,
    roughness: 0.15
  });

  const taillightLEDMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1a1a,
    emissiveIntensity: 3.0,
    roughness: 0.15
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xd92323,
    emissive: 0x550808,
    emissiveIntensity: 0.0,
    metalness: 0.58,
    roughness: 0.24
  });

  const yellowCaliperMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0x523b00,
    emissiveIntensity: 0.0,
    metalness: 0.52,
    roughness: 0.26
  });

  const rimFaceMat = new THREE.MeshStandardMaterial({
    color: 0xd6dde8,
    emissive: 0x1e293b,
    emissiveIntensity: 0.0,
    metalness: 0.94,
    roughness: 0.18
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    metalness: 0.04,
    roughness: 0.86
  });

  const whitewallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.02,
    roughness: 0.65
  });

  const rotorTex = createBrakeRotorTexture();
  const rotorMat = new THREE.MeshStandardMaterial({
    map: rotorTex,
    metalness: 0.86,
    roughness: 0.32
  });

  // Shared interior & engine-bay materials (previously leaked on every body/engine swap)
  const clusterTex = createInstrumentClusterTexture();
  const clusterMat = new THREE.MeshStandardMaterial({
    map: clusterTex,
    emissive: 0xffffff,
    emissiveMap: clusterTex,
    emissiveIntensity: 1.45,
    roughness: 0.14
  });

  const infoTex = createInfotainmentTexture();
  const infoMat = new THREE.MeshStandardMaterial({
    map: infoTex,
    emissive: 0xffffff,
    emissiveMap: infoTex,
    emissiveIntensity: 1.25,
    roughness: 0.12
  });

  const startBtnMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.35
  });

  const batteryLabelMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.35
  });

  const coolantTankMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.35,
    transparent: true,
    opacity: 0.78
  });

  const library = {
    paintMat,
    carbonMat,
    darkTrimMat,
    matteChassisMat,
    glassMat,
    chromeMat,
    brushedAluMat,
    castMetalMat,
    titaniumBlueMat,
    bronzeRimMat,
    valveCoverMat,
    blueAccentMat,
    leatherMat,
    seatBolsterMat,
    accentStitchMat,
    electricGlowMat,
    sciFiNeonMat,
    headlightLEDMat,
    amberLEDMat,
    taillightLEDMat,
    caliperMat,
    yellowCaliperMat,
    rimFaceMat,
    tireMat,
    whitewallMat,
    rotorMat,
    clusterMat,
    infoMat,
    startBtnMat,
    batteryLabelMat,
    coolantTankMat
  };

  const sharedMaterials = new Set(Object.values(library));
  const sharedTextures = [rotorTex, clusterTex, infoTex];

  function setPaintPreset(presetId) {
    const p = PAINT_PRESETS.find((item) => item.id === presetId) || PAINT_PRESETS[0];
    paintMat.color.setHex(p.color);
    paintMat.metalness = p.metalness;
    paintMat.roughness = p.roughness;
    paintMat.clearcoat = p.clearcoat;
    return p;
  }

  function setWheelHighlight(amount) {
    caliperMat.emissiveIntensity = amount * 0.65;
    yellowCaliperMat.emissiveIntensity = amount * 0.55;
    rimFaceMat.emissiveIntensity = amount * 0.22;
  }

  function dispose() {
    for (const mat of sharedMaterials) mat.dispose();
    for (const tex of sharedTextures) tex.dispose();
  }

  return {
    ...library,
    sharedMaterials,
    setPaintPreset,
    setWheelHighlight,
    dispose
  };
}
