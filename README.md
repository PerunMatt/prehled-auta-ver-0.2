# přehled auta ver 0.2 — AERO GARAGE 3D Car Customizer

Interactive Rocket League-inspired 3D car customization garage built with **Three.js** and `OrbitControls`.

**Live GitHub Pages Demo:** https://perunmatt.github.io/prehled-auta-ver-0.2/

## Garage Customization System

- **Categorized Garage UI** (`src/garageUI.js`, `src/parts/registry.js`):
  - Tabbed overlay menu (**Bodies**, **Wheels**, **Engines**) with instant live 3D swapping, dynamic **Power / Grip / Aero** stat bars, 7 paint finishes, and a **Hide Garage** toggle for unobstructed inspection.
- **4 Swappable Car Bodies** (`src/parts/bodies.js`):
  - **Aero GT-8** (Sports Coupe)
  - **Dominator V8** (Classic Widebody Muscle with quad round lamps & rear louvers)
  - **Apex Crawler** (Lifted 4×4 Off-Road Baja Truck with steel bull bar, rally fog pods, roof LED bar & roll cage)
  - **Valkyrie Apex** (Low-Slung Hypercar with swan-neck carbon GT wing & dorsal shark fin)
- **5 Swappable Wheel Styles** (`src/parts/wheels.js`):
  - **Split-5 Forged** (Street), **Aero Center-Lock** (Track Slick), **Baja Beadlock** (3D Knobby Off-Road), **Photon Ring** (Sci-Fi Glowing Neon), and **Magnum Deep-Dish** (Classic Chrome Whitewall) — automatically aligned flush to the floor on every car body.
- **4 Swappable Engine Packages + Web Audio Rev Previews** (`src/parts/engines.js`, `src/sound.js`):
  - **4.0L Bi-Turbo V8** (front intercooler + burnt-titanium quad exhausts), **6.2L Blower V8** (exposed chrome triple-butterfly hood blower + quad exhausts), **3.5L Twin-Cam V6** (dual exhausts), and **Tri-Motor EV** (glowing cyan HV power core + illuminated aero accents, zero exhausts) — each with a synthesized engine sound preview.
- **360° Orbit Inspection & Choreographed POIs** (`src/main.js`, `src/carAssembler.js`):
  - Clickable 3D hotspots + bottom navigation dock (`Exterior 360°`, `Wheel & Brakes`, `Engine Bay`, `Driver's Interior`) with articulated rear-hinged hood and front-hinged doors.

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
