import * as THREE from 'three';

/**
 * Generates a crisp high-resolution CanvasTexture for the illuminated digital
 * instrument cluster directly behind the steering wheel.
 */
export function createInstrumentClusterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Deep OLED display backing
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top & bottom cyan hairline dividers
  const lineGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
  lineGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
  lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0.05)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(40, 26, canvas.width - 80, 2);
  ctx.fillRect(40, canvas.height - 28, canvas.width - 80, 2);

  // Helper to draw circular gauge
  function drawGauge(cx, cy, radius, startDeg, endDeg, activeFrac, accent, label, valueText, subText, ticks) {
    const start = (startDeg * Math.PI) / 180;
    const end = (endDeg * Math.PI) / 180;

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, end);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Active illuminated arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + (end - start) * activeFrac);
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Tick marks
    for (let i = 0; i <= ticks; i++) {
      const t = i / ticks;
      const a = start + (end - start) * t;
      const rIn = radius - 22;
      const rOut = radius - 10;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.strokeStyle = t > 0.8 ? '#ef4444' : 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
      ctx.stroke();
    }

    // Center readout
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(valueText, cx, cy + 12);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(subText, cx, cy + 38);

    ctx.fillStyle = accent;
    ctx.font = '600 14px monospace';
    ctx.fillText(label, cx, cy + 78);
  }

  // Left Gauge: Speedometer
  drawGauge(235, 168, 102, 135, 405, 0.34, '#38bdf8', 'SPORT+', '000', 'KM/H', 12);

  // Right Gauge: Tachometer
  drawGauge(789, 168, 102, 135, 405, 0.16, '#f97316', 'V8 BI-TURBO', '0.9', 'x1000 RPM', 16);

  // Center Telemetry Panel
  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 15px monospace';
  ctx.fillText('AERO GT-8  ·  READY', 512, 74);

  // Big Gear Indicator
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(56, 189, 248, 0.5)';
  ctx.shadowBlur = 18;
  ctx.font = '700 74px system-ui, -apple-system, sans-serif';
  ctx.fillText('P', 512, 168);
  ctx.shadowBlur = 0;

  // Mini telemetry bars (Oil / Boost / Battery)
  const bars = [
    { label: 'OIL 92°C', frac: 0.62, color: '#38bdf8', y: 210 },
    { label: 'BOOST 0.0 BAR', frac: 0.18, color: '#f97316', y: 240 },
    { label: 'BATT 12.8V', frac: 0.88, color: '#22c55e', y: 270 }
  ];
  for (const b of bars) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px monospace';
    ctx.fillText(b.label, 404, b.y);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(520, b.y - 10, 100, 8);
    ctx.fillStyle = b.color;
    ctx.fillRect(520, b.y - 10, 100 * b.frac, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a clean illuminated infotainment display for the center console.
 */
export function createInfotainmentTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top status bar
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, canvas.width, 46);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('14:46   ·   DRIVE DYNAMICS', 24, 30);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('21.5°C', canvas.width - 24, 30);
  ctx.textAlign = 'left';

  // Left card: Stylized navigation grid
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(20, 66, 355, 250);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  for (let x = 40; x < 375; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x, 316);
    ctx.stroke();
  }
  for (let y = 86; y < 316; y += 45) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(375, y);
    ctx.stroke();
  }
  // Highlighted route line
  ctx.beginPath();
  ctx.moveTo(75, 286);
  ctx.lineTo(155, 222);
  ctx.lineTo(240, 210);
  ctx.lineTo(310, 112);
  ctx.strokeStyle = '#38bdf8';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Position arrow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(155, 222, 8, 0, Math.PI * 2);
  ctx.fill();

  // Right card: Powertrain / Aero telemetry
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(395, 66, 225, 250);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px monospace';
  ctx.fillText('CHASSIS MODE', 415, 98);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('TRACK GT', 415, 132);

  const metrics = [
    ['AERO WING', 'ACTIVE'],
    ['DAMPERS', 'SPORT'],
    ['DIFF LOCK', 'AUTO'],
    ['EXHAUST', 'VALVE OPEN']
  ];
  metrics.forEach(([k, v], i) => {
    const y = 174 + i * 34;
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px monospace';
    ctx.fillText(k, 415, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(v, 600, y);
    ctx.textAlign = 'left';
  });

  // Bottom dock icons
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 342, canvas.width, 78);
  const tabs = ['NAV', 'MEDIA', 'TELEMETRY', 'CLIMATE', 'VEHICLE'];
  tabs.forEach((label, i) => {
    const x = 64 + i * 128;
    ctx.textAlign = 'center';
    ctx.fillStyle = i === 2 ? '#38bdf8' : '#94a3b8';
    ctx.font = '600 14px monospace';
    ctx.fillText(label, x, 388);
    if (i === 2) {
      ctx.fillRect(x - 36, 404, 72, 4);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a radial cross-drilled / ventilated brake rotor texture.
 */
export function createBrakeRotorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const c = 256;

  // Brushed metal concentric rings
  const grad = ctx.createRadialGradient(c, c, 70, c, c, 248);
  grad.addColorStop(0, '#33373f');
  grad.addColorStop(0.32, '#434852');
  grad.addColorStop(0.35, '#9ea6b2');
  grad.addColorStop(0.68, '#bcc4cf');
  grad.addColorStop(0.95, '#8c94a0');
  grad.addColorStop(1, '#585e68');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine lathe grooves
  for (let r = 98; r < 240; r += 3) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Cross-drilled ventilation holes + slots
  for (let i = 0; i < 12; i++) {
    const baseAngle = (i / 12) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const r = 124 + k * 28;
      const a = baseAngle + k * 0.085;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#181b20';
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
