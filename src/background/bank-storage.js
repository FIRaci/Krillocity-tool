(function (root) {
  'use strict';

  const STORAGE_KEY_BANK = 'krillToolBankV1';
  const STORAGE_KEY_SETTINGS = 'krillToolSettingsV1';

  const DEFAULT_SETTINGS = {
    autoEnabled: true,
    baseDelayMs: 285,
    maxPerPrompt: 30,
    wikiLookupEnabled: true,
    goldRedOnlyFromBank: false
  };

  function getHelpers() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        normalize: require('../shared/normalize.js'),
        constraints: require('../shared/constraint-filter.js')
      };
    }
    return {
      normalize: root.KrillTool.normalize,
      constraints: root.KrillTool.constraints
    };
  }

  function createEmptyBank(seedData, communityData) {
    const bank = {
      version: 1,
      seedVersion: seedData?.version || 1,
      communityVersion: communityData?.version || 0,
      categories: seedData?.categories || [],
      prompts: {},
      customTricks: []
    };
    if (communityData?.prompts) mergeCommunityPromptMap(bank, communityData.prompts);
    return bank;
  }

  function ensurePromptRecord(bank, promptText) {
    const { normalize } = getHelpers();
    const pKey = normalize.normalizePromptKey(promptText);
    if (!pKey) return null;
    bank.prompts = bank.prompts || {};
    if (!bank.prompts[pKey]) {
      bank.prompts[pKey] = { prompt: promptText, hits: [], rejected: [], updatedAt: Date.now() };
    } else if (promptText && !bank.prompts[pKey].prompt) {
      bank.prompts[pKey].prompt = promptText;
    }
    return bank.prompts[pKey];
  }

  function registerPromptsInBank(bank, promptTexts) {
    for (const txt of promptTexts || []) {
      const clean = String(txt ?? '').trim();
      if (clean) ensurePromptRecord(bank, clean);
    }
    return bank;
  }

  function hasWholeKeyword(pKey, kwNorm) {
    if (!kwNorm) return false;
    const escaped = kwNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(pKey);
  }

  function queryBankCandidates(bank, promptText) {
    const { normalize, constraints } = getHelpers();
    const { normalizeAnswer, normalizePromptKey, getTierScore } = normalize;
    const pKey = normalizePromptKey(promptText);
    const entry = bank?.prompts?.[pKey];
    const parsedConstraints = constraints.parsePromptConstraints(promptText);

    const rejectedSet = new Set((entry?.rejected || []).map(normalizeAnswer));
    const map = new Map();

    for (const item of entry?.hits || []) {
      const norm = normalizeAnswer(item.word);
      if (!norm || rejectedSet.has(norm)) continue;
      const score = getTierScore(item.tier) + 20;
      const prev = map.get(norm);
      if (!prev || score > prev.score) {
        map.set(norm, { word: item.word, tier: item.tier, source: 'learned', score });
      }
    }

    for (const trick of bank?.customTricks || []) {
      const kw = normalizePromptKey(trick.keyword);
      if (kw && hasWholeKeyword(pKey, kw)) {
        for (const w of trick.words || []) {
          const norm = normalizeAnswer(w);
          if (!norm || rejectedSet.has(norm) || map.has(norm)) continue;
          if (!constraints.matchesPromptConstraints(w, parsedConstraints)) continue;
          map.set(norm, { word: w, tier: 'deepcut', source: 'custom', score: 92 });
        }
      }
    }

    for (const cat of bank?.categories || []) {
      const matched = (cat.keywords || []).some((kw) => hasWholeKeyword(pKey, normalizePromptKey(kw)));
      if (!matched) continue;
      const excluded = (cat.excludeKeywords || []).some((kw) => hasWholeKeyword(pKey, normalizePromptKey(kw)));
      if (excluded) continue;

      const boost = Number(cat.priorityBoost) || 0;
      for (const ans of cat.answers || []) {
        const norm = normalizeAnswer(ans.word);
        if (!norm || rejectedSet.has(norm)) continue;
        if (!constraints.matchesPromptConstraints(ans.word, parsedConstraints)) continue;
        const score = getTierScore(ans.tier) + boost;
        const prev = map.get(norm);
        if (!prev || score > prev.score) {
          map.set(norm, { word: ans.word, tier: ans.tier || 'rare', source: `seed:${cat.id}`, score });
        }
      }
    }

    return [...map.values()].sort((a, b) => b.score - a.score);
  }

  function applyVerdictToBank(bank, promptText, verdict) {
    const { normalize } = getHelpers();
    const { normalizeAnswer, getTierScore } = normalize;
    if (!verdict?.word) return bank;
    const record = ensurePromptRecord(bank, promptText);
    if (!record) return bank;

    record.prompt = promptText;
    record.updatedAt = Date.now();
    const norm = normalizeAnswer(verdict.word);
    if (!norm) return bank;

    if (verdict.accepted) {
      if (record.rejected?.length) {
        record.rejected = record.rejected.filter((w) => normalizeAnswer(w) !== norm);
      }
      const idx = record.hits.findIndex((h) => normalizeAnswer(h.word) === norm);
      const nextItem = { word: verdict.word, tier: verdict.tier || 'rare', points: Number(verdict.points) || 0 };
      if (idx >= 0) {
        if (getTierScore(nextItem.tier) >= getTierScore(record.hits[idx].tier)) record.hits[idx] = nextItem;
      } else {
        record.hits.push(nextItem);
      }
      record.hits.sort((a, b) => getTierScore(b.tier) - getTierScore(a.tier));
    } else if (verdict.rejectPermanent) {
      const rejSet = new Set(record.rejected.map(normalizeAnswer));
      if (!rejSet.has(norm)) record.rejected.push(verdict.word);
    }
    return bank;
  }

  function mergeCommunityHits(bank, items) {
    const { normalize } = getHelpers();
    const { normalizeAnswer, normalizePromptKey, getTierScore } = normalize;
    let learnedCount = 0;
    for (const item of items || []) {
      if (!item || typeof item !== 'object' || item.tier === 'miss') continue;
      const pKey = normalizePromptKey(item.promptText);
      const norm = normalizeAnswer(item.word);
      if (!pKey || !norm) continue;
      const before = bank?.prompts?.[pKey]?.hits?.find((h) => normalizeAnswer(h.word) === norm);
      const beforeScore = before ? getTierScore(before.tier) : -1;
      applyVerdictToBank(bank, item.promptText, {
        word: item.word, tier: item.tier || 'rare', points: Number(item.points) || 0, accepted: true
      });
      if (getTierScore(item.tier || 'rare') > beforeScore) learnedCount += 1;
    }
    return learnedCount;
  }

  function mergeCommunityPromptMap(bank, promptMap) {
    for (const entry of Object.values(promptMap || {})) {
      if (!entry?.prompt) continue;
      ensurePromptRecord(bank, entry.prompt);
      mergeCommunityHits(bank, (entry.hits || []).map((h) => ({ ...h, promptText: entry.prompt })));
      for (const rej of entry.rejected || []) {
        applyVerdictToBank(bank, entry.prompt, { word: rej, accepted: false, rejectPermanent: true });
      }
    }
    return bank;
  }

  const api = {
    STORAGE_KEY_BANK, STORAGE_KEY_SETTINGS, DEFAULT_SETTINGS,
    createEmptyBank, registerPromptsInBank, queryBankCandidates,
    applyVerdictToBank, mergeCommunityHits, mergeCommunityPromptMap
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.bankStorage = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
