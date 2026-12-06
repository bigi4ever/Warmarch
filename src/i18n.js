// Warmarch — English and Hebrew text. WM.t(key, vars) returns the string in the current language.
(function () {
  const STR = {
    en: {
      tag: 'Build. Spawn. March. Burn their base to the ground.',
      how1: 'First, place your keep anywhere in your blue territory. The enemy does the same, hidden in the fog.',
      how2: 'Pick a building below and click a tile around your keep. Your builder walks over and raises it.',
      how3: 'Each building sends its soldiers (or pays gold) the moment it is built, then again every time its own timer fills. Soldiers march down the long road and fight on their own.',
      how4: 'The enemy hides in the fog. Drag the map, use A / D, or click the minimap to follow your army.',
      how5: 'Every kill pays gold. Spend it on new buildings, upgrades and stronger troops.',
      how6: 'Destroy every enemy building, including the keep, to win.',
      easy: 'Easy', normal: 'Normal', hard: 'Hard',
      start: 'March to war', again: 'Play again', paused: 'Paused', resume: 'Resume', pause: 'Pause',
      keys: 'Keys: A / D move the camera · 1–9, 0, − choose a building · U upgrade · X sell · H base · F front · Space pause',
      income: 'Income', you: 'You', enemy: 'Enemy', base: 'Base', front: 'Front', soundOn: 'Sound on', soundOff: 'Sound off',
      lang: 'עברית', langTitle: 'החלף לעברית',
      firstWave: 'First wave in', waveIn: 'Wave {n} in', placingKeeps: 'Placing keeps', battleIn: 'Battle in', sec: '{n}s',
      keepPlaced: 'Keep placed', enemyPlaced: 'The enemy has placed its keep.', enemyWaiting: 'Waiting for the enemy to place its keep…',
      placeKeep: 'Place your keep',
      placeKeepHelp: 'Tap anywhere in your blue territory. At the front it guards the buildings behind it; at the back your buildings shield it.',
      yourKeep: 'Your keep', enemyKeep: 'Enemy keep', health: 'Health',
      keepHelp: 'Shoots arrows at attackers. If every building falls, the battle is lost.',
      sends: 'Sends', unitHpDmg: 'Unit hp / dmg', unitHpDmgRange: 'Unit hp / dmg / range', perWave: '+{n} per wave', damage: 'Damage',
      waitBuilder: 'Waiting for builder', building: 'Under construction', level: 'Level {n}', enemyDot: 'Enemy · ',
      upgrade: 'Upgrade · {n}', maxLevel: 'Max level', cancel: 'Cancel · +{n}', sell: 'Sell · +{n}',
      cancelHint: 'Right-click or Esc to cancel.',
      orders: 'Orders',
      ordersHelp: 'Choose a building, then tap a tile around your keep. Tap a building to upgrade or sell it. Drag the map, or use A / D, to look down the road.',
      blacksmith: 'Blacksmith',
      tPlace: 'Click a tile in your territory to place the {name}',
      tUpgraded: '{name} upgraded', tLevel: '{name} is now level {n}', tGold: '+{n} gold',
      tKeepOutside: 'Place your keep inside your blue territory', tBoth: 'Both keeps are placed', tKeepWait: 'Keep placed. Waiting for the enemy…',
      tOutside: 'Build inside your blue territory', tTaken: 'That tile is taken', tNoGold: 'Not enough gold',
      tStart: 'Place your keep anywhere in your territory', tBattle: 'The battle begins! Build your army',
      tAttack: 'Your base is under attack! Press H',
      victory: 'Victory', defeat: 'Defeat',
      won: 'The Crimson host is broken after {t}.', lost: 'Your last stronghold fell after {t}.',
      sKills: 'Enemies slain', sLost: 'Soldiers lost', sBuilt: 'Buildings raised', sGold: 'Gold earned', sWaves: 'Waves',
      timer: 'Timer', everySec: 'every {s}s', incomeIn: 'Keep income in', nextIn: 'Next in', secOf: '{n}s of {s}s', perCycle: '+{n} every {s}s', goldFloat: '+{n}', sTime: 'Battle time',
      rotate: 'Turn your phone sideways for the best view', rotateOk: 'Continue anyway',
      prepare: 'Prepare for battle', incomeFloat: '+{n} income',
    },
    he: {
      tag: 'בונים. מגייסים. צועדים. שורפים את הבסיס שלהם עד היסוד.',
      how1: 'קודם כל, מקמו את המבצר שלכם איפה שתרצו בשטח הכחול. גם האויב עושה זאת, מוסתר בערפל.',
      how2: 'בחרו מבנה מלמטה ולחצו על משבצת סביב המבצר. הבנאי שלכם ילך לשם ויבנה אותו.',
      how3: 'כל מבנה שולח חיילים (או מכניס זהב) ברגע שהוא נבנה, ושוב בכל פעם שהטיימר שלו מתמלא. החיילים צועדים בדרך הארוכה ונלחמים בעצמם.',
      how4: 'האויב מסתתר בערפל. גררו את המפה, השתמשו ב־A / D או לחצו על המפה הקטנה כדי לעקוב אחרי הצבא.',
      how5: 'כל הריגה מכניסה זהב. השקיעו אותו במבנים חדשים, בשדרוגים ובחיילים חזקים יותר.',
      how6: 'השמידו את כל מבני האויב, כולל המבצר, כדי לנצח.',
      easy: 'קל', normal: 'רגיל', hard: 'קשה',
      start: 'צאו למלחמה', again: 'שחקו שוב', paused: 'מושהה', resume: 'המשך', pause: 'השהה',
      keys: 'מקשים: A / D הזזת המצלמה · 1–9, 0, − בחירת מבנה · U שדרוג · X מכירה · H בסיס · F חזית · רווח השהיה',
      income: 'הכנסה', you: 'אתם', enemy: 'האויב', base: 'בסיס', front: 'חזית', soundOn: 'צליל פועל', soundOff: 'צליל כבוי',
      lang: 'English', langTitle: 'Switch to English',
      firstWave: 'הגל הראשון בעוד', waveIn: 'גל {n} בעוד', placingKeeps: 'מיקום מבצרים', battleIn: 'הקרב בעוד', sec: '{n} שנ׳',
      keepPlaced: 'המבצר מוקם', enemyPlaced: 'האויב מיקם את המבצר שלו.', enemyWaiting: 'ממתינים שהאויב ימקם את המבצר שלו…',
      placeKeep: 'מקמו את המבצר',
      placeKeepHelp: 'הקישו בכל מקום בשטח הכחול. בחזית הוא שומר על המבנים שמאחוריו; מאחור המבנים שלכם מגינים עליו.',
      yourKeep: 'המבצר שלכם', enemyKeep: 'מבצר האויב', health: 'חיים',
      keepHelp: 'יורה חיצים בתוקפים. אם כל המבנים נופלים, הקרב אבוד.',
      sends: 'שולח', unitHpDmg: 'חיים / נזק ליחידה', unitHpDmgRange: 'חיים / נזק / טווח', perWave: '⁦+{n}⁩ לכל גל', damage: 'נזק',
      waitBuilder: 'ממתין לבנאי', building: 'בבנייה', level: 'רמה {n}', enemyDot: 'אויב · ',
      upgrade: 'שדרוג · {n}', maxLevel: 'רמה מרבית', cancel: 'ביטול · ⁦+{n}⁩', sell: 'מכירה · ⁦+{n}⁩',
      cancelHint: 'קליק ימני או Esc לביטול.',
      orders: 'פקודות',
      ordersHelp: 'בחרו מבנה ואז הקישו על משבצת סביב המבצר. הקישו על מבנה כדי לשדרג או למכור אותו. גררו את המפה או השתמשו ב־A / D כדי להסתכל לאורך הדרך.',
      blacksmith: 'נפח',
      tPlace: 'לחצו על משבצת בשטח שלכם כדי למקם {name}',
      tUpgraded: '{name} שודרג', tLevel: '{name} עכשיו ברמה {n}', tGold: '⁦+{n}⁩ זהב',
      tKeepOutside: 'מקמו את המבצר בתוך השטח הכחול', tBoth: 'שני המבצרים מוקמו', tKeepWait: 'המבצר מוקם. ממתינים לאויב…',
      tOutside: 'בנו בתוך השטח הכחול שלכם', tTaken: 'המשבצת תפוסה', tNoGold: 'אין מספיק זהב',
      tStart: 'מקמו את המבצר שלכם איפה שתרצו בשטח שלכם', tBattle: 'הקרב מתחיל! בנו את הצבא שלכם',
      tAttack: 'הבסיס שלכם מותקף! לחצו H',
      victory: 'ניצחון', defeat: 'תבוסה',
      won: 'צבא הארגמן הובס אחרי {t}.', lost: 'המעוז האחרון שלכם נפל אחרי {t}.',
      sKills: 'אויבים שהובסו', sLost: 'חיילים שאבדו', sBuilt: 'מבנים שנבנו', sGold: 'זהב שהורווח', sWaves: 'גלים',
      timer: 'טיימר', everySec: 'כל {s} שנ׳', incomeIn: 'הכנסת המבצר בעוד', nextIn: 'הבא בעוד', secOf: '{n} מתוך {s} שנ׳', perCycle: '⁦+{n}⁩ כל {s} שנ׳', goldFloat: '+{n}', sTime: 'זמן הקרב',
      rotate: 'סובבו את הטלפון לרוחב לתצוגה הכי טובה', rotateOk: 'להמשיך בכל זאת',
      prepare: 'היכונו לקרב', incomeFloat: '⁦+{n}⁩ הכנסה',
    },
  };

  const NAMES_HE = {
    buildings: {
      barracks: ['קסרקטין', 'שני לוחמי חרב חסונים.'],
      range: ['מטווח קשתים', 'שני קשתים. שבירים, אבל פוגעים חזק.'],
      pikeyard: ['חצר הרמחים', 'שני נושאי רומח. נזק פי 2.5 לרוכבים.'],
      warlodge: ['בקתת הלוחמים', 'ברסרקר מהיר שמכה חזק מאוד, אבל בלי שריון.'],
      stable: ['אורווה', 'אביר מהיר ומשוריין.'],
      magetower: ['מגדל הקוסמים', 'קוסם שכדורי האש שלו פוגעים בקבוצות.'],
      temple: ['מקדש', 'כוהן שמרפא חיילים קרובים.'],
      aerie: ['קן הגריפונים', 'רוכב גריפון מעופף. מהיר, עף מעל מבנים.'],
      workshop: ['סדנת מצור', 'טווח ארוך, נזק משולש למבנים.'],
      tower: ['מגדל שמירה', 'יורה באויבים שמגיעים לבסיס שלכם.'],
      market: ['שוק', 'מכניס זהב בכל פעם שהטיימר שלו מתמלא.'],
    },
    units: {
      footman: ['רגלי', 'סייף', 'אלוף'],
      archer: ['קשת', 'קשת ארוך', 'צייד'],
      spearman: ['נושא רומח', 'רומחאי', 'הלברדיר'],
      berserker: ['ברסרקר', 'פושט', 'מצביא'],
      knight: ['אביר', 'פלדין', 'אדון מלחמה'],
      mage: ['קוסם', 'מכשף', 'ארכי־קוסם'],
      cleric: ['כוהן', 'כומר', 'כוהן גדול'],
      gryphon: ['רוכב גריפון', 'אביר השמיים', 'אדון הסערה'],
      catapult: ['קטפולטה', 'טרבושה', 'מרגמה'],
    },
    upgrades: {
      weapons: ['נשק', '+15% נזק לכל היחידות שלכם'],
      armor: ['שריון', '+2 שריון לכל היחידות שלכם'],
    },
  };

  let lang = 'en';
  try { lang = localStorage.getItem('wm-lang') || ((navigator.language || '').startsWith('he') ? 'he' : 'en'); } catch (e) { /* storage unavailable */ }
  if (!STR[lang]) lang = 'en';

  WM.t = function (key, vars) {
    let s = STR[lang][key] != null ? STR[lang][key] : STR.en[key] != null ? STR.en[key] : key;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  };
  WM.lang = () => lang;
  WM.setLang = function (l) {
    lang = STR[l] ? l : 'en';
    try { localStorage.setItem('wm-lang', lang); } catch (e) { /* ignore */ }
    WM.applyLang();
  };
  WM.bName = (type) => (lang === 'he' && NAMES_HE.buildings[type] ? NAMES_HE.buildings[type][0] : WM.BUILDINGS[type].name);
  WM.bDesc = (type) => (lang === 'he' && NAMES_HE.buildings[type] ? NAMES_HE.buildings[type][1] : WM.BUILDINGS[type].desc);
  WM.uName = (type, level) => (lang === 'he' ? NAMES_HE.units[type] : WM.UNITS[type].names)[level - 1];
  WM.upName = (key) => (lang === 'he' ? NAMES_HE.upgrades[key][0] : WM.UPGRADES[key].name);
  WM.upDesc = (key) => (lang === 'he' ? NAMES_HE.upgrades[key][1] : WM.UPGRADES[key].desc);

  // Static page text: elements with data-t="key" get their text replaced.
  WM.applyLang = function () {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'he' ? 'rtl' : 'ltr';
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = WM.t(el.dataset.t);
    for (const el of document.querySelectorAll('[data-t-title]')) el.title = WM.t(el.dataset.tTitle);
    if (WM.onLang) WM.onLang();
  };
})();
