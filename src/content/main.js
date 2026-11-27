/* global chrome */
(function (root) {
  'use strict';

  const { normalize, constraints, tricks, dom, harvester, runner, overlay } = root.KrillTool;

  function sendMessage(msg) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (res) => {
          if (chrome.runtime.lastError) return resolve({ ok: false, error: chrome.runtime.lastError.message });
          resolve(res || { ok: false });
        });
      } catch (err) {
        resolve({ ok: false, error: err?.message || 'Context invalidated' });
      }
    });
  }

  let localSeedPromise = null;
  async function loadLocalFallbackCandidates(promptText) {
    try {
      if (!localSeedPromise) {
        localSeedPromise = fetch(chrome.runtime.getURL('src/data/seed-bank.json')).then((r) => r.json());
      }
      const seed = await localSeedPromise;
      const pKey = normalize.normalizePromptKey(promptText);
      const out = [];
      for (const cat of seed?.categories || []) {
        const hasKw = (cat.keywords || []).some((kw) => new RegExp(`(?:^|\\s)${normalize.normalizePromptKey(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(pKey));
        if (!hasKw) continue;
        const excluded = (cat.excludeKeywords || []).some((kw) => new RegExp(`(?:^|\\s)${normalize.normalizePromptKey(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(pKey));
        if (excluded) continue;
        for (const ans of cat.answers || []) out.push({ word: ans.word, tier: ans.tier, source: `seed:${cat.id}` });
      }
      return out;
    } catch {
      return [];
    }
  }

  let hud = null;
  let lastPrompt = '';
  let lastActivePrompt = '';

  const autoRunner = new runner.AutoRunner({
    normalize, constraints, tricks, dom, sendMessage,
    fallbackCandidates: loadLocalFallbackCandidates,
    onStateChange: (state) => hud?.update(state)
  });

  const promptHarvester = new harvester.PromptHarvester({
    normalize,
    tricks,
    sendMessage,
    onHarvested: (learnedCount) => {
      autoRunner.statusText = `Harvested +${learnedCount} room answers!`;
      autoRunner.emitState();
    }
  });

  hud = overlay.createOverlay({
    normalize,
    onToggleAuto: () => {
      const next = !autoRunner.autoEnabled;
      autoRunner.setAutoEnabled(next);
      sendMessage({ type: 'SETTINGS_SET', settings: { autoEnabled: next } });
    },
    onTogglePause: () => autoRunner.togglePause(),
    onAddQuickWord: (word) => {
      if (!autoRunner.currentPrompt) return;
      autoRunner.enqueueCandidates([{ word, tier: 'deepcut', source: 'manual', score: 115 }], true);
      sendMessage({
        type: 'BANK_UPSERT_PROMPT', promptText: autoRunner.currentPrompt,
        word, tier: 'deepcut', points: 85
      });
      if (autoRunner.autoEnabled && !autoRunner.paused) autoRunner.scheduleNext(50);
    }
  });

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== 'KRILL_TOOL_PAGE') return;
    const { type, payload } = event.data;
    if (type === 'ANSWER_RESULT') autoRunner.onAnswerResult(payload);
    else if (type === 'LINEUP') promptHarvester.onLineup(payload);
    else if (type === 'RESULTS') promptHarvester.onResults(payload);
  });

  // Drain any LINEUP/RESULTS events buffered by page-hook.js before document_idle
  window.postMessage({ source: 'KRILL_TOOL_ISOLATED', type: 'READY' }, '*');

  function checkPrompt() {
    const prompt = dom.getCurrentPromptText();
    if (!prompt) {
      if (lastActivePrompt) promptHarvester.harvestRevealDom(lastActivePrompt);
      if (lastPrompt) {
        lastPrompt = '';
        autoRunner.onRoundEnded();
      }
      return;
    }
    lastActivePrompt = prompt;
    if (prompt !== lastPrompt) {
      lastPrompt = prompt;
      autoRunner.onPromptChanged(prompt);
    }
  }

  sendMessage({ type: 'BANK_GET_ALL' }).then((res) => {
    if (res?.settings) autoRunner.applySettings(res.settings);
    checkPrompt();
    const observer = new MutationObserver((mutations) => {
      if (mutations.every((m) => m.target?.closest?.('#krill-tool-hud'))) return;
      checkPrompt();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(checkPrompt, 350);
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      autoRunner.togglePause();
    }
  });
})(globalThis);
