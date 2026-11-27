(function (root) {
  'use strict';

  const TRICK_RULES = [
    {
      id: 'vn-noodles-soup',
      match: /\b(noodle|noodles|pho|ramen|soup|soups|broth|dish|dishes|food|foods|meal|meals|spicy|asian|vietnam|vietnamese|street food|pasta|bowl|breakfast|lunch|dinner|rice|snack)\b/i,
      exclude: /\b(dog|cat|pet|animal|fast food chain|restaurant|brand|canned|preserved|dye)\b/i,
      generate() {
        const out = [
          'pho ga', 'pho bo', 'pho tai', 'pho nam', 'pho gau', 'pho tai chin', 'pho dac biet', 'pho cuon', 'pho xao', 'pho chua', 'pho kho gia lai',
          'bun bo hue', 'bun rieu', 'bun rieu cua', 'bun cha', 'bun dau mam tom', 'bun thit nuong', 'bun thang', 'bun oc', 'bun ca', 'bun mam',
          'hu tieu', 'hu tieu nam vang', 'hu tieu my tho', 'mi quang', 'cao lau', 'banh canh', 'banh canh cua', 'banh da cua',
          'com tam', 'com tam suon bi cha', 'com ga hoi an', 'com rang dua bo', 'com chien duong chau', 'com nieu', 'com hen', 'com lam',
          'xoi xeo', 'xoi gac', 'xoi man', 'xoi lac', 'xoi dau xanh', 'xoi ngu sac', 'xoi ga', 'xoi chim', 'xoi vo', 'xoi khuc',
          'canh chua', 'canh chua ca loc', 'canh cua rau day', 'canh kho qua', 'canh bi do', 'canh rau ngot', 'canh mang', 'canh ngao',
          'nem ran', 'nem chua', 'nem chua thanh hoa', 'nem lui', 'nem nuong nha trang', 'nem cua be', 'cha gio', 'cha lua', 'cha ca la vong', 'goi cuon', 'bo bia',
          'chao long', 'chao luon', 'banh xeo', 'banh khot', 'banh cuon', 'banh beo', 'banh bot loc', 'banh mi', 'lau thai', 'lau ga la e'
        ];
        for (let lvl = 1; lvl <= 20; lvl++) out.push(`my cay cap do ${lvl}`);
        for (let lvl = 1; lvl <= 10; lvl++) out.push(`mi cay cap do ${lvl}`);
        return out;
      }
    },
    {
      id: 'iso-paper-sizes',
      match: /\b(paper|papers|sheet|sheets|stationery|stationary|origami|office supply|rectangle|foldable)\b/i,
      exclude: /\b(newspaper|money|currency)\b/i,
      generate() {
        const out = ['vellum', 'papyrus', 'parchment', 'washi', 'kozo', 'lokta', 'mulberry paper', 'rice paper', 'newsprint', 'kraft paper', 'bristol board', 'cardstock', 'carbon paper', 'litmus paper', 'blotting paper', 'tracing paper', 'onion skin', 'bond paper', 'manila paper', 'foolscap', 'quarto', 'folio', 'octavo', 'letter paper', 'legal paper', 'tabloid paper'];
        for (let i = 0; i <= 10; i++) out.push(`a${i} paper`, `b${i} paper`, `c${i} paper`, `a${i}`, `b${i}`, `c${i}`);
        for (let i = 0; i <= 4; i++) out.push(`ra${i}`, `sra${i}`);
        for (const l of ['a', 'b', 'c', 'd', 'e']) out.push(`arch ${l}`, `ansi ${l}`);
        return out;
      }
    },
    {
      id: 'holdable-weapons-tools',
      match: /(\b(you can hold|in your hand|in one hand|carry in|pocket|weapon|weapons|gun|guns|rifle|rifles|firearm|firearms|pistol|shoot|military|sword|blade|tool|tools)\b|\b(hold|carry)\b.*\b(object|item|thing)\b)/i,
      exclude: /\b(fall|autumn|winter|spring|summer|happen|happens|season|event|feeling|emotion|color|food|animal|sports field)\b/i,
      generate() {
        const out = [
          'm1 garand', 'm1 carbine', 'm2 browning', 'm3 grease gun', 'm4 carbine',
          'm14 rifle', 'm16 rifle', 'm249 saw', 'm60 machine gun',
          'ak 47', 'ak 74', 'ak 12', 'ar 15', 'rpg 7', 'type 56', 'steyr aug', 'fn p90', 'hk mp5', 'mp7', 'mp9', 'mp40',
          'astrolabe', 'sextant', 'theodolite', 'plumb bob', 'caliper', 'spudger'
        ];
        for (let i = 1; i <= 30; i++) out.push(`m${i} gun`);
        for (let i = 1; i <= 20; i++) out.push(`mp${i} gun`, `mp${i}`);
        for (let i = 101; i <= 105; i++) out.push(`ak ${i}`);
        return out;
      }
    },
    {
      id: 'aircraft-spacecraft',
      match: /\b(aircraft|plane|planes|airplane|aeroplane|jet|fighter|aviation|spacecraft|rocket|rockets|spaceship|apollo)\b/i,
      exclude: /\b(airline|airlines|airport|bird|insect|butterfly|bug|bee)\b/i,
      generate() {
        const out = [
          'f4 phantom', 'f5 tiger', 'f14 tomcat', 'f15 eagle', 'f16 fighting falcon', 'f18 hornet', 'f22 raptor', 'f35 lightning',
          'sr71 blackbird', 'b2 spirit', 'b1 lancer', 'b52 stratofortress', 'b17 flying fortress', 'b29 superfortress',
          'antonov an 225', 'dassault rafale', 'saab gripen', 'eurofighter typhoon',
          'voyager 1', 'voyager 2', 'cassini', 'new horizons', 'sputnik 1', 'vostok 1', 'soyuz 1'
        ];
        for (let i = 1; i <= 35; i++) out.push(`f${i} plane`, `mig ${i}`);
        for (const n of [7, 9, 15, 17, 22, 24, 25, 27, 30, 33, 34, 35, 47, 57]) out.push(`su ${n}`);
        for (let i = 1; i <= 17; i++) out.push(`apollo ${i}`);
        for (let i = 3; i <= 12; i++) out.push(`gemini ${i}`);
        return out;
      }
    },
    {
      id: 'one-word-numbered-books',
      match: /\b(book|books|novel|novels|book title)\b/i,
      exclude: /\b(comic book|textbook|cookbook|nursery)\b/i,
      generate() {
        const out = ['1984', '2001', '2666', '1q84'];
        for (let i = 1; i <= 80; i++) out.push(String(i));
        out.push(
          'dune', 'emma', 'it', 'carrie', 'misery', 'beloved', 'atonement', 'dracula', 'frankenstein',
          'odyssey', 'iliad', 'beowulf', 'hamlet', 'macbeth', 'othello', 'inferno', 'ulysses', 'lolita',
          'foundation', 'neuromancer', 'hyperion', 'annihilation', 'exhalation', 'stardust', 'coraline',
          'matilda', 'holes', 'hatchet', 'circe', 'shogun', 'siddhartha', 'steppenwolf', 'demian',
          'metamorphosis', 'nausea', 'rebecca', 'middlemarch', 'persuasion', 'moby', 'walden',
          'fahrenheit', 'martian', 'recursion', 'wool', 'mistborn', 'elantris', 'warbreaker', 'eragon',
          'twilight', 'divergent', 'insurgent', 'allegiant', 'cinder', 'pachinko', 'educated',
          'becoming', 'sapiens', 'outliers', 'blink', 'atomic', 'grit', 'mindset', 'flow',
          'meditations', 'leviathan', 'utopia', 'candide', 'faust', 'idiot', 'demons', 'dubliners',
          'solaris', 'witcher', 'hobbit', 'silmarillion', 'verity', 'speak', 'twisted', 'klara'
        );
        return out;
      }
    },
    {
      id: 'astronomy-space',
      match: /\b(planet|planets|star|stars|galaxy|galaxies|constellation|moon|moons|exoplanet|asteroid|nebula|comet|cosmos|solar system)\b/i,
      exclude: /\b(movie|film|song|music|celebrity|actor|flag)\b/i,
      generate() {
        const out = [
          'proxima centauri', 'betelgeuse', 'rigel', 'aldebaran', 'antares', 'altair', 'vega',
          'fomalhaut', 'deneb', 'canopus', 'arcturus', 'spica', 'polaris', 'sirius b',
          'trappist 1e', 'kepler 186f', 'kepler 22b', 'ganymede', 'enceladus', 'io', 'callisto', 'triton', 'charon', 'eris', 'haumea', 'makemake', 'ceres'
        ];
        for (let i = 1; i <= 30; i++) out.push(`messier ${i}`);
        return out;
      }
    },
    {
      id: 'vitamins-chemicals',
      match: /\b(vitamin|vitamins|nutrient|acid|compound|molecule|chemical|chemicals|medicine|drug)\b/i,
      exclude: /\b(element|periodic)\b/i,
      generate() {
        return [
          'vitamin b1', 'vitamin b2', 'vitamin b3', 'vitamin b5', 'vitamin b6',
          'vitamin b7', 'vitamin b9', 'vitamin b12', 'vitamin k1', 'vitamin k2',
          'vitamin d2', 'vitamin d3', 'riboflavin', 'niacin', 'pantothenic acid',
          'pyridoxine', 'biotin', 'folate', 'cobalamin', 'ascorbic acid', 'tocopherol'
        ];
      }
    },
    {
      id: 'monarchs-popes-numbered',
      match: /\b(king|kings|queen|queens|monarch|emperor|pharaoh|pope|popes)\b/i,
      exclude: /\b(chess|card|crab|lion|tiger|butterfly)\b/i,
      generate() {
        const romans = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi'];
        const out = [];
        for (const r of romans) out.push(`henry ${r}`, `louis ${r}`, `pope john ${r}`, `charles ${r}`);
        return out;
      }
    },
    {
      id: 'us-interstates-routes',
      match: /\b(highway|highways|interstate|freeway|motorway)\b/i,
      exclude: null,
      generate() {
        const out = [];
        for (const n of [5, 10, 15, 20, 25, 35, 40, 55, 65, 70, 75, 80, 90, 95, 66, 101]) {
          out.push(`interstate ${n}`, `route ${n}`);
        }
        return out;
      }
    }
  ];

  function generateTrickAnswers(promptText) {
    const text = String(promptText ?? '');
    const results = [];
    const seen = new Set();

    for (const rule of TRICK_RULES) {
      if (!rule.match.test(text)) continue;
      if (rule.exclude && rule.exclude.test(text)) continue;
      for (const word of rule.generate(text)) {
        const clean = word.trim();
        if (!clean || seen.has(clean)) continue;
        seen.add(clean);
        results.push({ word: clean, source: `trick:${rule.id}`, tier: 'deepcut' });
      }
    }
    return results;
  }

  function extractTopicQuery(promptText) {
    return String(promptText ?? '')
      .replace(/^\s*(?:what(?:'s| is)|which|name|list|give|say|think of)\s+(?:an|a|the|any|some|one)?\s*/i, '')
      .replace(/\b(?:example of|thing that happens in|something that|someone who|you can|that can|that is|that are|that is famous for|famous for|found in|made of|used for|from the)\b/gi, ' ')
      .replace(/[?!.:,;()[\]"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:an|a|the|any|one)\s+/i, '')
      .trim();
  }

  const api = { generateTrickAnswers, extractTopicQuery, TRICK_RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.tricks = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
