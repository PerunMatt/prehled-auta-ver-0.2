import { GARAGE_CATEGORIES, computeCombinedStats } from './parts/registry.js';
import { PAINT_PRESETS } from './materials.js';

/**
 * Rocket League Garage-inspired Categorized Customization Menu Controller.
 * Creates DOM controls once and toggles classes in place (zero innerHTML thrashing on clicks)
 * so UI hover/selection never causes unnecessary reflows or 3D scene re-renders.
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
  let renderedItemsTabId = null;
  let drawerOpen = true;

  const tabBtns = new Map();
  const paintBtns = new Map();
  const itemBtns = new Map();

  // Build category tabs once
  for (const cat of GARAGE_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'garage-tab';
    btn.dataset.category = cat.id;
    btn.textContent = cat.label;
    btn.addEventListener('click', () => {
      if (activeTabId === cat.id) return;
      activeTabId = cat.id;
      syncTabs();
      syncItems();
    });
    tabsEl.appendChild(btn);
    tabBtns.set(cat.id, btn);
  }

  // Build paint swatches once
  for (const preset of PAINT_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'paint-swatch';
    btn.style.backgroundColor = `#${preset.color.toString(16).padStart(6, '0')}`;
    btn.title = preset.name;
    btn.setAttribute('aria-label', preset.name);
    btn.addEventListener('click', () => {
      onSelectPaint(preset.id);
      syncPaintSwatches();
    });
    paintSwatchesEl.appendChild(btn);
    paintBtns.set(preset.id, btn);
  }

  function syncTabs() {
    for (const [catId, btn] of tabBtns.entries()) {
      btn.classList.toggle('is-active', catId === activeTabId);
    }
  }

  function syncItems() {
    const cat = GARAGE_CATEGORIES.find((c) => c.id === activeTabId);
    if (!cat) return;
    const cfg = getConfig();
    const selectedId = cfg[cat.stateKey];

    // Only rebuild item grid when switching tabs; within a tab just toggle .is-active
    if (renderedItemsTabId !== cat.id) {
      renderedItemsTabId = cat.id;
      itemBtns.clear();
      gridEl.textContent = '';

      const frag = document.createDocumentFragment();
      for (const item of cat.items) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `garage-item${item.id === selectedId ? ' is-active' : ''}`;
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
          syncItemActiveStates(cat);
          syncStats();
        });
        frag.appendChild(card);
        itemBtns.set(item.id, card);
      }
      gridEl.appendChild(frag);
    } else {
      syncItemActiveStates(cat);
    }

    // Show Rev / Engine Sound preview bar only on Engines tab
    soundBarEl.classList.toggle('is-hidden', !cat.hasSoundPreview);
  }

  function syncItemActiveStates(cat) {
    const selectedId = getConfig()[cat.stateKey];
    for (const [itemId, card] of itemBtns.entries()) {
      card.classList.toggle('is-active', itemId === selectedId);
    }
  }

  function syncStats() {
    const stats = computeCombinedStats(getConfig());
    statPowerBar.style.width = `${stats.power}%`;
    statGripBar.style.width = `${stats.grip}%`;
    statAeroBar.style.width = `${stats.aero}%`;
    statPowerVal.textContent = String(stats.power);
    statGripVal.textContent = String(stats.grip);
    statAeroVal.textContent = String(stats.aero);
  }

  function syncPaintSwatches() {
    const cfg = getConfig();
    const activePreset = PAINT_PRESETS.find((p) => p.id === cfg.paintId) || PAINT_PRESETS[0];
    paintNameEl.textContent = activePreset.name;
    for (const [presetId, btn] of paintBtns.entries()) {
      btn.classList.toggle('is-active', presetId === cfg.paintId);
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
    syncTabs();
    syncItems();
    syncStats();
    syncPaintSwatches();
    updateSoundButton();
  }

  syncAll();

  return {
    syncAll,
    selectTab: (tabId) => {
      if (activeTabId === tabId) return;
      activeTabId = tabId;
      syncTabs();
      syncItems();
    }
  };
}
