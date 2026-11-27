/* global importScripts, chrome */
importScripts('../shared/normalize.js', 'wiki-lookup.js', 'bank-storage.js');

const { bankStorage, wiki } = globalThis.KrillTool;
let cachedSeed = null;
let cachedBank = null;
let bankInitPromise = null;
let writeQueue = Promise.resolve();
let settingsQueue = Promise.resolve();

async function loadSeedData() {
  if (cachedSeed) return cachedSeed;
  try {
    const url = chrome.runtime.getURL('src/data/seed-bank.json');
    const res = await fetch(url);
    cachedSeed = await res.json();
  } catch {
    cachedSeed = { version: 1, categories: [] };
  }
  return cachedSeed;
}

async function getBank() {
  if (cachedBank && Array.isArray(cachedBank.categories)) return cachedBank;
  if (bankInitPromise) return bankInitPromise;

  bankInitPromise = (async () => {
    const [data, seed] = await Promise.all([
      chrome.storage.local.get(bankStorage.STORAGE_KEY_BANK),
      loadSeedData()
    ]);
    let bank = data[bankStorage.STORAGE_KEY_BANK];
    if (!bank || !Array.isArray(bank.categories)) {
      bank = bankStorage.createEmptyBank(seed);
      await chrome.storage.local.set({ [bankStorage.STORAGE_KEY_BANK]: bank });
    } else if (seed?.categories?.length && bank.seedVersion !== seed.version) {
      // Refresh built-in seed categories on version bump while preserving learned prompts & customTricks
      bank.categories = seed.categories;
      bank.seedVersion = seed.version;
      await chrome.storage.local.set({ [bankStorage.STORAGE_KEY_BANK]: bank });
    }
    cachedBank = bank;
    return cachedBank;
  })();

  try {
    return await bankInitPromise;
  } finally {
    bankInitPromise = null;
  }
}

function withBankWrite(mutator) {
  const run = writeQueue.then(async () => {
    const bank = await getBank();
    const next = (await mutator(bank)) || bank;
    await chrome.storage.local.set({ [bankStorage.STORAGE_KEY_BANK]: next });
    cachedBank = next;
    return next;
  });
  writeQueue = run.catch(() => {});
  return run;
}

async function getSettings() {
  const data = await chrome.storage.local.get(bankStorage.STORAGE_KEY_SETTINGS);
  return { ...bankStorage.DEFAULT_SETTINGS, ...(data[bankStorage.STORAGE_KEY_SETTINGS] || {}) };
}

function withSettingsWrite(patch) {
  const run = settingsQueue.then(async () => {
    const current = await getSettings();
    const next = { ...current, ...(patch || {}) };
    await chrome.storage.local.set({ [bankStorage.STORAGE_KEY_SETTINGS]: next });
    return next;
  });
  settingsQueue = run.catch(() => {});
  return run;
}

chrome.runtime.onInstalled.addListener(() => {
  getBank().catch(() => {});
});

async function handleMessage(msg) {
  switch (msg?.type) {
    case 'GET_CANDIDATES': {
      const bank = msg.promptText
        ? await withBankWrite((b) => bankStorage.registerPromptsInBank(b, [msg.promptText]))
        : await getBank();
      const settings = await getSettings();
      const candidates = bankStorage.queryBankCandidates(bank, msg.promptText || '');
      return { ok: true, candidates, settings };
    }
    case 'REGISTER_PROMPTS': {
      await withBankWrite((b) => bankStorage.registerPromptsInBank(b, msg.prompts));
      return { ok: true };
    }
    case 'HARVEST_RESULTS': {
      let learnedCount = 0;
      await withBankWrite((b) => {
        learnedCount = bankStorage.mergeCommunityHits(b, msg.items);
        return b;
      });
      return { ok: true, learnedCount };
    }
    case 'WIKI_LOOKUP': {
      const words = await wiki.lookupObscureAnswers(msg.topic || '');
      return { ok: true, words };
    }
    case 'RECORD_VERDICT': {
      await withBankWrite((b) => bankStorage.applyVerdictToBank(b, msg.promptText, msg.verdict));
      return { ok: true };
    }
    case 'BANK_GET_ALL': {
      const [bank, settings] = await Promise.all([getBank(), getSettings()]);
      return { ok: true, bank, settings };
    }
    case 'BANK_UPSERT_PROMPT': {
      const bank = await withBankWrite((b) => bankStorage.applyVerdictToBank(b, msg.promptText, {
        word: msg.word, tier: msg.tier || 'deepcut', points: Number(msg.points) || 85, accepted: true
      }));
      return { ok: true, bank };
    }
    case 'BANK_ADD_TRICK': {
      const bank = await withBankWrite((b) => {
        b.customTricks = b.customTricks || [];
        b.customTricks.push({
          id: `trick-${Date.now()}`,
          keyword: String(msg.keyword || '').trim(),
          words: String(msg.words || '').split(',').map((w) => w.trim()).filter(Boolean)
        });
        return b;
      });
      return { ok: true, bank };
    }
    case 'BANK_DELETE_PROMPT': {
      const bank = await withBankWrite((b) => {
        if (b.prompts && msg.key) delete b.prompts[msg.key];
        return b;
      });
      return { ok: true, bank };
    }
    case 'BANK_DELETE_TRICK': {
      const bank = await withBankWrite((b) => {
        b.customTricks = (b.customTricks || []).filter((t) => t.id !== msg.id);
        return b;
      });
      return { ok: true, bank };
    }
    case 'BANK_IMPORT': {
      const imported = msg.bank;
      if (!imported || typeof imported !== 'object') return { ok: false, error: 'Invalid JSON bank' };
      const bank = await withBankWrite((current) => ({
        version: 1,
        categories: Array.isArray(imported.categories) && imported.categories.length
          ? imported.categories : current.categories,
        prompts: msg.overwrite ? (imported.prompts || {}) : { ...current.prompts, ...(imported.prompts || {}) },
        customTricks: msg.overwrite
          ? (imported.customTricks || [])
          : [...(current.customTricks || []), ...(imported.customTricks || [])]
      }));
      return { ok: true, bank };
    }
    case 'BANK_RESET': {
      const seed = await loadSeedData();
      const bank = await withBankWrite(() => bankStorage.createEmptyBank(seed));
      return { ok: true, bank };
    }
    case 'SETTINGS_SET': {
      const settings = await withSettingsWrite(msg.settings);
      return { ok: true, settings };
    }
    default:
      return { ok: false, error: 'Unknown message type' };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  handleMessage(msg)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: err?.message || 'Internal error' }));
  return true;
});
