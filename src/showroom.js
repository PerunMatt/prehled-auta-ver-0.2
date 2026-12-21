import * as THREE from 'three';

/**
 * Creates a procedural studio softbox environment map via PMREMGenerator
 * so metallic clearcoat car paint, glass, and the showroom floor get crisp reflections.
 */
export function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0e14);

  const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const warmSoftMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe });
  const sideFillMat = new THREE.MeshBasicMaterial({ color: 0x64748b });

  const overheadMain = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.2), softboxMat);
  overheadMain.position.set(0, 6.0, 0);
  overheadMain.rotation.x = Math.PI / 2;
  envScene.add(overheadMain);

  for (const x of [-4.2, 4.2]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 11), warmSoftMat);
    strip.position.set(x, 4.6, 0);
    strip.rotation.x = Math.PI / 2;
    strip.rotation.y = x > 0 ? -0.35 : 0.35;
    envScene.add(strip);
  }

  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), sideFillMat);
  sideL.position.set(9, 2.0, 0);
  sideL.rotation.y = -Math.PI / 2;
  envScene.add(sideL);

  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), sideFillMat);
  sideR.position.set(-9, 2.0, 0);
  sideR.rotation.y = Math.PI / 2;
  envScene.add(sideR);

  const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.4), warmSoftMat);
  frontPanel.position.set(0, 2.8, 9);
  frontPanel.rotation.y = Math.PI;
  envScene.add(frontPanel);

  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.8), sideFillMat);
  backPanel.position.set(0, 2.4, -9);
  envScene.add(backPanel);

  const envRT = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((child) => {
    if (child.isMesh && child.geometry) child.geometry.dispose();
  });
  softboxMat.dispose();
  warmSoftMat.dispose();
  sideFillMat.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Generates a subtle brushed dark-slate radial sheen texture for the showroom floor.
 */
function createShowroomFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  g.addColorStop(0.0, '#222836');
  g.addColorStop(0.38, '#171c26');
  g.addColorStop(0.75, '#0e1219');
  g.addColorStop(1.0, '#090c11');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric studio floor grain rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.018)';
  ctx.lineWidth = 1;
  for (let r = 24; r < 245; r += 12) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a soft grounded ambient-occlusion contact shadow beneath the car.
 */
function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  ctx.scale(0.56, 1.0);
  const g = ctx.createRadialGradient(0, 0, 60, 0, 0, 235);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.90)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.58)');
  g.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sets up the sleek dark reflective showroom floor, architectural studio canopy,
 * grounded contact shadow, and lightweight 4-light studio rig (1 shadow caster).
 */
export function buildShowroom(scene) {
  scene.background = new THREE.Color(0x090c11);
  scene.fog = new THREE.FogExp2(0x090c11, 0.042);

  const showroomGroup = new THREE.Group();
  showroomGroup.name = 'ShowroomGroup';
  scene.add(showroomGroup);

  // 1. Sleek Single-Pass Satin-Reflective Dark Showroom Floor (MeshStandardMaterial avoids expensive clearcoat over ~65% of screen pixels)
  const floorMat = new THREE.MeshStandardMaterial({
    map: createShowroomFloorTexture(),
    roughness: 0.44,
    metalness: 0.25,
    envMapIntensity: 0.78
  });
  const mainFloor = new THREE.Mesh(new THREE.CircleGeometry(14, 56), floorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.y = 0.0;
  mainFloor.receiveShadow = true;
  showroomGroup.add(mainFloor);

  // Outer matte showroom floor extension
  const outerFloor = new THREE.Mesh(
    new THREE.RingGeometry(13.5, 36, 48),
    new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.92, metalness: 0.08 })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.002;
  showroomGroup.add(outerFloor);

  // Soft grounded contact shadow right underneath the car
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 5.8),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.003, 0.02);
  showroomGroup.add(contactShadow);

  // Minimal architectural turntable ring accents on floor
  const turntableRing = new THREE.Mesh(
    new THREE.RingGeometry(3.25, 3.29, 64),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    })
  );
  turntableRing.rotation.x = -Math.PI / 2;
  turntableRing.position.y = 0.004;
  showroomGroup.add(turntableRing);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(3.45, 3.465, 64),
    new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.004;
  showroomGroup.add(outerRing);

  // Suspended architectural ceiling light bars (shared BoxGeometry)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.y = 4.6;
  const barGeo = new THREE.BoxGeometry(0.12, 0.03, 5.4);
  const barMat = new THREE.MeshBasicMaterial({ color: 0xeaf4ff });
  for (const x of [-1.45, 0, 1.45]) {
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.x = x;
    canopyGroup.add(bar);
  }
  showroomGroup.add(canopyGroup);

  // 2. Optimized 4-Light Studio Rig (PMREM softboxes provide multi-angle fill reflections)
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x11151d, 0.90);
  scene.add(hemiLight);

  // Single shadow-casting overhead key light with capped 1024x1024 shadow map
  const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.35);
  keyLight.position.set(4.5, 7.5, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.5;
  keyLight.shadow.camera.far = 15.0;
  keyLight.shadow.camera.left = -3.2;
  keyLight.shadow.camera.right = 3.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  // Cool silhouette rim light from rear-left (no shadow casting)
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.25);
  rimLight.position.set(-5.2, 3.6, -4.8);
  scene.add(rimLight);

  // 3. Single Unified Dynamic POI Inspection Light (replaces 2 PointLights + 1 SpotLight to cut per-pixel light loops)
  const focusLight = new THREE.PointLight(0xf1f5f9, 0.35, 4.2, 1.4);
  focusLight.position.set(0.18, 1.14, 0.14);
  scene.add(focusLight);

  const anchors = {
    engine: [0, 1.30, 1.52],
    cabin: [0.18, 1.14, 0.14],
    wheel: [2.05, 0.85, 1.95]
  };

  let lastLightKey = '';

  function updateLights(activePoi, hood, leftDoor, wheelHighlight) {
    let targetPos = anchors.cabin;
    let intensity = 0.35;

    if (hood > 0.08 || activePoi === 'engine') {
      targetPos = anchors.engine;
      intensity = Math.max(0.35, hood * 2.8);
    } else if (wheelHighlight > 0.05 || activePoi === 'wheel') {
      targetPos = anchors.wheel;
      intensity = Math.max(0.35, wheelHighlight * 3.4);
    } else if (leftDoor > 0.05 || activePoi === 'interior') {
      targetPos = anchors.cabin;
      intensity = 0.35 + leftDoor * 0.95 + (activePoi === 'interior' ? 0.55 : 0);
    }

    const key = `${targetPos[0].toFixed(2)}_${targetPos[1].toFixed(2)}_${targetPos[2].toFixed(2)}_${intensity.toFixed(2)}`;
    if (key === lastLightKey) return;
    lastLightKey = key;

    focusLight.position.set(targetPos[0], targetPos[1], targetPos[2]);
    focusLight.intensity = intensity;
  }

  function updateLightAnchors({ engineLightPos, cabinLightPos, wheelSpotPos }) {
    anchors.engine = engineLightPos;
    anchors.cabin = cabinLightPos;
    anchors.wheel = wheelSpotPos;
    lastLightKey = '';
  }

  return {
    showroomGroup,
    updateLights,
    updateLightAnchors
  };
}
