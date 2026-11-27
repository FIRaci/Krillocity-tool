(function (root) {
  'use strict';

  const valueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;

  function cleanText(raw) {
    return String(raw ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Find the real visible prompt element, skipping Krillocity's hidden `.kb-card-wait` placeholder.
   */
  function getPromptElement() {
    const candidates = document.querySelectorAll('p.kr-prompt');
    for (const el of candidates) {
      if (el.closest('.kb-card-wait, [aria-hidden="true"]')) continue;
      if (cleanText(el.textContent)) return el;
    }
    return null;
  }

  function getCurrentPromptText() {
    const el = getPromptElement();
    return el ? cleanText(el.textContent) : '';
  }

  function getAnswerInput() {
    return document.querySelector('input.kr-input[aria-label="Your answer"]');
  }

  function getAnswerForm() {
    const input = getAnswerInput();
    return input ? input.closest('form.kr-bar') : document.querySelector('form.kr-bar');
  }

  function isAnsweringActive() {
    const input = getAnswerInput();
    const form = getAnswerForm();
    if (!input || !form || input.disabled) return false;
    const ph = (input.getAttribute('placeholder') || '').toLowerCase();
    if (ph.includes('passed')) return false;
    return Boolean(getCurrentPromptText());
  }

  function setReactInputValue(input, nextVal) {
    const tracker = input._valueTracker;
    if (tracker && typeof tracker.setValue === 'function') {
      tracker.setValue('__krill_reset__');
    }
    if (valueSetter) valueSetter.call(input, nextVal);
    else input.value = nextVal;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /**
   * Programmatically sets React controlled input value and submits via Krillocity's form.
   * @param {string} word
   * @returns {boolean}
   */
  function submitWord(word) {
    const input = getAnswerInput();
    const form = getAnswerForm();
    if (!input || !form || !isAnsweringActive()) return false;

    const clean = String(word ?? '').trim();
    if (!clean) return false;

    setReactInputValue(input, clean);

    setTimeout(() => {
      if (!isAnsweringActive()) return;
      const sendBtn = form.querySelector('button.kr-send[type="submit"]');
      if (sendBtn && !sendBtn.disabled && sendBtn.getAttribute('aria-disabled') !== 'true') {
        sendBtn.click();
      } else if (input.value.trim()) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    }, 24);

    return true;
  }

  const api = {
    getPromptElement,
    getCurrentPromptText,
    getAnswerInput,
    isAnsweringActive,
    submitWord
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.KrillTool = root.KrillTool || {};
    root.KrillTool.dom = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
