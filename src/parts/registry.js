/**
 * Central Extensible Garage Registry.
 * Add future customization categories (e.g., spoilers, decals, boosts) by appending
 * a new category entry to GARAGE_CATEGORIES and wiring a builder in carAssembler.js.
 */
export const GARAGE_CATEGORIES = [
  {
    id: 'bodies',
    label: 'Bodies',
    stateKey: 'bodyId',
    items: [
      {
        id: 'sports',
        name: 'Aero GT-8',
        archetype: 'Sports Coupe',
        badge: 'GT',
        accent: '#38bdf8',
        summary: 'Balanced low-drag grand tourer with sculpted fenders and panoramic roof.',
        stats: { power: 78, grip: 82, aero: 86 }
      },
      {
        id: 'muscle',
        name: 'Dominator V8',
        archetype: 'Widebody Muscle',
        badge: 'MUSCLE',
        accent: '#ef4444',
        summary: 'Broad squared shoulders, quad round lamps, rear louvers, and retro ducktail.',
        stats: { power: 92, grip: 70, aero: 66 }
      },
      {
        id: 'offroad',
        name: 'Apex Crawler',
        archetype: '4x4 Off-Road',
        badge: '4x4',
        accent: '#f59e0b',
        summary: 'Lifted high-clearance chassis, steel bull bar, roof LED bar, and rear roll cage.',
        stats: { power: 80, grip: 96, aero: 52 }
      },
      {
        id: 'supercar',
        name: 'Valkyrie Apex',
        archetype: 'Hypercar',
        badge: 'HYPER',
        accent: '#10b981',
        summary: 'Ultra-low wedge profile, swan-neck carbon GT wing, dorsal fin, and venturi diffuser.',
        stats: { power: 96, grip: 92, aero: 98 }
      }
    ]
  },
  {
    id: 'wheels',
    label: 'Wheels',
    stateKey: 'wheelId',
    items: [
      {
        id: 'street',
        name: 'Split-5 Forged',
        archetype: 'Street Alloy',
        badge: '20"',
        accent: '#cbd5e1',
        summary: 'Machined 10-spoke split Y-spokes with cross-drilled rotors and crimson calipers.',
        stats: { power: 0, grip: 80, aero: 78 }
      },
      {
        id: 'racing',
        name: 'Aero Center-Lock',
        archetype: 'Track Slick',
        badge: 'TRACK',
        accent: '#eab308',
        summary: 'Bronze 6-spoke motorsport rims, red center-lock nut, and amber slick stripes.',
        stats: { power: 0, grip: 94, aero: 90 }
      },
      {
        id: 'offroad',
        name: 'Baja Beadlock',
        archetype: 'Mud-Terrain',
        badge: 'KNOBBY',
        accent: '#f97316',
        summary: 'Oversized 3D knobby tread lugs with 12-bolt tactical steel beadlock rings.',
        stats: { power: 0, grip: 98, aero: 48 }
      },
      {
        id: 'scifi',
        name: 'Photon Ring',
        archetype: 'Sci-Fi Neon',
        badge: 'NEON',
        accent: '#38bdf8',
        summary: 'Glowing cyan energy rings, stealth aero turbine blades, and illuminated tread.',
        stats: { power: 0, grip: 88, aero: 95 }
      },
      {
        id: 'classic',
        name: 'Magnum Deep-Dish',
        archetype: 'Classic Chrome',
        badge: 'CHROME',
        accent: '#f8fafc',
        summary: 'Mirror-chrome 5-spoke deep-dish barrels paired with classic whitewall tires.',
        stats: { power: 0, grip: 74, aero: 68 }
      }
    ]
  },
  {
    id: 'engines',
    label: 'Engines',
    stateKey: 'engineId',
    hasSoundPreview: true,
    items: [
      {
        id: 'twin_turbo',
        name: '4.0L Bi-Turbo V8',
        archetype: 'Twin-Turbo',
        badge: 'TURBO',
        accent: '#38bdf8',
        summary: 'Carbon intake plenum, front-mount intercooler, and burnt-titanium quad exhausts.',
        stats: { power: 92, grip: 0, aero: 86 }
      },
      {
        id: 'supercharged_v8',
        name: '6.2L Blower V8',
        archetype: 'Supercharged',
        badge: 'BLOWER',
        accent: '#ef4444',
        summary: 'Towering exposed chrome triple-butterfly hood blower + quad wide-bore exhausts.',
        stats: { power: 98, grip: 0, aero: 68 }
      },
      {
        id: 'v6',
        name: '3.5L Twin-Cam V6',
        archetype: 'Naturally Aspirated',
        badge: 'V6',
        accent: '#60a5fa',
        summary: 'Lightweight high-revving 6-cylinder with silver intake runners and dual exhausts.',
        stats: { power: 78, grip: 0, aero: 84 }
      },
      {
        id: 'electric',
        name: 'Tri-Motor EV',
        archetype: 'Electric Drive',
        badge: 'EV',
        accent: '#22d3ee',
        summary: 'Zero-exhaust aero diffuser, glowing cyan HV power core, and illuminated trim strips.',
        stats: { power: 96, grip: 0, aero: 96 }
      }
    ]
  }
];

export function getItemById(categoryId, itemId) {
  const cat = GARAGE_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return null;
  return cat.items.find((i) => i.id === itemId) || cat.items[0];
}

export function computeCombinedStats({ bodyId, wheelId, engineId }) {
  const b = getItemById('bodies', bodyId)?.stats || { power: 80, grip: 80, aero: 80 };
  const w = getItemById('wheels', wheelId)?.stats || { grip: 80, aero: 80 };
  const e = getItemById('engines', engineId)?.stats || { power: 80, aero: 80 };
  return {
    power: Math.round(b.power * 0.40 + e.power * 0.60),
    grip: Math.round(b.grip * 0.45 + w.grip * 0.55),
    aero: Math.round(b.aero * 0.50 + w.aero * 0.25 + e.aero * 0.25)
  };
}
