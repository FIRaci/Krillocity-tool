import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const normalize = require('../src/shared/normalize.js');
const constraints = require('../src/shared/constraint-filter.js');
const tricks = require('../src/content/trick-generators.js');
const bankStorage = require('../src/background/bank-storage.js');
const { AutoRunner } = require('../src/content/auto-runner.js');

const seedData = JSON.parse(fs.readFileSync(path.resolve('src/data/seed-bank.json'), 'utf8'));
const communityData = JSON.parse(fs.readFileSync(path.resolve('src/data/community-prompts.json'), 'utf8'));

test('normalizeAnswer & normalizePromptKey strip Vietnamese accents including d-stroke', () => {
  assert.equal(normalize.normalizeAnswer('Phở Gà'), 'pho ga');
  assert.equal(normalize.normalizeAnswer('The Đậu Phụ!'), 'dau phu');
  assert.equal(normalize.normalizeAnswer('  Mỳ Cay Cấp Độ 15 '), 'my cay cap do 15');
  assert.equal(normalize.normalizeAnswer('A F-16 Fighting Falcon'), 'f 16 fighting falcon');
  assert.equal(normalize.normalizePromptKey('Món Phở Đặc Biệt!'), 'mon pho dac biet');
});

test('trick generators produce Vietnamese food, m1/m2 gun, f1/f2 plane, apollo, and my cay 1..20', () => {
  const food = tricks.generateTrickAnswers('Name a noodle soup').map((x) => x.word);
  assert.ok(food.includes('pho ga'));
  assert.ok(food.includes('pho bo'));
  assert.ok(food.includes('my cay cap do 1'));
  assert.ok(food.includes('my cay cap do 20'));

  const holdable = tricks.generateTrickAnswers('Name an object you can hold in one hand').map((x) => x.word);
  assert.ok(holdable.includes('m1 gun'));
  assert.ok(holdable.includes('m2 gun'));

  // Regression: "Name an example of a thing that happens in fall" must NOT trigger guns
  const fallTricks = tricks.generateTrickAnswers('Name an example of a thing that happens in fall');
  assert.equal(fallTricks.length, 0);

  const aircraft = tricks.generateTrickAnswers('Name an aircraft').map((x) => x.word);
  assert.ok(aircraft.includes('f1 plane'));
  assert.ok(aircraft.includes('f2 plane'));
  assert.ok(aircraft.includes('apollo 11'));

  const airlineTricks = tricks.generateTrickAnswers('Name one airline.').map((x) => x.word);
  assert.ok(!airlineTricks.includes('f1 plane'));
});

test('extractTopicQuery extracts clean noun phrase from prompt', () => {
  assert.equal(tricks.extractTopicQuery('Name a flightless bird'), 'flightless bird');
  assert.equal(tricks.extractTopicQuery('Name an element on the periodic table'), 'element on the periodic table');
});

test('bankStorage prioritizes krillion > deepcut > rare and filters rejected answers', () => {
  let bank = bankStorage.createEmptyBank(seedData);
  bank = bankStorage.applyVerdictToBank(bank, 'Name a fruit', {
    word: 'jabuticaba', tier: 'krillion', points: 100, accepted: true
  });
  bank = bankStorage.applyVerdictToBank(bank, 'Name a fruit', {
    word: 'rambutan', tier: 'miss', points: 0, accepted: false, rejectPermanent: true
  });

  const candidates = bankStorage.queryBankCandidates(bank, 'Name a fruit');
  assert.equal(candidates[0].word, 'jabuticaba');
  assert.equal(candidates[0].tier, 'krillion');
  assert.ok(!candidates.some((c) => c.word === 'rambutan'));
});

test('AutoRunner submits, backs off + reschedules on too fast/429, attributes late verdicts, and stops on shut', async (t) => {
  const submitted = [];
  const recorded = [];
  const runner = new AutoRunner({
    normalize, tricks,
    dom: {
      isAnsweringActive: () => true,
      submitWord: (w) => { submitted.push(w); return true; }
    },
    sendMessage: async (msg) => {
      if (msg.type === 'GET_CANDIDATES') {
        return {
          ok: true,
          candidates: [
            { word: 'pho ga', tier: 'krillion', score: 100 },
            { word: 'common soup', tier: 'plankton', score: 10 }
          ],
          settings: { baseDelayMs: 260, maxPerPrompt: 30, wikiLookupEnabled: false, goldRedOnlyFromBank: true }
        };
      }
      if (msg.type === 'RECORD_VERDICT') recorded.push(msg);
      return { ok: true };
    }
  });
  t.after(() => runner.stopTimer());

  await runner.onPromptChanged('Name a noodle soup');
  assert.ok(!runner.queue.some((q) => q.word === 'common soup'));
  runner.tick();
  assert.equal(submitted[0], 'pho ga');

  runner.onAnswerResult({ accepted: false, submittedWord: 'pho ga', promptText: 'Name a noodle soup', status: 429, reason: 'too fast' });
  assert.ok(runner.currentDelayMs > 260);
  assert.ok(runner.timer !== null);
  assert.equal(runner.queue[0].word, 'pho ga');

  runner.onAnswerResult({ accepted: false, dup: false, suggest: 'pho dac biet', promptText: 'Name a noodle soup', reason: 'did you mean?' });
  assert.equal(runner.queue[0].word, 'pho dac biet');

  // Late verdict from an older prompt should be recorded to old prompt without corrupting current round stats
  runner.onAnswerResult({ accepted: true, answer: 'apple', tier: 'plankton', points: 10, promptText: 'Name a fruit' });
  assert.equal(runner.countedCount, 0);
  assert.equal(recorded[0].promptText, 'Name a fruit');

  runner.onAnswerResult({ accepted: true, answer: 'pho ga', tier: 'krillion', points: 100, shut: true, promptText: 'Name a noodle soup' });
  assert.equal(runner.countedCount, 1);
  assert.equal(runner.highTierCount, 1);
  assert.equal(runner.shut, true);

  runner.onRoundEnded();
  assert.equal(runner.currentPrompt, '');
  assert.equal(runner.timer, null);
});

test('manifest.json and seed-bank.json are valid and consistent', () => {
  const manifest = JSON.parse(fs.readFileSync(path.resolve('manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  for (const cs of manifest.content_scripts) {
    for (const f of [...(cs.js || []), ...(cs.css || [])]) {
      assert.ok(fs.existsSync(path.resolve(f)), `Missing content script asset: ${f}`);
    }
  }
  assert.ok(fs.existsSync(path.resolve(manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.resolve(manifest.action.default_popup)));
  assert.ok(seedData.categories.length >= 20);
});

test('dom-bridge getCurrentPromptText skips hidden .kb-card-wait placeholder', (t) => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  t.after(() => { globalThis.document = prevDoc; globalThis.window = prevWin; });

  globalThis.window = { HTMLInputElement: { prototype: {} } };
  const fakeHidden = {
    textContent: '\u00a0\u00a0',
    closest: (sel) => (sel.includes('.kb-card-wait') ? {} : null)
  };
  const fakeVisible = {
    textContent: 'Name an Avenger',
    closest: () => null
  };
  globalThis.document = {
    querySelectorAll: (sel) => (sel === 'p.kr-prompt' ? [fakeHidden, fakeVisible] : [])
  };

  const dom = require('../src/content/dom-bridge.js');
  assert.equal(dom.getCurrentPromptText(), 'Name an Avenger');
});

test('pointsToTier, registerPromptsInBank, and PromptHarvester harvest room lineup & opponent answers', () => {
  const { PromptHarvester } = require('../src/content/prompt-harvester.js');

  assert.equal(normalize.pointsToTier(100), 'krillion');
  assert.equal(normalize.pointsToTier(85), 'deepcut');
  assert.equal(normalize.pointsToTier(60), 'rare');
  assert.equal(normalize.pointsToTier(10), 'plankton');

  let bank = bankStorage.createEmptyBank(seedData);
  bankStorage.registerPromptsInBank(bank, ['Name an Avenger', 'Name a cheese']);
  assert.ok(bank.prompts['name an avenger']);
  assert.ok(bank.prompts['name a cheese']);

  // Opponent answer should un-reject a previously rejected word and upgrade tier
  bankStorage.applyVerdictToBank(bank, 'Name an Avenger', {
    word: 'tigra', tier: 'miss', points: 0, accepted: false, rejectPermanent: true
  });
  const learned = bankStorage.mergeCommunityHits(bank, [
    { promptText: 'Name an Avenger', word: 'tigra', tier: 'krillion', points: 100 },
    { promptText: 'Name a cheese', word: 'epoisses', tier: 'krillion', points: 100 }
  ]);
  assert.equal(learned, 2);
  assert.equal(bank.prompts['name an avenger'].rejected.length, 0);
  assert.equal(bank.prompts['name an avenger'].hits[0].tier, 'krillion');

  const sent = [];
  const harvester = new PromptHarvester({
    normalize,
    sendMessage: async (msg) => { sent.push(msg); return { ok: true, learnedCount: 2 }; }
  });

  harvester.onLineup({
    room: 'race2-1',
    race: 42,
    prompts: [{ id: 'p1', text: 'Name an Avenger' }, { id: 'p2', text: 'Name a cheese' }]
  });
  harvester.onResults({
    room: 'race2-1',
    race: 42,
    rows: [
      { i: 'u1', n: 'Rival', s: 0, p: 185, c: 2, b: 'krillion', w: ['tigra', 'jocasta'], v: [100, 85] },
      { i: 'u2', n: 'Rival2', s: 1, p: 60, c: 1, b: 'rare', w: ['comte'], v: [60] }
    ]
  });

  const reg = sent.find((m) => m.type === 'REGISTER_PROMPTS');
  const harv = sent.find((m) => m.type === 'HARVEST_RESULTS');
  assert.deepEqual(reg.prompts, ['Name an Avenger', 'Name a cheese']);
  assert.equal(harv.items.length, 3);
  assert.deepEqual(harv.items[0], { promptText: 'Name an Avenger', word: 'tigra', tier: 'krillion', points: 100 });
  assert.deepEqual(harv.items[1], { promptText: 'Name an Avenger', word: 'jocasta', tier: 'deepcut', points: 85 });
  assert.deepEqual(harv.items[2], { promptText: 'Name a cheese', word: 'comte', tier: 'rare', points: 60 });

  // Pending /results arriving before /lineup should buffer and drain cleanly when /lineup arrives, skipping 0-pt misses
  const sent2 = [];
  const h2 = new PromptHarvester({
    normalize,
    sendMessage: async (msg) => { sent2.push(msg); return { ok: true, learnedCount: 1 }; }
  });
  h2.onResults({
    room: 'race2-2',
    race: 99,
    rows: [
      null,
      { i: 'u9', n: 'X', s: 0, p: 100, c: 1, b: 'krillion', w: ['missedWord', '0'], v: [0, 100] }
    ]
  });
  assert.equal(sent2.length, 0);
  h2.onLineup({ room: 'race2-2', race: 99, prompts: [{ id: 'x1', text: 'Name a number' }] });
  const drained = sent2.find((m) => m.type === 'HARVEST_RESULTS');
  assert.equal(drained.items.length, 1);
  assert.equal(drained.items[0].word, '0');
  assert.equal(drained.items[0].tier, 'krillion');
});

test('exclusion rules, conditional priorityBoost, VN dishes, and AutoRunner circuit-breaker', async (t) => {
  const bank = bankStorage.createEmptyBank(seedData);

  const choc = bankStorage.queryBankCandidates(bank, 'Name one country that is famous for chocolate');
  assert.ok(choc.some((c) => c.word === 'belgium'));
  assert.ok(!choc.some((c) => c.word === 'eswatini'));

  const subway = bankStorage.queryBankCandidates(bank, 'Name any one city with a subway system');
  assert.ok(subway.some((c) => c.word === 'chongqing'));
  assert.ok(!subway.some((c) => c.word === 'ouagadougou'));

  const airline = bankStorage.queryBankCandidates(bank, 'Name one airline.');
  assert.ok(airline.some((c) => c.word === 'air koryo'));

  const fall = bankStorage.queryBankCandidates(bank, 'Name an example of a thing that happens in fall');
  assert.ok(fall.some((c) => c.word === 'leaf peeping'));
  assert.ok(!fall.some((c) => c.word === 'm1 gun'));

  const vn = bankStorage.queryBankCandidates(bank, 'Name a traditional Vietnamese dish').map((c) => c.word);
  for (const dish of ['canh chua', 'com tam', 'xoi xeo', 'nem ran', 'pho ga']) {
    assert.ok(vn.includes(dish));
  }

  const coll = bankStorage.queryBankCandidates(bank, 'Name any one collective noun for a group of animals');
  assert.ok(coll.some((c) => c.word === 'murmuration'));
  assert.ok(!coll.some((c) => c.word === 'okapi'));

  // Circuit-breaker + fallback test when SW is offline
  const submitted = [];
  const runner = new AutoRunner({
    normalize,
    tricks,
    dom: { isAnsweringActive: () => true, submitWord: (w) => { submitted.push(w); return true; } },
    sendMessage: async () => ({ ok: false }),
    fallbackCandidates: async () => [
      ...Array.from({ length: 7 }, (_, i) => ({ word: `bad${i}`, tier: 'deepcut', source: 'seed:bad', score: 90 })),
      { word: 'goodone', tier: 'rare', source: 'seed:good', score: 75 }
    ]
  });
  t.after(() => runner.stopTimer());

  await runner.onPromptChanged('Test fallback');
  for (let i = 0; i < 5; i++) {
    runner.tick();
    runner.onAnswerResult({ accepted: false, submittedWord: submitted[i], promptText: 'Test fallback', reason: 'not an answer' });
  }
  assert.ok(runner.blockedSources.has('seed:bad'));
  assert.equal(runner.queue.length, 1);
  assert.equal(runner.queue[0].word, 'goodone');
});

test('page-hook passes non-game fetch straight through without creating unhandled wrapper rejection', async (t) => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  t.after(() => { globalThis.window = prevWin; globalThis.document = prevDoc; });

  const posted = [];
  const origPromise = Promise.reject(new TypeError('Failed to fetch'));

  globalThis.document = { querySelectorAll: () => [] };
  globalThis.window = {
    location: { origin: 'https://playdaily.org' },
    postMessage: (msg) => posted.push(msg),
    addEventListener: () => {},
    fetch: () => origPromise
  };

  require('../src/inject/page-hook.js');
  // Even if a fire-and-forget ad caller ignores the returned promise, V8 must not emit unhandledRejection
  const returned = globalThis.window.fetch('https://ads.example.com/pixel');
  assert.equal(returned, origPromise);
  await new Promise((r) => setTimeout(r, 20));
  await assert.rejects(returned, { name: 'TypeError', message: 'Failed to fetch' });
  assert.equal(posted.length, 0);
});

test('v3 tricks & constraint filter: ISO papers, MiGs, MP guns, one-word/numbered books, colors -y, fruit A, and community bank', () => {
  const papers = tricks.generateTrickAnswers('Name one type of paper').map((x) => x.word);
  assert.ok(papers.includes('a0 paper'));
  assert.ok(papers.includes('a10 paper'));
  assert.ok(papers.includes('b10 paper'));
  assert.ok(papers.includes('c10 paper'));

  const jets = tricks.generateTrickAnswers('Name a military aircraft').map((x) => x.word);
  assert.ok(jets.includes('mig 21'));
  assert.ok(jets.includes('mig 29'));

  const guns = tricks.generateTrickAnswers('Name any one type of gun').map((x) => x.word);
  assert.ok(guns.includes('m30 gun'));
  assert.ok(guns.includes('mp5 gun'));

  const books = tricks.generateTrickAnswers('Name a one-word book title').map((x) => x.word);
  assert.ok(books.includes('1'));
  assert.ok(books.includes('8'));
  assert.ok(books.includes('dune'));

  assert.equal(tricks.extractTopicQuery("What's an example of a curry?"), 'curry');

  const bank = bankStorage.createEmptyBank(seedData, communityData);
  assert.ok(Object.keys(bank.prompts).length >= 95);

  const colorY = bankStorage.queryBankCandidates(bank, 'Name any color that ends in -y').map((c) => c.word);
  assert.ok(colorY.includes('ivory'));
  assert.ok(colorY.includes('burgundy'));
  assert.ok(!colorY.includes('cerulean'));

  const fruitA = bankStorage.queryBankCandidates(bank, 'Name one fruit starting with A').map((c) => c.word);
  assert.ok(fruitA.includes('acerola'));
  assert.ok(fruitA.includes('ackee'));
  assert.ok(!fruitA.includes('rambutan'));

  const curries = bankStorage.queryBankCandidates(bank, "What's an example of a curry?").map((c) => c.word);
  assert.ok(curries.includes('vindaloo'));
  assert.ok(curries.includes('ca ri ga'));

  const cOneWord = constraints.parsePromptConstraints('Name a one-word book title');
  assert.equal(constraints.matchesPromptConstraints('1984', cOneWord), true);
  assert.equal(constraints.matchesPromptConstraints('two words', cOneWord), false);

  const cConsonant = constraints.parsePromptConstraints('Name any one country ending in a consonant');
  assert.equal(constraints.matchesPromptConstraints('vietnam', cConsonant), true);
  assert.equal(constraints.matchesPromptConstraints('india', cConsonant), false);

  const cFive = constraints.parsePromptConstraints("What's an example of a country whose name has 5 letters?");
  assert.equal(constraints.matchesPromptConstraints('ghana', cFive), true);
  assert.equal(constraints.matchesPromptConstraints('vietnam', cFive), false);

  const bubble = bankStorage.queryBankCandidates(bank, "What's something people protect with bubble wrap?").map((c) => c.word);
  assert.ok(bubble.includes('porcelain'));

  const emoS = bankStorage.queryBankCandidates(bank, 'Name an example of an emotion that begins with S').map((c) => c.word);
  assert.ok(emoS.includes('schadenfreude'));
  assert.ok(!emoS.includes('nostalgia'));
});

test('v5 dynamic pattern extrapolation, contextual seasonal filters, and tank/movie/isotope tricks', async (t) => {
  // 1. Dynamic Extrapolations (including hyphenated strings)
  const mGuns = tricks.extrapolatePattern('m1 gun');
  assert.ok(mGuns.includes('m2 gun'));
  assert.ok(mGuns.includes('m5 gun'));
  assert.ok(!mGuns.includes('m1 gun'));

  const sawMovies = tricks.extrapolatePattern('saw 2');
  assert.ok(sawMovies.includes('saw 1'));
  assert.ok(sawMovies.includes('saw 3'));
  assert.ok(sawMovies.includes('saw 10'));

  const migs = tricks.extrapolatePattern('mig 21');
  assert.ok(migs.includes('mig 15'));
  assert.ok(migs.includes('mig 29'));

  const apollos = tricks.extrapolatePattern('apollo 11');
  assert.ok(apollos.includes('apollo 13'));
  assert.ok(apollos.includes('apollo 1'));

  const tanks = tricks.extrapolatePattern('T-34');
  assert.ok(tanks.includes('t 54'));
  assert.ok(tanks.includes('t 72'));

  const jets = tricks.extrapolatePattern('F-16');
  assert.ok(jets.includes('f15 plane') || jets.includes('f 15'));

  const panzers = tricks.extrapolatePattern('panzer 4');
  assert.ok(panzers.includes('panzer 1'));
  assert.ok(panzers.includes('panzer 8'));

  const isotopes = tricks.extrapolatePattern('uranium-235');
  assert.ok(isotopes.includes('uranium 238'));

  const romans = tricks.extrapolatePattern('henry viii');
  assert.ok(romans.includes('henry i'));
  assert.ok(romans.includes('henry iv'));

  // Paper test: must return a0 paper..a10 paper and NOT a 1 paper
  const papers = tricks.extrapolatePattern('a4 paper');
  assert.ok(papers.includes('a0 paper'));
  assert.ok(papers.includes('a10 paper'));
  assert.ok(!papers.includes('a 1 paper'));

  const numbers = tricks.extrapolatePattern('5');
  assert.ok(numbers.includes('1'));
  assert.ok(numbers.includes('7'));

  // 2. Contextual & Seasonal Filters
  const cWinter = constraints.parsePromptConstraints('Name an article of winter clothing');
  assert.equal(cWinter.isWinter, true);
  assert.equal(constraints.matchesPromptConstraints('parka', cWinter), true);
  assert.equal(constraints.matchesPromptConstraints('mittens', cWinter), true);
  assert.equal(constraints.matchesPromptConstraints('ushanka', cWinter), true);
  assert.equal(constraints.matchesPromptConstraints('ao dai', cWinter), false);
  assert.equal(constraints.matchesPromptConstraints('bikini', cWinter), false);

  const cSummer = constraints.parsePromptConstraints('Name one piece of summer clothing');
  assert.equal(cSummer.isSummer, true);
  assert.equal(constraints.matchesPromptConstraints('ao dai', cSummer), true);
  assert.equal(constraints.matchesPromptConstraints('bikini', cSummer), true);
  assert.equal(constraints.matchesPromptConstraints('parka', cSummer), false);
  assert.equal(constraints.matchesPromptConstraints('snow boots', cSummer), false);
  assert.equal(constraints.matchesPromptConstraints('ushanka', cSummer), false);

  const cIndoor = constraints.parsePromptConstraints('Name an indoor sport or game');
  assert.equal(cIndoor.isIndoor, true);
  assert.equal(constraints.matchesPromptConstraints('chess', cIndoor), true);
  assert.equal(constraints.matchesPromptConstraints('surfing', cIndoor), false);

  const cOutdoor = constraints.parsePromptConstraints('Name an outdoor athletics sport');
  assert.equal(cOutdoor.isOutdoor, true);
  assert.equal(constraints.matchesPromptConstraints('surfing', cOutdoor), true);
  assert.equal(constraints.matchesPromptConstraints('billiards', cOutdoor), false);

  // Vowel & Consonant start tests (not just 'A')
  const cVowel = constraints.parsePromptConstraints('Name a fruit that begins with a vowel');
  assert.equal(cVowel.startsWithVowel, true);
  assert.equal(cVowel.startsWith, null); // Must not erroneously capture 'a'
  assert.equal(constraints.matchesPromptConstraints('orange', cVowel), true);
  assert.equal(constraints.matchesPromptConstraints('apple', cVowel), true);
  assert.equal(constraints.matchesPromptConstraints('banana', cVowel), false);

  const cConsonant = constraints.parsePromptConstraints('Name a fruit that begins with a consonant');
  assert.equal(cConsonant.startsWithConsonant, true);
  assert.equal(cConsonant.startsWith, null);
  assert.equal(constraints.matchesPromptConstraints('banana', cConsonant), true);
  assert.equal(constraints.matchesPromptConstraints('orange', cConsonant), false);

  // Letter containment: "containing a berry" must NOT trigger containsLetter: 'a'
  const cBerry = constraints.parsePromptConstraints('Name a dessert containing a berry');
  assert.equal(cBerry.containsLetter, null);
  assert.equal(constraints.matchesPromptConstraints('blueberry pie', cBerry), true);

  const cContainX = constraints.parsePromptConstraints('Name any word containing the letter x');
  assert.equal(cContainX.containsLetter, 'x');
  assert.equal(constraints.matchesPromptConstraints('fox', cContainX), true);
  assert.equal(constraints.matchesPromptConstraints('dog', cContainX), false);

  // 3. New Trick rules & exclusions
  const movieTricks = tricks.generateTrickAnswers('Name a movie sequel').map((x) => x.word);
  assert.ok(movieTricks.includes('saw 2'));
  assert.ok(movieTricks.includes('fast and furious 6'));

  const gameTricks = tricks.generateTrickAnswers('Name a famous video game').map((x) => x.word);
  assert.ok(gameTricks.includes('final fantasy 7'));
  assert.ok(gameTricks.includes('grand theft auto 5'));

  // Exclusions: "tank top brand" must NOT trigger combat tanks
  const tankTopTricks = tricks.generateTrickAnswers('Name a tank top brand');
  assert.equal(tankTopTricks.length, 0);

  const tankTricks = tricks.generateTrickAnswers('Name an armored combat tank').map((x) => x.word);
  assert.ok(tankTricks.includes('t 34'));
  assert.ok(tankTricks.includes('panzer 4'));

  const isoTricks = tricks.generateTrickAnswers('Name a radioactive isotope').map((x) => x.word);
  assert.ok(isoTricks.includes('uranium 235'));
  assert.ok(isoTricks.includes('carbon 14'));

  // 4. AutoRunner extrapolation in action on accepted hit
  const runner = new AutoRunner({
    normalize, tricks, constraints,
    dom: { isAnsweringActive: () => true, submitWord: () => true },
    sendMessage: async () => ({ ok: true })
  });
  t.after(() => runner.stopTimer());

  await runner.onPromptChanged('Name a weapon you can hold');
  runner.onAnswerResult({
    accepted: true,
    submittedWord: 'm1 gun',
    tier: 'deepcut',
    points: 85,
    promptText: 'Name a weapon you can hold'
  });
  assert.ok(runner.queue.some((q) => q.word === 'm2 gun' && q.source === 'extrapolate:m1 gun'));
});

