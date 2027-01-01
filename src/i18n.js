// Warmarch — English and Hebrew text. WM.t(key, vars) returns the string in the current language.
(function () {
  const STR = {
    en: {
      how1: 'Place your keep anywhere in your blue territory.',
      how2: 'Pick a building, then tap a tile to build it.',
      how3: 'Buildings send soldiers or gold on their own timer. Drag the map to follow them.',
      how4: 'Kills pay gold. Destroy every enemy building to win.',
      easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert',
      fac_kingdom: 'Kingdom', fac_orcs: 'Orcs', fac_undead: 'Undead', fac_random: 'Random', people: 'Your people', foe: 'Enemy', enemyIs: 'Your enemy: {name}',
      facHint_kingdom: 'Armoured soldiers, knights and healers who keep them standing.', facHint_orcs: 'Tough brutes; berserker axes ignore armour.', facHint_undead: 'Swarms, plague and raised dead; ghouls drain life.',
      start: 'March to war!', continueBattle: '▶ Continue battle ({t})', restoring: 'Restoring the battle… {p}%', restored: 'Battle restored. Resume when you are ready.', restoredDiff: 'The battle was restored, but not exactly as it was.', glitch: 'Something went wrong. If the game is stuck, go back to the menu.', tagline: 'Build an army. Charge. Win!', facTag_kingdom: 'Knights & healers', facTag_orcs: 'Rage & raw might', facTag_undead: 'The dead rise', again: 'Play again', paused: 'Paused', resume: 'Resume', menu: 'Main menu', exitGame: 'Exit game', sure: 'Sure? The battle will be lost', bye: 'Thanks for playing!', byeSub: 'You can close this window now.', backMenu: 'Back to menu', pause: 'Pause',
      keys: 'Keys: A / D move the camera · 1–9, 0, − choose a building · U upgrade · X sell · H base · F front · Space pause',
      income: 'Income', you: 'You', enemy: 'Enemy', base: 'Base', front: 'Front', soundOn: 'Sound on', soundOff: 'Sound off', music: 'Music', map: 'Map', map_autumn: 'Autumn Woods', map_forest: 'Green Forest', map_haunted: 'Haunted Lands', look_new: 'Detailed look: on', look_old: 'Detailed look: off', gfx: 'Graphics quality', gfx_auto: 'Graphics: auto', gfx_low: 'Graphics: low', gfx_med: 'Graphics: medium', gfx_high: 'Graphics: high', view3d: '3D view', view2d: '2D view', tMusic: 'Music: {name}', m_off: 'No music', m_march: 'War March', m_battle: 'Battle Fury', m_tavern: 'Tavern Jig', m_mist: 'Dark Mist', m_people: 'All tracks', m_t1: 'Steel and Fire', m_t2: 'The Long March', m_t3: 'Banners at Dawn', m_t4: 'The Last Stand', m_kingdom: 'Royal Anthem', m_orcs: 'Horde Drums', m_undead: 'Dirge of the Dead',
      lang: 'עברית', langTitle: 'החלף לעברית', speedNormal: 'Back to normal speed',
      placingKeeps: 'Placing keeps', battleIn: 'Battle in', sec: '{n}s',
      keepPlaced: 'Keep placed', enemyPlaced: 'The enemy has placed its keep.', enemyWaiting: 'Waiting for the enemy to place its keep…',
      placeKeep: 'Place your keep',
      placeKeepHelp: 'Tap anywhere in your blue territory. At the front it guards the buildings behind it; at the back your buildings shield it.',
      yourKeep: 'Your keep', enemyKeep: 'Enemy keep', health: 'Health',
      keepHelp: 'Shoots arrows at attackers. If every building falls, the battle is lost.',
      sends: 'Sends', unitHpDmg: 'Unit hp / dmg', unitHpDmgRange: 'Unit hp / dmg / range', strongVs: 'Strong against', weakVs: 'Weak against', icBuildings: 'buildings',
      role_infantry: 'infantry', role_ranged: 'archers', role_pike: 'pikes', role_heavy: 'brutes', role_mounted: 'riders', role_caster: 'casters', role_support: 'healers', role_flyer: 'flyers', role_siege: 'siege', perWave: '+{n} per wave', damage: 'Damage',
      waitBuilder: 'Waiting for builder', building: 'Under construction', level: 'Level {n}', enemyDot: 'Enemy · ',
      upgrade: 'Upgrade · {n}', maxLevel: 'Max level', maxShort: 'Max', cancel: 'Cancel · +{n}', sell: 'Sell · +{n}',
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
      won: 'The Crimson host is broken after {t}', lost: 'Your last stronghold fell after {t}',
      overSave: 'Tap again: the saved battle will be lost', dailyBtn: '📅 Daily Challenge', dailyTitle: 'Daily challenge', dailyGo: 'Fight!', yourName: 'Your name for the table', dailyBest: 'Your best today', dailyNone: 'No wins yet today. Be the first!', dailyOffline: 'The shared table is out of reach: your own time only.', dailyStart: 'Daily challenge: win as fast as you can!', dailyWon: 'Daily challenge won in {t} · your best {b}', dailyRank: 'place {n}',
      replay: '🎬 Replay', replayLbl: '🎬 Replay', replaySkip: 'Skip ⏭', replayOn: 'The battle again, from the start',
      tutSkip: 'Skip tutorial', tut1: 'Tap a tile in your blue territory to place your keep. It is your castle: if it falls, you lose.', tut2: 'Pick a building card below (try the Barracks), then tap a tile next to your keep.', tut3: 'Buildings send soldiers down the road on their own, every few seconds. More buildings, bigger army.', tut4: 'Each soldier is strong against one kind of enemy. Tap your building to see what it beats; in battle a gold “Strong” flash shows it.', tut5: 'Tap your keep to buy better weapons and armour for all your soldiers.', tutDone: 'You are ready. Destroy the enemy keep!', topUnits: 'Best soldiers', goldRace: 'Gold over the battle', rematch: 'Rematch', noKills: 'No kills this time', sKills: 'Enemies slain', sLost: 'Soldiers lost', sBuilt: 'Buildings raised', sGold: 'Gold earned', sWaves: 'Waves',
      timer: 'Timer', everySec: 'every {s}s', incomeIn: 'Keep income in', nextIn: 'Next in', secOf: '{n}s of {s}s', perCycle: '+{n} every {s}s', goldFloat: '+{n}', onlyShots: 'Only arrows, spells, towers and flyers can hit it', noAir: 'Cannot hit flyers', counterFloat: 'Strong ×{x}', sTime: 'Battle time',
      rotate: 'Turn your phone sideways for the best view', rotateOk: 'Continue anyway',
      sp_bolt: 'Lightning', sp_heal: 'Healing', sp_freeze: 'Freeze',
      spd_bolt: 'Strikes an enemy and those right beside it. Ignores armour.', spd_heal: 'Gives your soldiers in the circle {h}% of their health back and cures plague.', spd_freeze: 'Enemy soldiers in the circle stand still for {s} seconds.',
      spAim: '{name}: tap where to cast it', spWait: '{name} is ready in {s}s', spFog: 'You can only cast where you can see', spNoFoe: 'No enemies there', spNoHurt: 'No wounded soldiers of yours there', spRecharge: 'Recharges in {s} seconds', spDmg: 'Damage',
      prepare: 'Prepare for battle', incomeFloat: '+{n} income',
    },
    he: {
      how1: 'מקמו את המבצר איפה שתרצו בשטח הכחול.',
      how2: 'בחרו מבנה ולחצו על משבצת כדי לבנות אותו.',
      how3: 'כל מבנה שולח חיילים או זהב לפי הטיימר שלו. גררו את המפה כדי לעקוב.',
      how4: 'כל הריגה מכניסה זהב. השמידו את כל מבני האויב כדי לנצח.',
      easy: 'קל', normal: 'רגיל', hard: 'קשה', expert: 'מומחה',
      fac_kingdom: 'ממלכה', fac_orcs: 'אורקים', fac_undead: 'על-מתים', fac_random: 'אקראי', people: 'העם שלך', foe: 'אויב', enemyIs: 'האויב שלך: {name}',
      facHint_kingdom: 'חיילים משוריינים, אבירים ומרפאים שמחזיקים אותם בחיים.', facHint_orcs: 'בריונים קשוחים; הגרזנים של הברסרקרים מתעלמים משריון.', facHint_undead: 'נחילים, מגפה ומתים שקמים; הגולים שואבים חיים.',
      start: 'צאו למלחמה!', continueBattle: '▶ המשך את הקרב ({t})', restoring: 'משחזר את הקרב… {p}%', restored: 'הקרב שוחזר. המשיכו כשתהיו מוכנים.', restoredDiff: 'הקרב שוחזר, אבל לא בדיוק כמו שהיה.', glitch: 'משהו השתבש. אם המשחק תקוע, חזרו לתפריט.', tagline: 'בנו צבא, הסתערו, נצחו!', facTag_kingdom: 'אבירים ומרפאים', facTag_orcs: 'זעם וכוח גס', facTag_undead: 'המתים קמים', again: 'שחקו שוב', paused: 'מושהה', resume: 'המשך', menu: 'לתפריט הראשי', exitGame: 'יציאה מהמשחק', sure: 'בטוח? הקרב יאבד', bye: 'תודה ששיחקתם!', byeSub: 'עכשיו אפשר לסגור את החלון או את האפליקציה.', backMenu: 'חזרה לתפריט', pause: 'השהה',
      keys: 'מקשים: A / D הזזת המצלמה · 1–9, 0, − בחירת מבנה · U שדרוג · X מכירה · H בסיס · F חזית · רווח השהיה',
      income: 'הכנסה', you: 'אתם', enemy: 'האויב', base: 'בסיס', front: 'חזית', soundOn: 'צליל פועל', soundOff: 'צליל כבוי', music: 'מוסיקה', map: 'מפה', map_autumn: 'יער סתווי', map_forest: 'יער ירוק', map_haunted: 'ארץ המתים', look_new: 'גרפיקה מפורטת: פועלת', look_old: 'גרפיקה מפורטת: כבויה', gfx: 'איכות גרפיקה', gfx_auto: 'גרפיקה: אוטומטית', gfx_low: 'גרפיקה: נמוכה', gfx_med: 'גרפיקה: בינונית', gfx_high: 'גרפיקה: גבוהה', view3d: 'תצוגת תלת־ממד', view2d: 'תצוגה דו־ממדית', tMusic: 'מוסיקה: {name}', m_off: 'ללא מוסיקה', m_march: 'צעדת מלחמה', m_battle: 'סערת קרב', m_tavern: 'ריקוד הפונדק', m_mist: 'ערפל אפל', m_people: 'כל השירים', m_t1: 'פלדה ואש', m_t2: 'המסע הארוך', m_t3: 'דגלים עם שחר', m_t4: 'העמידה האחרונה', m_kingdom: 'המנון הממלכה', m_orcs: 'תופי השבט', m_undead: 'קינת המתים',
      lang: 'English', langTitle: 'Switch to English', speedNormal: 'חזרה למהירות רגילה',
      placingKeeps: 'מיקום מבצרים', battleIn: 'הקרב בעוד', sec: '{n} שנ׳',
      keepPlaced: 'המבצר מוקם', enemyPlaced: 'האויב מיקם את המבצר שלו.', enemyWaiting: 'ממתינים שהאויב ימקם את המבצר שלו…',
      placeKeep: 'מקמו את המבצר',
      placeKeepHelp: 'הקישו בכל מקום בשטח הכחול. בחזית הוא שומר על המבנים שמאחוריו; מאחור המבנים שלכם מגינים עליו.',
      yourKeep: 'המבצר שלכם', enemyKeep: 'מבצר האויב', health: 'חיים',
      keepHelp: 'יורה חיצים בתוקפים. אם כל המבנים נופלים, הקרב אבוד.',
      sends: 'שולח', unitHpDmg: 'חיים / נזק ליחידה', unitHpDmgRange: 'חיים / נזק / טווח', strongVs: 'חזק נגד', weakVs: 'חלש מול', icBuildings: 'מבנים',
      role_infantry: 'חי״ר', role_ranged: 'קלעים', role_pike: 'רמחים', role_heavy: 'לוחמים כבדים', role_mounted: 'רוכבים', role_caster: 'מטילי לחשים', role_support: 'תומכים', role_flyer: 'מעופפים', role_siege: 'מכונות מצור', perWave: '⁦+{n}⁩ לכל גל', damage: 'נזק',
      waitBuilder: 'ממתין לבנאי', building: 'בבנייה', level: 'רמה {n}', enemyDot: 'אויב · ',
      upgrade: 'שדרוג · {n}', maxLevel: 'רמה מרבית', maxShort: 'מרבי', cancel: 'ביטול · ⁦+{n}⁩', sell: 'מכירה · ⁦+{n}⁩',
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
      won: 'צבא הארגמן הובס אחרי {t}', lost: 'המבנה האחרון שלכם נפל אחרי {t}',
      overSave: 'לחצו שוב: הקרב השמור יימחק', dailyBtn: '📅 אתגר יומי', dailyTitle: 'האתגר היומי', dailyGo: 'לקרב!', yourName: 'השם שלכם לטבלה', dailyBest: 'השיא שלכם היום', dailyNone: 'עוד אין ניצחונות היום. היו הראשונים!', dailyOffline: 'הטבלה המשותפת לא זמינה כרגע: מוצג רק הזמן שלכם.', dailyStart: 'אתגר יומי: נצחו כמה שיותר מהר!', dailyWon: 'ניצחתם באתגר היומי תוך {t} · השיא שלכם {b}', dailyRank: 'מקום {n}',
      replay: '🎬 הילוך חוזר', replayLbl: '🎬 הילוך חוזר', replaySkip: 'דלג ⏭', replayOn: 'הקרב שוב, מההתחלה',
      tutSkip: 'דלגו על ההדרכה', tut1: 'לחצו על משבצת בשטח הכחול שלכם כדי להציב את המבצר. זו הטירה שלכם: אם היא נופלת, הפסדתם.', tut2: 'בחרו כרטיס מבנה למטה (נסו את המחנה), ואז לחצו על משבצת ליד המבצר.', tut3: 'מבנים שולחים חיילים לאורך הדרך בעצמם, כל כמה שניות. יותר מבנים, צבא גדול יותר.', tut4: 'כל חייל חזק נגד סוג אחד של אויב. לחצו על המבנה שלכם כדי לראות נגד מי הוא חזק; בקרב יופיע הבזק זהב ״חזק״.', tut5: 'לחצו על המבצר כדי לקנות נשק ושריון טובים יותר לכל החיילים.', tutDone: 'אתם מוכנים. השמידו את מבצר האויב!', topUnits: 'הלוחמים המצטיינים', goldRace: 'הזהב לאורך הקרב', rematch: 'שוב מול אותו אויב', noKills: 'אין הריגות הפעם', sKills: 'אויבים שהובסו', sLost: 'חיילים שאבדו', sBuilt: 'מבנים שנבנו', sGold: 'זהב שהורווח', sWaves: 'גלים',
      timer: 'טיימר', everySec: 'כל {s} שנ׳', incomeIn: 'הכנסת המבצר בעוד', nextIn: 'הבא בעוד', secOf: '{n} מתוך {s} שנ׳', perCycle: '⁦+{n}⁩ כל {s} שנ׳', goldFloat: '+{n}', onlyShots: 'רק חצים, קסמים, מגדלים ומעופפים יכולים לפגוע בו', noAir: 'לא יכול לפגוע במעופפים', counterFloat: 'חזק ⁦×{x}⁩', sTime: 'זמן הקרב',
      rotate: 'סובבו את הטלפון לרוחב לתצוגה הכי טובה', rotateOk: 'להמשיך בכל זאת',
      sp_bolt: 'ברק', sp_heal: 'ריפוי', sp_freeze: 'קיפאון',
      spd_bolt: 'פוגע באויב ובמי שצמוד אליו. מתעלם משריון.', spd_heal: 'מחזיר לחיילים שלכם שבעיגול {h}% מהחיים ומרפא מגפה.', spd_freeze: 'חיילי האויב שבעיגול עומדים במקום {s} שניות.',
      spAim: '{name}: הקישו איפה להטיל', spWait: '{name} יהיה מוכן בעוד {s} שנ׳', spFog: 'אפשר להטיל רק במקום שרואים', spNoFoe: 'אין שם אויבים', spNoHurt: 'אין שם חיילים פצועים שלכם', spRecharge: 'נטען תוך {s} שניות', spDmg: 'נזק',
      prepare: 'היכונו לקרב', incomeFloat: '⁦+{n}⁩ הכנסה',
    },
  };

  const NAMES_HE = {
    buildings: {
      barracks: ['מחנה', 'שני לוחמי חרב חסונים.'],
      range: ['מטווח קשתים', 'שני קשתים. שבירים, אבל פוגעים חזק.'],
      pikeyard: ['חצר הרמחים', 'שני נושאי רומח.'],
      warlodge: ['בקתת הלוחמים', 'ברסרקר מהיר שהגרזן שלו מתעלם משריון. בלי שריון בעצמו.'],
      stable: ['אורווה', 'אביר מהיר ומשוריין.'],
      magetower: ['מגדל הקוסמים', 'קוסם שכדורי האש שלו פוגעים בקבוצות ושורפים.'],
      temple: ['מקדש', 'כוהן שמרפא חיילים ומרפא כוויות ומגפה.'],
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
      grunt: ['גראנט', 'בריון', 'משחית'],
      axethrower: ['זורק גרזנים', 'צייד ראשים', 'מפצח גולגולות'],
      trapper: ['לוכד', 'צייד חיות', 'אדון החיות'],
      bloodrager: ['משתולל דם', 'בוזז', 'מלך הדם'],
      wolfrider: ['רוכב זאב', 'מנהיג להקה', 'רוכב האלפא'],
      shaman: ['שמאן אש', 'קורא הלהבות', 'נביא האפר'],
      drummer: ['מתופף מלחמה', 'אמן התופים', 'מתופף הרעם'],
      vulture: ['רוכב עיט', 'שודד שמיים', 'עיט הסערה'],
      boulder: ['זורק סלעים', 'מטיל סלעים', 'שובר הרים'],
      skeleton: ['שלד', 'לוחם שלד', 'אביר עצמות'],
      bonearcher: ['קשת עצמות', 'קשת הקברים', 'קשת המוות'],
      bonepike: ['רמח עצמות', 'שומר קברים', 'אדון הקריפטה'],
      ghoul: ['גול', 'גאסט', 'שד בשר'],
      deathrider: ['רוכב מוות', 'אביר אימה', 'רוכב האבדון'],
      hexer: ['מקלל', 'קורא המגפה', 'ליץ׳'],
      necro: ['נקרומנסר', 'אדון העצמות', 'אדון המוות'],
      wraith: ['רוח רפאים', 'צל', 'מלכת הבנשיות'],
      bonecart: ['עגלת גוויות', 'עגלת מגפה', 'מכונת אבדון'],
    },
    fbuildings: {
      orcs: {
        barracks: ['מחנה מלחמה', 'שני גראנטים קשוחים.'],
        range: ['מטווח גרזנים', 'שני זורקי גרזנים. טווח קצר יותר, יותר חיים.'],
        pikeyard: ['בקתת הציידים', 'שני לוכדים.'],
        warlodge: ['בור הדם', 'משתולל דם שמכותיו מתעלמות משריון ופוגעות בכל מי שסביבו.'],
        stable: ['מאורת הזאבים', 'רוכב זאב מהיר.'],
        magetower: ['בקתת השמאן', 'שמאן אש שהפיצוצים שלו פוגעים בקבוצות ושורפים.'],
        temple: ['תופי המלחמה', 'מתופף. בני ברית סביבו מכים חזק יותר ב־25% ומתרפאים לאט.'],
        aerie: ['קן העיטים', 'רוכב עיט מעופף. עף מעל מבנים.'],
        workshop: ['סדנת הסלעים', 'משליך סלעים: טווח ארוך, נזק משולש למבנים.'],
        tower: ['מגדל קוצים', 'יורה באויבים שמגיעים לבסיס שלכם.'],
        market: ['עמדת סחר', 'מכניס זהב בכל פעם שהטיימר שלו מתמלא.'],
      },
      undead: {
        barracks: ['קריפטה', 'שלושה שלדים. חלשים לבד, קטלניים בנחיל.'],
        range: ['בית העצמות', 'שני קשתי עצמות שהחצים שלהם שואבים חיים בחזרה אליהם.'],
        pikeyard: ['תל הקבורה', 'שני רמחי עצמות.'],
        warlodge: ['בור הגולים', 'שני גולים מהירים שנשיכותיהם מתעלמות משריון ומרפאות אותם.'],
        stable: ['אורוות האימה', 'רוכב מוות משוריין היטב.'],
        magetower: ['צריח הקללות', 'מקלל שקליעי המגפה שלו פוגעים בקבוצות ואוכלים חיים.'],
        temple: ['מזבח העצמות', 'נקרומנסר שמקים את הנופלים כשלדים.'],
        aerie: ['המגדל הרדוף', 'רוח רפאים מעופפת שמוצצת חיים.'],
        workshop: ['סדנת הגוויות', 'משליך גוויות: טווח ארוך, נזק משולש למבנים.'],
        tower: ['מגדל העצמות', 'יורה באויבים שמגיעים לבסיס שלכם.'],
        market: ['שוק הקברים', 'מכניס זהב בכל פעם שהטיימר שלו מתמלא.'],
      },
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
  // [net] other modules (online.js) add their own strings in both languages
  WM.addStrings = (extra) => { for (const l in extra) if (STR[l]) Object.assign(STR[l], extra[l]); };
  WM.setLang = function (l) {
    lang = STR[l] ? l : 'en';
    try { localStorage.setItem('wm-lang', lang); } catch (e) { /* ignore */ }
    WM.applyLang();
  };
  // building names depend on the people (faction); default: the player's chosen people
  function bText(type, fac, i) {
    fac = fac || WM.playerFaction || 'kingdom';
    if (lang === 'he') {
      const f = NAMES_HE.fbuildings[fac];
      if (f && f[type]) return f[type][i];
      if (NAMES_HE.buildings[type]) return NAMES_HE.buildings[type][i];
    }
    const F = WM.FACTIONS[fac];
    if (F && F.b[type]) return F.b[type][i];
    return i ? WM.BUILDINGS[type].desc : WM.BUILDINGS[type].name;
  }
  WM.bName = (type, fac) => bText(type, fac, 0);
  // what a building's soldiers are strong against, e.g. "riders ×2.5" (empty if nothing)
  WM.counterText = (type) => Object.entries(WM.COUNTERS[WM.ROLES[type]] || {}).map(([r, x]) => '\u2068' + WM.t('role_' + r) + ' ×' + x + '\u2069').join(', ');
  WM.bDesc = (type, fac) => bText(type, fac, 1);
  WM.fName = (fac) => WM.t('fac_' + fac);
  WM.uName = (type, level) => (lang === 'he' ? NAMES_HE.units[type] : WM.UNITS[type].names)[level - 1];
  WM.upName = (key) => (lang === 'he' ? NAMES_HE.upgrades[key][0] : WM.UPGRADES[key].name);
  WM.upDesc = (key) => (lang === 'he' ? NAMES_HE.upgrades[key][1] : WM.UPGRADES[key].desc);

  // Static page text: elements with data-t="key" get their text replaced.
  WM.applyLang = function () {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'he' ? 'rtl' : 'ltr';
    for (const el of document.querySelectorAll('[data-t]')) {
      // a key with no text (e.g. an old page with newer translations) hides its element instead of showing the raw key
      const known = STR[lang][el.dataset.t] != null || STR.en[el.dataset.t] != null;
      el.hidden = !known;
      if (known) el.textContent = WM.t(el.dataset.t);
    }
    for (const el of document.querySelectorAll('[data-t-title]')) el.title = WM.t(el.dataset.tTitle);
    if (WM.onLang) WM.onLang();
  };
})();
