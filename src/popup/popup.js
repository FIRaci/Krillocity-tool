/* global chrome */
(function () {
  'use strict';

  const optAuto = document.getElementById('opt-auto');
  const optWiki = document.getElementById('opt-wiki');
  const optRgOnly = document.getElementById('opt-rg-only');
  const optDelay = document.getElementById('opt-delay');
  const optMax = document.getElementById('opt-max');
  const statsPill = document.getElementById('stats-pill');
  const trickForm = document.getElementById('trick-form');
  const trickKw = document.getElementById('trick-kw');
  const trickWords = document.getElementById('trick-words');
  const trickMode = document.getElementById('trick-mode');
  const tierFilter = document.getElementById('tier-filter');
  const searchBox = document.getElementById('search-box');
  const bankList = document.getElementById('bank-list');
  const btnExport = document.getElementById('btn-export');
  const fileImport = document.getElementById('file-import');
  const btnReset = document.getElementById('btn-reset');

  const state = { bank: null, settings: null };

  function send(msg) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (res) => {
          if (chrome.runtime.lastError) return resolve({ ok: false, error: chrome.runtime.lastError.message });
          resolve(res || { ok: false });
        });
      } catch (err) {
        resolve({ ok: false, error: err?.message });
      }
    });
  }

  function render() {
    const { bank, settings } = state;
    if (!bank) return;

    optAuto.checked = settings?.autoEnabled !== false;
    optWiki.checked = settings?.wikiLookupEnabled !== false;
    optRgOnly.checked = Boolean(settings?.goldRedOnlyFromBank);
    optDelay.value = settings?.baseDelayMs || 285;
    optMax.value = settings?.maxPerPrompt || 30;

    const promptEntries = Object.values(bank.prompts || {});
    const learnedCount = promptEntries.length;
    const totalHits = promptEntries.reduce((sum, p) => sum + (p.hits?.length || 0), 0);
    const trickCount = (bank.customTricks || []).length;
    statsPill.textContent = `${learnedCount} prompts | ${totalHits} hits | ${trickCount} tricks`;

    const q = searchBox.value.trim().toLowerCase();
    const tf = tierFilter.value;
    bankList.innerHTML = '';

    if (tf === 'all' || tf === 'tricks') {
      for (const trick of bank.customTricks || []) {
        const text = `${trick.keyword} ${trick.words.join(' ')}`.toLowerCase();
        if (q && !text.includes(q)) continue;
        bankList.appendChild(makeEntry(
          `[Trick] ${trick.keyword}`, trick.words.join(', '),
          () => send({ type: 'BANK_DELETE_TRICK', id: trick.id }).then(reload),
          () => { trickKw.value = trick.keyword; trickWords.value = trick.words.join(', '); trickMode.value = 'trick'; }
        ));
      }
    }

    if (tf !== 'tricks' && tf !== 'seed') {
      for (const [key, entry] of Object.entries(bank.prompts || {})) {
        const hits = (entry.hits || []).filter((h) => tf === 'all' || h.tier === tf);
        if (tf !== 'all' && !hits.length) continue;
        const wordsStr = hits.map((h) => `${h.word} (${h.tier})`).join(', ');
        if (q && !`${entry.prompt} ${wordsStr}`.toLowerCase().includes(q)) continue;
        bankList.appendChild(makeEntry(
          entry.prompt || key, wordsStr || '(no hits yet)',
          () => send({ type: 'BANK_DELETE_PROMPT', key }).then(reload),
          () => { trickKw.value = entry.prompt || key; trickWords.value = ''; trickMode.value = 'deepcut'; trickWords.focus(); }
        ));
      }
    }

    if (tf === 'all' || tf === 'seed') {
      for (const cat of bank.categories || []) {
        const wordsStr = (cat.answers || []).map((a) => a.word).join(', ');
        if (q && !`${cat.id} ${cat.keywords.join(' ')} ${wordsStr}`.toLowerCase().includes(q)) continue;
        bankList.appendChild(makeEntry(
          `[Seed] ${cat.id} (${cat.answers.length})`,
          wordsStr.slice(0, 180) + (wordsStr.length > 180 ? '...' : '')
        ));
      }
    }
  }

  function makeEntry(title, body, onDelete, onEdit) {
    const div = document.createElement('div');
    div.className = 'entry';
    const top = document.createElement('div');
    top.className = 'entry-top';
    const span = document.createElement('span');
    span.textContent = title;
    top.appendChild(span);
    const btns = document.createElement('span');
    if (onEdit) {
      const ed = document.createElement('button');
      ed.className = 'del-btn';
      ed.style.color = '#ffd166';
      ed.textContent = 'edit';
      ed.addEventListener('click', onEdit);
      btns.appendChild(ed);
    }
    if (onDelete) {
      const del = document.createElement('button');
      del.className = 'del-btn';
      del.textContent = 'x';
      del.addEventListener('click', onDelete);
      btns.appendChild(del);
    }
    top.appendChild(btns);
    const words = document.createElement('div');
    words.className = 'entry-words';
    words.textContent = body;
    div.append(top, words);
    return div;
  }

  async function reload() {
    const res = await send({ type: 'BANK_GET_ALL' });
    if (res?.ok) {
      state.bank = res.bank;
      state.settings = res.settings;
      render();
    }
  }

  function saveSettings() {
    send({
      type: 'SETTINGS_SET',
      settings: {
        autoEnabled: optAuto.checked,
        wikiLookupEnabled: optWiki.checked,
        goldRedOnlyFromBank: optRgOnly.checked,
        baseDelayMs: Math.max(250, Number(optDelay.value) || 285),
        maxPerPrompt: Math.max(1, Number(optMax.value) || 30)
      }
    }).then(reload);
  }

  [optAuto, optWiki, optRgOnly, optDelay, optMax].forEach((el) => el.addEventListener('change', saveSettings));
  [searchBox, tierFilter].forEach((el) => el.addEventListener('input', render));

  trickForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mode = trickMode.value;
    if (mode === 'trick') {
      await send({ type: 'BANK_ADD_TRICK', keyword: trickKw.value, words: trickWords.value });
    } else {
      const ptsMap = { krillion: 100, deepcut: 85, rare: 60 };
      for (const word of trickWords.value.split(',').map((w) => w.trim()).filter(Boolean)) {
        await send({ type: 'BANK_UPSERT_PROMPT', promptText: trickKw.value, word, tier: mode, points: ptsMap[mode] || 60 });
      }
    }
    trickKw.value = '';
    trickWords.value = '';
    reload();
  });

  btnExport.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.bank, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krillocity-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  fileImport.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      await send({ type: 'BANK_IMPORT', bank: parsed, overwrite: false });
      reload();
    } catch {
      statsPill.textContent = 'Invalid JSON!';
    }
  });

  btnReset.addEventListener('click', () => {
    if (!window.confirm('Reset learned bank & tricks back to defaults?')) return;
    send({ type: 'BANK_RESET' }).then(reload);
  });

  reload();
})();
