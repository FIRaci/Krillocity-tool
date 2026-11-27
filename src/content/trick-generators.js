(function (root) {
  'use strict';

  const TRICK_RULES = [
    {
      id: 'vn-noodles-soup',
      match: /\b(noodle|noodles|pho|ramen|soup|soups|broth|dish|dishes|food|foods|meal|meals|spicy|asian|vietnam|vietnamese|street food|pasta|bowl|breakfast|lunch|dinner|rice|snack)\b/i,
      exclude: /\b(dog|cat|pet|animal|fast food chain|restaurant|brand)\b/i,
      generate() {
        const out = [
          'pho ga', 'pho bo', 'pho tai', 'pho nam', 'pho gau', 'pho dac biet', 'pho cuon', 'pho xao', 'pho chua', 'pho kho gia lai',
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
      id: 'holdable-weapons-tools',
      match: /(\b(you can hold|in your hand|in one hand|carry in|pocket|weapon|weapons|gun|guns|rifle|rifles|firearm|pistol|shoot|military|sword|blade|tool|tools)\b|\b(hold|carry)\b.*\b(object|item|thing)\b)/i,
      exclude: /\b(fall|autumn|winter|spring|summer|happen|happens|season|event|feeling|emotion|color|food|animal)\b/i,
      generate() {
        const out = [
          'm1 gun', 'm2 gun', 'm3 gun', 'm4 gun', 'm5 gun',
          'm1 garand', 'm1 carbine', 'm2 browning', 'm3 grease gun', 'm4 carbine',
          'm14 rifle', 'm16 rifle', 'm249 saw', 'm60 machine gun',
          'ak 47', 'ak 74', 'rpg 7', 'type 56', 'steyr aug', 'fn p90', 'hk mp5',
          'astrolabe', 'sextant', 'theodolite', 'plumb bob', 'caliper', 'spudger'
        ];
        for (let i = 6; i <= 20; i++) out.push(`m${i} gun`);
        return out;
      }
    },
    {
      id: 'aircraft-spacecraft',
      match: /\b(aircraft|plane|planes|airplane|aeroplane|jet|fighter|aviation|spacecraft|rocket|rockets|spaceship|apollo|aviation|airline)\b/i,
      exclude: /\b(airport|airline|bird|insect|butterfly|bug|bee)\b/i,
      generate() {
        const out = [
          'f1 plane', 'f2 plane', 'f3 plane', 'f4 phantom', 'f5 tiger',
          'f14 tomcat', 'f15 eagle', 'f16 fighting falcon', 'f18 hornet', 'f22 raptor', 'f35 lightning',
          'sr71 blackbird', 'b2 spirit', 'mig 21', 'mig 29', 'su 27', 'su 57',
          'antonov an 225', 'dassault rafale', 'saab gripen', 'eurofighter typhoon',
          'voyager 1', 'voyager 2', 'cassini', 'new horizons', 'sputnik 1', 'vostok 1', 'soyuz 1'
        ];
        for (let i = 1; i <= 17; i++) out.push(`apollo ${i}`);
        for (let i = 6; i <= 25; i++) out.push(`f${i} plane`);
        for (let i = 3; i <= 12; i++) out.push(`gemini ${i}`);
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
      .replace(/^\s*(?:name|list|give|say|think of)\s+(?:an|a|the|any|some|one|example of)?\s*(?:an|a|the|any|one)?\s*/i, '')
      .replace(/\b(?:example of|thing that happens in|something that|someone who|you can|that can|that is|that are|that is famous for|famous for|found in|made of|used for|from the)\b/gi, ' ')
      .replace(/[?!.:,;()[\]"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const api = { generateTrickAnswers, extractTopicQuery, TRICK_RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KrillTool = root.KrillTool || {}; root.KrillTool.tricks = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
