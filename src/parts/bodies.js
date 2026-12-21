import * as THREE from 'three';
import { mergeGroupByMaterial } from '../utils/geometryOptimizer.js';

function createSideExtrusion(shape, thickness, bevel = 0.025) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 24
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addPillar(parent, pA, pB, radiusX, radiusZ, mat, name) {
  const a = new THREE.Vector3(...pA);
  const b = new THREE.Vector3(...pB);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(radiusX, len, radiusZ), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.name = name;
  parent.add(mesh);
}

/**
 * Shared detailed cockpit interior (bucket seats, sport steering wheel, center console,
 * pedals, glowing digital instrument cluster & floating infotainment touchscreen).
 * Batched by material with shadows disabled for fast rendering.
 */
function buildSharedInterior(mats, yOff = 0, widthScale = 1.0) {
  const interior = new THREE.Group();
  interior.name = 'InteriorGroup';
  interior.position.y = yOff;

  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.60 * widthScale, 0.04, 1.64), mats.matteChassisMat);
  cabinFloor.position.set(0, 0.275, 0.08);
  interior.add(cabinFloor);

  for (const side of [1, -1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.85), mats.brushedAluMat);
    sill.position.set(side * 0.82 * widthScale, 0.355, 0.06);
    interior.add(sill);
  }

  // Sport Bucket Seats
  function makeSeat(xPos, name) {
    const seat = new THREE.Group();
    seat.name = name;
    seat.position.set(xPos, 0.34, -0.22);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.50), mats.leatherMat);
    cushion.position.set(0, 0.06, 0.10);
    cushion.rotation.x = -0.08;
    seat.add(cushion);

    for (const s of [1, -1]) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.48), mats.seatBolsterMat);
      tb.position.set(s * 0.23, 0.10, 0.10);
      tb.rotation.z = s * -0.18;
      seat.add(tb);
    }

    const back = new THREE.Group();
    back.position.set(0, 0.12, -0.14);
    back.rotation.x = -0.24;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.10), mats.leatherMat);
    pad.position.set(0, 0.28, 0);
    back.add(pad);

    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.035), mats.carbonMat);
    shell.position.set(0, 0.30, -0.06);
    back.add(shell);

    for (const s of [1, -1]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.54, 0.14), mats.seatBolsterMat);
      sb.position.set(s * 0.22, 0.28, 0.03);
      sb.rotation.y = s * 0.24;
      back.add(sb);
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.095), mats.seatBolsterMat);
    head.position.set(0, 0.66, 0.02);
    back.add(head);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.105), mats.brushedAluMat);
    trim.position.set(0, 0.54, 0.01);
    back.add(trim);

    seat.add(back);
    return seat;
  }

  interior.add(makeSeat(0.39, 'DriverSeat'));
  interior.add(makeSeat(-0.39, 'PassengerSeat'));

  // Dashboard & Illuminated Instrument Panel
  const dash = new THREE.Group();
  dash.name = 'DashboardGroup';
  interior.add(dash);

  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.58 * widthScale, 0.14, 0.36), mats.leatherMat);
  dashUpper.position.set(0, 0.81, 0.72);
  dash.add(dashUpper);

  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.54 * widthScale, 0.20, 0.28), mats.seatBolsterMat);
  dashLower.position.set(0, 0.66, 0.76);
  dash.add(dashLower);

  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.54 * widthScale, 0.022, 0.02), mats.brushedAluMat);
  dashTrim.position.set(0, 0.715, 0.538);
  dash.add(dashTrim);

  const dashAmbient = new THREE.Mesh(new THREE.BoxGeometry(1.52 * widthScale, 0.010, 0.014), mats.accentStitchMat);
  dashAmbient.position.set(0, 0.698, 0.536);
  dash.add(dashAmbient);

  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.04, 0.24), mats.leatherMat);
  binnacle.position.set(0.39, 0.905, 0.60);
  dash.add(binnacle);

  const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.03), mats.darkTrimMat);
  clusterBezel.position.set(0.39, 0.818, 0.535);
  clusterBezel.rotation.x = 0.10;
  dash.add(clusterBezel);

  const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.425, 0.135), mats.clusterMat);
  clusterScreen.position.set(0, 0, -0.017);
  clusterScreen.rotation.y = Math.PI;
  clusterBezel.add(clusterScreen);

  const infoMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), mats.darkTrimMat);
  infoMount.position.set(0.0, 0.795, 0.53);
  dash.add(infoMount);

  const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.225, 0.022), mats.darkTrimMat);
  infoBezel.position.set(0.0, 0.81, 0.485);
  infoBezel.rotation.set(0.10, -0.14, 0);
  dash.add(infoBezel);

  const infoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.20), mats.infoMat);
  infoScreen.position.set(0, 0, -0.013);
  infoScreen.rotation.y = Math.PI;
  infoBezel.add(infoScreen);

  // Center Console & Shifter
  const cons = new THREE.Group();
  cons.name = 'CenterConsoleGroup';
  interior.add(cons);

  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.06), mats.leatherMat);
  tunnel.position.set(0, 0.41, 0.02);
  cons.add(tunnel);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.34), mats.carbonMat);
  bridge.position.set(0, 0.58, 0.48);
  bridge.rotation.x = 0.55;
  cons.add(bridge);

  const startBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 12), mats.startBtnMat);
  startBtn.position.set(0.075, 0.55, 0.34);
  cons.add(startBtn);

  const modeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.022, 16), mats.chromeMat);
  modeDial.position.set(-0.055, 0.55, 0.34);
  cons.add(modeDial);

  const shifterBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.14), mats.darkTrimMat);
  shifterBase.position.set(0, 0.545, 0.18);
  cons.add(shifterBase);

  const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.085, 10), mats.chromeMat);
  shifterStalk.position.set(0, 0.585, 0.18);
  cons.add(shifterStalk);

  const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.068), mats.seatBolsterMat);
  shifterKnob.position.set(0, 0.635, 0.18);
  cons.add(shifterKnob);

  // Steering Wheel
  const steering = new THREE.Group();
  steering.name = 'SteeringWheelGroup';
  steering.position.set(0.39, 0.775, 0.35);
  steering.rotation.x = 0.28;
  interior.add(steering);

  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 14), mats.darkTrimMat);
  col.rotation.x = Math.PI / 2;
  col.position.set(0, 0, 0.14);
  steering.add(col);

  steering.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.019, 10, 28), mats.leatherMat));

  const topStripe = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.0205, 8, 8, 0.16), mats.valveCoverMat);
  topStripe.rotation.z = Math.PI / 2 - 0.08;
  steering.add(topStripe);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 16), mats.seatBolsterMat);
  hub.rotation.x = Math.PI / 2;
  steering.add(hub);

  const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 16), mats.chromeMat);
  emblem.position.z = -0.024;
  steering.add(emblem);

  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.018), mats.brushedAluMat);
  sL.position.set(0.095, -0.008, 0);
  steering.add(sL);
  const sR = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.018), mats.brushedAluMat);
  sR.position.set(-0.095, -0.008, 0);
  steering.add(sR);
  const sB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.018), mats.brushedAluMat);
  sB.position.set(0, -0.095, 0);
  steering.add(sB);

  for (const s of [1, -1]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.095, 0.008), mats.chromeMat);
    pad.position.set(s * 0.105, 0.025, 0.032);
    steering.add(pad);
  }

  // Footwell pedals
  const pedals = new THREE.Group();
  pedals.position.set(0.39, 0.36, 0.78);
  interior.add(pedals);
  for (const [px, py, pw, ph] of [[-0.08, 0.04, 0.042, 0.11], [0.01, 0.05, 0.068, 0.085], [0.13, 0.04, 0.055, 0.12]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.014), mats.brushedAluMat);
    p.position.set(px, py, 0);
    p.rotation.x = -0.35;
    pedals.add(p);
  }

  // Collapse ~38 interior meshes into 1 draw call per material; interior does not cast exterior shadows
  mergeGroupByMaterial(interior, { castShadow: false, receiveShadow: false });

  return interior;
}

/**
 * Shared articulated door builder (front-hinged left/right doors with exterior skin,
 * handle, interior trim card, ambient line, and frameless coupe/truck side glass).
 */
function buildArticulatedDoor(side, mats, opts) {
  const { hingeX, hingeY, hingeZ, doorLen, doorH, winH, winSlope, upright = false } = opts;
  const pivot = new THREE.Group();
  pivot.name = side > 0 ? 'LeftDoorPivot' : 'RightDoorPivot';
  pivot.position.set(side * hingeX, hingeY, hingeZ);

  const skin = new THREE.Mesh(new THREE.BoxGeometry(0.085, doorH, doorLen), mats.paintMat);
  skin.position.set(side * -0.02, 0.01, -doorLen / 2);
  pivot.add(skin);

  const crease = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.072, doorLen - 0.12), mats.carbonMat);
  crease.position.set(side * 0.022, -doorH * 0.34, -doorLen / 2);
  pivot.add(crease);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.16), mats.chromeMat);
  handle.position.set(side * 0.028, doorH * 0.25, -doorLen * 0.72);
  pivot.add(handle);

  const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH - 0.06, doorLen - 0.08), mats.leatherMat);
  innerCard.position.set(side * -0.072, 0.0, -doorLen / 2);
  pivot.add(innerCard);

  const doorAmbient = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, doorLen * 0.7), mats.accentStitchMat);
  doorAmbient.position.set(side * -0.097, doorH * 0.2, -doorLen * 0.48);
  pivot.add(doorAmbient);

  // Side window glass
  const winShape = new THREE.Shape();
  winShape.moveTo(-0.04, 0.0);
  winShape.lineTo(upright ? -0.18 : -0.54, winH);
  winShape.lineTo(-doorLen + 0.08, upright ? winH : winH - 0.02);
  winShape.lineTo(-doorLen + 0.04, 0.0);
  winShape.closePath();

  const winGeo = createSideExtrusion(winShape, 0.012, 0);
  const sideWin = new THREE.Mesh(winGeo, mats.glassMat);
  sideWin.position.set(side * -0.02, doorH / 2 + 0.005, 0);
  sideWin.rotation.z = side * winSlope;
  pivot.add(sideWin);

  return pivot;
}

/**
 * Shared engine bay tub + tapered apron walls + shock towers + strut brace + hydraulic hood struts.
 */
function buildEngineBayFrame(carRoot, hoodPivot, mats, cfg) {
  const { yFloor, zCenter, hoodHingeZ, apronFrontY, apronRearY, braceY, hoodLocalY } = cfg;
  const bay = new THREE.Group();
  bay.name = 'EngineBayFrame';
  carRoot.add(bay);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 1.12), mats.matteChassisMat);
  floor.position.set(0, yFloor, zCenter);
  bay.add(floor);

  const apronShape = new THREE.Shape();
  apronShape.moveTo(hoodHingeZ - 0.01, yFloor);
  apronShape.lineTo(zCenter + 0.54, yFloor);
  apronShape.lineTo(zCenter + 0.54, apronFrontY);
  apronShape.lineTo(zCenter, (apronFrontY + apronRearY) * 0.52);
  apronShape.lineTo(hoodHingeZ - 0.01, apronRearY);
  apronShape.closePath();
  const apronGeo = createSideExtrusion(apronShape, 0.032, 0);

  const strutGeo = new THREE.CylinderGeometry(0.01, 0.012, 1, 8);
  const hoodStruts = [];
  for (const side of [1, -1]) {
    const wall = new THREE.Mesh(apronGeo, mats.matteChassisMat);
    wall.position.set(side * 0.61, 0, 0);
    bay.add(wall);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.32, 14), mats.darkTrimMat);
    tower.position.set(side * 0.50, yFloor + 0.20, zCenter - 0.16);
    bay.add(tower);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.024, 12), mats.brushedAluMat);
    cap.position.set(side * 0.50, yFloor + 0.365, zCenter - 0.16);
    bay.add(cap);

    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.06), mats.castMetalMat);
    bracket.position.set(side * 0.575, yFloor + 0.32, zCenter + 0.04);
    bay.add(bracket);

    const strut = new THREE.Mesh(strutGeo, mats.chromeMat);
    strut.castShadow = false;
    strut.receiveShadow = false;
    strut.visible = false;
    carRoot.add(strut);
    hoodStruts.push({
      mesh: strut,
      baseLocal: new THREE.Vector3(side * 0.57, yFloor + 0.33, zCenter + 0.04),
      hoodLocal: new THREE.Vector3(side * 0.54, hoodLocalY, 0.46)
    });
  }

  const brace = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.03, 0.05), mats.brushedAluMat);
  brace.position.set(0, braceY, zCenter - 0.36);
  bay.add(brace);

  // Batch static engine bay frame meshes; internal tub does not need to cast exterior shadows
  mergeGroupByMaterial(bay, { castShadow: false, receiveShadow: true });

  return { bay, hoodStruts };
}

function finalizeCarBody(carRoot, hoodPivot, leftDoorPivot, rightDoorPivot, hoodStruts, _windshieldGroup, spec) {
  // Collapse exterior shell, hood, and doors into 1 draw call per material
  // (transparent glass meshes automatically skip shadow casting inside mergeGroupByMaterial)
  const exteriorGroup = carRoot.children[0];
  if (exteriorGroup) {
    mergeGroupByMaterial(exteriorGroup, { castShadow: true, receiveShadow: true });
  }
  mergeGroupByMaterial(hoodPivot, { castShadow: true, receiveShadow: true });
  mergeGroupByMaterial(leftDoorPivot, { castShadow: true, receiveShadow: true });
  mergeGroupByMaterial(rightDoorPivot, { castShadow: true, receiveShadow: true });

  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  let strutsVisible = false;

  function updateArticulation({ hoodOpen = 0, leftDoorOpen = 0, rightDoorOpen = 0 }) {
    hoodPivot.rotation.x = -hoodOpen * (spec.hoodMaxAngle || 0.92);
    leftDoorPivot.rotation.y = -leftDoorOpen * 1.12;
    rightDoorPivot.rotation.y = rightDoorOpen * 1.12;

    const showStruts = hoodOpen > 0.02;
    if (!showStruts) {
      if (strutsVisible) {
        for (const st of hoodStruts) st.mesh.visible = false;
        strutsVisible = false;
      }
      return;
    }

    hoodPivot.updateMatrix();
    for (const st of hoodStruts) {
      tmpStart.copy(st.baseLocal);
      tmpEnd.copy(st.hoodLocal).applyMatrix4(hoodPivot.matrix);
      tmpDir.copy(tmpEnd).sub(tmpStart);
      const dist = tmpDir.length();
      st.mesh.position.copy(tmpStart).add(tmpEnd).multiplyScalar(0.5);
      st.mesh.scale.set(1, Math.max(0.01, dist), 1);
      st.mesh.quaternion.setFromUnitVectors(upAxis, tmpDir.normalize());
      st.mesh.visible = true;
    }
    strutsVisible = true;
  }

  updateArticulation({ hoodOpen: 0, leftDoorOpen: 0, rightDoorOpen: 0 });
  return { root: carRoot, ...spec, updateArticulation };
}

function addSideMirrors(parent, mats, x, y, z) {
  const g = new THREE.Group();
  g.name = 'SideMirrorsGroup';
  for (const side of [1, -1]) {
    const m = new THREE.Group();
    m.position.set(side * x, y, z);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.06), mats.darkTrimMat);
    stalk.position.set(side * 0.05, 0.01, -0.01);
    stalk.rotation.z = side * 0.25;
    m.add(stalk);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.11), mats.paintMat);
    cap.position.set(side * 0.13, 0.04, -0.02);
    cap.rotation.y = side * -0.18;
    m.add(cap);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.072), mats.chromeMat);
    face.position.set(side * 0.13, 0.04, -0.077);
    face.rotation.y = Math.PI + side * -0.18;
    m.add(face);
    g.add(m);
  }
  parent.add(g);
}

function addFenderShape(zBack, zFront, wheelZ, wheelY, archR, yBot, yFrontTop, yBackTop, noseCurve = 0.04) {
  const s = new THREE.Shape();
  const zLow = Math.min(zBack, zFront);
  const zHigh = Math.max(zBack, zFront);
  const archSpan = Math.sqrt(Math.max(0.01, archR * archR - (yBot - wheelY) * (yBot - wheelY)));
  const startA = Math.atan2(yBot - wheelY, -archSpan);
  const endA = Math.atan2(yBot - wheelY, archSpan);

  s.moveTo(zLow, yBot);
  s.lineTo(wheelZ - archSpan, yBot);
  s.absarc(wheelZ, wheelY, archR, startA, endA, true);
  s.lineTo(zHigh, yBot + 0.02);
  s.quadraticCurveTo(zHigh + noseCurve, (yBot + yFrontTop) * 0.55, zHigh - 0.02, yFrontTop);
  s.quadraticCurveTo((zLow + zHigh) * 0.5, Math.max(yFrontTop, yBackTop) + 0.05, zLow, yBackTop);
  s.lineTo(zLow, yBot);
  return s;
}

// =============================================================================
// BODY 1: SPORTS COUPE (Aero GT-8)
// =============================================================================
function buildSportsBody(mats) {
  const carRoot = new THREE.Group();
  carRoot.name = 'CarBody_Sports';

  const exterior = new THREE.Group();
  carRoot.add(exterior);

  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.06, 4.18), mats.matteChassisMat);
  undertray.position.set(0, 0.23, 0);
  exterior.add(undertray);

  const fGeo = createSideExtrusion(addFenderShape(0.74, 2.16, 1.36, 0.365, 0.43, 0.22, 0.65, 0.87, 0.05), 0.30, 0.03);
  const rGeo = createSideExtrusion(addFenderShape(-2.14, -0.58, -1.36, 0.365, 0.43, 0.22, 0.87, 0.89, -0.02), 0.30, 0.03);

  for (const side of [1, -1]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 1.46), mats.paintMat);
    rocker.position.set(side * 0.90, 0.285, 0.08);
    exterior.add(rocker);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 1.56), mats.carbonMat);
    skirt.position.set(side * 0.95, 0.215, 0.08);
    exterior.add(skirt);

    const ff = new THREE.Mesh(fGeo, mats.paintMat);
    ff.position.x = side * 0.81;
    exterior.add(ff);

    const rq = new THREE.Mesh(rGeo, mats.paintMat);
    rq.position.x = side * 0.81;
    exterior.add(rq);

    for (const wz of [1.36, -1.36]) {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.34, 24, 1, true, 0, Math.PI),
        mats.matteChassisMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = -Math.PI / 2;
      liner.position.set(side * 0.79, 0.365, wz);
      exterior.add(liner);
    }
  }

  // Front Bumper & Splitter
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.36, 0.24), mats.paintMat);
  bumper.position.set(0, 0.44, 2.13);
  exterior.add(bumper);

  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.16), mats.paintMat);
  noseBridge.position.set(0, 0.65, 2.11);
  noseBridge.rotation.x = 0.25;
  exterior.add(noseBridge);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.035, 0.28), mats.carbonMat);
  splitter.position.set(0, 0.215, 2.17);
  exterior.add(splitter);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.20, 0.08), mats.darkTrimMat);
  grille.position.set(0, 0.37, 2.22);
  exterior.add(grille);

  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.014, 0.06), mats.carbonMat);
    slat.position.set(0, 0.31 + i * 0.055, 2.24);
    exterior.add(slat);
  }

  // Cowl, Firewall, Bulkhead & Rear Deck
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.07, 0.22), mats.darkTrimMat);
  cowl.position.set(0, 0.87, 0.87);
  exterior.add(cowl);

  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 0.06), mats.matteChassisMat);
  firewall.position.set(0, 0.56, 0.94);
  exterior.add(firewall);

  const rearBulk = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.66, 0.08), mats.leatherMat);
  rearBulk.position.set(0, 0.58, -0.74);
  exterior.add(rearBulk);

  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.72), mats.paintMat);
  rearDeck.position.set(0, 0.87, -1.80);
  rearDeck.rotation.x = 0.08;
  exterior.add(rearDeck);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.44, 0.18), mats.paintMat);
  rearFascia.position.set(0, 0.62, -2.11);
  exterior.add(rearFascia);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.045, 0.18), mats.carbonMat);
  spoiler.position.set(0, 0.935, -2.12);
  spoiler.rotation.x = -0.18;
  exterior.add(spoiler);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.22), mats.carbonMat);
  diffuser.position.set(0, 0.30, -2.13);
  exterior.add(diffuser);

  // Roof & Pillars
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.055, 0.96), mats.paintMat);
  roof.position.set(0, 1.258, -0.22);
  exterior.add(roof);

  const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.80), mats.glassMat);
  roofGlass.position.set(0, 1.262, -0.22);
  exterior.add(roofGlass);

  for (const side of [1, -1]) {
    addPillar(exterior, [side * 0.83, 0.86, 0.83], [side * 0.645, 1.245, 0.25], 0.062, 0.072, mats.paintMat, 'APillar');
    addPillar(exterior, [side * 0.65, 1.255, 0.24], [side * 0.65, 1.255, -0.68], 0.068, 0.055, mats.paintMat, 'RoofRail');
    addPillar(exterior, [side * 0.645, 1.242, -0.66], [side * 0.82, 0.91, -1.66], 0.092, 0.095, mats.paintMat, 'CPillar');

    // Slim LED Headlights
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.18), mats.darkTrimMat);
    hl.position.set(side * 0.72, 0.625, 2.04);
    hl.rotation.y = side * -0.16;
    exterior.add(hl);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.020, 0.032), mats.headlightLEDMat);
    drl.position.set(side * 0.725, 0.652, 2.13);
    drl.rotation.y = side * -0.16;
    exterior.add(drl);
  }

  // Full-width LED Taillight Bar
  const tailBezel = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.11, 0.06), mats.darkTrimMat);
  tailBezel.position.set(0, 0.77, -2.18);
  exterior.add(tailBezel);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.036, 0.04), mats.taillightLEDMat);
  tailBar.position.set(0, 0.77, -2.205);
  exterior.add(tailBar);

  // Windshields
  const windshields = new THREE.Group();
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.73), mats.glassMat);
  fg.position.set(0, 1.07, 0.54);
  fg.rotation.x = -0.99;
  windshields.add(fg);
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.04), mats.glassMat);
  rg.position.set(0, 1.09, -1.16);
  rg.rotation.x = 1.26;
  windshields.add(rg);
  exterior.add(windshields);

  addSideMirrors(exterior, mats, 0.90, 0.89, 0.79);

  // Rear-Hinged Hood
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'HoodPivot';
  hoodPivot.position.set(0, 0.87, 0.96);
  carRoot.add(hoodPivot);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.0, 0.0);
  hoodShape.quadraticCurveTo(0.62, -0.02, 1.15, -0.19);
  hoodShape.lineTo(1.13, -0.22);
  hoodShape.quadraticCurveTo(0.60, -0.055, 0.0, -0.035);
  hoodShape.closePath();
  hoodPivot.add(new THREE.Mesh(createSideExtrusion(hoodShape, 1.26, 0.022), mats.paintMat));

  const hoodUnder = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.014, 0.96), mats.matteChassisMat);
  hoodUnder.position.set(0, -0.115, 0.56);
  hoodUnder.rotation.x = 0.16;
  hoodPivot.add(hoodUnder);

  const { hoodStruts } = buildEngineBayFrame(carRoot, hoodPivot, mats, {
    yFloor: 0.31, zCenter: 1.50, hoodHingeZ: 0.96, apronFrontY: 0.58, apronRearY: 0.79, braceY: 0.72, hoodLocalY: -0.08
  });

  // Doors & Interior
  const doorOpts = { hingeX: 0.94, hingeY: 0.60, hingeZ: 0.74, doorLen: 1.32, doorH: 0.50, winH: 0.37, winSlope: 0.42 };
  const leftDoor = buildArticulatedDoor(1, mats, doorOpts);
  const rightDoor = buildArticulatedDoor(-1, mats, doorOpts);
  carRoot.add(leftDoor, rightDoor, buildSharedInterior(mats, 0, 1.0));

  return finalizeCarBody(carRoot, hoodPivot, leftDoor, rightDoor, hoodStruts, windshields, {
    id: 'sports',
    defaultAxleY: 0.365,
    wheelScale: 1.0,
    wheelMounts: [
      { name: 'Wheel_FL', x: 0.85, z: 1.36, side: 1, isFront: true },
      { name: 'Wheel_FR', x: -0.85, z: 1.36, side: -1, isFront: true },
      { name: 'Wheel_RL', x: 0.85, z: -1.36, side: 1, isFront: false },
      { name: 'Wheel_RR', x: -0.85, z: -1.36, side: -1, isFront: false }
    ],
    engineBayPos: [0, 0.32, 1.50],
    blowerMountPos: [0, 0.80, 1.48],
    exhaustMount: { y: 0.30, z: -2.18, halfSpan: 0.58 },
    frontGrillePos: [0, 0.37, 2.20],
    sideGlowX: 0.98,
    sideGlowY: 0.24,
    interiorYOffset: 0
  });
}

// =============================================================================
// BODY 2: CLASSIC WIDEBODY MUSCLE (Dominator V8)
// =============================================================================
function buildMuscleBody(mats) {
  const carRoot = new THREE.Group();
  carRoot.name = 'CarBody_Muscle';

  const exterior = new THREE.Group();
  carRoot.add(exterior);

  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 4.30), mats.matteChassisMat);
  undertray.position.set(0, 0.24, 0.02);
  exterior.add(undertray);

  // Bold squared widebody muscle fenders with muscular hips
  const fGeo = createSideExtrusion(addFenderShape(0.76, 2.24, 1.42, 0.383, 0.45, 0.23, 0.79, 0.94, 0.01), 0.35, 0.028);
  const rGeo = createSideExtrusion(addFenderShape(-2.18, -0.58, -1.36, 0.383, 0.45, 0.23, 0.95, 0.96, -0.01), 0.37, 0.028);

  for (const side of [1, -1]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 1.48), mats.paintMat);
    rocker.position.set(side * 0.96, 0.30, 0.08);
    exterior.add(rocker);

    const ff = new THREE.Mesh(fGeo, mats.paintMat);
    ff.position.x = side * 0.85;
    exterior.add(ff);

    const rq = new THREE.Mesh(rGeo, mats.paintMat);
    rq.position.x = side * 0.86;
    exterior.add(rq);

    for (const wz of [1.42, -1.36]) {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.44, 0.38, 24, 1, true, 0, Math.PI),
        mats.matteChassisMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = -Math.PI / 2;
      liner.position.set(side * 0.83, 0.383, wz);
      exterior.add(liner);
    }
  }

  // Aggressive squared muscle nose with deep chrome-bezel grille & quad round headlights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.16, 0.26), mats.chromeMat);
  bumper.position.set(0, 0.34, 2.20);
  exterior.add(bumper);

  const chinSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 0.24), mats.darkTrimMat);
  chinSpoiler.position.set(0, 0.23, 2.22);
  exterior.add(chinSpoiler);

  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 0.18), mats.darkTrimMat);
  grilleFrame.position.set(0, 0.60, 2.18);
  exterior.add(grilleFrame);

  const chromeTrimTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.032, 0.20), mats.chromeMat);
  chromeTrimTop.position.set(0, 0.77, 2.19);
  exterior.add(chromeTrimTop);

  // Horizontal muscle grille bars
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.016, 0.05), mats.chromeMat);
    bar.position.set(0, 0.50 + i * 0.065, 2.26);
    exterior.add(bar);
  }

  // Quad Round Classic Muscle Headlights (2 per side!)
  for (const side of [1, -1]) {
    for (const hx of [0.64, 0.82]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 10, 22), mats.chromeMat);
      ring.position.set(side * hx, 0.61, 2.275);
      exterior.add(ring);

      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 20), mats.headlightLEDMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side * hx, 0.61, 2.268);
      exterior.add(lamp);
    }
  }

  // Cowl, Firewall, Bulkhead & Fastback Rear with Louvers + Bold Ducktail
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.22), mats.darkTrimMat);
  cowl.position.set(0, 0.93, 0.89);
  exterior.add(cowl);

  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.66, 0.06), mats.matteChassisMat);
  firewall.position.set(0, 0.59, 0.96);
  exterior.add(firewall);

  const rearBulk = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.68, 0.08), mats.leatherMat);
  rearBulk.position.set(0, 0.60, -0.74);
  exterior.add(rearBulk);

  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.74), mats.paintMat);
  rearDeck.position.set(0, 0.92, -1.82);
  exterior.add(rearDeck);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.48, 0.18), mats.darkTrimMat);
  rearFascia.position.set(0, 0.64, -2.14);
  exterior.add(rearFascia);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.12, 0.22), mats.chromeMat);
  rearBumper.position.set(0, 0.34, -2.16);
  exterior.add(rearBumper);

  // Bold Retro Ducktail Wing
  const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.16), mats.paintMat);
  ducktail.position.set(0, 1.01, -2.12);
  ducktail.rotation.x = -0.35;
  exterior.add(ducktail);

  // Iconic Triple-Bar Muscle Taillights
  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.04), mats.taillightLEDMat);
      bar.position.set(side * (0.58 + k * 0.12), 0.74, -2.23);
      exterior.add(bar);
    }
  }

  // Roof, Pillars & Classic Fastback Rear Window Louvers
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.96), mats.paintMat);
  roof.position.set(0, 1.32, -0.22);
  exterior.add(roof);

  for (const side of [1, -1]) {
    addPillar(exterior, [side * 0.88, 0.92, 0.84], [side * 0.69, 1.305, 0.24], 0.07, 0.08, mats.paintMat, 'APillar');
    addPillar(exterior, [side * 0.69, 1.315, 0.24], [side * 0.69, 1.315, -0.68], 0.072, 0.06, mats.paintMat, 'RoofRail');
    addPillar(exterior, [side * 0.69, 1.305, -0.66], [side * 0.88, 0.96, -1.68], 0.11, 0.12, mats.paintMat, 'CPillar');
  }

  const windshields = new THREE.Group();
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.50, 0.72), mats.glassMat);
  fg.position.set(0, 1.12, 0.54);
  fg.rotation.x = -0.96;
  windshields.add(fg);
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.05), mats.glassMat);
  rg.position.set(0, 1.14, -1.16);
  rg.rotation.x = 1.24;
  windshields.add(rg);
  exterior.add(windshields);

  // 5 Black Fastback Rear Louver Slats
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.018, 0.11), mats.darkTrimMat);
    louver.position.set(0, 1.27 - t * 0.28, -0.78 - t * 0.76);
    louver.rotation.x = 0.06;
    exterior.add(louver);
  }

  addSideMirrors(exterior, mats, 0.96, 0.95, 0.80);

  // Rear-Hinged Sculpted Power-Bulge Muscle Hood
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'HoodPivot';
  hoodPivot.position.set(0, 0.93, 0.98);
  carRoot.add(hoodPivot);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.0, 0.0);
  hoodShape.lineTo(1.22, -0.13);
  hoodShape.lineTo(1.20, -0.17);
  hoodShape.lineTo(0.0, -0.04);
  hoodShape.closePath();
  hoodPivot.add(new THREE.Mesh(createSideExtrusion(hoodShape, 1.36, 0.022), mats.paintMat));

  // Center raised cowl-induction power bulge
  const cowlBulge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.86), mats.paintMat);
  cowlBulge.position.set(0, -0.03, 0.46);
  cowlBulge.rotation.x = 0.10;
  hoodPivot.add(cowlBulge);

  const { hoodStruts } = buildEngineBayFrame(carRoot, hoodPivot, mats, {
    yFloor: 0.34, zCenter: 1.54, hoodHingeZ: 0.98, apronFrontY: 0.72, apronRearY: 0.85, braceY: 0.76, hoodLocalY: -0.06
  });

  const doorOpts = { hingeX: 1.00, hingeY: 0.64, hingeZ: 0.76, doorLen: 1.34, doorH: 0.56, winH: 0.38, winSlope: 0.38 };
  const leftDoor = buildArticulatedDoor(1, mats, doorOpts);
  const rightDoor = buildArticulatedDoor(-1, mats, doorOpts);
  carRoot.add(leftDoor, rightDoor, buildSharedInterior(mats, 0.03, 1.05));

  return finalizeCarBody(carRoot, hoodPivot, leftDoor, rightDoor, hoodStruts, windshields, {
    id: 'muscle',
    defaultAxleY: 0.383,
    wheelScale: 1.05,
    wheelMounts: [
      { name: 'Wheel_FL', x: 0.90, z: 1.42, side: 1, isFront: true },
      { name: 'Wheel_FR', x: -0.90, z: 1.42, side: -1, isFront: true },
      { name: 'Wheel_RL', x: 0.90, z: -1.36, side: 1, isFront: false },
      { name: 'Wheel_RR', x: -0.90, z: -1.36, side: -1, isFront: false }
    ],
    engineBayPos: [0, 0.35, 1.54],
    blowerMountPos: [0, 0.90, 1.54],
    exhaustMount: { y: 0.28, z: -2.20, halfSpan: 0.64 },
    frontGrillePos: [0, 0.55, 2.24],
    sideGlowX: 1.05,
    sideGlowY: 0.27,
    interiorYOffset: 0.03
  });
}

// =============================================================================
// BODY 3: OFF-ROAD BAJA 4x4 TRUCK (Apex Crawler)
// =============================================================================
function buildOffroadBody(mats) {
  const carRoot = new THREE.Group();
  carRoot.name = 'CarBody_Offroad';

  const exterior = new THREE.Group();
  carRoot.add(exterior);

  // High-clearance armored skid-plate chassis (lifted +0.20m!)
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.08, 4.18), mats.matteChassisMat);
  undertray.position.set(0, 0.44, 0.04);
  exterior.add(undertray);

  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.05, 0.44), mats.brushedAluMat);
  frontSkid.position.set(0, 0.46, 2.12);
  frontSkid.rotation.x = -0.52;
  exterior.add(frontSkid);

  // High trapezoidal flared off-road fenders with generous lifted wheel arches
  const fGeo = createSideExtrusion(addFenderShape(0.76, 2.20, 1.44, 0.453, 0.54, 0.44, 1.04, 1.12, 0.0), 0.34, 0.025);
  const rGeo = createSideExtrusion(addFenderShape(-2.14, -0.58, -1.38, 0.453, 0.54, 0.44, 1.12, 1.12, 0.0), 0.34, 0.025);

  for (const side of [1, -1]) {
    // Steel side rock sliders / step bars
    const stepBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 1.42), mats.darkTrimMat);
    stepBar.position.set(side * 1.00, 0.44, 0.08);
    exterior.add(stepBar);

    const ff = new THREE.Mesh(fGeo, mats.paintMat);
    ff.position.x = side * 0.87;
    exterior.add(ff);

    const rq = new THREE.Mesh(rGeo, mats.paintMat);
    rq.position.x = side * 0.87;
    exterior.add(rq);

    // Matte-black wide fender flare arches
    for (const wz of [1.44, -1.38]) {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.045, 8, 24, Math.PI),
        mats.darkTrimMat
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(side * 1.04, 0.453, wz);
      exterior.add(flare);
    }
  }

  // Heavy-duty Steel Front Bull Bar, Grille & Twin Amber Rally Fog Pods
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.44, 0.22), mats.darkTrimMat);
  frontGrille.position.set(0, 0.82, 2.15);
  exterior.add(frontGrille);

  for (let i = -3; i <= 3; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.04), mats.castMetalMat);
    slot.position.set(i * 0.14, 0.84, 2.26);
    exterior.add(slot);
  }

  const steelBumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 0.28), mats.darkTrimMat);
  steelBumper.position.set(0, 0.56, 2.26);
  exterior.add(steelBumper);

  // Tubular steel bull bar hoop
  const bullTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.10, 12), mats.darkTrimMat);
  bullTop.rotation.z = Math.PI / 2;
  bullTop.position.set(0, 0.94, 2.34);
  exterior.add(bullTop);

  for (const side of [1, -1]) {
    const bullLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 12), mats.darkTrimMat);
    bullLeg.position.set(side * 0.52, 0.74, 2.32);
    exterior.add(bullLeg);

    // Amber Rally Fog Pod on bull bar
    const fogPod = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.06, 16), mats.darkTrimMat);
    fogPod.rotation.x = Math.PI / 2;
    fogPod.position.set(side * 0.26, 0.94, 2.34);
    exterior.add(fogPod);

    const fogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), mats.amberLEDMat);
    fogLens.rotation.x = Math.PI / 2;
    fogLens.position.set(side * 0.26, 0.94, 2.375);
    exterior.add(fogLens);

    // High-mounted square LED headlights
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), mats.headlightLEDMat);
    hl.position.set(side * 0.76, 0.90, 2.24);
    exterior.add(hl);
  }

  // Upright Rugged 4x4 Cab Roof, Roof Rack & Glowing Overhead LED Lightbar
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.22), mats.darkTrimMat);
  cowl.position.set(0, 1.12, 0.88);
  exterior.add(cowl);

  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.66, 0.06), mats.matteChassisMat);
  firewall.position.set(0, 0.78, 0.95);
  exterior.add(firewall);

  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.18, 0.09), mats.paintMat);
  cabBack.position.set(0, 1.08, -0.68);
  exterior.add(cabBack);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.075, 1.32), mats.paintMat);
  cabRoof.position.set(0, 1.66, -0.02);
  exterior.add(cabRoof);

  // Roof expedition rack + glowing overhead LED lightbar!
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.04, 1.18), mats.darkTrimMat);
  roofRack.position.set(0, 1.74, -0.04);
  exterior.add(roofRack);

  const lightbarHousing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.065, 0.075), mats.darkTrimMat);
  lightbarHousing.position.set(0, 1.75, 0.58);
  exterior.add(lightbarHousing);

  const lightbarGlow = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.038, 0.02), mats.headlightLEDMat);
  lightbarGlow.position.set(0, 1.75, 0.62);
  exterior.add(lightbarGlow);

  for (const side of [1, -1]) {
    addPillar(exterior, [side * 0.88, 1.12, 0.84], [side * 0.79, 1.66, 0.56], 0.075, 0.08, mats.paintMat, 'APillar');
    addPillar(exterior, [side * 0.80, 1.66, 0.56], [side * 0.80, 1.66, -0.68], 0.075, 0.06, mats.paintMat, 'RoofRail');
    // Tubular rear Baja roll-cage bars spanning from cab roof down to rear truck bed
    addPillar(exterior, [side * 0.74, 1.62, -0.68], [side * 0.74, 1.10, -1.98], 0.055, 0.055, mats.darkTrimMat, 'RollCage');
  }
  // Crossbar on roll cage
  const cageCross = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.48, 12), mats.darkTrimMat);
  cageCross.rotation.z = Math.PI / 2;
  cageCross.position.set(0, 1.40, -1.24);
  exterior.add(cageCross);

  // Rear truck bed floor, tailgate & taillights
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.42), mats.matteChassisMat);
  bedFloor.position.set(0, 0.74, -1.42);
  exterior.add(bedFloor);

  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.56, 0.14), mats.paintMat);
  tailgate.position.set(0, 0.84, -2.10);
  exterior.add(tailgate);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.15, 0.24), mats.darkTrimMat);
  rearBumper.position.set(0, 0.52, -2.16);
  exterior.add(rearBumper);

  for (const side of [1, -1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.05), mats.taillightLEDMat);
    tl.position.set(side * 0.86, 0.90, -2.17);
    exterior.add(tl);
  }

  const windshields = new THREE.Group();
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.62), mats.glassMat);
  fg.position.set(0, 1.39, 0.70);
  fg.rotation.x = -0.46;
  windshields.add(fg);
  exterior.add(windshields);

  addSideMirrors(exterior, mats, 0.96, 1.16, 0.80);

  // Flat Armored Rear-Hinged Truck Hood
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'HoodPivot';
  hoodPivot.position.set(0, 1.12, 0.96);
  carRoot.add(hoodPivot);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.0, 0.0);
  hoodShape.lineTo(1.22, -0.07);
  hoodShape.lineTo(1.20, -0.11);
  hoodShape.lineTo(0.0, -0.04);
  hoodShape.closePath();
  hoodPivot.add(new THREE.Mesh(createSideExtrusion(hoodShape, 1.36, 0.022), mats.paintMat));

  const { hoodStruts } = buildEngineBayFrame(carRoot, hoodPivot, mats, {
    yFloor: 0.51, zCenter: 1.56, hoodHingeZ: 0.96, apronFrontY: 0.96, apronRearY: 1.04, braceY: 0.94, hoodLocalY: -0.06
  });

  const doorOpts = { hingeX: 1.00, hingeY: 0.84, hingeZ: 0.76, doorLen: 1.34, doorH: 0.58, winH: 0.52, winSlope: 0.14, upright: true };
  const leftDoor = buildArticulatedDoor(1, mats, doorOpts);
  const rightDoor = buildArticulatedDoor(-1, mats, doorOpts);
  carRoot.add(leftDoor, rightDoor, buildSharedInterior(mats, 0.22, 1.04));

  return finalizeCarBody(carRoot, hoodPivot, leftDoor, rightDoor, hoodStruts, windshields, {
    id: 'offroad',
    defaultAxleY: 0.453,
    wheelScale: 1.24,
    wheelMounts: [
      { name: 'Wheel_FL', x: 0.96, z: 1.44, side: 1, isFront: true },
      { name: 'Wheel_FR', x: -0.96, z: 1.44, side: -1, isFront: true },
      { name: 'Wheel_RL', x: 0.96, z: -1.38, side: 1, isFront: false },
      { name: 'Wheel_RR', x: -0.96, z: -1.38, side: -1, isFront: false }
    ],
    engineBayPos: [0, 0.52, 1.56],
    blowerMountPos: [0, 1.08, 1.54],
    exhaustMount: { y: 0.45, z: -2.18, halfSpan: 0.62 },
    frontGrillePos: [0, 0.76, 2.22],
    sideGlowX: 1.08,
    sideGlowY: 0.44,
    interiorYOffset: 0.22
  });
}

// =============================================================================
// BODY 4: LOW-SLUNG HYPERCAR / SUPERCAR (Valkyrie Apex)
// =============================================================================
function buildSupercarBody(mats) {
  const carRoot = new THREE.Group();
  carRoot.name = 'CarBody_Supercar';

  const exterior = new THREE.Group();
  carRoot.add(exterior);

  // Ultra-low wide carbon floor pan
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.05, 4.34), mats.carbonMat);
  undertray.position.set(0, 0.18, 0);
  exterior.add(undertray);

  // Razor-sharp low wedge fenders + deep side aero intake pods
  const fGeo = createSideExtrusion(addFenderShape(0.72, 2.22, 1.38, 0.358, 0.42, 0.18, 0.54, 0.80, 0.08), 0.36, 0.03);
  const rGeo = createSideExtrusion(addFenderShape(-2.20, -0.56, -1.38, 0.358, 0.42, 0.18, 0.84, 0.86, -0.02), 0.38, 0.03);

  for (const side of [1, -1]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 1.48), mats.carbonMat);
    rocker.position.set(side * 0.96, 0.23, 0.08);
    exterior.add(rocker);

    const ff = new THREE.Mesh(fGeo, mats.paintMat);
    ff.position.x = side * 0.86;
    exterior.add(ff);

    const rq = new THREE.Mesh(rGeo, mats.paintMat);
    rq.position.x = side * 0.87;
    exterior.add(rq);

    // Sculpted Carbon Side Aero Intake Scoop ahead of rear wheels
    const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.34), mats.carbonMat);
    intakeBlade.position.set(side * 1.02, 0.56, -0.74);
    intakeBlade.rotation.y = side * 0.18;
    exterior.add(intakeBlade);

    // Front bumper aero canard winglet
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.22), mats.carbonMat);
    canard.position.set(side * 1.05, 0.28, 2.02);
    canard.rotation.x = 0.22;
    exterior.add(canard);

    for (const wz of [1.38, -1.38]) {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.41, 0.38, 24, 1, true, 0, Math.PI),
        mats.matteChassisMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = -Math.PI / 2;
      liner.position.set(side * 0.85, 0.358, wz);
      exterior.add(liner);
    }
  }

  // Swept Carbon Front Splitter & Low Aggressive Nose
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.035, 0.36), mats.carbonMat);
  splitter.position.set(0, 0.175, 2.20);
  exterior.add(splitter);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.28, 0.24), mats.paintMat);
  nose.position.set(0, 0.36, 2.16);
  exterior.add(nose);

  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.16, 0.08), mats.darkTrimMat);
  lowerIntake.position.set(0, 0.31, 2.26);
  exterior.add(lowerIntake);

  // Razor-thin vertical-hook hypercar LED headlights
  for (const side of [1, -1]) {
    const ledH = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.024, 0.04), mats.headlightLEDMat);
    ledH.position.set(side * 0.76, 0.54, 2.18);
    ledH.rotation.y = side * -0.24;
    exterior.add(ledH);

    const ledV = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.04), mats.headlightLEDMat);
    ledV.position.set(side * 0.92, 0.48, 2.14);
    exterior.add(ledV);
  }

  // Low Teardrop Canopy Roof + Swan-Neck Carbon GT Rear Wing!
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.22), mats.darkTrimMat);
  cowl.position.set(0, 0.81, 0.86);
  exterior.add(cowl);

  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.58, 0.06), mats.matteChassisMat);
  firewall.position.set(0, 0.51, 0.92);
  exterior.add(firewall);

  const rearBulk = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 0.08), mats.leatherMat);
  rearBulk.position.set(0, 0.53, -0.74);
  exterior.add(rearBulk);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 0.90), mats.carbonMat);
  roof.position.set(0, 1.18, -0.22);
  exterior.add(roof);

  // Center Dorsal Aero Shark Fin along fastback spine
  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 1.05), mats.carbonMat);
  sharkFin.position.set(0, 1.07, -1.24);
  sharkFin.rotation.x = 0.25;
  exterior.add(sharkFin);

  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.86), mats.carbonMat);
  rearDeck.position.set(0, 0.83, -1.78);
  exterior.add(rearDeck);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.42, 0.18), mats.darkTrimMat);
  rearFascia.position.set(0, 0.56, -2.16);
  exterior.add(rearFascia);

  // Dramatic Venturi Diffuser Tunnels
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 0.26), mats.carbonMat);
  diffuser.position.set(0, 0.25, -2.18);
  exterior.add(diffuser);
  for (const fx of [-0.72, -0.34, 0, 0.34, 0.72]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.20, 0.28), mats.darkTrimMat);
    fin.position.set(fx, 0.25, -2.22);
    exterior.add(fin);
  }

  // Twin-Element High-Mounted Swan-Neck Carbon GT Wing!
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.036, 0.28), mats.carbonMat);
  wingBlade.position.set(0, 1.16, -2.06);
  wingBlade.rotation.x = -0.14;
  exterior.add(wingBlade);

  for (const side of [1, -1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 0.34), mats.paintMat);
    endplate.position.set(side * 1.02, 1.13, -2.06);
    exterior.add(endplate);

    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, 0.12), mats.carbonMat);
    pylon.position.set(side * 0.44, 0.99, -2.00);
    pylon.rotation.x = 0.24;
    exterior.add(pylon);
  }

  // Full-width twin-stripe crimson hypercar LED taillights
  const tailUpper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.026, 0.04), mats.taillightLEDMat);
  tailUpper.position.set(0, 0.74, -2.25);
  exterior.add(tailUpper);
  const tailLower = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.018, 0.04), mats.taillightLEDMat);
  tailLower.position.set(0, 0.68, -2.25);
  exterior.add(tailLower);

  for (const side of [1, -1]) {
    addPillar(exterior, [side * 0.88, 0.80, 0.82], [side * 0.60, 1.17, 0.22], 0.058, 0.068, mats.carbonMat, 'APillar');
    addPillar(exterior, [side * 0.60, 1.175, 0.22], [side * 0.60, 1.175, -0.66], 0.062, 0.052, mats.carbonMat, 'RoofRail');
    addPillar(exterior, [side * 0.60, 1.17, -0.64], [side * 0.86, 0.86, -1.72], 0.09, 0.11, mats.paintMat, 'CPillar');
  }

  const windshields = new THREE.Group();
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.74), mats.glassMat);
  fg.position.set(0, 1.00, 0.52);
  fg.rotation.x = -1.04;
  windshields.add(fg);
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.08), mats.glassMat);
  rg.position.set(0, 1.02, -1.18);
  rg.rotation.x = 1.28;
  windshields.add(rg);
  exterior.add(windshields);

  addSideMirrors(exterior, mats, 0.96, 0.82, 0.78);

  // Rear-Hinged Low Wedge Hood
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'HoodPivot';
  hoodPivot.position.set(0, 0.81, 0.94);
  carRoot.add(hoodPivot);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.0, 0.0);
  hoodShape.quadraticCurveTo(0.66, -0.04, 1.22, -0.25);
  hoodShape.lineTo(1.20, -0.28);
  hoodShape.quadraticCurveTo(0.64, -0.075, 0.0, -0.035);
  hoodShape.closePath();
  hoodPivot.add(new THREE.Mesh(createSideExtrusion(hoodShape, 1.30, 0.02), mats.paintMat));

  const { hoodStruts } = buildEngineBayFrame(carRoot, hoodPivot, mats, {
    yFloor: 0.27, zCenter: 1.48, hoodHingeZ: 0.94, apronFrontY: 0.50, apronRearY: 0.73, braceY: 0.65, hoodLocalY: -0.08
  });

  const doorOpts = { hingeX: 1.00, hingeY: 0.54, hingeZ: 0.72, doorLen: 1.30, doorH: 0.46, winH: 0.36, winSlope: 0.48 };
  const leftDoor = buildArticulatedDoor(1, mats, doorOpts);
  const rightDoor = buildArticulatedDoor(-1, mats, doorOpts);
  carRoot.add(leftDoor, rightDoor, buildSharedInterior(mats, -0.04, 1.02));

  return finalizeCarBody(carRoot, hoodPivot, leftDoor, rightDoor, hoodStruts, windshields, {
    id: 'supercar',
    defaultAxleY: 0.358,
    wheelScale: 0.98,
    wheelMounts: [
      { name: 'Wheel_FL', x: 0.94, z: 1.38, side: 1, isFront: true },
      { name: 'Wheel_FR', x: -0.94, z: 1.38, side: -1, isFront: true },
      { name: 'Wheel_RL', x: 0.94, z: -1.38, side: 1, isFront: false },
      { name: 'Wheel_RR', x: -0.94, z: -1.38, side: -1, isFront: false }
    ],
    engineBayPos: [0, 0.28, 1.48],
    blowerMountPos: [0, 0.73, 1.46],
    exhaustMount: { y: 0.27, z: -2.22, halfSpan: 0.50 },
    frontGrillePos: [0, 0.31, 2.24],
    sideGlowX: 1.07,
    sideGlowY: 0.20,
    interiorYOffset: -0.04
  });
}

export function buildCarBody(bodyId, mats) {
  switch (bodyId) {
    case 'muscle':   return buildMuscleBody(mats);
    case 'offroad':  return buildOffroadBody(mats);
    case 'supercar': return buildSupercarBody(mats);
    case 'sports':
    default:         return buildSportsBody(mats);
  }
}
