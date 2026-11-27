(function (root) {
  'use strict';

  function createOverlay({ normalize, onToggleAuto, onTogglePause, onAddQuickWord }) {
    if (document.getElementById('krill-tool-hud')) return null;

    const hud = document.createElement('div');
    hud.id = 'krill-tool-hud';
    hud.innerHTML = `
      <div class="kt-header" id="kt-drag-handle">
        <span class="kt-title">KRILL RED/GOLD</span>
        <div class="kt-controls">
          <button type="button" class="kt-btn" id="kt-btn-auto">AUTO: ON</button>
          <button type="button" class="kt-btn off" id="kt-btn-pause">PAUSE</button>
        </div>
      </div>
      <div class="kt-body">
        <div class="kt-prompt" id="kt-prompt">Waiting for prompt...</div>
        <div class="kt-stats">
          <span id="kt-count">Hits: 0 (0 R/G)</span>
          <span id="kt-queue">Q: 0 | 285ms</span>
        </div>
        <div class="kt-status" id="kt-status">Idle (Alt+A to pause)</div>
        <div class="kt-hits" id="kt-hits"></div>
        <form class="kt-quick-add" id="kt-quick-form">
          <input type="text" id="kt-quick-input" placeholder="+ Add trick to this prompt..." />
          <button type="submit" class="kt-btn">+</button>
        </form>
      </div>
    `;
    document.body.appendChild(hud);

    const btnAuto = hud.querySelector('#kt-btn-auto');
    const btnPause = hud.querySelector('#kt-btn-pause');
    const promptEl = hud.querySelector('#kt-prompt');
    const countEl = hud.querySelector('#kt-count');
    const queueEl = hud.querySelector('#kt-queue');
    const statusEl = hud.querySelector('#kt-status');
    const hitsEl = hud.querySelector('#kt-hits');
    const quickForm = hud.querySelector('#kt-quick-form');
    const quickInput = hud.querySelector('#kt-quick-input');
    const handle = hud.querySelector('#kt-drag-handle');

    btnAuto.addEventListener('click', onToggleAuto);
    btnPause.addEventListener('click', onTogglePause);
    quickForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = quickInput.value.trim();
      if (!val) return;
      onAddQuickWord(val);
      quickInput.value = '';
    });

    // Lightweight drag support
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;
    handle.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      dragging = true;
      const rect = hud.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      hud.style.left = `${Math.max(0, e.clientX - offsetX)}px`;
      hud.style.top = `${Math.max(0, e.clientY - offsetY)}px`;
      hud.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    function update(state) {
      btnAuto.textContent = state.autoEnabled ? 'AUTO: ON' : 'AUTO: OFF';
      btnAuto.className = state.autoEnabled ? 'kt-btn' : 'kt-btn off';
      btnPause.textContent = state.paused ? 'RESUME' : 'PAUSE';
      btnPause.className = state.paused ? 'kt-btn pause' : 'kt-btn off';

      promptEl.textContent = state.prompt || 'Waiting for prompt...';
      countEl.textContent = `Hits: ${state.countedCount} (${state.highTierCount} R/G)`;
      queueEl.textContent = `Q: ${state.queueLen} | ${state.delayMs}ms`;
      statusEl.textContent = state.statusText;

      hitsEl.innerHTML = '';
      for (const hit of state.recentHits || []) {
        const meta = normalize.TIER_META[hit.tier] || normalize.TIER_META.rare;
        const chip = document.createElement('span');
        chip.className = 'kt-chip';
        chip.style.color = meta.color;
        chip.textContent = `${hit.word} (${hit.points})`;
        hitsEl.appendChild(chip);
      }
    }

    return { update };
  }

  root.KrillTool = root.KrillTool || {};
  root.KrillTool.overlay = { createOverlay };
})(typeof globalThis !== 'undefined' ? globalThis : this);
