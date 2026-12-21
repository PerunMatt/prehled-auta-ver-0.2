import * as THREE from 'three';

function enableShadows(obj) {
  obj.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

function addSharedBayHardware(bayGroup, mats) {
  // Front Cooling Radiator & Dual Fans
  const radGroup = new THREE.Group();
  radGroup.position.set(0, 0.17, 0.48);
  const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 0.06), mats.brushedAluMat);
  radGroup.add(radCore);
  const radTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.042, 0.085), mats.darkTrimMat);
  radTop.position.y = 0.15;
  radGroup.add(radTop);
  for (const side of [1, -1]) {
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.011, 8, 20), mats.darkTrimMat);
    fanRing.position.set(side * 0.21, 0, -0.04);
    radGroup.add(fanRing);
  }
  bayGroup.add(radGroup);

  // 12V Battery (front-left corner)
  const batt = new THREE.Group();
  batt.name = 'Battery';
  batt.position.set(-0.45, 0.14, 0.22);
  batt.add(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.20, 0.24), mats.darkTrimMat));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.25), mats.carbonMat);
  lid.position.y = 0.105;
  batt.add(lid);
  const pos = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.045), mats.valveCoverMat);
  pos.position.set(0.05, 0.13, 0.065);
  batt.add(pos);
  const neg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.045), mats.castMetalMat);
  neg.position.set(-0.05, 0.128, 0.065);
  batt.add(neg);
  const label = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.006, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  label.position.set(0, 0.122, -0.04);
  batt.add(label);
  bayGroup.add(batt);

  // Coolant reservoir (front-right corner)
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.35, transparent: true, opacity: 0.78 })
  );
  tank.position.set(0.45, 0.15, 0.22);
  bayGroup.add(tank);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.024, 14), mats.darkTrimMat);
  cap.position.set(0.45, 0.24, 0.22);
  bayGroup.add(cap);
}

function addExhaustTips(parent, positionsX, y, z, radius, outerMat, innerMat) {
  for (const ex of positionsX) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, 0.18, 18), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(ex, y, z);
    parent.add(outer);

    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 0.19, 14), innerMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(ex, y, z - 0.01);
    parent.add(inner);
  }
}

/**
 * Builds the selected Engine Package (internal engine bay unit + visible exterior visual differences:
 * dual/quad exhausts, exposed chrome supercharger hood blower, front intercooler, or glowing EV accents).
 */
export function buildEnginePackage(engineId, bodySpec, mats) {
  const root = new THREE.Group();
  root.name = `EnginePackage_${engineId}`;

  // Internal bay group anchored to the body's engineBayPos
  const bayGroup = new THREE.Group();
  bayGroup.name = 'EngineBayUnit';
  bayGroup.position.set(...bodySpec.engineBayPos);
  root.add(bayGroup);

  // Exterior visible kit (exhausts, blower scoop, intercooler, EV glow accents)
  const exteriorKit = new THREE.Group();
  exteriorKit.name = 'EngineExteriorKit';
  root.add(exteriorKit);

  const ex = bodySpec.exhaustMount;
  const gr = bodySpec.frontGrillePos;
  const bl = bodySpec.blowerMountPos;

  if (engineId === 'v6') {
    // --- 3.5L Twin-Cam V6 (Balanced, Dual Chrome Exhausts) ---
    addSharedBayHardware(bayGroup, mats);

    const block = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.50), mats.castMetalMat);
    block.position.set(0, 0.15, 0);
    bayGroup.add(block);

    for (const side of [1, -1]) {
      const bank = new THREE.Group();
      bank.position.set(side * 0.17, 0.24, 0);
      bank.rotation.z = side * -0.52;
      bank.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.10, 0.48), mats.brushedAluMat));
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.44), mats.blueAccentMat);
      cover.position.y = 0.075;
      bank.add(cover);
      for (let c = 0; c < 3; c++) {
        const coil = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.05), mats.darkTrimMat);
        coil.position.set(0, 0.115, -0.14 + c * 0.14);
        bank.add(coil);
      }
      bayGroup.add(bank);
    }

    // Brushed aluminum 6-runner sculpted intake plenum
    const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.40), mats.brushedAluMat);
    plenum.position.set(0, 0.36, 0);
    bayGroup.add(plenum);

    for (let r = 0; r < 3; r++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 12), mats.chromeMat);
      runner.rotation.z = Math.PI / 2;
      runner.position.set(0, 0.37, -0.12 + r * 0.12);
      bayGroup.add(runner);
    }

    // Visible Exterior: Clean Dual Brushed-Chrome Exhaust Tips
    addExhaustTips(exteriorKit, [-ex.halfSpan, ex.halfSpan], ex.y, ex.z, 0.052, mats.chromeMat, mats.matteChassisMat);
  } else if (engineId === 'supercharged_v8') {
    // --- 6.2L Supercharged V8 (Exposed Chrome Bug-Catcher Hood Blower + Quad Wide Exhausts) ---
    addSharedBayHardware(bayGroup, mats);

    const block = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.25, 0.64), mats.castMetalMat);
    block.position.set(0, 0.16, 0);
    bayGroup.add(block);

    for (const side of [1, -1]) {
      const bank = new THREE.Group();
      bank.position.set(side * 0.21, 0.26, 0);
      bank.rotation.z = side * -0.58;
      bank.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.60), mats.brushedAluMat));
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.56), mats.valveCoverMat);
      cover.position.y = 0.088;
      bank.add(cover);
      bayGroup.add(bank);
    }

    // Massive Exposed Chrome Supercharger Blower & Triple-Butterfly Intake Scoop rising cleanly above hood!
    const blowerGroup = new THREE.Group();
    blowerGroup.name = 'ExposedSuperchargerBlower';
    blowerGroup.position.set(bl[0], bl[1], bl[2]);

    // Ribbed blower housing base extending solidly down to the V8 block
    const blowerNeck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.30, 0.42), mats.brushedAluMat);
    blowerNeck.position.set(0, -0.10, 0);
    blowerGroup.add(blowerNeck);

    // Chrome Roots blower case with cooling ribs
    const blowerCase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.44), mats.chromeMat);
    blowerCase.position.set(0, 0.06, 0);
    blowerGroup.add(blowerCase);

    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.014, 0.42), mats.darkTrimMat);
      rib.position.set(0, 0.06 + i * 0.022, 0);
      blowerGroup.add(rib);
    }

    // Front pulley & belt snout
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.10, 18), mats.chromeMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.05, 0.25);
    blowerGroup.add(snout);

    // Iconic Chrome Bug-Catcher Air Scoop on top with 3 crimson butterfly throttle valves!
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.38), mats.chromeMat);
    scoop.position.set(0, 0.18, 0.04);
    blowerGroup.add(scoop);

    const scoopMouth = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.095, 0.05), mats.matteChassisMat);
    scoopMouth.position.set(0, 0.18, 0.22);
    blowerGroup.add(scoopMouth);

    for (const bx of [-0.11, 0, 0.11]) {
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 16), mats.valveCoverMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.set(bx, 0.18, 0.242);
      blowerGroup.add(valve);
    }

    exteriorKit.add(blowerGroup);

    // Visible Exterior: Aggressive Quad Wide-Bore Chrome Exhausts
    addExhaustTips(
      exteriorKit,
      [-ex.halfSpan - 0.07, -ex.halfSpan + 0.07, ex.halfSpan - 0.07, ex.halfSpan + 0.07],
      ex.y, ex.z, 0.050, mats.chromeMat, mats.matteChassisMat
    );
  } else if (engineId === 'twin_turbo') {
    // --- 4.0L Bi-Turbo V8 (Carbon Plenum, Twin Turbos, Exposed Front Intercooler & Quad Titanium Exhausts) ---
    addSharedBayHardware(bayGroup, mats);

    const block = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.62), mats.castMetalMat);
    block.position.set(0, 0.15, 0);
    bayGroup.add(block);

    for (const side of [1, -1]) {
      const bank = new THREE.Group();
      bank.position.set(side * 0.20, 0.26, 0);
      bank.rotation.z = side * -0.58;
      bank.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.58), mats.brushedAluMat));
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.54), mats.valveCoverMat);
      cover.position.y = 0.088;
      bank.add(cover);
      for (let c = 0; c < 4; c++) {
        const coil = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.03, 0.052), mats.darkTrimMat);
        coil.position.set(0, 0.132, -0.20 + c * 0.133);
        bank.add(coil);
      }
      bayGroup.add(bank);
    }

    // Carbon intake plenum + twin chrome charge pipes + conical turbo filters
    const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.48), mats.carbonMat);
    plenum.position.set(0, 0.37, -0.02);
    bayGroup.add(plenum);

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.22), mats.brushedAluMat);
    badge.position.set(0, 0.415, -0.02);
    bayGroup.add(badge);

    for (const side of [1, -1]) {
      const chargePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.36, 14), mats.chromeMat);
      chargePipe.rotation.x = Math.PI / 2 + 0.22;
      chargePipe.position.set(side * 0.13, 0.34, 0.28);
      bayGroup.add(chargePipe);

      const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.058, 0.12, 16), mats.valveCoverMat);
      filter.rotation.x = Math.PI / 2;
      filter.position.set(side * 0.22, 0.28, 0.35);
      bayGroup.add(filter);
    }

    // Visible Exterior 1: Gleaming Front-Mount Metallic Intercooler Core behind lower grille
    const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.055), mats.brushedAluMat);
    intercooler.position.set(gr[0], gr[1], gr[2] + 0.03);
    exteriorKit.add(intercooler);

    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.01, 0.062), mats.darkTrimMat);
      fin.position.set(gr[0], gr[1] + i * 0.028, gr[2] + 0.032);
      exteriorKit.add(fin);
    }

    // Visible Exterior 2: Burnt-Blue Titanium Quad Exhausts
    addExhaustTips(
      exteriorKit,
      [-ex.halfSpan - 0.07, -ex.halfSpan + 0.07, ex.halfSpan - 0.07, ex.halfSpan + 0.07],
      ex.y, ex.z, 0.046, mats.titaniumBlueMat, mats.matteChassisMat
    );
  } else if (engineId === 'electric') {
    // --- Tri-Motor Electric Drive (Glowing HV Power Core, Zero Exhausts, Illuminated Cyan Accents) ---
    const hvPack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.20, 0.72), mats.carbonMat);
    hvPack.position.set(0, 0.15, 0.05);
    bayGroup.add(hvPack);

    const inverterCover = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.44), mats.brushedAluMat);
    inverterCover.position.set(0, 0.28, 0.02);
    bayGroup.add(inverterCover);

    // Glowing cyan energy core & HV busbars inside engine bay
    const energyCore = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.28), mats.electricGlowMat);
    energyCore.position.set(0, 0.335, 0.02);
    bayGroup.add(energyCore);

    for (const side of [1, -1]) {
      const busbar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 12), mats.electricGlowMat);
      busbar.rotation.x = Math.PI / 2;
      busbar.position.set(side * 0.36, 0.26, 0.05);
      bayGroup.add(busbar);

      const coilPod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 18), mats.darkTrimMat);
      coilPod.position.set(side * 0.42, 0.18, 0.30);
      bayGroup.add(coilPod);

      const podRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), mats.electricGlowMat);
      podRing.rotation.x = Math.PI / 2;
      podRing.position.set(side * 0.42, 0.265, 0.30);
      bayGroup.add(podRing);
    }

    // Visible Exterior: Clean Exhaust-Free Glowing Cyan Aero Accents (Front Grille + Side Blades + Rear Diffuser)
    const frontGlow = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.024, 0.03), mats.electricGlowMat);
    frontGlow.position.set(gr[0], gr[1] + 0.04, gr[2] + 0.045);
    exteriorKit.add(frontGlow);

    const rearGlow = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.022, 0.03), mats.electricGlowMat);
    rearGlow.position.set(0, ex.y + 0.01, ex.z - 0.02);
    exteriorKit.add(rearGlow);

    for (const side of [1, -1]) {
      const sideGlow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 1.48), mats.electricGlowMat);
      sideGlow.position.set(side * (bodySpec.sideGlowX || 0.98), (bodySpec.sideGlowY || 0.24), 0.06);
      exteriorKit.add(sideGlow);
    }
  }

  enableShadows(root);
  return root;
}
