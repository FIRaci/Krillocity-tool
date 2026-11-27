(function (root) {
  'use strict';

  const VALID_TIERS = new Set(['krillion', 'deepcut', 'rare', 'schooler', 'tooclever', 'plankton']);

  /**
   * Harvests full race lineups and all other racers' top answers from /results and .kb-reveal DOM.
   */
  class PromptHarvester {
    constructor({ normalize, tricks, sendMessage, onHarvested }) {
      this.normalize = normalize;
      this.tricks = tricks || null;
      this.sendMessage = sendMessage;
      this.onHarvested = onHarvested || (() => {});
      this.lineups = new Map();
      this.pendingResults = new Map();
      this.seenSessionHits = new Set();
    }

    raceKey(room, race) {
      return `${room || 'default'}:${Number.isInteger(race) && race >= 0 ? race : -1}`;
    }

    rememberKey(dedupKey) {
      if (this.seenSessionHits.has(dedupKey)) return false;
      if (this.seenSessionHits.size >= 2500) this.seenSessionHits.clear();
      this.seenSessionHits.add(dedupKey);
      return true;
    }

    onLineup(payload) {
      const prompts = Array.isArray(payload?.prompts) ? payload.prompts : [];
      if (!prompts.length) return;

      const key = this.raceKey(payload.room, payload.race);
      this.lineups.set(key, prompts);
      if (this.lineups.size > 12) this.lineups.delete(this.lineups.keys().next().value);

      const texts = prompts
        .map((p) => (typeof p === 'string' ? p : p?.text || ''))
        .map((t) => t.trim())
        .filter(Boolean);
      if (texts.length) this.sendMessage({ type: 'REGISTER_PROMPTS', prompts: texts }).catch(() => {});

      const buffered = this.pendingResults.get(key);
      if (buffered) {
        this.pendingResults.delete(key);
        for (const resPayload of buffered) this.onResults(resPayload);
      }
    }

    onResults(payload) {
      const rows = Array.isArray(payload?.rows) ? payload.rows : [];
      if (!rows.length) return;

      const key = this.raceKey(payload.room, payload.race);
      const prompts = this.lineups.get(key);
      if (!prompts?.length) {
        if (payload.race >= 0) {
          const list = this.pendingResults.get(key) || [];
          list.push(payload);
          this.pendingResults.set(key, list.slice(-4));
          if (this.pendingResults.size > 6) this.pendingResults.delete(this.pendingResults.keys().next().value);
        }
        return;
      }

      const items = [];
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const slot = prompts[row.s];
        const promptText = (typeof slot === 'string' ? slot : slot?.text || '').trim();
        if (!promptText || !Array.isArray(row.w)) continue;

        for (let idx = 0; idx < row.w.length; idx++) {
          const word = String(row.w[idx] ?? '').trim();
          if (!word) continue;
          const hasV = Array.isArray(row.v) && idx < row.v.length && typeof row.v[idx] === 'number';
          const pts = hasV ? row.v[idx] : 0;
          if (hasV && pts <= 0) continue;

          const tier = hasV
            ? this.normalize.pointsToTier(pts)
            : (row.w.length === 1 && VALID_TIERS.has(row.b) ? row.b : 'rare');
          if (!VALID_TIERS.has(tier)) continue;

          const dedupKey = `${this.normalize.normalizePromptKey(promptText)}|${this.normalize.normalizeAnswer(word)}|${tier}`;
          if (!this.rememberKey(dedupKey)) continue;
          items.push({ promptText, word, tier, points: pts });
        }
      }

      if (items.length) this.flushItems(items);
    }

    harvestRevealDom(promptText) {
      const cleanPrompt = String(promptText ?? '').trim();
      if (!cleanPrompt || typeof document === 'undefined') return;
      const wordEls = document.querySelectorAll('.kb-reveal .kb-reveal-word');
      if (!wordEls.length) return;

      const items = [];
      for (const el of wordEls) {
        if (el.closest?.('[aria-hidden="true"]')) continue;
        const word = (el.textContent || '').trim();
        if (!word) continue;
        const styleAttr = el.getAttribute('style') || '';
        const tierMatch = styleAttr.match(/var\(--kr-tier-([a-z]+)\)/i);
        const tier = tierMatch ? tierMatch[1].toLowerCase() : 'rare';
        if (!VALID_TIERS.has(tier)) continue;

        const dedupKey = `${this.normalize.normalizePromptKey(cleanPrompt)}|${this.normalize.normalizeAnswer(word)}|${tier}`;
        if (!this.rememberKey(dedupKey)) continue;
        items.push({ promptText: cleanPrompt, word, tier, points: 0 });
      }

      if (items.length) this.flushItems(items);
    }

    flushItems(items) {
      this.sendMessage({ type: 'HARVEST_RESULTS', items })
        .then((res) => {
          if (res?.ok && res.learnedCount > 0) this.onHarvested(res.learnedCount, items.length);
        })
        .catch(() => {});
    }
  }

  const api = { PromptHarvester };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.harvester = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
