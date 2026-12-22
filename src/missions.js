// Spawn To Glory: the story campaign's missions, "The Last Horn". Data only: the rules of each battle (scn, read by
// src/game.js), its look, its stars and where it stands on the map. All text is in src/campaign.js.
// Loaded before main.js, and in Node by test/missions.js.
(function () {
  const keep = (s, c, r, hp) => ({ s, k: 'keep', c, r, hp });
  const b = (s, k, c, r, o) => Object.assign({ s, k, c, r }, o);
  // wolf riders keep coming through the pass, a little stronger each time
  const wolves = [];
  [[14, 2], [40, 4], [66, 5], [92, 7], [118, 9], [146, 11], [172, 13], [198, 16], [224, 20], [250, 24]].forEach(([t, n], i) => {
    wolves.push({ t, s: 1, u: 'wolfrider', n });
    if (i % 2) wolves.push({ t: t + 8, s: 1, u: 'grunt', n: 2 + 2 * i });
  });

  const M1 = ['barracks', 'range'];
  const M2 = M1.concat('pikeyard', 'tower');
  const M3 = M2.concat('warlodge', 'market');
  const M4 = M3.concat('workshop', 'stable');
  const M5 = M4.concat('magetower', 'temple');

  // How hard they are: gold and income were tuned so that the 'hard' computer in the player's seat wins about two
  // battles in three (the first one nearly always). Measure again with test/missions.js after any change.
  // stars: the first is for winning; the others are checked by WM.missionStars
  //   keep: share of the keep's health left   time: win within so many seconds   fell: at most so many buildings lost
  WM.MISSIONS = [
    {
      id: 'c1m1', ch: 1, at: [134, 394], fac: ['kingdom', 'orcs'], diff: 'normal', theme: 'autumn', wx: 'clear', tutorial: true,
      unlock: M1, stars: [{ keep: 0.7 }, { time: 250 }],
      scn: { allow: [M1, M1], gold: [300, 250], income: [1.15, 0.85], keepHp: [1, 0.8] },
    },
    {
      id: 'c1m2', ch: 1, at: [375, 303], fac: ['kingdom', 'orcs'], diff: 'easy', theme: 'autumn', wx: 'snow', noAI: true,
      unlock: ['pikeyard', 'tower'], stars: [{ keep: 0.8 }, { fell: 0 }],
      scn: { allow: [M2, []], gold: [350, 0], noBase: 1, waves: wolves, win: { hold: 300 }, lose: { keep: true } },
    },
    {
      id: 'c1m3', ch: 1, at: [606, 400], fac: ['kingdom', 'orcs'], diff: 'normal', theme: 'forest', wx: 'fog',
      unlock: ['warlodge', 'market'], ban: ['range'], stars: [{ keep: 0.7 }, { time: 420 }],
      scn: { allow: [M3.filter((k) => k !== 'range'), ['barracks', 'range', 'stable', 'market']], sight: 0.7, gold: [350, 250], income: [1.15, 0.95] },
    },
    {
      id: 'c1m4', ch: 1, at: [815, 303], fac: ['kingdom', 'orcs'], diff: 'normal', theme: 'autumn', wx: 'rain',
      unlock: ['workshop', 'stable'], stars: [{ fell: 1 }, { time: 360 }],
      scn: {
        allow: [M4, ['barracks', 'range', 'warlodge', 'market']], gold: [500, 150], income: [1.15, 1],
        pre: [
          keep(0, 1, 5, 0.45), b(0, 'barracks', 4, 4, { hp: 0.4 }), b(0, 'market', 0, 8, { hp: 0.35 }), b(0, 'tower', 5, 7, { hp: 0.3 }),
          keep(1, 4, 5), b(1, 'tower', 0, 2, { seen: true }), b(1, 'tower', 0, 5, { seen: true }), b(1, 'tower', 0, 9, { seen: true }),
          b(1, 'barracks', 3, 3), b(1, 'range', 3, 8),
        ],
        win: { raze: 'tower' }, lose: { time: 600, keep: true },
      },
    },
    {
      id: 'c1m5', ch: 1, at: [1067, 381], fac: ['kingdom', 'orcs'], diff: 'hard', theme: 'autumn', wx: 'clear', boss: true,
      unlock: ['magetower', 'temple'], stars: [{ keep: 0.6 }, { time: 480 }],
      scn: {
        allow: [M5, M5], gold: [500, 120], income: [1.2, 1.08],
        pre: [
          keep(1, 4, 5), b(1, 'tower', 0, 3, { seen: true, lv: 2 }), b(1, 'tower', 0, 8, { seen: true, lv: 2 }),
          b(1, 'barracks', 2, 4), b(1, 'temple', 3, 9), b(1, 'market', 6, 2),
        ],
      },
    },
  ];
  WM.missionById = (id) => WM.MISSIONS.find((m) => m.id === id) || null;
  // the options a battle of this mission is made with; the same id always gives the same rules
  WM.missionGame = (m) => ({ factions: m.fac.slice(), difficulty: m.diff, scn: m.scn });

  // which stars a finished battle earned: [won, second, third]
  WM.missionStars = function (m, g) {
    const won = !!g.over && g.over.winner === g.me, k = g.keep(g.me);
    return [won].concat(m.stars.map((s) => won && (
      s.keep != null ? !!k && k.hp / k.maxHp >= s.keep : s.time != null ? g.over.time <= s.time : g.sides[g.me].stats.fell <= s.fell)));
  };
})();
