import * as THREE from 'three';
import {
  createInstrumentClusterTexture,
  createInfotainmentTexture,
  createBrakeRotorTexture
} from './textures.js';

export const PAINT_PRESETS = [
  { id: 'silver',   name: 'Liquid Titanium',  color: 0xbec7d5, metalness: 0.82, roughness: 0.20, clearcoat: 1.0 },
  { id: 'obsidian', name: 'Obsidian Stealth', color: 0x181c24, metalness: 0.72, roughness: 0.22, clearcoat: 1.0 },
  { id: 'crimson',  name: 'Corsa Crimson',    color: 0xa61723, metalness: 0.68, roughness: 0.20, clearcoat: 1.0 },
  { id: 'arctic',   name: 'Glacier White',    color: 0xe6ebf2, metalness: 0.30, roughness: 0.18, clearcoat: 1.0 },
  { id: 'emerald',  name: 'British Emerald',  color: 0x10382c, metalness: 0.76, roughness: 0.21, clearcoat: 1.0 }
];

/**
 * Helper to create a side-elevation ExtrudeGeometry where the 2D Shape uses
 * (x = world Z, y = world Y) and extrudes along +X (width).
 */
function createSideExtrusion(shape, thickness, bevel = 0.025) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 48
  });
  // Map Shape (X -> Z, Y -> Y) and extrude depth (Z -> X)
  // Rotate +90deg around Y: (x, y, z) -> (z, y, -x), so negate X in shape first or rotateY(-PI/2)
  // Actually rotateY(-Math.PI / 2): x' = -z, y' = y, z' = x!
  // Let's map cleanly:
  // If we rotateY(-Math.PI / 2):
  //   shapeX -> +worldZ
  //   shapeY -> +worldY
  //   extrudeDepth (0..thickness) -> -worldX (from 0 to -thickness)
  // Center extrude depth along X first so it spans [-thickness/2, +thickness/2]
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a rounded 2D fender silhouette with a real semicircular wheel arch cutout.
 * Shape X = world Z, Shape Y = world Y.
 */
function createFrontFenderShape() {
  const s = new THREE.Shape();
  const zBack = 0.74;
  const zFront = 2.16;
  const wheelZ = 1.36;
  const wheelY = 0.365;
  const archR = 0.43;
  const yBot = 0.22;

  // Start at rear bottom (zBack, yBot)
  s.moveTo(zBack, yBot);
  // Go forward to rear edge of wheel arch
  const archSpan = Math.sqrt(Math.max(0.01, archR * archR - (yBot - wheelY) * (yBot - wheelY)));
  s.lineTo(wheelZ - archSpan, yBot);
  // Semicircular wheel arch cutout over the front wheel (clockwise from left to right)
  const startA = Math.atan2(yBot - wheelY, -archSpan);
  const endA = Math.atan2(yBot - wheelY, archSpan);
  s.absarc(wheelZ, wheelY, archR, startA, endA, true);
  // Continue to front lower corner
  s.lineTo(zFront - 0.08, yBot + 0.03);
  // Curved front nose bumper edge up to headlight line
  s.quadraticCurveTo(zFront + 0.05, 0.42, zFront - 0.04, 0.65);
  // Sweeping hood-side fender crown back toward the A-pillar cowl
  s.bezierCurveTo(1.75, 0.80, 1.35, 0.88, zBack, 0.87);
  s.lineTo(zBack, yBot);
  return s;
}

function createRearQuarterShape() {
  const s = new THREE.Shape();
  const zFront = -0.58;
  const zBack = -2.14;
  const wheelZ = -1.36;
  const wheelY = 0.365;
  const archR = 0.43;
  const yBot = 0.22;

  const archSpan = Math.sqrt(Math.max(0.01, archR * archR - (yBot - wheelY) * (yBot - wheelY)));
  // Start at rear-most lower corner (zBack) and trace counter-clockwise in (Z, Y)
  s.moveTo(zBack + 0.08, yBot + 0.06);
  s.lineTo(wheelZ - archSpan, yBot);
  // Wheel arch over rear wheel (clockwise in shape coords = over the top)
  const startA = Math.atan2(yBot - wheelY, -archSpan);
  const endA = Math.atan2(yBot - wheelY, archSpan);
  s.absarc(wheelZ, wheelY, archR, startA, endA, true);
  // Forward to door jamb bottom
  s.lineTo(zFront, yBot);
  // Up door jamb to muscular rear shoulder
  s.lineTo(zFront, 0.87);
  // Muscular haunch curve over rear wheel to ducktail rear edge
  s.bezierCurveTo(-1.05, 0.96, -1.68, 0.96, zBack + 0.02, 0.88);
  // Rear vertical fascia taper down to rear diffuser
  s.quadraticCurveTo(zBack - 0.05, 0.56, zBack + 0.08, yBot + 0.06);
  return s;
}

/**
 * Builds the complete articulated 3D sports coupe with named mesh groups.
 */
export function buildCarModel() {
  const carRoot = new THREE.Group();
  carRoot.name = 'CarRoot';

  // ---------------------------------------------------------------------------
  // Shared PBR Materials
  // ---------------------------------------------------------------------------
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: PAINT_PRESETS[0].color,
    metalness: PAINT_PRESETS[0].metalness,
    roughness: PAINT_PRESETS[0].roughness,
    clearcoat: PAINT_PRESETS[0].clearcoat,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x161920,
    metalness: 0.28,
    roughness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22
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
    roughness: 0.05,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.8,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.14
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

  const valveCoverMat = new THREE.MeshPhysicalMaterial({
    color: 0xb81d24,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.4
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
    emissiveIntensity: 0.9,
    roughness: 0.3
  });

  const headlightLEDMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f4ff,
    emissiveIntensity: 3.2,
    roughness: 0.1
  });

  const taillightLEDMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1a1a,
    emissiveIntensity: 3.0,
    roughness: 0.15
  });

  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: 0xd92323,
    emissive: 0x550808,
    emissiveIntensity: 0.0,
    metalness: 0.55,
    roughness: 0.26,
    clearcoat: 0.8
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

  const rotorTex = createBrakeRotorTexture();
  const rotorMat = new THREE.MeshStandardMaterial({
    map: rotorTex,
    metalness: 0.86,
    roughness: 0.32
  });

  const enableShadows = (obj, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
  };

  // ===========================================================================
  // 1. EXTERIOR GROUP (Main Chassis, Fenders, Pillars, Roof, Lights, Glass, Mirrors)
  // ===========================================================================
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'ExteriorGroup';
  carRoot.add(exteriorGroup);

  const chassisBody = new THREE.Group();
  chassisBody.name = 'MainChassis';
  exteriorGroup.add(chassisBody);

  // Undertray floor pan
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.06, 4.18), matteChassisMat);
  undertray.position.set(0, 0.23, 0.0);
  chassisBody.add(undertray);

  // Left & Right Rocker Side Skirts (below door openings)
  for (const side of [1, -1]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 1.46), paintMat);
    rocker.position.set(side * 0.90, 0.285, 0.08);
    chassisBody.add(rocker);

    const skirtBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 1.56), carbonMat);
    skirtBlade.position.set(side * 0.95, 0.215, 0.08);
    chassisBody.add(skirtBlade);

    // Sculpted Front Fenders (leaving center x in [-0.62, +0.62] completely open for Engine Bay!)
    const fShape = createFrontFenderShape();
    const fGeo = createSideExtrusion(fShape, 0.30, 0.03);
    const frontFender = new THREE.Mesh(fGeo, paintMat);
    frontFender.position.set(side * 0.81, 0, 0);
    frontFender.name = side > 0 ? 'FrontFender_Left' : 'FrontFender_Right';
    chassisBody.add(frontFender);

    // Front inner wheel arch liner
    const frontLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.34, 28, 1, true, 0, Math.PI),
      matteChassisMat
    );
    frontLiner.rotation.z = Math.PI / 2;
    frontLiner.rotation.x = -Math.PI / 2;
    frontLiner.position.set(side * 0.79, 0.365, 1.36);
    chassisBody.add(frontLiner);

    // Sculpted Rear Quarter Panels (with real rear wheel arch cutouts)
    const rShape = createRearQuarterShape();
    const rGeo = createSideExtrusion(rShape, 0.30, 0.03);
    const rearQuarter = new THREE.Mesh(rGeo, paintMat);
    rearQuarter.position.set(side * 0.81, 0, 0);
    rearQuarter.name = side > 0 ? 'RearQuarter_Left' : 'RearQuarter_Right';
    chassisBody.add(rearQuarter);

    // Rear inner wheel arch liner
    const rearLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.34, 28, 1, true, 0, Math.PI),
      matteChassisMat
    );
    rearLiner.rotation.z = Math.PI / 2;
    rearLiner.rotation.x = -Math.PI / 2;
    rearLiner.position.set(side * 0.79, 0.365, -1.36);
    chassisBody.add(rearLiner);
  }

  // Front Bumper / Nose Cone (below hood line so engine bay remains open above y=0.66)
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.36, 0.24), paintMat);
  frontBumper.position.set(0, 0.44, 2.13);
  chassisBody.add(frontBumper);

  // Sloped upper nose bridge between headlights (meets front edge of hood)
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.16), paintMat);
  noseBridge.position.set(0, 0.65, 2.11);
  noseBridge.rotation.x = 0.25;
  chassisBody.add(noseBridge);

  // Carbon front splitter & lower air dam
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.035, 0.28), carbonMat);
  frontSplitter.position.set(0, 0.215, 2.17);
  chassisBody.add(frontSplitter);

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.20, 0.08), darkTrimMat);
  frontGrille.position.set(0, 0.37, 2.22);
  chassisBody.add(frontGrille);

  // Horizontal aero slats inside front intake
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.014, 0.06), carbonMat);
    slat.position.set(0, 0.31 + i * 0.055, 2.24);
    chassisBody.add(slat);
  }

  // Front Cowl / Firewall Bridge (base of windshield, behind hood hinge)
  const cowlDeck = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.07, 0.22), darkTrimMat);
  cowlDeck.position.set(0, 0.87, 0.87);
  chassisBody.add(cowlDeck);

  // Structural Firewall separating engine bay from cabin footwell
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 0.06), matteChassisMat);
  firewall.position.set(0, 0.56, 0.94);
  chassisBody.add(firewall);

  // Rear Bulkhead behind cabin seats
  const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.66, 0.08), leatherMat);
  rearBulkhead.position.set(0, 0.58, -0.74);
  chassisBody.add(rearBulkhead);

  // Rear Decklid / Trunk & Integrated Ducktail Spoiler
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.72), paintMat);
  rearDeck.position.set(0, 0.87, -1.80);
  rearDeck.rotation.x = 0.08;
  chassisBody.add(rearDeck);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.44, 0.18), paintMat);
  rearFascia.position.set(0, 0.62, -2.11);
  chassisBody.add(rearFascia);

  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.045, 0.18), carbonMat);
  spoilerWing.position.set(0, 0.935, -2.12);
  spoilerWing.rotation.x = -0.18;
  chassisBody.add(spoilerWing);

  // Rear Diffuser + Vertical Aero Fins + Quad Brushed Exhausts
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.22), carbonMat);
  rearDiffuser.position.set(0, 0.30, -2.13);
  chassisBody.add(rearDiffuser);

  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) === 2) continue;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.18, 0.24), darkTrimMat);
    fin.position.set(i * 0.18, 0.29, -2.16);
    chassisBody.add(fin);
  }

  for (const ex of [-0.66, -0.52, 0.52, 0.66]) {
    const tipOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.18, 20), chromeMat);
    tipOuter.rotation.x = Math.PI / 2;
    tipOuter.position.set(ex, 0.30, -2.18);
    chassisBody.add(tipOuter);

    const tipInner = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.19, 16), matteChassisMat);
    tipInner.rotation.x = Math.PI / 2;
    tipInner.position.set(ex, 0.30, -2.19);
    chassisBody.add(tipInner);
  }

  // Roof Canopy, Panoramic Roof Glass & Sculpted A/C Pillars (pillarless coupe doors!)
  const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.055, 0.96), paintMat);
  roofFrame.position.set(0, 1.258, -0.22);
  chassisBody.add(roofFrame);

  const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.80), glassMat);
  roofGlass.position.set(0, 1.262, -0.22);
  chassisBody.add(roofGlass);

  // Helper to build a sleek angled structural pillar between two 3D points
  function addPillar(pA, pB, radiusX, radiusZ, mat, name) {
    const a = new THREE.Vector3(...pA);
    const b = new THREE.Vector3(...pB);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(radiusX, len, radiusZ), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.name = name;
    chassisBody.add(mesh);
  }

  for (const side of [1, -1]) {
    // Sleek raked A-pillar tucked flush into roof corner
    addPillar(
      [side * 0.83, 0.86, 0.83],
      [side * 0.645, 1.245, 0.25],
      0.062, 0.072, paintMat,
      side > 0 ? 'APillar_Left' : 'APillar_Right'
    );
    // Roof side arch rail
    addPillar(
      [side * 0.65, 1.255, 0.24],
      [side * 0.65, 1.255, -0.68],
      0.068, 0.055, paintMat,
      side > 0 ? 'RoofRail_Left' : 'RoofRail_Right'
    );
    // Sweeping fastback C-pillar buttress tucked cleanly into roof rear & rear haunch
    addPillar(
      [side * 0.645, 1.242, -0.66],
      [side * 0.82, 0.91, -1.66],
      0.092, 0.095, paintMat,
      side > 0 ? 'CPillar_Left' : 'CPillar_Right'
    );
  }

  // --- Headlights Group ---
  const headlightsGroup = new THREE.Group();
  headlightsGroup.name = 'HeadlightsGroup';
  exteriorGroup.add(headlightsGroup);

  for (const side of [1, -1]) {
    const hl = new THREE.Group();
    hl.name = side > 0 ? 'Headlight_Left' : 'Headlight_Right';

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.18), darkTrimMat);
    housing.position.set(side * 0.72, 0.625, 2.04);
    housing.rotation.y = side * -0.16;
    hl.add(housing);

    // Signature thin LED DRL light blade flush with nose bevel
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.020, 0.032), headlightLEDMat);
    drl.position.set(side * 0.725, 0.652, 2.13);
    drl.rotation.y = side * -0.16;
    hl.add(drl);

    // Dual projector lenses
    for (const off of [-0.055, 0.055]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 16), headlightLEDMat);
      proj.rotation.x = Math.PI / 2;
      proj.position.set(side * 0.72 + off, 0.612, 2.125);
      hl.add(proj);
    }

    headlightsGroup.add(hl);
  }

  // --- Taillights Group ---
  const taillightsGroup = new THREE.Group();
  taillightsGroup.name = 'TaillightsGroup';
  exteriorGroup.add(taillightsGroup);

  const tailBezel = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.11, 0.06), darkTrimMat);
  tailBezel.position.set(0, 0.77, -2.18);
  taillightsGroup.add(tailBezel);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.036, 0.04), taillightLEDMat);
  tailBar.position.set(0, 0.77, -2.205);
  taillightsGroup.add(tailBar);

  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.085, 0.04), taillightLEDMat);
      blade.position.set(side * (0.64 + k * 0.085), 0.77, -2.206);
      taillightsGroup.add(blade);
    }
  }

  // --- Windshield & Rear Fastback Glass Group ---
  const windshieldGroup = new THREE.Group();
  windshieldGroup.name = 'WindshieldGroup';
  exteriorGroup.add(windshieldGroup);

  // Front windshield panel (spanned cleanly between A-pillars)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.73), glassMat);
  frontGlass.position.set(0, 1.07, 0.54);
  frontGlass.rotation.x = -0.99; // Matches angle from (y=0.87, z=0.85) to (y=1.26, z=0.23)
  frontGlass.name = 'FrontWindshield';
  windshieldGroup.add(frontGlass);

  // Rear fastback glass
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.04), glassMat);
  rearGlass.position.set(0, 1.09, -1.16);
  rearGlass.rotation.x = 1.26;
  rearGlass.name = 'RearWindshield';
  windshieldGroup.add(rearGlass);

  // --- Side Mirrors Group (mounted cleanly on front A-pillar/fender sail panel ahead of door seam) ---
  const sideMirrorsGroup = new THREE.Group();
  sideMirrorsGroup.name = 'SideMirrorsGroup';
  exteriorGroup.add(sideMirrorsGroup);

  for (const side of [1, -1]) {
    const mirror = new THREE.Group();
    mirror.name = side > 0 ? 'SideMirror_Left' : 'SideMirror_Right';
    mirror.position.set(side * 0.90, 0.89, 0.79);

    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.06), darkTrimMat);
    stalk.position.set(side * 0.05, 0.01, -0.01);
    stalk.rotation.z = side * 0.25;
    mirror.add(stalk);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.11), paintMat);
    cap.position.set(side * 0.13, 0.04, -0.02);
    cap.rotation.y = side * -0.18;
    mirror.add(cap);

    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.072), chromeMat);
    mirrorFace.position.set(side * 0.13, 0.04, -0.077);
    mirrorFace.rotation.y = Math.PI + side * -0.18;
    mirror.add(mirrorFace);

    const signalStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.015), headlightLEDMat);
    signalStrip.position.set(side * 0.14, 0.04, 0.036);
    mirror.add(signalStrip);

    sideMirrorsGroup.add(mirror);
  }

  // ===========================================================================
  // 2. WHEELS GROUP (4 Separate Wheels: Tires, 10-Spoke Rims, Rotors, Calipers)
  // ===========================================================================
  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'WheelsGroup';
  carRoot.add(wheelsGroup);

  const wheelRadius = 0.365;
  const tireWidth = 0.27;
  const wheelConfigs = [
    { name: 'Wheel_FL', x: 0.85, z: 1.36, side: 1, isFront: true },
    { name: 'Wheel_FR', x: -0.85, z: 1.36, side: -1, isFront: true },
    { name: 'Wheel_RL', x: 0.85, z: -1.36, side: 1, isFront: false },
    { name: 'Wheel_RR', x: -0.85, z: -1.36, side: -1, isFront: false }
  ];

  // Shared curved tire cross-section via LatheGeometry (axis Y -> rotated to X)
  const tireProfile = [
    new THREE.Vector2(0.245, -tireWidth / 2),
    new THREE.Vector2(0.325, -tireWidth / 2 - 0.005),
    new THREE.Vector2(0.362, -tireWidth / 2 + 0.028),
    new THREE.Vector2(0.365, -tireWidth / 2 + 0.06),
    new THREE.Vector2(0.365, tireWidth / 2 - 0.06),
    new THREE.Vector2(0.362, tireWidth / 2 - 0.028),
    new THREE.Vector2(0.325, tireWidth / 2 + 0.005),
    new THREE.Vector2(0.245, tireWidth / 2)
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 44);
  tireGeo.rotateZ(Math.PI / 2);

  const wheelRefs = {};
  for (const cfg of wheelConfigs) {
    const wGroup = new THREE.Group();
    wGroup.name = cfg.name;
    wGroup.position.set(cfg.x, wheelRadius, cfg.z);

    // Rotating wheel + rim + rotor assembly
    const spinGroup = new THREE.Group();
    spinGroup.name = `${cfg.name}_SpinAssembly`;
    wGroup.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.name = `${cfg.name}_Tire`;
    spinGroup.add(tire);

    // Dark inner rim barrel
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.252, 0.252, tireWidth - 0.02, 36, 1, true),
      darkTrimMat
    );
    barrel.rotation.z = Math.PI / 2;
    spinGroup.add(barrel);

    // Outer machined lip ring
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.015, 14, 40), rimFaceMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = cfg.side * (tireWidth / 2 - 0.014);
    spinGroup.add(lip);

    // 5 Split Y-Spokes (10 crisp spokes)
    const spokeGroup = new THREE.Group();
    spokeGroup.name = `${cfg.name}_Rim`;
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      for (const delta of [-0.14, 0.14]) {
        const a = baseAngle + delta;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.21, 0.022), rimFaceMat);
        const midR = 0.145;
        spoke.position.set(
          cfg.side * (tireWidth / 2 - 0.036),
          Math.cos(a) * midR,
          Math.sin(a) * midR
        );
        spoke.rotation.x = a;
        // Subtle inward dish tilt
        spoke.rotation.z = cfg.side * -0.14;
        spokeGroup.add(spoke);
      }
    }

    // Center hub + emblem cap + 5 lug nuts
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.06, 24), darkTrimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = cfg.side * (tireWidth / 2 - 0.055);
    spokeGroup.add(hub);

    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 20), chromeMat);
    centerCap.rotation.z = Math.PI / 2;
    centerCap.position.x = cfg.side * (tireWidth / 2 - 0.024);
    spokeGroup.add(centerCap);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 10), chromeMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(
        cfg.side * (tireWidth / 2 - 0.026),
        Math.cos(a) * 0.052,
        Math.sin(a) * 0.052
      );
      spokeGroup.add(lug);
    }
    spinGroup.add(spokeGroup);

    // Cross-drilled ventilated brake rotor disc
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.024, 36), rotorMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = cfg.side * (tireWidth / 2 - 0.088);
    rotor.name = `${cfg.name}_BrakeRotor`;
    spinGroup.add(rotor);

    // Non-rotating 6-Piston Brake Caliper (prominently visible through the open Y-spokes!)
    const caliperGroup = new THREE.Group();
    caliperGroup.name = `${cfg.name}_BrakeCaliper`;
    const calZSign = cfg.isFront ? -1 : 1; // Rear side of front rotor, front side of rear rotor
    const calBody = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.165, 0.088), caliperMat);
    calBody.position.set(cfg.side * (tireWidth / 2 - 0.082), 0.045, calZSign * 0.155);
    calBody.rotation.x = calZSign * -0.28;
    caliperGroup.add(calBody);

    // Metallic caliper bridge bolts
    for (const dy of [-0.04, 0, 0.04]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.078, 10), chromeMat);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(cfg.side * (tireWidth / 2 - 0.080), 0.045 + dy, calZSign * 0.168);
      caliperGroup.add(bolt);
    }
    wGroup.add(caliperGroup);

    wheelsGroup.add(wGroup);
    wheelRefs[cfg.name] = { group: wGroup, spinGroup, caliperGroup };
  }

  // ===========================================================================
  // 3. ENGINE BAY GROUP (Detailed V8 Block, Intake, Turbos, Radiator, Battery)
  // ===========================================================================
  const engineBayGroup = new THREE.Group();
  engineBayGroup.name = 'EngineBayGroup';
  carRoot.add(engineBayGroup);

  // Engine bay recessed floor & sealed inner apron side walls (seals wheel wells from bay)
  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 1.12), matteChassisMat);
  bayFloor.position.set(0, 0.31, 1.50);
  engineBayGroup.add(bayFloor);

  // Tapered matte-black inner apron walls (follows sloped hood underside cleanly with zero protrusion)
  const apronShape = new THREE.Shape();
  apronShape.moveTo(0.95, 0.31);
  apronShape.lineTo(2.04, 0.31);
  apronShape.lineTo(2.04, 0.58);
  apronShape.lineTo(1.50, 0.70);
  apronShape.lineTo(0.95, 0.79);
  apronShape.closePath();
  const apronGeo = createSideExtrusion(apronShape, 0.032, 0);

  for (const side of [1, -1]) {
    const apronWall = new THREE.Mesh(apronGeo, matteChassisMat);
    apronWall.position.set(side * 0.61, 0, 0);
    engineBayGroup.add(apronWall);

    // Steel hydraulic hood-strut lower mounting bracket on inner apron
    const strutBracket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.06), castMetalMat);
    strutBracket.position.set(side * 0.575, 0.64, 1.54);
    engineBayGroup.add(strutBracket);
  }

  // Shock tower domes on left & right inner fenders
  for (const side of [1, -1]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 20), darkTrimMat);
    tower.position.set(side * 0.50, 0.52, 1.32);
    engineBayGroup.add(tower);

    const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 16), brushedAluMat);
    towerCap.position.set(side * 0.50, 0.695, 1.32);
    engineBayGroup.add(towerCap);
  }

  // Brushed-Aluminum Strut Tower Brace across the rear of the bay
  const strutBrace = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.032, 0.055), brushedAluMat);
  strutBrace.position.set(0, 0.72, 1.32);
  strutBrace.name = 'StrutTowerBrace';
  engineBayGroup.add(strutBrace);

  // --- Engine Block & V8 Cylinder Banks ---
  const engineBlockGroup = new THREE.Group();
  engineBlockGroup.name = 'EngineBlock';
  engineBlockGroup.position.set(0, 0.48, 1.50);
  engineBayGroup.add(engineBlockGroup);

  // Lower cast aluminum block & sump
  const blockCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.64), castMetalMat);
  blockCore.position.set(0, -0.02, 0);
  engineBlockGroup.add(blockCore);

  // Left & Right V-angled cylinder heads + ribbed crimson valve covers + coil packs
  for (const side of [1, -1]) {
    const bank = new THREE.Group();
    bank.position.set(side * 0.20, 0.09, 0);
    bank.rotation.z = side * -0.58;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.62), brushedAluMat);
    bank.add(head);

    const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.58), valveCoverMat);
    valveCover.position.y = 0.088;
    bank.add(valveCover);

    // 4 Ignition Coil Packs per bank
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.055), darkTrimMat);
      coil.position.set(0, 0.132, -0.21 + c * 0.14);
      bank.add(coil);
    }

    // Cast exhaust manifold runner along outer side
    const exhaustManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 12), castMetalMat);
    exhaustManifold.rotation.x = Math.PI / 2;
    exhaustManifold.position.set(side * 0.11, 0.0, 0);
    bank.add(exhaustManifold);

    engineBlockGroup.add(bank);
  }

  // Front serpentine belt pulleys
  const pulleyCoords = [
    [0, -0.02, 0.34, 0.062],
    [0.14, 0.05, 0.34, 0.042],
    [-0.14, 0.05, 0.34, 0.042],
    [0, 0.09, 0.34, 0.036]
  ];
  for (const [px, py, pz, pr] of pulleyCoords) {
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.03, 20), brushedAluMat);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(px, py, pz);
    engineBlockGroup.add(pulley);
  }

  // --- Sculpted Intake Plenum, Airbox & Twin Turbo Piping ---
  const intakeGroup = new THREE.Group();
  intakeGroup.name = 'EngineIntake';
  engineBlockGroup.add(intakeGroup);

  // Central carbon-fiber intake cover & twin plenums
  const carbonPlenum = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.50), carbonMat);
  carbonPlenum.position.set(0, 0.21, -0.02);
  intakeGroup.add(carbonPlenum);

  // Twin brushed intake runners + top accent badge plate
  for (const side of [1, -1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.50, 16), brushedAluMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.13, 0.215, 0.0);
    intakeGroup.add(rail);

    // Metallic turbo charge pipe curving forward toward intercooler/intake
    const chargePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.36, 14), chromeMat);
    chargePipe.rotation.x = Math.PI / 2 + 0.22;
    chargePipe.position.set(side * 0.13, 0.18, 0.30);
    intakeGroup.add(chargePipe);

    // Conical high-flow intake filter pod
    const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.058, 0.12, 16), valveCoverMat);
    filter.rotation.x = Math.PI / 2;
    filter.position.set(side * 0.22, 0.12, 0.36);
    intakeGroup.add(filter);
  }

  const engineBadge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.22), brushedAluMat);
  engineBadge.position.set(0, 0.255, -0.02);
  intakeGroup.add(engineBadge);

  // Oil filler cap
  const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 16), chromeMat);
  oilCap.position.set(0.22, 0.23, 0.22);
  intakeGroup.add(oilCap);

  // --- Front Cooling Radiator & Dual Shrouded Fans ---
  const radiatorGroup = new THREE.Group();
  radiatorGroup.name = 'RadiatorAssembly';
  radiatorGroup.position.set(0, 0.48, 1.98);
  engineBayGroup.add(radiatorGroup);

  const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.30, 0.065), brushedAluMat);
  radiatorGroup.add(radCore);

  const radTopTank = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.045, 0.09), darkTrimMat);
  radTopTank.position.y = 0.16;
  radiatorGroup.add(radTopTank);

  for (const side of [1, -1]) {
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 24), darkTrimMat);
    fanRing.position.set(side * 0.22, 0, -0.04);
    radiatorGroup.add(fanRing);

    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 16), castMetalMat);
    fanHub.rotation.x = Math.PI / 2;
    fanHub.position.set(side * 0.22, 0, -0.04);
    radiatorGroup.add(fanHub);
  }

  // --- 12V Battery & Coolant Expansion Reservoir ---
  const batteryGroup = new THREE.Group();
  batteryGroup.name = 'Battery';
  batteryGroup.position.set(-0.46, 0.46, 1.72);
  engineBayGroup.add(batteryGroup);

  const battCase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.21, 0.26), darkTrimMat);
  batteryGroup.add(battCase);

  const battLid = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.028, 0.268), carbonMat);
  battLid.position.y = 0.11;
  batteryGroup.add(battLid);

  // Positive (Red) & Negative (Dark) Battery Terminals + Cables
  const posTerm = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.048), valveCoverMat);
  posTerm.position.set(0.055, 0.136, 0.075);
  batteryGroup.add(posTerm);

  const posPost = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.034, 12), chromeMat);
  posPost.position.set(0.055, 0.148, 0.075);
  batteryGroup.add(posPost);

  const negTerm = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.030, 0.048), castMetalMat);
  negTerm.position.set(-0.055, 0.133, 0.075);
  batteryGroup.add(negTerm);

  const battLabel = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.006, 0.10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  battLabel.position.set(0, 0.127, -0.04);
  batteryGroup.add(battLabel);

  // Coolant Expansion Tank (front-right corner of bay)
  const coolantTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.078, 0.17, 18),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.78 })
  );
  coolantTank.position.set(0.46, 0.47, 1.72);
  coolantTank.name = 'CoolantReservoir';
  engineBayGroup.add(coolantTank);

  const coolantCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 16), darkTrimMat);
  coolantCap.position.set(0.46, 0.565, 1.72);
  engineBayGroup.add(coolantCap);

  // ===========================================================================
  // 4. ARTICULATED HOOD PIVOT (Hinged at rear cowl z=+0.96, y=0.87)
  // ===========================================================================
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'HoodPivot';
  hoodPivot.position.set(0, 0.87, 0.96);
  carRoot.add(hoodPivot);

  const hoodPanel = new THREE.Group();
  hoodPanel.name = 'HoodPanel';
  hoodPivot.add(hoodPanel);

  // Sculpted hood surface using a curved side-profile extruded across width (x = -0.64..+0.64)
  const hoodShape = new THREE.Shape();
  // Local coordinates in hood side profile: X = local Z (0..1.16), Y = local Y (0..-0.20)
  hoodShape.moveTo(0.0, 0.0);
  hoodShape.quadraticCurveTo(0.62, -0.02, 1.15, -0.19);
  hoodShape.lineTo(1.13, -0.22);
  hoodShape.quadraticCurveTo(0.60, -0.055, 0.0, -0.035);
  hoodShape.closePath();

  const hoodGeo = createSideExtrusion(hoodShape, 1.26, 0.022);
  const hoodSkin = new THREE.Mesh(hoodGeo, paintMat);
  hoodSkin.name = 'HoodExteriorSkin';
  hoodPanel.add(hoodSkin);

  // Subtle center power-dome bulge & recessed heat-extractor vent
  const powerDome = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.028, 0.72), paintMat);
  powerDome.position.set(0, -0.045, 0.44);
  powerDome.rotation.x = 0.14;
  hoodPanel.add(powerDome);

  const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.18), carbonMat);
  hoodVent.position.set(0, -0.055, 0.56);
  hoodVent.rotation.x = 0.15;
  hoodPanel.add(hoodVent);

  // Structural dark underside X-frame visible when hood opens
  const hoodUnderside = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.014, 0.96), matteChassisMat);
  hoodUnderside.position.set(0, -0.115, 0.56);
  hoodUnderside.rotation.x = 0.16;
  hoodPanel.add(hoodUnderside);

  // Dynamic Hydraulic Hood Struts (anchored directly to inner fender brackets)
  const hoodStruts = [];
  for (const side of [1, -1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 1, 10), chromeMat);
    strut.name = side > 0 ? 'HoodStrut_Left' : 'HoodStrut_Right';
    carRoot.add(strut);
    hoodStruts.push({
      mesh: strut,
      baseWorld: new THREE.Vector3(side * 0.57, 0.65, 1.54),
      hoodLocal: new THREE.Vector3(side * 0.54, -0.08, 0.46)
    });
  }

  // ===========================================================================
  // 5. ARTICULATED DOORS (Left & Right Hinged at Front z=+0.74)
  // ===========================================================================
  function createDoorAssembly(side) {
    const pivot = new THREE.Group();
    pivot.name = side > 0 ? 'LeftDoorPivot' : 'RightDoorPivot';
    // Front hinge axis at front fender seam (z=+0.74, x=±0.94)
    pivot.position.set(side * 0.94, 0.60, 0.74);

    // Local Z spans from 0 (front hinge) to -1.32 (rear latch edge)
    const doorLen = 1.32;
    const doorH = 0.50;

    // Outer painted sculpted door skin
    const outerSkin = new THREE.Mesh(new THREE.BoxGeometry(0.085, doorH, doorLen), paintMat);
    outerSkin.position.set(side * -0.02, 0.01, -doorLen / 2);
    outerSkin.name = side > 0 ? 'LeftDoor_OuterPanel' : 'RightDoor_OuterPanel';
    pivot.add(outerSkin);

    // Lower sculpted aerodynamic accent trim on door exterior
    const lowerCrease = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.075, doorLen - 0.12), carbonMat);
    lowerCrease.position.set(side * 0.022, -0.17, -doorLen / 2);
    pivot.add(lowerCrease);

    // Flush recessed brushed-aluminum exterior door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.16), chromeMat);
    handle.position.set(side * 0.028, 0.13, -0.96);
    pivot.add(handle);

    // Interior door card (stitched leather + armrest + ambient LED line + speaker grille)
    const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH - 0.06, doorLen - 0.08), leatherMat);
    innerCard.position.set(side * -0.072, 0.0, -doorLen / 2);
    pivot.add(innerCard);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.56), seatBolsterMat);
    armrest.position.set(side * -0.105, -0.04, -0.62);
    pivot.add(armrest);

    const doorAmbient = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.92), accentStitchMat);
    doorAmbient.position.set(side * -0.097, 0.11, -0.62);
    pivot.add(doorAmbient);

    const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.015, 20), brushedAluMat);
    speaker.rotation.z = Math.PI / 2;
    speaker.position.set(side * -0.096, -0.14, -0.28);
    pivot.add(speaker);

    // Frameless tinted side window glass (angled inward to match coupe tumblehome)
    const winShape = new THREE.Shape();
    // Shape X = local Z (0..-1.28), Shape Y = height above beltline (0..0.37)
    winShape.moveTo(-0.04, 0.0);
    winShape.lineTo(-0.54, 0.37);
    winShape.lineTo(-1.24, 0.35);
    winShape.lineTo(-1.28, 0.0);
    winShape.closePath();

    const winGeo = createSideExtrusion(winShape, 0.012, 0);
    const sideWindow = new THREE.Mesh(winGeo, glassMat);
    sideWindow.position.set(side * -0.02, 0.255, 0);
    sideWindow.rotation.z = side * 0.42; // Tumblehome inward lean
    sideWindow.name = side > 0 ? 'LeftDoor_Window' : 'RightDoor_Window';
    pivot.add(sideWindow);

    return pivot;
  }

  const leftDoorPivot = createDoorAssembly(1);   // Driver's side (+X)
  const rightDoorPivot = createDoorAssembly(-1); // Passenger's side (-X)
  carRoot.add(leftDoorPivot);
  carRoot.add(rightDoorPivot);

  // ===========================================================================
  // 6. INTERIOR GROUP (Seats, Steering Wheel, Center Console, Illuminated Dashboard)
  // ===========================================================================
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'InteriorGroup';
  carRoot.add(interiorGroup);

  // Cabin floor carpet & brushed aluminum door-sill kickplates
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 1.66), matteChassisMat);
  cabinFloor.position.set(0, 0.275, 0.08);
  interiorGroup.add(cabinFloor);

  for (const side of [1, -1]) {
    const sillPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.85), brushedAluMat);
    sillPlate.position.set(side * 0.84, 0.355, 0.06);
    interiorGroup.add(sillPlate);
  }

  // --- Sport Bucket Seats (Driver +X, Passenger -X) ---
  function createBucketSeat(xPos, name) {
    const seat = new THREE.Group();
    seat.name = name;
    seat.position.set(xPos, 0.34, -0.22);

    // Seat base cushion & side thigh bolsters
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.50), leatherMat);
    cushion.position.set(0, 0.06, 0.10);
    cushion.rotation.x = -0.08;
    seat.add(cushion);

    for (const side of [1, -1]) {
      const thighBolster = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.48), seatBolsterMat);
      thighBolster.position.set(side * 0.23, 0.10, 0.10);
      thighBolster.rotation.z = side * -0.18;
      seat.add(thighBolster);
    }

    // Angled sport backrest + carbon rear shell + upper shoulder bolsters
    const backGroup = new THREE.Group();
    backGroup.position.set(0, 0.12, -0.14);
    backGroup.rotation.x = -0.24; // Recline backward toward -Z

    const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.10), leatherMat);
    backPad.position.set(0, 0.28, 0);
    backGroup.add(backPad);

    const carbonShell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.035), carbonMat);
    carbonShell.position.set(0, 0.30, -0.06);
    backGroup.add(carbonShell);

    for (const side of [1, -1]) {
      const sideBolster = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.54, 0.14), seatBolsterMat);
      sideBolster.position.set(side * 0.22, 0.28, 0.03);
      sideBolster.rotation.y = side * 0.24;
      backGroup.add(sideBolster);
    }

    // Integrated motorsport headrest with accent trim
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.095), seatBolsterMat);
    headrest.position.set(0, 0.66, 0.02);
    backGroup.add(headrest);

    const harnessTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.105), brushedAluMat);
    harnessTrim.position.set(0, 0.54, 0.01);
    backGroup.add(harnessTrim);

    seat.add(backGroup);
    return seat;
  }

  interiorGroup.add(createBucketSeat(0.39, 'DriverSeat'));
  interiorGroup.add(createBucketSeat(-0.39, 'PassengerSeat'));

  // --- Sculpted Dashboard & Illuminated Instrument Panel ---
  const dashboardGroup = new THREE.Group();
  dashboardGroup.name = 'DashboardGroup';
  interiorGroup.add(dashboardGroup);

  // Upper wrap-around dash deck
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.14, 0.36), leatherMat);
  dashUpper.position.set(0, 0.81, 0.72);
  dashboardGroup.add(dashUpper);

  // Lower dash knee bolster
  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.20, 0.28), seatBolsterMat);
  dashLower.position.set(0, 0.66, 0.76);
  dashboardGroup.add(dashLower);

  // Brushed aluminum horizontal dash inlay + glowing ambient LED accent strip (below screens)
  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.022, 0.02), brushedAluMat);
  dashTrim.position.set(0, 0.715, 0.538);
  dashboardGroup.add(dashTrim);

  const dashAmbient = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.010, 0.014), accentStitchMat);
  dashAmbient.position.set(0, 0.698, 0.536);
  dashboardGroup.add(dashAmbient);

  // Driver's Gauge Hood Binnacle & Backing Bezel (projects cleanly toward driver)
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.04, 0.24), leatherMat);
  binnacle.position.set(0.39, 0.905, 0.60);
  dashboardGroup.add(binnacle);

  const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.03), darkTrimMat);
  clusterBezel.position.set(0.39, 0.818, 0.535);
  clusterBezel.rotation.x = 0.10;
  dashboardGroup.add(clusterBezel);

  // Illuminated Digital Instrument Cluster (mounted cleanly on front of bezel facing -Z!)
  const clusterTex = createInstrumentClusterTexture();
  const clusterMat = new THREE.MeshStandardMaterial({
    map: clusterTex,
    emissive: 0xffffff,
    emissiveMap: clusterTex,
    emissiveIntensity: 1.45,
    roughness: 0.14
  });
  const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.425, 0.135), clusterMat);
  clusterScreen.position.set(0, 0, -0.017);
  clusterScreen.rotation.y = Math.PI;
  clusterScreen.name = 'InstrumentClusterDisplay';
  clusterBezel.add(clusterScreen);

  // Floating Central Infotainment Touchscreen (cleanly clear of dash fascia at z=0.485)
  const infoTex = createInfotainmentTexture();
  const infoMat = new THREE.MeshStandardMaterial({
    map: infoTex,
    emissive: 0xffffff,
    emissiveMap: infoTex,
    emissiveIntensity: 1.25,
    roughness: 0.12
  });
  const infoMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), darkTrimMat);
  infoMount.position.set(0.0, 0.795, 0.53);
  dashboardGroup.add(infoMount);

  const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.225, 0.022), darkTrimMat);
  infoBezel.position.set(0.0, 0.81, 0.485);
  infoBezel.rotation.set(0.10, -0.14, 0);
  dashboardGroup.add(infoBezel);

  const infoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.20), infoMat);
  infoScreen.position.set(0, 0, -0.013);
  infoScreen.rotation.y = Math.PI;
  infoScreen.name = 'InfotainmentDisplay';
  infoBezel.add(infoScreen);

  // Air vents
  for (const vx of [-0.60, -0.26, 0.68]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.025), darkTrimMat);
    vent.position.set(vx, 0.785, 0.54);
    dashboardGroup.add(vent);
  }

  // Interior Rearview Mirror
  const rearMirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.028), darkTrimMat);
  rearMirror.position.set(0, 1.16, 0.42);
  dashboardGroup.add(rearMirror);

  // --- Center Console, Shifter & Tactile Controls ---
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'CenterConsoleGroup';
  interiorGroup.add(consoleGroup);

  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.06), leatherMat);
  tunnel.position.set(0, 0.41, 0.02);
  consoleGroup.add(tunnel);

  // Sloped carbon bridge rising from center tunnel to infotainment stack
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.34), carbonMat);
  bridge.position.set(0, 0.58, 0.48);
  bridge.rotation.x = 0.55;
  consoleGroup.add(bridge);

  // Illuminated Start/Stop button + Drive-Mode Rotary Dial + 5 Tactile Switches
  const startBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.015, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.4 })
  );
  startBtn.position.set(0.075, 0.55, 0.34);
  consoleGroup.add(startBtn);

  const modeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.022, 20), chromeMat);
  modeDial.position.set(-0.055, 0.55, 0.34);
  consoleGroup.add(modeDial);

  for (let i = -2; i <= 2; i++) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.018), brushedAluMat);
    sw.position.set(i * 0.038, 0.62, 0.46);
    consoleGroup.add(sw);
  }

  // Milled Aluminum Gear Selector
  const shifterBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.14), darkTrimMat);
  shifterBase.position.set(0, 0.545, 0.18);
  consoleGroup.add(shifterBase);

  const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.085, 12), chromeMat);
  shifterStalk.position.set(0, 0.585, 0.18);
  consoleGroup.add(shifterStalk);

  const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.068), seatBolsterMat);
  shifterKnob.position.set(0, 0.635, 0.18);
  consoleGroup.add(shifterKnob);

  // Padded Center Armrest Lid
  const centerArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.07, 0.42), seatBolsterMat);
  centerArmrest.position.set(0, 0.56, -0.24);
  consoleGroup.add(centerArmrest);

  // --- Sport Flat-Bottom Steering Wheel & Shift Paddles ---
  const steeringGroup = new THREE.Group();
  steeringGroup.name = 'SteeringWheelGroup';
  steeringGroup.position.set(0.39, 0.775, 0.35);
  steeringGroup.rotation.x = 0.28; // Ergonomic tilt toward driver
  interiorGroup.add(steeringGroup);

  // Steering column reaching into dashboard
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 16), darkTrimMat);
  column.rotation.x = Math.PI / 2;
  column.position.set(0, 0, 0.14);
  steeringGroup.add(column);

  // Contoured steering rim
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.019, 16, 44), leatherMat);
  steeringGroup.add(wheelRim);

  // Red 12-o'clock motorsport centering stripe
  const topStripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.0205, 12, 12, 0.16),
    valveCoverMat
  );
  topStripe.rotation.z = Math.PI / 2 - 0.08;
  steeringGroup.add(topStripe);

  // Center airbag hub + emblem ring
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 24), seatBolsterMat);
  wheelHub.rotation.x = Math.PI / 2;
  steeringGroup.add(wheelHub);

  const hubEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 10, 24), chromeMat);
  hubEmblem.position.z = -0.024;
  steeringGroup.add(hubEmblem);

  // 3 Brushed Aluminum Spokes (Left, Right, Bottom)
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.018), brushedAluMat);
  spokeL.position.set(0.095, -0.008, 0);
  steeringGroup.add(spokeL);

  const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.018), brushedAluMat);
  spokeR.position.set(-0.095, -0.008, 0);
  steeringGroup.add(spokeR);

  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.018), brushedAluMat);
  spokeB.position.set(0, -0.095, 0);
  steeringGroup.add(spokeB);

  // Dual Aluminum Shift Paddles behind the wheel
  for (const side of [1, -1]) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.095, 0.008), chromeMat);
    paddle.position.set(side * 0.105, 0.025, 0.032);
    steeringGroup.add(paddle);
  }

  // Footwell Pedals (Drilled Aluminum)
  const pedalsGroup = new THREE.Group();
  pedalsGroup.name = 'PedalsGroup';
  pedalsGroup.position.set(0.39, 0.36, 0.78);
  interiorGroup.add(pedalsGroup);

  const pedalSpecs = [
    [-0.08, 0.04, 0.042, 0.11], // Accelerator
    [0.01,  0.05, 0.068, 0.085], // Brake
    [0.13,  0.04, 0.055, 0.12]   // Dead pedal
  ];
  for (const [px, py, pw, ph] of pedalSpecs) {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.014), brushedAluMat);
    pedal.position.set(px, py, 0);
    pedal.rotation.x = -0.35;
    pedalsGroup.add(pedal);
  }

  // Enable clean studio shadows across the car (skip thin glass casting harsh shadows)
  enableShadows(carRoot, true, true);
  windshieldGroup.traverse((c) => { if (c.isMesh) c.castShadow = false; });

  // ---------------------------------------------------------------------------
  // Dynamic Articulation Controller (Hood, Doors, Struts, Wheel Highlight)
  // ---------------------------------------------------------------------------
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  function updateArticulation({ hoodOpen = 0, leftDoorOpen = 0, rightDoorOpen = 0, wheelHighlight = 0 }) {
    // Hood hinged at rear cowl (negative X rotation lifts front nose upward!)
    hoodPivot.rotation.x = -hoodOpen * 0.92; // 0 to ~52.7 deg

    // Left (Driver) door swings outward (+X) with negative Y rotation
    leftDoorPivot.rotation.y = -leftDoorOpen * 1.12; // 0 to ~64 deg

    // Right (Passenger) door swings outward (-X) with positive Y rotation
    rightDoorPivot.rotation.y = rightDoorOpen * 1.12;

    // Update hydraulic hood struts so they stay physically anchored to fender & hood
    hoodPivot.updateMatrixWorld(true);
    for (const st of hoodStruts) {
      tmpStart.copy(st.baseWorld);
      tmpEnd.copy(st.hoodLocal).applyMatrix4(hoodPivot.matrixWorld);
      tmpDir.copy(tmpEnd).sub(tmpStart);
      const dist = tmpDir.length();
      st.mesh.position.copy(tmpStart).add(tmpEnd).multiplyScalar(0.5);
      st.mesh.scale.set(1, Math.max(0.01, dist), 1);
      st.mesh.quaternion.setFromUnitVectors(upAxis, tmpDir.normalize());
      st.mesh.visible = hoodOpen > 0.02;
    }

    // Subtle visual highlight pulse on brake caliper & machined rim when Wheel POI is active
    caliperMat.emissiveIntensity = wheelHighlight * 0.65;
    rimFaceMat.emissiveIntensity = wheelHighlight * 0.22;
  }

  function setPaintPreset(presetId) {
    const p = PAINT_PRESETS.find((item) => item.id === presetId) || PAINT_PRESETS[0];
    paintMat.color.setHex(p.color);
    paintMat.metalness = p.metalness;
    paintMat.roughness = p.roughness;
    paintMat.clearcoat = p.clearcoat;
  }

  // Initialize closed state
  updateArticulation({ hoodOpen: 0, leftDoorOpen: 0, rightDoorOpen: 0, wheelHighlight: 0 });

  return {
    root: carRoot,
    groups: {
      exteriorGroup,
      wheelsGroup,
      hoodPivot,
      engineBayGroup,
      leftDoorPivot,
      rightDoorPivot,
      interiorGroup,
      wheelRefs
    },
    updateArticulation,
    setPaintPreset
  };
}
