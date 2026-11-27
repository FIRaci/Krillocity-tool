(function (root) {
  'use strict';

  const NUMBER_WORDS = {
    one: 1, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10
  };

  /**
   * Parse structural constraints from prompt wording (starting letter, suffix, word count, letter length, consonant/vowel ending).
   * @param {string} promptText
   */
  function parsePromptConstraints(promptText) {
    const text = String(promptText ?? '').trim();
    const startsMatch = text.match(/\b(?:starts?|starting|begins?|beginning)\s+with\s+(?:the\s+letter\s+)?['"]?([a-z])['"]?\b/i);
    const endsMatch = text.match(/\b(?:ends?|ending)\s+(?:in|with)\s+(?!a\s+(?:consonant|vowel)\b)['"]?-?([a-z]+)['"]?\b/i);
    const endsInConsonant = /\b(?:ends?|ending)\s+(?:in|with)\s+(?:a\s+)?consonant\b/i.test(text);
    const endsInVowel = /\b(?:ends?|ending)\s+(?:in|with)\s+(?:a\s+)?vowel\b/i.test(text);
    const oneWord = /\b(?:one|single|1)[-\s]word\b/i.test(text);
    const lenMatch = text.match(/\b(three|four|five|six|seven|eight|nine|ten|\d+)[-\s]letters?\b/i);

    let exactLetters = null;
    if (lenMatch) {
      const tok = lenMatch[1].toLowerCase();
      exactLetters = NUMBER_WORDS[tok] || (Number(tok) > 0 ? Number(tok) : null);
    }

    return {
      startsWith: startsMatch ? startsMatch[1].toLowerCase() : null,
      endsWith: endsMatch ? endsMatch[1].toLowerCase() : null,
      endsInConsonant,
      endsInVowel,
      oneWord,
      exactLetters
    };
  }

  function matchesPromptConstraints(word, constraints) {
    if (!constraints) return true;
    const clean = String(word ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .trim();
    if (!clean) return false;

    if (constraints.oneWord && /\s/.test(clean)) return false;
    if (constraints.startsWith && !clean.startsWith(constraints.startsWith)) return false;
    if (constraints.endsWith && !clean.endsWith(constraints.endsWith)) return false;

    const lettersOnly = clean.replace(/[^a-z]/g, '');
    if (constraints.exactLetters && lettersOnly.length !== constraints.exactLetters) return false;
    if (constraints.endsInConsonant && lettersOnly && /[aeiou]$/.test(lettersOnly)) return false;
    if (constraints.endsInVowel && lettersOnly && !/[aeiou]$/.test(lettersOnly)) return false;
    return true;
  }

  const api = { parsePromptConstraints, matchesPromptConstraints };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.constraints = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
