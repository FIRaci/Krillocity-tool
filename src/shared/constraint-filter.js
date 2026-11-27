(function (root) {
  'use strict';

  const NUMBER_WORDS = {
    one: 1, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10
  };

  const SUMMER_ONLY_ITEMS = /\b(ao dai|ao ba ba|bikini|swimsuit|swimwear|monokini|boardshorts|tank top|crop top|halter top|flip flops|thong sandals|sundress|sarong|sun hat|straw hat)\b/i;
  const WINTER_ONLY_ITEMS = /\b(parka|puffer jacket|balaclava|earmuffs|mittens|snow boots|ski pants|thermal underwear|snowsuit|heavy coat|overcoat|ushanka|turtleneck|fleece jacket|beanie|ski jacket)\b/i;
  const OUTDOOR_ONLY_SPORTS = /\b(surfing|skiing|snowboarding|marathon|golf|javelin|pole vault|archery|rock climbing|kayaking|triathlon)\b/i;
  const INDOOR_ONLY_GAMES = /\b(billiards|snooker|chess|scrabble|monopoly|table tennis|board game|card game)\b/i;

  /**
   * Parse structural & contextual constraints from prompt wording.
   * @param {string} promptText
   */
  function parsePromptConstraints(promptText) {
    const text = String(promptText ?? '').trim();
    const startsWithVowel = /\b(?:starts?|starting|begins?|beginning)\s+with\s+(?:a\s+)?vowel\b/i.test(text);
    const startsWithConsonant = /\b(?:starts?|starting|begins?|beginning)\s+with\s+(?:a\s+)?consonant\b/i.test(text);

    // Only match literal starting letter if not asking for a vowel or consonant
    let startsWith = null;
    if (!startsWithVowel && !startsWithConsonant) {
      const startsMatch = text.match(/\b(?:starts?|starting|begins?|beginning)\s+with\s+(?:the\s+letter\s+)?(?!an?\s+(?:consonant|vowel)\b)['"]?([a-z])['"]?\b/i);
      if (startsMatch) startsWith = startsMatch[1].toLowerCase();
    }

    const endsMatch = text.match(/\b(?:ends?|ending)\s+(?:in|with)\s+(?!an?\s+(?:consonant|vowel)\b)['"]?-?([a-z]+)['"]?\b/i);
    const endsInConsonant = /\b(?:ends?|ending)\s+(?:in|with)\s+(?:a\s+)?consonant\b/i.test(text);
    const endsInVowel = /\b(?:ends?|ending)\s+(?:in|with)\s+(?:a\s+)?vowel\b/i.test(text);
    const oneWord = /\b(?:one|single|1)[-\s]word\b/i.test(text);
    const lenMatch = text.match(/\b(three|four|five|six|seven|eight|nine|ten|\d+)[-\s]letters?\b/i);

    let exactLetters = null;
    if (lenMatch) {
      const tok = lenMatch[1].toLowerCase();
      exactLetters = NUMBER_WORDS[tok] || (Number(tok) > 0 ? Number(tok) : null);
    }

    // Letter containment: require explicit "the letter X" or quoted 'X' / "X" to avoid capturing "containing a berry"
    const containMatch = text.match(/\b(?:contains?|containing|with)\s+(?:the\s+letter\s+['"]?([a-z])['"]?|['"]([a-z])['"])\b/i);
    const containsLetter = containMatch ? (containMatch[1] || containMatch[2]).toLowerCase() : null;

    // Contextual & Seasonal Modifiers
    const isWinter = /\b(winter|cold weather|snow|freezing|ice)\b/i.test(text);
    const isSummer = /\b(summer|hot weather|beach|swim|tropical)\b/i.test(text);
    const isIndoor = /\b(indoor|inside|board game|tabletop)\b/i.test(text);
    const isOutdoor = /\b(outdoor|outside|field|athletics)\b/i.test(text);

    return {
      startsWith,
      endsWith: endsMatch ? endsMatch[1].toLowerCase() : null,
      endsInConsonant,
      endsInVowel,
      startsWithVowel,
      startsWithConsonant,
      containsLetter,
      oneWord,
      exactLetters,
      isWinter,
      isSummer,
      isIndoor,
      isOutdoor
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

    if (constraints.startsWithVowel && lettersOnly && !/^[aeiou]/.test(lettersOnly)) return false;
    if (constraints.startsWithConsonant && lettersOnly && /^[aeiou]/.test(lettersOnly)) return false;
    if (constraints.containsLetter && !clean.includes(constraints.containsLetter)) return false;

    // Contextual exclusions
    if (constraints.isWinter && SUMMER_ONLY_ITEMS.test(clean)) return false;
    if (constraints.isSummer && WINTER_ONLY_ITEMS.test(clean)) return false;
    if (constraints.isIndoor && OUTDOOR_ONLY_SPORTS.test(clean)) return false;
    if (constraints.isOutdoor && INDOOR_ONLY_GAMES.test(clean)) return false;

    return true;
  }

  const api = {
    parsePromptConstraints,
    matchesPromptConstraints,
    SUMMER_ONLY_ITEMS,
    WINTER_ONLY_ITEMS,
    OUTDOOR_ONLY_SPORTS,
    INDOOR_ONLY_GAMES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.constraints = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
