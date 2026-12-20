# přehled auta ver 0.2 — AERO GT-8 3D Car Showcase

Interactive 3D sports car showroom built with **Three.js** and `OrbitControls`.

**Live GitHub Pages Demo:** https://perunmatt.github.io/prehled-auta-ver-0.2/

## Features

- **Procedural Segmented 3D Car Model** (`src/carModel.js`):
  - Sculpted exterior body with wheel arch cutouts, LED headlights, full-width taillight bar, tinted windshield/roof glass, and side mirrors
  - 4 separate wheels with split Y-spoke alloy rims, cross-drilled brake rotors, and 6-piston crimson calipers
  - Rear-hinged hood on dynamic hydraulic struts revealing a detailed V8 twin-turbo engine block, carbon intake plenum, radiator, coolant reservoir, and 12V battery
  - Front-hinged driver and passenger doors opening into a full cockpit with bucket seats, sport steering wheel, center console, and illuminated digital instrument cluster & infotainment display
- **Interactive POIs & Choreographed Camera Transitions** (`src/main.js`):
  - Clickable 3D hotspots + bottom navigation dock (`Exterior 360°`, `Wheel & Brakes`, `Engine Bay`, `Driver's Interior`)
  - Smooth Bezier camera arcs and staged part animations (hood lifts before zooming into the engine bay; driver door swings open before gliding into the driver's POV)
  - Paint finish switcher and minimal showroom HUD with **Reset View**

## Local Development

```bash
npm install
npm run dev
```

## Build & Update GitHub Pages

```bash
npm run build
cp dist/index.html docs/index.html
```
