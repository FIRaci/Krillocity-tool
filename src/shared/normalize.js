(function (root) {
  'use strict';

  const LEADING_RE = /^(?:a|an|the)\s+/;
  const TRAILING_RE = /\s+(?:the|a|an|i|me|my|lol|idk)$/;

  /**
   * Normalize an answer string identically to Krillocity's client deduplication:
   * strips accents via NFD, normalizes punctuation/whitespace, and trims common filler words.
   * @param {string} raw
   * @returns {string}
   */
  function normalizeAnswer(raw) {
    let s = String(raw ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .replace(/[‘’‛′]/g, "'")
      .replace(/[–—−]/g, '-')
      .replace(/[.'`]/g, '')
      .replace(/[^a-z0-9\s-]+/g, ' ')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    s = s.replace(LEADING_RE, '').trim();
    for (let i = 0; i < 3; i++) {
      const next = s.replace(TRAILING_RE, '').trim();
      if (next === s || next.length < 2) break;
      s = next;
    }
    return s;
  }

  /**
   * Normalize a prompt text into a stable lookup key.
   * @param {string} promptText
   * @returns {string}
   */
  function normalizePromptKey(promptText) {
    return String(promptText ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Priority weights (higher = submitted earlier). */
  const TIER_PRIORITY = {
    krillion: 100,
    deepcut: 90,
    rare: 75,
    schooler: 40,
    tooclever: 25,
    plankton: 10,
    unknown: 50,
    miss: 0
  };

  /** Display metadata matching Krillocity's official tier palette. */
  const TIER_META = {
    krillion: { label: '1 IN A KRILLION', color: '#ffd166', isGoldOrRed: true },
    deepcut: { label: 'DEEP CUT', color: '#ff5252', isGoldOrRed: true },
    rare: { label: 'RARE', color: '#ff9f43', isGoldOrRed: true },
    schooler: { label: 'SCHOOLER', color: '#5ad07a', isGoldOrRed: false },
    tooclever: { label: 'TOO CLEVER', color: '#4de3ff', isGoldOrRed: false },
    plankton: { label: 'PLANKTON', color: '#5b87f5', isGoldOrRed: false },
    miss: { label: 'NO CATCH', color: '#94a3b8', isGoldOrRed: false }
  };

  function isGoldOrRedTier(tier) {
    return tier === 'krillion' || tier === 'deepcut' || tier === 'rare';
  }

  function getTierScore(tier) {
    return TIER_PRIORITY[tier] ?? TIER_PRIORITY.unknown;
  }

  /**
   * Map Krillocity per-word point score [10, 15, 30, 60, 85, 100] to tier ID.
   * @param {number} points
   * @returns {string}
   */
  function pointsToTier(points) {
    const p = Number(points) || 0;
    if (p >= 100) return 'krillion';
    if (p >= 85) return 'deepcut';
    if (p >= 60) return 'rare';
    if (p >= 30) return 'schooler';
    if (p >= 15) return 'tooclever';
    if (p > 0) return 'plankton';
    return 'miss';
  }

  const api = {
    normalizeAnswer,
    normalizePromptKey,
    TIER_PRIORITY,
    TIER_META,
    isGoldOrRedTier,
    getTierScore,
    pointsToTier
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.KrillTool = root.KrillTool || {};
    root.KrillTool.normalize = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
