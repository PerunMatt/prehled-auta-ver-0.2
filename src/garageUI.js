import { GARAGE_CATEGORIES, computeCombinedStats } from './parts/registry.js';
import { PAINT_PRESETS } from './materials.js';

/**
 * Rocket League Garage-inspired Categorized Customization Menu Controller.
 * Renders category tabs (Bodies, Wheels, Engines), instant-swap item cards,
 * dynamic Power/Grip/Aero stat bars, paint swatches, and engine sound preview controls.
 */
export function initGarageUI({ getConfig, onSelectPart, onSelectPaint, onPreviewSound, onToggleSound, isSoundEnabled }) {
  const tabsEl = document.getElementById('garage-tabs');
  const gridEl = document.getElementById('garage-items');
  const soundBarEl = document.getElementById('engine-sound-bar');
  const revBtnEl = document.getElementById('btn-rev-engine');
  const muteBtnEl = document.getElementById('btn-toggle-sound');
  const garageDrawerEl = document.getElementById('garage-drawer');
  const drawerToggleBtn = document.getElementById('btn-toggle-garage');
  const paintSwatchesEl = document.getElementById('paint-swatches');
  const paintNameEl = document.getElementById('paint-name');

  const statPowerBar = document.getElementById('stat-power-bar');
  const statGripBar = document.getElementById('stat-grip-bar');
  const statAeroBar = document.getElementById('stat-aero-bar');
  const statPowerVal = document.getElementById('stat-power-val');
  const statGripVal = document.getElementById('stat-grip-val');
  const statAeroVal = document.getElementById('stat-aero-val');

  let activeTabId = GARAGE_CATEGORIES[0].id;
  let drawerOpen = true;

  function renderTabs() {
    tabsEl.innerHTML = '';
    for (const cat of GARAGE_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garage-tab${cat.id === activeTabId ? ' is-active' : ''}`;
      btn.dataset.category = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        activeTabId = cat.id;
        renderTabs();
        renderItems();
      });
      tabsEl.appendChild(btn);
    }
  }

  function renderItems() {
    const cat = GARAGE_CATEGORIES.find((c) => c.id === activeTabId);
    if (!cat) return;
    const cfg = getConfig();
    const selectedId = cfg[cat.stateKey];

    gridEl.innerHTML = '';
    for (const item of cat.items) {
      const active = item.id === selectedId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `garage-item${active ? ' is-active' : ''}`;
      card.dataset.category = cat.id;
      card.dataset.itemId = item.id;
      card.innerHTML = `
        <div class="garage-item-top">
          <span class="garage-item-dot" style="background:${item.accent}"></span>
          <span class="garage-item-badge">${item.badge}</span>
        </div>
        <div class="garage-item-name">${item.name}</div>
        <div class="garage-item-sub">${item.archetype}</div>
      `;
      card.addEventListener('click', () => {
        onSelectPart(cat.stateKey, item.id, cat.id);
        renderItems();
        renderStats();
      });
      gridEl.appendChild(card);
    }

    // Show Rev / Engine Sound preview bar only on Engines tab
    soundBarEl.classList.toggle('is-hidden', !cat.hasSoundPreview);
  }

  function renderStats() {
    const stats = computeCombinedStats(getConfig());
    statPowerBar.style.width = `${stats.power}%`;
    statGripBar.style.width = `${stats.grip}%`;
    statAeroBar.style.width = `${stats.aero}%`;
    statPowerVal.textContent = String(stats.power);
    statGripVal.textContent = String(stats.grip);
    statAeroVal.textContent = String(stats.aero);
  }

  function renderPaintSwatches() {
    const cfg = getConfig();
    paintSwatchesEl.innerHTML = '';
    for (const preset of PAINT_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `paint-swatch${preset.id === cfg.paintId ? ' is-active' : ''}`;
      btn.style.backgroundColor = `#${preset.color.toString(16).padStart(6, '0')}`;
      btn.title = preset.name;
      btn.setAttribute('aria-label', preset.name);
      btn.addEventListener('click', () => {
        onSelectPaint(preset.id);
        paintNameEl.textContent = preset.name;
        renderPaintSwatches();
      });
      paintSwatchesEl.appendChild(btn);
    }
  }

  function updateSoundButton() {
    const on = isSoundEnabled();
    muteBtnEl.textContent = on ? 'SFX: On' : 'SFX: Off';
    muteBtnEl.classList.toggle('is-muted', !on);
  }

  revBtnEl.addEventListener('click', () => onPreviewSound(getConfig().engineId));
  muteBtnEl.addEventListener('click', () => {
    onToggleSound();
    updateSoundButton();
  });

  drawerToggleBtn.addEventListener('click', () => {
    drawerOpen = !drawerOpen;
    garageDrawerEl.classList.toggle('is-collapsed', !drawerOpen);
    drawerToggleBtn.textContent = drawerOpen ? 'Hide Garage' : 'Open Garage';
  });

  function syncAll() {
    renderTabs();
    renderItems();
    renderStats();
    renderPaintSwatches();
    updateSoundButton();
  }

  syncAll();

  return {
    syncAll,
    selectTab: (tabId) => {
      activeTabId = tabId;
      renderTabs();
      renderItems();
    }
  };
}
