(function (root) {
  'use strict';

  const WIKI_API = 'https://en.wikipedia.org/w/api.php';
  const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
  const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';

  const NOISE_RE = /^(list of|category:|wikipedia:|template:|portal:|help:|file:|special:|index of|outline of|\d+$)/i;

  function cleanTitle(title) {
    return String(title ?? '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/[,:;!?]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isValidCandidate(word, topic) {
    if (!word || word.length < 3 || word.length > 42) return false;
    if (NOISE_RE.test(word)) return false;
    if (topic && word.toLowerCase() === topic.toLowerCase()) return false;
    return /^[a-z0-9\s\-']+$/i.test(
      word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    );
  }

  async function fetchJson(url, timeoutMs = 3500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetch links from Wikipedia "List of <topic>" pages (skipping top few common links).
   */
  async function fetchWikipediaListLinks(topic) {
    const searchUrl = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(`"List of ${topic}" OR "List of ${topic}s"`)}&srlimit=3&format=json&origin=*`;
    const searchData = await fetchJson(searchUrl);
    const pages = searchData?.query?.search || [];
    if (!pages.length) return [];

    const title = pages[0].title;
    const linksUrl = `${WIKI_API}?action=query&titles=${encodeURIComponent(title)}&prop=links&pllimit=140&plnamespace=0&format=json&origin=*`;
    const linksData = await fetchJson(linksUrl);
    const pageObj = Object.values(linksData?.query?.pages || {})[0];
    const links = (pageObj?.links || []).map((l) => cleanTitle(l.title));

    // Skip the first 8 items which are often generic/meta or ultra-common, bias toward deeper cuts
    const sliced = links.length > 18 ? links.slice(8) : links;
    return sliced.filter((w) => isValidCandidate(w, topic));
  }

  /**
   * Fallback Wikipedia general search for obscure articles matching the topic.
   */
  async function fetchWikipediaSearch(topic) {
    const url = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=35&sroffset=8&format=json&origin=*`;
    const data = await fetchJson(url);
    const hits = (data?.query?.search || []).map((h) => cleanTitle(h.title));
    return hits.filter((w) => isValidCandidate(w, topic));
  }

  /**
   * Query Wikidata for the class Q-ID of the topic, then pull obscure instances (P31).
   */
  async function fetchWikidataInstances(topic) {
    const searchUrl = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(topic)}&language=en&limit=3&format=json&origin=*`;
    const searchData = await fetchJson(searchUrl);
    const first = searchData?.search?.[0];
    if (!first?.id) return [];

    const sparql = `SELECT ?itemLabel WHERE {
      ?item wdt:P31/wdt:P279* wd:${first.id} .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 45 OFFSET 10`;

    const sparqlUrl = `${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`;
    const data = await fetchJson(sparqlUrl, 4000);
    const bindings = data?.results?.bindings || [];
    return bindings
      .map((b) => cleanTitle(b.itemLabel?.value))
      .filter((w) => isValidCandidate(w, topic) && !/^Q\d+$/i.test(w));
  }

  /**
   * Run Wikipedia + Wikidata lookups in parallel and return deduplicated obscure candidates.
   * @param {string} topic
   * @returns {Promise<string[]>}
   */
  async function lookupObscureAnswers(topic) {
    const cleanTopic = String(topic ?? '').trim();
    if (!cleanTopic) return [];

    const queries = [cleanTopic];
    const words = cleanTopic.split(/\s+/);
    if (words.length > 2) queries.push(words.slice(-2).join(' '), words[words.length - 1]);

    const [listLinks, wikiSearch, wdItems] = await Promise.all([
      fetchWikipediaListLinks(queries[0]),
      fetchWikipediaSearch(queries[0]),
      fetchWikidataInstances(queries[1] || queries[0])
    ]);

    const seen = new Set();
    const combined = [];
    for (const word of [...wdItems, ...listLinks, ...wikiSearch]) {
      const key = word.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(word);
    }
    return combined.slice(0, 80);
  }

  const api = { lookupObscureAnswers, cleanTitle, isValidCandidate };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.KrillTool = root.KrillTool || {};
    root.KrillTool.wiki = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
