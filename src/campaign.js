// Spawn To Glory: the story campaign, "The Last Horn": the map, the conversations, the stars. The battles themselves
// are in src/missions.js; main.js calls WM.Campaign.goal / end / after during and after a mission.
(function () {
  if (!WM.MISSIONS || !WM.startRow) return;
  WM.addStrings({
    en: {
      campBtn: '📖 Story', campTitle: 'The Last Horn', campCh1: 'Kingdom', campCh2: 'Orcs', campCh3: 'Undead', campSoon: 'This chapter is still being written',
      campLocked: 'Win the battle before it first', campFight: 'To battle!', campNew: 'New:', campBan: 'Not allowed:', campSkip: 'Skip ⏭', campTap: 'Tap to go on',
      campNext: 'Continue', campRetry: 'Try again', campMap: 'Map', campWave: 'The orcs are coming through the pass!',
      starWin: 'Win the battle', starKeep: 'Keep at {n}% health or more', starTime: 'Win within {t}', starFell0: 'Lose no building', starFell1: 'Lose one building at most',
      campHeld: 'You held out!', campRazed: 'The towers are down after {t}', campOutOfTime: 'Time ran out', campKeepFell: 'Your keep fell after {t}',
      campEnd: 'Chapter 1 complete. The story goes on…',
    },
    he: {
      campBtn: '📖 מסע הסיפור', campTitle: 'הקרן האחרונה', campCh1: 'הממלכה', campCh2: 'האורקים', campCh3: 'העל-מתים', campSoon: 'הפרק הזה עוד נכתב',
      campLocked: 'קודם נצחו בקרב שלפניו', campFight: 'לקרב!', campNew: 'חדש:', campBan: 'אסור הפעם:', campSkip: 'דלגו ⏭', campTap: 'הקישו להמשך',
      campNext: 'המשך', campRetry: 'ניסיון נוסף', campMap: 'למפה', campWave: 'האורקים באים דרך המעבר!',
      starWin: 'נצחו בקרב', starKeep: 'המבצר נשאר עם {n}% חיים לפחות', starTime: 'נצחו תוך {t}', starFell0: 'אל תאבדו אף מבנה', starFell1: 'אבדו מבנה אחד לכל היותר',
      campHeld: 'החזקתם מעמד!', campRazed: 'המגדלים נפלו אחרי {t}', campOutOfTime: 'הזמן נגמר', campKeepFell: 'המבצר שלכם נפל אחרי {t}',
      campEnd: 'פרק 1 הושלם. הסיפור ממשיך…',
    },
  });

  // ---- the story: [who, text] ----------------------------------------------------------------
  const WHO = {
    elin: { en: 'Elin', he: 'אלין' }, tobin: { en: 'Sergeant Tobin', he: 'סמל טובין' },
    king: { en: 'King Adric', he: 'המלך אדריק' }, mira: { en: 'Mira the Scholar', he: 'מירה החוקרת' }, rowan: { en: 'Sir Rowan', he: 'האביר רואן' },
    talia: { en: 'Talia the Archer', he: 'טליה הקשתית' }, halvar: { en: 'Halvar of the North', he: 'הלוואר מהצפון' }, kael: { en: 'Kael the Scout', he: 'קאל הסייר' },
    captain: { en: 'Captain Murgo', he: 'הקפטן מורגו' }, shaman: { en: 'Ushna the Seer', he: 'אושנה הרואה' },
    dorga: { en: 'Warchief Dorga', he: 'המצביאה דורגה' }, voice: { en: 'A voice in the wind', he: 'קול ברוח' },
  };
  const RIGHT = { dorga: 1, captain: 1, shaman: 1, voice: 1 }; // these stand on the enemy's side of the picture
  const STORY = {
    c1m1: {
      en: { name: 'Smoke on the Border', goal: 'Destroy the orc camp', chip: '⚔️ Destroy the camp',
        pre: [['king', 'Elin, villages are burning along the border. The orcs crossed the river in the night.'], ['elin', 'Twenty years of peace, and then this. Why?'], ['king', 'I don\'t know. My father made that peace. And I will not be the king who lost it in a single night.'], ['tobin', 'They\'re shouting something about a broken horn. We stop them first, ask questions later.'], ['elin', 'How many do we have, Sergeant?'], ['tobin', 'Enough to hold a road, not enough to be careless.'], ['elin', 'Then we raise a bastion and stand right across the road. No one passes.']],
        post: [['tobin', 'They are running! And look what their captain carried: a drawing of a horn, broken in three.'], ['mira', 'May I see? Careful, the ink is older than your grandfather, Sergeant.'], ['tobin', 'My grandfather was older than most ink.'], ['mira', 'This is the Last Horn. Whoever sounds it calls an army that has no end.'], ['mira', 'One piece is in our archive. If the orcs hold another, they must be the ones who broke it.'], ['elin', 'And the third piece?'], ['mira', 'No book says where it is. That is the part that worries me.'], ['elin', 'One piece at a time. We are going to take theirs.']] },
      he: { name: 'עשן בגבול', goal: 'השמידו את מחנה האורקים', chip: '⚔️ השמידו את המחנה',
        pre: [['king', 'אלין, כפרים בוערים לאורך הגבול. האורקים חצו את הנהר בלילה.'], ['elin', 'עשרים שנה של שקט, ופתאום זה. למה?'], ['king', 'אני לא יודע. אבא שלי עשה את השלום הזה, ואני לא אהיה המלך שאיבד אותו בלילה אחד.'], ['tobin', 'הם צועקים משהו על קרן שבורה. קודם נעצור אותם, אחר כך נשאל.'], ['elin', 'כמה אנחנו, סמל?'], ['tobin', 'מספיק כדי להחזיק דרך. לא מספיק כדי להיות רשלנים.'], ['elin', 'אז נקים מבצר ונעמוד באמצע הדרך. אף אחד לא עובר.']],
        post: [['tobin', 'הם בורחים! ותראי מה היה אצל המפקד שלהם: ציור של קרן, שבורה לשלושה חלקים.'], ['mira', 'אפשר לראות? בזהירות, הדיו הזה זקן יותר מסבא שלך, סמל.'], ['tobin', 'סבא שלי היה זקן יותר מרוב הדיו.'], ['mira', 'זאת הקרן האחרונה. מי שתוקע בה מזעיק צבא שאין לו סוף.'], ['mira', 'חלק אחד שמור אצלנו בארכיון. אם חלק שני אצל האורקים, בטח הם ששברו אותה.'], ['elin', 'והחלק השלישי?'], ['mira', 'אין ספר שכתוב בו איפה הוא. וזה מה שמדאיג אותי.'], ['elin', 'חלק אחד בכל פעם. נלך לקחת את שלהם.']] },
    },
    c1m2: {
      en: { name: 'The Wolves of the Pass', goal: 'Hold out for 5 minutes. Your keep must stand', chip: '🛡️ Hold out',
        pre: [['tobin', 'The pass is narrow and the snow is deep, but their wolves know every stone of it.'], ['elin', 'Our army is still on the road. How long until it gets here?'], ['tobin', 'Rowan leads it. Five minutes, if his horses do not stop to admire the view.'], ['elin', 'And if we lose the pass?'], ['tobin', 'Then the wolves reach the villages before he does.'], ['tobin', 'They start with a few and end with a pack. A long pike is the one thing a wolf fears.'], ['elin', 'Then we hold for five minutes. Every one of them.']],
        post: [['rowan', 'Sorry we are late, Commander. The snow slowed the horses.'], ['tobin', 'Five minutes, he said. I grew a new beard waiting.'], ['elin', 'You are just in time, Rowan. Did you see how they fought?'], ['rowan', 'Like people with something to protect. Raiders run when it gets hard. These did not.'], ['elin', 'They did not come to rob us. They were guarding someone.'], ['rowan', 'Their warchief, Dorga. She is waiting on the far side of the forest.'], ['elin', 'Then that is where we are going.']] },
      he: { name: 'הזאבים של המעבר', goal: 'החזיקו מעמד 5 דקות. המבצר חייב לעמוד', chip: '🛡️ החזיקו מעמד',
        pre: [['tobin', 'המעבר צר והשלג עמוק, אבל הזאבים שלהם מכירים כאן כל אבן.'], ['elin', 'הצבא שלנו עוד בדרך. כמה זמן עד שיגיע?'], ['tobin', 'רואן מוביל אותו. חמש דקות, אם הסוסים שלו לא יעצרו להתפעל מהנוף.'], ['elin', 'ואם נאבד את המעבר?'], ['tobin', 'אז הזאבים יגיעו לכפרים לפניו.'], ['tobin', 'הם מתחילים בכמה בודדים ומסיימים בלהקה. רומח ארוך הוא הדבר היחיד שזאב מפחד ממנו.'], ['elin', 'אז נחזיק מעמד חמש דקות. עד האחרונה שבהן.']],
        post: [['rowan', 'סליחה על האיחור, המפקדת. השלג האט את הסוסים.'], ['tobin', 'חמש דקות, הוא אמר. גידלתי זקן חדש בזמן שחיכיתי.'], ['elin', 'הגעתם בדיוק בזמן, רואן. ראית איך הם נלחמו?'], ['rowan', 'כמו מי שיש לו על מי לשמור. שודדים בורחים כשנהיה קשה. אלה לא ברחו.'], ['elin', 'הם לא באו לשדוד. הם שמרו על מישהו.'], ['rowan', 'על המצביאה שלהם, דורגה. היא מחכה בצד השני של היער.'], ['elin', 'אז לשם אנחנו הולכים.']] },
    },
    c1m3: {
      en: { name: 'No Bows in the Fog', goal: 'Destroy the orc camp without archers', chip: '🚫🏹 No archers',
        pre: [['talia', 'I have never seen fog like this. I cannot see the tip of my own arrow.'], ['elin', 'You grew up in this forest, Talia. Does it always look this way?'], ['talia', 'Never. The birds have gone quiet too. Something is wrong here.'], ['elin', 'Then the bows stay in the wagon. We fight up close.'], ['halvar', 'Up close is where my axes work best. We are not cheap, but a good market will pay for us.'], ['elin', 'And if we run out of gold?'], ['halvar', 'Then we will fight badly, and complain loudly.']],
        post: [['halvar', 'A good fight! I only fell over two trees.'], ['elin', 'Quiet. Did you hear that? Something whispered in the fog.'], ['halvar', 'Only the wind, Commander.'], ['elin', 'The wind does not know my name.'], ['talia', 'I heard it too. And look: the fog is moving, but no leaf is.'], ['elin', 'Stay close together, all of you. We leave this forest before dark.']] },
      he: { name: 'בלי קשתות בערפל', goal: 'השמידו את מחנה האורקים בלי קשתים', chip: '🚫🏹 בלי קשתים',
        pre: [['talia', 'ערפל כזה לא ראיתי מימיי. אני לא רואה את קצה החץ של עצמי.'], ['elin', 'גדלת ביער הזה, טליה. הוא תמיד נראה ככה?'], ['talia', 'אף פעם. גם הציפורים השתתקו. משהו כאן לא בסדר.'], ['elin', 'אז הקשתות נשארות בעגלה. נילחם מקרוב.'], ['halvar', 'מקרוב הגרזנים שלי עובדים הכי טוב. אנחנו לא זולים, אבל שוק טוב ישלם עלינו.'], ['elin', 'ואם ייגמר לנו הזהב?'], ['halvar', 'אז נילחם גרוע, ונתלונן בקול רם.']],
        post: [['halvar', 'קרב יפה! נתקלתי רק בשני עצים.'], ['elin', 'שקט. שמעתם את זה? משהו לחש בתוך הערפל.'], ['halvar', 'זו רק הרוח, המפקדת.'], ['elin', 'הרוח לא יודעת איך קוראים לי.'], ['talia', 'גם אני שמעתי. ותראו: הערפל זז, אבל אף עלה לא זז.'], ['elin', 'תישארו קרובים, כולם. אנחנו יוצאים מהיער הזה לפני שיחשיך.']] },
    },
    c1m4: {
      en: { name: 'The Broken Camp', goal: 'Bring down the 3 spike towers within 10 minutes', chip: '🗼 Towers {n}/3',
        pre: [['kael', 'I just came from our forward camp. They got there before us. Half of it is ash.'], ['elin', 'And the people?'], ['kael', 'Alive. The orcs let them walk away. I have been a scout for ten years, and I have never seen that.'], ['elin', 'What is still standing?'], ['kael', 'A cracked keep, a barracks and a market. Three spike towers block the road, and more orcs will be here by nightfall.'], ['captain', 'Three towers, little humans! Nobody gets past Murgo.'], ['tobin', 'He is loud. I like him already.'], ['elin', 'The towers fall first. Bring up the catapults.']],
        post: [['kael', 'The last tower is down! The road to the gate is open.'], ['captain', 'Those were good towers. I built them myself.'], ['elin', 'You let our people go, Captain. Why?'], ['captain', 'Dorga said no blood that is not needed. Dorga says a lot of things. Ask her.'], ['dorga', 'Little commander! You burned three of my towers. Come to the gate, and we will see how brave you are up close.'], ['elin', 'I am coming, Dorga. And I am coming for the horn.']] },
      he: { name: 'המחנה השבור', goal: 'הפילו את 3 מגדלי הקוצים תוך 10 דקות', chip: '🗼 מגדלים {n}/3',
        pre: [['kael', 'חזרתי עכשיו מהמחנה הקדמי. הם הגיעו לשם לפנינו. חצי ממנו אפר.'], ['elin', 'והאנשים?'], ['kael', 'חיים. האורקים נתנו להם ללכת. אני סייר כבר עשר שנים, ודבר כזה לא ראיתי.'], ['elin', 'מה עוד עומד?'], ['kael', 'מבצר סדוק, מחנה ושוק. שלושה מגדלי קוצים חוסמים את הדרך, ועד הלילה יגיעו עוד אורקים.'], ['captain', 'שלושה מגדלים, בני אדם קטנים! אף אחד לא עובר את מורגו.'], ['tobin', 'הוא רועש. הוא כבר מוצא חן בעיניי.'], ['elin', 'המגדלים ייפלו קודם. תביאו את הקטפולטות.']],
        post: [['kael', 'המגדל האחרון נפל! הדרך אל השער פתוחה.'], ['captain', 'אלה היו מגדלים טובים. בניתי אותם בעצמי.'], ['elin', 'נתת לאנשים שלנו ללכת, קפטן. למה?'], ['captain', 'דורגה אמרה: בלי דם מיותר. דורגה אומרת הרבה דברים. תשאלי אותה.'], ['dorga', 'מפקדת קטנה! שרפת לי שלושה מגדלים. בואי אל השער, ונראה כמה את אמיצה מקרוב.'], ['elin', 'אני באה, דורגה. ואני באה בשביל הקרן.']] },
    },
    c1m5: {
      en: { name: "The Warchief's Gate", goal: "Destroy Dorga's fortress", chip: '🏰 Destroy the fortress',
        pre: [['dorga', 'First that horn ruins my sleep, and now you ruin my gate.'], ['elin', 'Give back the piece you stole, and my army goes home.'], ['dorga', 'Stole? Orcs do not steal. We win things in battle. So come and win it.'], ['elin', 'You burned our villages, Dorga.'], ['dorga', 'Empty villages. Your people were gone before my torches came. Did nobody tell you that?'], ['rowan', 'Commander, her whole army is behind that gate.'], ['elin', 'I know. Hold the line, build fast, and do not let her catch her breath.']],
        post: [['dorga', 'Enough. You won fairly, so here is a fair answer: we found this piece lying in a field. We did not break the horn.'], ['elin', 'Then why cross the river at all?'], ['dorga', 'Because a voice told me, night after night, that you had broken it, and that you were coming for us.'], ['mira', 'Ours was found the same way, in a field. And if it was not them, and it was not us…'], ['voice', '…then who?'], ['tobin', 'Tell me that was one of ours.'], ['shaman', 'That wind is too cold for the season. It blows from the land of graves.'], ['elin', 'Someone wanted us at war, Dorga. And we both listened.']] },
      he: { name: 'השער של המצביאה', goal: 'השמידו את המבצר של דורגה', chip: '🏰 השמידו את המבצר',
        pre: [['dorga', 'קודם הקרן הזאת הורסת לי את השינה, ועכשיו את הורסת לי את השער.'], ['elin', 'תחזירי את החלק שגנבת, והצבא שלי יחזור הביתה.'], ['dorga', 'גנבתי? אורקים לא גונבים. אנחנו זוכים בקרב. אז בואי תזכי בו.'], ['elin', 'שרפת לנו כפרים, דורגה.'], ['dorga', 'כפרים ריקים. האנשים שלכם הלכו לפני שהלפידים שלי הגיעו. אף אחד לא סיפר לך?'], ['rowan', 'המפקדת, כל הצבא שלה עומד מאחורי השער הזה.'], ['elin', 'אני יודעת. תחזיקו את הקו, תבנו מהר, ואל תתנו לה לנשום.']],
        post: [['dorga', 'מספיק. ניצחת ביושר, אז קבלי תשובה ישרה: מצאנו את החלק הזה זרוק בשדה. לא אנחנו שברנו את הקרן.'], ['elin', 'אז למה בכלל חציתם את הנהר?'], ['dorga', 'כי קול אחד אמר לי, לילה אחרי לילה, שאתם שברתם אותה, ושאתם באים אלינו.'], ['mira', 'גם את החלק שלנו מצאו ככה, בשדה. ואם זה לא הם, וזה לא אנחנו…'], ['voice', '…אז מי?'], ['tobin', 'תגידו לי שזה היה מישהו משלנו.'], ['shaman', 'הרוח הזאת קרה מדי לעונה. היא נושבת מארץ הקברים.'], ['elin', 'מישהו רצה שנילחם, דורגה. ושתינו הקשבנו לו.']] },
    },
  };
  const txt = (m) => STORY[m.id][WM.lang()] || STORY[m.id].en;

  // ---- voices: assets/campaign/voice/<lang>/<mission>-<pre|post>-<speech, from 1>.mp3 ---------------------------------
  // VOICED says how many speeches of a conversation are recorded in a language; the others are text only
  const VOICED = { 'en:c1m1-pre': 7 };
  const Voice = {
    src: null, ask: 0, bufs: {},
    load(url) {
      const ac = WM.Sound.ctx();
      return this.bufs[url] || (this.bufs[url] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ac.decodeAudioData(b)).catch(() => { delete this.bufs[url]; return null; }));
    },
    urls(key) { const l = WM.lang(), n = (WM.Sound.ctx() && VOICED[l + ':' + key]) || 0; return Array.from({ length: n }, (_, i) => `assets/campaign/voice/${l}/${key}-${i + 1}.mp3`); },
    stop() { this.ask++; if (this.src) { try { this.src.stop(); } catch (e) { /* already over */ } this.src = null; if (WM.Music && WM.Music.duck) WM.Music.duck(0.05); } },
    say(url) {
      this.stop(); if (!url) return;
      const n = this.ask;
      this.load(url).then((b) => {
        if (!b || n !== this.ask) return; // the player has moved on meanwhile
        const ac = WM.Sound.ctx(), s = ac.createBufferSource(), g = ac.createGain();
        g.gain.value = 1.6; s.buffer = b; s.connect(g); g.connect(WM.Sound.out()); s.start(); this.src = s;
        if (WM.Music && WM.Music.duck) WM.Music.duck(b.duration + 0.3);
        s.onended = () => { if (this.src === s) this.src = null; };
      });
    },
  };

  // ---- pictures (assets/campaign; how they were made: tools/campaign-map.py and the campaign notes in CLAUDE.md) ------
  const portrait = (who) => `<img src="assets/campaign/${who}.webp" alt="" draggable="false">`;
  // the road painted on the map, on the same 1200x600 field as the missions' places
  const ROAD = [[134, 394], [192, 391], [244, 379], [283, 335], [324, 315], [375, 303], [431, 311], [469, 341], [504, 364], [547, 387], [606, 400], [662, 385], [701, 362], [732, 338], [767, 311], [815, 303], [873, 314], [916, 327], [959, 351], [1010, 378], [1067, 381]];

  // ---- progress --------------------------------------------------------------------------------------
  const KEY = 'wm-camp'; // { stars: { missionId: [0/1, 0/1, 0/1] } }
  let mem = null; // when storage is unavailable, progress lasts as long as the page
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.stars) return s; } catch (e) { /* unavailable */ } return mem || { stars: {} }; };
  const store = (s) => { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* unavailable */ } };
  const got = (id) => load().stars[id] || [0, 0, 0];
  const sum = (a) => a.reduce((x, y) => x + (y ? 1 : 0), 0);
  const done = (m) => !!got(m.id)[0];
  const open_ = (i) => i === 0 || done(WM.MISSIONS[i]) || done(WM.MISSIONS[i - 1]);
  const fmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const starText = (m) => [WM.t('starWin')].concat(m.stars.map((s) => (s.keep != null ? WM.t('starKeep', { n: Math.round(s.keep * 100) }) : s.time != null ? WM.t('starTime', { t: fmt(s.time) }) : WM.t('starFell' + s.fell))));
  const starList = (m, a) => starText(m).map((s, i) => `<div class="${a[i] ? 'on' : ''}"><i>★</i><span>${s}</span></div>`).join('');

  // ---- screens ----------------------------------------------------------------------------------------
  const el = document.createElement('div');
  el.id = 'campScreen'; el.className = 'cp hidden';
  el.innerHTML = `<svg class="cp-map" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice"></svg>
    <div class="cp-top"><button class="cp-btn" id="cpBack">✕</button><h2 id="cpTitle"></h2><div class="cp-tabs" id="cpTabs"></div><span class="cp-total" id="cpTotal"></span></div>
    <div class="cp-note" id="cpNote"></div>
    <div class="cp-over hidden" id="cpCard"><div class="cp-card"></div></div>
    <div class="cp-talk hidden" id="cpTalk"><div class="cp-who"></div><div class="cp-say"><b></b><p></p><small></small></div><button class="cp-btn cp-skip"></button></div>
    <small class="cp-credit" dir="ltr">Voices: elevenlabs.io</small>`;
  document.getElementById('startScreen').appendChild(el);
  const $ = (id) => document.getElementById(id);
  const map = el.querySelector('.cp-map'), card = $('cpCard'), talkEl = $('cpTalk');
  let noteT = 0, cur = null;
  function note(s) { const n = $('cpNote'); n.textContent = s; n.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('show'), 2200); }

  function draw() {
    // ElevenLabs' free plan asks for a visible credit wherever its voices are heard
    el.querySelector('.cp-credit').hidden = !Object.keys(VOICED).some((k) => k.startsWith(WM.lang() + ':'));
    const L = WM.MISSIONS, now = L.findIndex((m) => !done(m));
    // a smooth line along the road, bright as far as the player has come
    const line = (R) => R.reduce((d, p, i) => (i ? d + ` Q${R[i - 1]} ${(R[i - 1][0] + p[0]) / 2} ${(R[i - 1][1] + p[1]) / 2}` : `M${p}`), '') + ` L${R[R.length - 1]}`;
    const far = now < 0 ? ROAD.length : now * 5 + 1;
    const star = 'M0 -10 L2.6 -3.4 L9.5 -3 L4.2 1.4 L6 8.2 L0 4.4 L-6 8.2 L-4.2 1.4 L-9.5 -3 L-2.6 -3.4Z';
    const nodes = L.map((m, i) => {
      const st = got(m.id), ok = open_(i), r = m.boss ? 33 : 28;
      const stars = [0, 1, 2].map((k) => `<path class="st ${st[k] ? 'on' : ''}" transform="translate(${(k - 1) * 23} ${r + 17 + (k === 1 ? 4 : 0)}) scale(1.1)" d="${star}"/>`).join('');
      return `<g class="cp-node ${ok ? '' : 'locked'} ${done(m) ? 'done' : ''} ${i === now ? 'now' : ''}" data-i="${i}" role="button" tabindex="0" aria-label="${txt(m).name}" transform="translate(${m.at})">
        <circle r="58" fill="transparent"/><circle class="cp-ring" r="${r + 12}"/><circle cy="4" r="${r + 5}" fill="#000" opacity=".45"/><circle class="rim" r="${r + 4}"/><circle class="face" r="${r - 2}"/>
        ${ok ? `<text y="11" text-anchor="middle">${['I', 'II', 'III', 'IV', 'V'][i]}</text>${stars}` : '<path class="lock" d="M-9 -2 V-7 A9 9 0 0 1 9 -7 V-2 H12 V13 H-12 V-2Z M-5 -2 H5 V-7 A5 5 0 0 0 -5 -7Z" fill-rule="evenodd"/>'}</g>`;
    }).join('');
    map.innerHTML = `<defs><linearGradient id="cpGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dd9a"/><stop offset=".5" stop-color="#b98a3c"/><stop offset="1" stop-color="#6e4a1a"/></linearGradient>
      <radialGradient id="cpBlue" cy=".3"><stop offset="0" stop-color="#3f6cb0"/><stop offset="1" stop-color="#142a52"/></radialGradient><radialGradient id="cpRed" cy=".3"><stop offset="0" stop-color="#c2452c"/><stop offset="1" stop-color="#5a150e"/></radialGradient>
      <radialGradient id="cpGrey" cy=".3"><stop offset="0" stop-color="#5a5550"/><stop offset="1" stop-color="#26221f"/></radialGradient></defs>
      <image href="assets/campaign/map1.webp" width="1200" height="600" preserveAspectRatio="none"/>
      <path class="cp-road" d="${line(ROAD)}"/><path class="cp-road far" d="${line(ROAD.slice(0, far))}"/>` + nodes;
    $('cpTitle').textContent = WM.t('campTitle');
    $('cpTabs').innerHTML = [1, 2, 3].map((c) => `<button data-c="${c}" class="${c === 1 ? 'on' : ''}">${c === 1 ? '' : '🔒 '}${WM.t('campCh' + c)}</button>`).join('');
    $('cpTotal').textContent = '★ ' + L.reduce((n, m) => n + sum(got(m.id)), 0) + '/' + L.length * 3;
  }
  function open() { cur = null; card.classList.add('hidden'); talkEl.classList.add('hidden'); el.classList.remove('hidden'); draw(); }
  function close() { el.classList.add('hidden'); }

  // a mission's card: its goal, its stars, what is new in it
  function showCard(m) {
    cur = m;
    const s = txt(m), icon = (k, ban) => `<span class="cp-ic ${ban ? 'ban' : ''}"><canvas width="120" height="120" data-k="${k}"></canvas>${WM.bName(k, m.fac[0])}</span>`;
    const box = card.firstElementChild;
    box.innerHTML = `<button class="dp-x" aria-label="close">✕</button><h2>${WM.MISSIONS.indexOf(m) + 1}. ${s.name}</h2><p class="cp-goal">${s.goal}</p>
      <div class="cp-stars">${starList(m, got(m.id))}</div>
      <div class="cp-new"><b>${WM.t('campNew')}</b>${m.unlock.map((k) => icon(k)).join('')}${m.ban ? `<b>${WM.t('campBan')}</b>` + m.ban.map((k) => icon(k, true)).join('') : ''}</div>
      <button class="dp-go cp-go" data-t="campFight">${WM.t('campFight')}</button>`;
    for (const c of box.querySelectorAll('canvas')) { const x = c.getContext('2d'); x.scale(1.45, 1.45); WM.drawBuildingSprite(x, c.dataset.k, 0, 41, 54, 0.82, null, m.fac[0]); }
    box.querySelector('.dp-x').addEventListener('click', () => { cur = null; card.classList.add('hidden'); });
    const go = box.querySelector('.cp-go');
    go.addEventListener('click', () => WM.overSave(go, () => { WM.Sound.play('click'); fight(m); }));
    card.classList.remove('hidden');
  }
  function fight(m) { card.classList.add('hidden'); talk(txt(m).pre, () => { close(); WM.startGame({ mission: m.id }); }, m.id + '-pre'); }

  // a conversation: one speech at a time, a tap goes on
  let say = null;
  function talk(lines, then, key) {
    let i = -1;
    WM.Sound.init(); // a tap brought us here, so sound may start
    const voices = Voice.urls(key); voices.forEach((u) => Voice.load(u));
    for (const [w] of lines) new Image().src = `assets/campaign/${w}.webp`; // fetched ahead, so nobody speaks from an empty frame
    const who = talkEl.querySelector('.cp-who'), box = talkEl.querySelector('.cp-say');
    const end = () => { say = null; Voice.stop(); talkEl.classList.add('hidden'); then(); };
    say = { end, next() {
      if (++i >= lines.length) { end(); return; }
      const [w, t] = lines[i];
      Voice.say(voices[i]);
      talkEl.classList.toggle('right', !!RIGHT[w]);
      if (who.dataset.w !== w) { who.dataset.w = w; who.innerHTML = portrait(w); who.classList.remove('in'); void who.offsetWidth; who.classList.add('in'); }
      box.querySelector('b').textContent = WHO[w][WM.lang()]; box.querySelector('p').textContent = t;
      box.querySelector('small').textContent = `${WM.t('campTap')} · \u2068${i + 1}/${lines.length}\u2069`;
    } };
    delete who.dataset.w;
    talkEl.querySelector('.cp-skip').textContent = WM.t('campSkip');
    talkEl.classList.remove('hidden');
    say.next();
  }
  talkEl.addEventListener('click', (e) => { if (!say) return; WM.Sound.play('click'); if (e.target.closest('.cp-skip')) say.end(); else say.next(); });

  function pickNode(e) {
    const g = e.target.closest('.cp-node'); if (!g) return;
    const i = +g.dataset.i; WM.Sound.play('click');
    if (open_(i)) showCard(WM.MISSIONS[i]); else note(WM.t('campLocked'));
  }
  map.addEventListener('click', pickNode);
  map.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickNode(e); } });
  $('cpTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b && b.dataset.c !== '1') note(WM.t('campSoon')); });
  $('cpBack').addEventListener('click', () => { WM.Sound.play('click'); close(); });

  // ---- during and after a battle ------------------------------------------------------------------------
  let last = null; // { m, won }: the mission battle that has just ended
  WM.Campaign = {
    open, VOICED, Voice,
    // the goal and its clock, in the corner of the battlefield
    goal(g, m) {
      const win = m.scn.win || {}, lose = m.scn.lose || {}, lim = win.hold || lose.time;
      const n = win.raze ? m.scn.pre.filter((p) => p.s === 1 && p.k === win.raze).length - g.buildings.filter((b) => b.side === 1 && b.type === win.raze).length : 0;
      const left = lim ? Math.max(0, Math.ceil(lim - g.time)) : 0;
      const h = `<span>${txt(m).chip.replace('{n}', n)}</span><b class="${lose.time && left < 60 ? 'hot' : ''}">${lim ? '⏳ ' + fmt(left) : fmt(g.time)}</b>`;
      if (this.html !== h) $('goal').innerHTML = this.html = h;
    },
    // the end screen of a mission: how it ended, and the stars. A replay counts for nothing new
    end(g, m, replay) {
      const st = WM.missionStars(m, g).map((x) => (x ? 1 : 0)), won = !!st[0], t = fmt(g.time), why = g.over.why;
      const sub = { held: 'campHeld', razed: 'campRazed', time: 'campOutOfTime', keep: 'campKeepFell' }[why];
      if (sub) $('endSub').textContent = WM.t(sub, { t });
      $('endStars').innerHTML = starList(m, st);
      $('rematchBtn').textContent = WM.t(won ? 'campNext' : 'campRetry'); $('againBtn').textContent = WM.t('campMap');
      if (replay) return;
      const s = load(), old = got(m.id);
      if (won) { s.stars[m.id] = st.map((x, i) => (x || old[i] ? 1 : 0)); store(s); }
      last = { m, won };
    },
    // the big button of the end screen: on with the story after a win, the same battle again after a loss
    after() {
      open();
      if (!last) return;
      const { m, won } = last, i = WM.MISSIONS.indexOf(m), nx = WM.MISSIONS[i + 1];
      if (!won) { close(); WM.startGame({ mission: m.id }); return; }
      talk(txt(m).post, () => { draw(); if (nx) showCard(nx); else note(WM.t('campEnd')); }, m.id + '-post');
    },
  };

  const btn = document.createElement('button');
  btn.className = 'st-daily-btn st-camp-btn'; btn.id = 'campBtn'; btn.dataset.t = 'campBtn'; btn.textContent = WM.t('campBtn');
  btn.addEventListener('click', () => { WM.Sound.play('click'); open(); });
  WM.startRow.insertBefore(btn, WM.startRow.firstChild);
})();
