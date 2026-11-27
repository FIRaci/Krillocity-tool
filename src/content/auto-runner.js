(function (root) {
  'use strict';

  const CIRCUIT_MISS_LIMIT = 5;

  /**
   * Manages candidate queue, adaptive pacing, constraint filtering, source circuit-breaking, and verdict learning.
   */
  class AutoRunner {
    constructor({ normalize, constraints, tricks, dom, sendMessage, fallbackCandidates, onStateChange }) {
      this.normalize = normalize;
      this.constraints = constraints || null;
      this.tricks = tricks;
      this.dom = dom;
      this.sendMessage = sendMessage;
      this.fallbackCandidates = fallbackCandidates || (() => Promise.resolve([]));
      this.onStateChange = onStateChange || (() => {});

      this.autoEnabled = true;
      this.paused = false;
      this.baseDelayMs = 285;
      this.currentDelayMs = 285;
      this.maxPerPrompt = 30;
      this.wikiLookupEnabled = true;
      this.goldRedOnlyFromBank = false;

      this.currentPrompt = '';
      this.promptKey = '';
      this.activeConstraints = null;
      this.queue = [];
      this.triedNorms = new Set();
      this.sentSourceByNorm = new Map();
      this.sourceMissStreak = new Map();
      this.blockedSources = new Set();
      this.countedCount = 0;
      this.highTierCount = 0;
      this.shut = false;
      this.recentHits = [];
      this.timer = null;
      this.statusText = 'Waiting for prompt...';
    }

    applySettings(settings) {
      if (!settings) return;
      this.baseDelayMs = Number(settings.baseDelayMs) || 285;
      this.maxPerPrompt = Number(settings.maxPerPrompt) || 30;
      this.wikiLookupEnabled = settings.wikiLookupEnabled !== false;
      this.goldRedOnlyFromBank = Boolean(settings.goldRedOnlyFromBank);
      if (typeof settings.autoEnabled === 'boolean') this.setAutoEnabled(settings.autoEnabled);
    }

    setAutoEnabled(enabled) {
      this.autoEnabled = Boolean(enabled);
      this.emitState();
      if (this.autoEnabled && !this.paused && this.currentPrompt) this.scheduleNext(80);
      else this.stopTimer();
    }

    togglePause() {
      this.paused = !this.paused;
      this.emitState();
      if (!this.paused && this.autoEnabled && this.currentPrompt) this.scheduleNext(80);
      else this.stopTimer();
    }

    stopTimer() {
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    }

    onRoundEnded() {
      if (!this.currentPrompt) return;
      this.stopTimer();
      this.currentPrompt = '';
      this.promptKey = '';
      this.activeConstraints = null;
      this.queue = [];
      this.statusText = 'Waiting for next round...';
      this.emitState();
    }

    async onPromptChanged(promptText) {
      const clean = String(promptText ?? '').trim();
      const key = this.normalize.normalizePromptKey(clean);
      if (!clean || key === this.promptKey) return;

      this.stopTimer();
      Object.assign(this, {
        currentPrompt: clean, promptKey: key,
        activeConstraints: this.constraints ? this.constraints.parsePromptConstraints(clean) : null,
        queue: [], triedNorms: new Set(),
        sentSourceByNorm: new Map(), sourceMissStreak: new Map(), blockedSources: new Set(),
        countedCount: 0, highTierCount: 0, shut: false,
        currentDelayMs: this.baseDelayMs, recentHits: [], statusText: 'Loading candidates...'
      });
      this.emitState();
      this.enqueueCandidates(this.tricks.generateTrickAnswers(clean));

      let loadedFromSw = false;
      try {
        const res = await this.sendMessage({ type: 'GET_CANDIDATES', promptText: clean });
        if (this.promptKey !== key) return;
        if (res?.ok) {
          loadedFromSw = true;
          if (res.settings) {
            this.baseDelayMs = Number(res.settings.baseDelayMs) || 285;
            this.maxPerPrompt = Number(res.settings.maxPerPrompt) || 30;
            this.wikiLookupEnabled = res.settings.wikiLookupEnabled !== false;
            this.goldRedOnlyFromBank = Boolean(res.settings.goldRedOnlyFromBank);
          }
          if (Array.isArray(res.candidates)) {
            const list = this.goldRedOnlyFromBank
              ? res.candidates.filter((c) => this.normalize.isGoldOrRedTier(c.tier))
              : res.candidates;
            this.enqueueCandidates(list, true);
          }
        }
      } catch {}

      if (!loadedFromSw) {
        try {
          const fb = await this.fallbackCandidates(clean);
          if (this.promptKey !== key) return;
          if (Array.isArray(fb) && fb.length) this.enqueueCandidates(fb, true);
          this.statusText = 'SW offline (local seed active)';
        } catch {}
      }

      if (this.wikiLookupEnabled && loadedFromSw) {
        const topic = this.tricks.extractTopicQuery(clean);
        if (topic) {
          this.sendMessage({ type: 'WIKI_LOOKUP', topic }).then((res) => {
            if (this.promptKey !== key || !Array.isArray(res?.words)) return;
            this.enqueueCandidates(res.words.map((w) => ({ word: w, tier: 'unknown', source: 'wiki', score: 55 })));
            this.emitState();
          }).catch(() => {});
        }
      }

      if (this.statusText === 'Loading candidates...') {
        this.statusText = this.queue.length ? `Ready (${this.queue.length} queued)` : 'Searching...';
      }
      this.emitState();
      if (this.autoEnabled && !this.paused) this.scheduleNext(100);
    }

    enqueueCandidates(items, prioritizeFront = false) {
      let changed = false;
      for (const item of items) {
        const word = typeof item === 'string' ? item : item?.word;
        const source = item?.source || 'bank';
        if (this.blockedSources.has(source)) continue;
        if (source !== 'learned' && source !== 'suggest' && source !== 'manual' && this.constraints && this.activeConstraints) {
          if (!this.constraints.matchesPromptConstraints(word, this.activeConstraints)) continue;
        }
        const norm = this.normalize.normalizeAnswer(word);
        if (!norm || this.triedNorms.has(norm)) continue;
        const score = Number(item?.score) || this.normalize.getTierScore(item?.tier || 'unknown');
        const existing = this.queue.find((q) => q.norm === norm);
        if (existing) {
          if (prioritizeFront && score > existing.score) {
            existing.score = score;
            existing.source = source;
            if (item?.tier) existing.tier = item.tier;
            changed = true;
          }
          continue;
        }
        this.queue.push({ word: word.trim(), norm, tier: item?.tier || 'unknown', source, score });
        changed = true;
      }
      if (changed) this.queue.sort((a, b) => b.score - a.score);
    }

    scheduleNext(delayOverride) {
      this.stopTimer();
      if (!this.autoEnabled || this.paused || this.shut || !this.currentPrompt) return;
      this.timer = setTimeout(() => this.tick(), typeof delayOverride === 'number' ? delayOverride : this.currentDelayMs);
    }

    tick() {
      this.timer = null;
      if (!this.autoEnabled || this.paused || this.shut || !this.currentPrompt) return;
      if (!this.dom.isAnsweringActive()) return this.scheduleNext(200);
      if (this.countedCount >= this.maxPerPrompt) {
        this.statusText = `Limit reached (${this.countedCount}/${this.maxPerPrompt})`;
        return this.emitState();
      }
      const next = this.queue.shift();
      if (!next) {
        this.statusText = 'Queue empty — waiting Wiki/hits';
        this.emitState();
        return this.scheduleNext(350);
      }
      this.triedNorms.add(next.norm);
      this.sentSourceByNorm.set(next.norm, next.source);
      this.dom.submitWord(next.word);
      this.statusText = `Sending: ${next.word}`;
      this.emitState();
      this.scheduleNext(this.currentDelayMs);
    }

    pruneSource(source) {
      if (!source || source === 'learned' || source === 'manual' || source === 'suggest') return;
      this.blockedSources.add(source);
      this.queue = this.queue.filter((q) => q.source !== source);
    }

    onAnswerResult(result) {
      if (!this.currentPrompt || !result) return;
      const targetPrompt = result.promptText || this.currentPrompt;
      const isCurrentPrompt = this.normalize.normalizePromptKey(targetPrompt) === this.promptKey;
      const word = result.answer || result.submittedWord || '';
      const reason = String(result.reason || '');

      if (result.status === 429 || (!result.accepted && /too fast/i.test(reason))) {
        if (!isCurrentPrompt) return;
        this.currentDelayMs = Math.min(900, this.currentDelayMs + 95);
        if (result.submittedWord) {
          this.triedNorms.delete(this.normalize.normalizeAnswer(result.submittedWord));
          this.enqueueCandidates([{ word: result.submittedWord, tier: 'deepcut', source: 'retry', score: 110 }], true);
        }
        this.statusText = `Rate limit hit -> ${this.currentDelayMs}ms`;
        this.scheduleNext(this.currentDelayMs);
        return this.emitState();
      }

      if (isCurrentPrompt) {
        const src = this.sentSourceByNorm.get(this.normalize.normalizeAnswer(result.submittedWord || word));
        if (result.shut) { this.shut = true; this.stopTimer(); this.statusText = 'Round shut (limit reached)'; }
        if (!result.accepted && !result.dup && result.suggest) {
          this.enqueueCandidates([{ word: result.suggest, tier: 'rare', source: 'suggest', score: 120 }], true);
        }
        if (result.accepted && !result.dup) {
          if (src) this.sourceMissStreak.set(src, 0);
          this.countedCount += 1;
          if (this.normalize.isGoldOrRedTier(result.tier)) this.highTierCount += 1;
          this.currentDelayMs = Math.max(this.baseDelayMs, this.currentDelayMs - 15);
          this.recentHits = [{ word, tier: result.tier || 'rare', points: result.points || 0 }, ...this.recentHits].slice(0, 8);

          // Dynamic Pattern Extrapolation on Hit (only for high-tier hits)
          if (this.tricks && typeof this.tricks.extrapolatePattern === 'function' && ['rare', 'deepcut', 'krillion'].includes(result.tier)) {
            const extrapolated = this.tricks.extrapolatePattern(word, 15);
            if (extrapolated.length > 0) {
              const boostScore = result.tier === 'krillion' ? 105 : (result.tier === 'deepcut' ? 95 : 85);
              const extraCandidates = extrapolated.map((w) => ({
                word: w,
                tier: result.tier,
                source: `extrapolate:${word}`,
                score: boostScore
              }));
              this.enqueueCandidates(extraCandidates, true);
              this.statusText = `Extrapolated +${extraCandidates.length} for ${word}!`;
            }
          }
        } else if (!result.accepted && !result.dup && !result.suggest && src) {
          const misses = (this.sourceMissStreak.get(src) || 0) + 1;
          this.sourceMissStreak.set(src, misses);
          if (misses >= CIRCUIT_MISS_LIMIT) {
            this.pruneSource(src);
            this.statusText = `Skipped mismatched ${src}`;
          }
        }
      }

      const rejectPermanent = !result.accepted && !result.dup && !result.suggest && !/too fast|closed|reload/i.test(reason);
      if (word && targetPrompt && (result.accepted || rejectPermanent)) {
        this.sendMessage({
          type: 'RECORD_VERDICT',
          promptText: targetPrompt,
          verdict: { word, tier: result.tier, points: result.points, accepted: Boolean(result.accepted), rejectPermanent }
        }).catch(() => {});
      }
      if (isCurrentPrompt) this.emitState();
    }

    emitState() {
      this.onStateChange({
        autoEnabled: this.autoEnabled, paused: this.paused, prompt: this.currentPrompt,
        queueLen: this.queue.length, countedCount: this.countedCount, highTierCount: this.highTierCount,
        delayMs: this.currentDelayMs, statusText: this.statusText, recentHits: this.recentHits
      });
    }
  }

  const api = { AutoRunner, CIRCUIT_MISS_LIMIT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.runner = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
