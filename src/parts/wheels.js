import * as THREE from 'three';
import { mergeGroupByMaterial } from '../utils/geometryOptimizer.js';

function createLathedTireGeo(outerR, rimR, width) {
  const profile = [
    new THREE.Vector2(rimR, -width / 2),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.68, -width / 2 - 0.005),
    new THREE.Vector2(outerR - 0.004, -width / 2 + 0.028),
    new THREE.Vector2(outerR, -width / 2 + 0.06),
    new THREE.Vector2(outerR, width / 2 - 0.06),
    new THREE.Vector2(outerR - 0.004, width / 2 - 0.028),
    new THREE.Vector2(rimR + (outerR - rimR) * 0.68, width / 2 + 0.005),
    new THREE.Vector2(rimR, width / 2)
  ];
  const geo = new THREE.LatheGeometry(profile, 28);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Builds a complete 4-wheel set aligned automatically to any car body's wheelMounts & wheelScale,
 * then batches all static wheel meshes by material (collapsing up to 212 draw calls into ~5-7).
 */
export function buildWheelSet(styleId, bodySpec, mats) {
  const group = new THREE.Group();
  group.name = 'WheelsGroup';

  const baseScale = bodySpec.wheelScale || 1.0;
  // Off-road knobby tires sit slightly taller for authentic lifted truck presence
  const isChunky = styleId === 'offroad';
  const baseRadius = isChunky ? 0.395 : 0.365;
  const tireWidth = isChunky ? 0.32 : (styleId === 'racing' ? 0.29 : 0.27);
  const rimR = isChunky ? 0.22 : 0.252;

  const tireGeo = createLathedTireGeo(baseRadius, rimR - 0.005, tireWidth);
  const effectiveRadius = baseRadius * baseScale;

  for (const cfg of bodySpec.wheelMounts) {
    const wGroup = new THREE.Group();
    wGroup.name = cfg.name;
    wGroup.position.set(cfg.x, effectiveRadius, cfg.z);
    wGroup.scale.setScalar(baseScale);

    const spinGroup = new THREE.Group();
    spinGroup.name = `${cfg.name}_SpinAssembly`;
    wGroup.add(spinGroup);

    const side = cfg.side;
    const faceX = side * (tireWidth / 2);

    // 1. Tire
    const tire = new THREE.Mesh(tireGeo, mats.tireMat);
    spinGroup.add(tire);

    // 2. Style-specific tire & rim details
    if (styleId === 'street') {
      // Split-5 Forged (10-spoke machined alloy)
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, tireWidth - 0.02, 24, 1, true),
        mats.darkTrimMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.015, 10, 28), mats.rimFaceMat);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = faceX - side * 0.014;
      spinGroup.add(lip);

      for (let i = 0; i < 5; i++) {
        const baseA = (i / 5) * Math.PI * 2;
        for (const delta of [-0.14, 0.14]) {
          const a = baseA + delta;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.21, 0.022), mats.rimFaceMat);
          spoke.position.set(faceX - side * 0.036, Math.cos(a) * 0.145, Math.sin(a) * 0.145);
          spoke.rotation.x = a;
          spoke.rotation.z = side * -0.14;
          spinGroup.add(spoke);
        }
      }
      addCenterHub(spinGroup, side, faceX, mats.darkTrimMat, mats.chromeMat);
      addBrakes(wGroup, spinGroup, side, faceX, cfg.isFront, mats.rotorMat, mats.caliperMat, mats.chromeMat);
    } else if (styleId === 'racing') {
      // Motorsport Aero Center-Lock (Bronze 6-spoke + Red center-lock nut + Painted tire sidewall ring)
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(baseRadius - 0.045, 0.007, 8, 28),
        mats.amberLEDMat
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = faceX + side * 0.001;
      spinGroup.add(stripe);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, tireWidth - 0.02, 24, 1, true),
        mats.carbonMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.016, 10, 28), mats.bronzeRimMat);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = faceX - side * 0.012;
      spinGroup.add(lip);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.032), mats.bronzeRimMat);
        spoke.position.set(faceX - side * 0.042, Math.cos(a) * 0.142, Math.sin(a) * 0.142);
        spoke.rotation.x = a;
        spoke.rotation.z = side * -0.18;
        spinGroup.add(spoke);
      }

      // Red anodized motorsport center-lock hex nut
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.06, 16), mats.darkTrimMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.x = faceX - side * 0.055;
      spinGroup.add(hub);

      const centerLock = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.045, 0.035, 6), mats.valveCoverMat);
      centerLock.rotation.z = Math.PI / 2;
      centerLock.position.x = faceX - side * 0.022;
      spinGroup.add(centerLock);

      addBrakes(wGroup, spinGroup, side, faceX, cfg.isFront, mats.rotorMat, mats.yellowCaliperMat, mats.chromeMat);
    } else if (styleId === 'offroad') {
      // Baja Beadlock (3D knobby mud-terrain tread lugs + bolted beadlock ring + rugged 6-spoke dish)
      const lugCount = 20;
      for (let i = 0; i < lugCount; i++) {
        const a = (i / lugCount) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(tireWidth * 0.88, 0.028, 0.052), mats.tireMat);
        lug.position.set(0, Math.cos(a) * (baseRadius - 0.002), Math.sin(a) * (baseRadius - 0.002));
        lug.rotation.x = -a;
        spinGroup.add(lug);
      }

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, tireWidth - 0.02, 22, 1, true),
        mats.matteChassisMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      // Heavy beadlock outer ring + 12 perimeter bolts
      const beadRing = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.006, 0.022, 8, 24), mats.castMetalMat);
      beadRing.rotation.y = Math.PI / 2;
      beadRing.position.x = faceX - side * 0.015;
      spinGroup.add(beadRing);

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 6), mats.chromeMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(faceX - side * 0.002, Math.cos(a) * (rimR + 0.006), Math.sin(a) * (rimR + 0.006));
        spinGroup.add(bolt);
      }

      // Rugged thick tactical spokes
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.058), mats.darkTrimMat);
        spoke.position.set(faceX - side * 0.048, Math.cos(a) * 0.125, Math.sin(a) * 0.125);
        spoke.rotation.x = a;
        spinGroup.add(spoke);
      }

      addCenterHub(spinGroup, side, faceX - side * 0.01, mats.castMetalMat, mats.chromeMat);
      addBrakes(wGroup, spinGroup, side, faceX, cfg.isFront, mats.rotorMat, mats.bronzeRimMat, mats.chromeMat, 0.88);
    } else if (styleId === 'scifi') {
      // Photon Ring (Rocket League-inspired glowing neon rim ring + turbine blades + cyan tread)
      const treadGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(baseRadius + 0.002, baseRadius + 0.002, 0.032, 28, 1, true),
        mats.sciFiNeonMat
      );
      treadGlow.rotation.z = Math.PI / 2;
      spinGroup.add(treadGlow);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, tireWidth - 0.02, 24, 1, true),
        mats.carbonMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      // Glowing outer neon energy ring
      const neonRing = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.01, 0.016, 10, 28), mats.sciFiNeonMat);
      neonRing.rotation.y = Math.PI / 2;
      neonRing.position.x = faceX - side * 0.012;
      spinGroup.add(neonRing);

      // Inner neon core ring
      const innerNeon = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.010, 8, 20), mats.electricGlowMat);
      innerNeon.rotation.y = Math.PI / 2;
      innerNeon.position.x = faceX - side * 0.028;
      spinGroup.add(innerNeon);

      // 8 angled dark aero turbine blades
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.044), mats.darkTrimMat);
        blade.position.set(faceX - side * 0.045, Math.cos(a) * 0.155, Math.sin(a) * 0.155);
        blade.rotation.x = a + 0.35;
        blade.rotation.y = side * 0.25;
        spinGroup.add(blade);
      }

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 18), mats.darkTrimMat);
      core.rotation.z = Math.PI / 2;
      core.position.x = faceX - side * 0.055;
      spinGroup.add(core);

      addBrakes(wGroup, spinGroup, side, faceX, cfg.isFront, mats.rotorMat, mats.sciFiNeonMat, mats.chromeMat);
    } else if (styleId === 'classic') {
      // Chrome Deep-Dish Muscle (Mirror chrome 5-spoke magnum + classic whitewall ring)
      const whitewall = new THREE.Mesh(
        new THREE.TorusGeometry(baseRadius - 0.055, 0.014, 8, 28),
        mats.whitewallMat
      );
      whitewall.rotation.y = Math.PI / 2;
      whitewall.position.x = faceX + side * 0.001;
      spinGroup.add(whitewall);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, tireWidth - 0.02, 24, 1, true),
        mats.chromeMat
      );
      barrel.rotation.z = Math.PI / 2;
      spinGroup.add(barrel);

      const deepLip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.018, 10, 28), mats.chromeMat);
      deepLip.rotation.y = Math.PI / 2;
      deepLip.position.x = faceX - side * 0.012;
      spinGroup.add(deepLip);

      // 5 wide classic chrome muscle spokes set deep inside the barrel
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.062), mats.chromeMat);
        spoke.position.set(faceX - side * 0.065, Math.cos(a) * 0.135, Math.sin(a) * 0.135);
        spoke.rotation.x = a;
        spinGroup.add(spoke);
      }

      addCenterHub(spinGroup, side, faceX - side * 0.025, mats.chromeMat, mats.darkTrimMat);
      addBrakes(wGroup, spinGroup, side, faceX, cfg.isFront, mats.rotorMat, mats.caliperMat, mats.chromeMat);
    }

    group.add(wGroup);
  }

  // Collapse all 4 wheels into 1 draw call per material; only tire silhouette casts shadows
  mergeGroupByMaterial(group, {
    castShadowFilter: (mesh) => mesh.material === mats.tireMat,
    receiveShadow: true
  });

  return { group, effectiveRadius };
}

function addCenterHub(spinGroup, side, faceX, hubMat, boltMat) {
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.06, 20), hubMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = faceX - side * 0.055;
  spinGroup.add(hub);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 18), boltMat);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = faceX - side * 0.024;
  spinGroup.add(cap);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 8), boltMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(faceX - side * 0.026, Math.cos(a) * 0.052, Math.sin(a) * 0.052);
    spinGroup.add(lug);
  }
}

function addBrakes(wGroup, spinGroup, side, faceX, isFront, rotorMat, calMat, boltMat, scale = 1.0) {
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.205 * scale, 0.205 * scale, 0.024, 32), rotorMat);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = faceX - side * 0.095;
  spinGroup.add(rotor);

  const calZSign = isFront ? -1 : 1;
  const calGroup = new THREE.Group();
  const calBody = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.165 * scale, 0.088 * scale), calMat);
  calBody.position.set(faceX - side * 0.09, 0.045 * scale, calZSign * 0.155 * scale);
  calBody.rotation.x = calZSign * -0.28;
  calGroup.add(calBody);

  for (const dy of [-0.04, 0, 0.04]) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.078, 8), boltMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(faceX - side * 0.088, (0.045 + dy) * scale, calZSign * 0.168 * scale);
    calGroup.add(bolt);
  }
  wGroup.add(calGroup);
}
