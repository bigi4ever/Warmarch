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
    dorga: { en: 'Warchief Dorga', he: 'המצביאה דורגה' }, voice: { en: 'A voice in the wind', he: 'קול ברוח' },
  };
  const RIGHT = { dorga: 1, voice: 1 }; // these stand on the enemy's side of the picture
  const STORY = {
    c1m1: {
      en: { name: 'Smoke on the Border', goal: 'Destroy the orc camp', chip: '⚔️ Destroy the camp',
        pre: [['tobin', 'Commander Elin! Villages are burning along the border. The orcs crossed the river last night.'], ['elin', 'Twenty quiet years, and now this. Why?'], ['tobin', 'They keep shouting about a broken horn. Let us stop them first and ask later.'], ['elin', 'Then we raise a keep and stand in the road. No one gets past us.']],
        post: [['tobin', 'They are running! And look what their captain carried: a drawing of a horn, broken in three.'], ['elin', 'The Last Horn. Whoever sounds it calls an army that has no end.'], ['tobin', 'We found one piece ourselves. If the orcs hold another, they must be the ones who broke it.'], ['elin', 'Then we are going to take it back.']] },
      he: { name: 'עשן בגבול', goal: 'השמידו את מחנה האורקים', chip: '⚔️ השמידו את המחנה',
        pre: [['tobin', 'המפקדת אלין! כפרים בוערים לאורך הגבול. האורקים חצו את הנהר בלילה.'], ['elin', 'עשרים שנה של שקט, ופתאום זה. למה?'], ['tobin', 'הם צועקים משהו על קרן שבורה. קודם נעצור אותם, אחר כך נשאל.'], ['elin', 'אז נקים מבצר ונעמוד באמצע הדרך. אף אחד לא עובר.']],
        post: [['tobin', 'הם בורחים! ותראי מה היה אצל המפקד שלהם: ציור של קרן, שבורה לשלושה חלקים.'], ['elin', 'הקרן האחרונה. מי שתוקע בה מזעיק צבא שאין לו סוף.'], ['tobin', 'חלק אחד מצאנו אנחנו. אם חלק שני אצל האורקים, בטח הם ששברו אותה.'], ['elin', 'אז נלך לקחת אותו.']] },
    },
    c1m2: {
      en: { name: 'The Wolves of the Pass', goal: 'Hold out for 5 minutes. Your keep must stand', chip: '🛡️ Hold out',
        pre: [['tobin', 'The pass is narrow and the snow is deep, but their wolves know every stone of it.'], ['elin', 'Our army is still on the road. How long until it gets here?'], ['tobin', 'Five minutes, if we keep the pass open. A long pike is the one thing a wolf fears.'], ['elin', 'Then we hold for five minutes.']],
        post: [['tobin', 'Our army is here! The pass is ours.'], ['elin', 'Those riders did not come to rob us. They were guarding someone.'], ['tobin', 'Their warchief, Dorga. She is waiting on the far side of the forest.']] },
      he: { name: 'הזאבים של המעבר', goal: 'החזיקו מעמד 5 דקות. המבצר חייב לעמוד', chip: '🛡️ החזיקו מעמד',
        pre: [['tobin', 'המעבר צר והשלג עמוק, אבל הזאבים שלהם מכירים כאן כל אבן.'], ['elin', 'הצבא שלנו עוד בדרך. כמה זמן עד שיגיע?'], ['tobin', 'חמש דקות, אם נשאיר את המעבר פתוח. רומח ארוך הוא הדבר היחיד שזאב מפחד ממנו.'], ['elin', 'אז נחזיק מעמד חמש דקות.']],
        post: [['tobin', 'הצבא שלנו הגיע! המעבר בידיים שלנו.'], ['elin', 'הרוכבים האלה לא באו לשדוד. הם שמרו על מישהו.'], ['tobin', 'על המצביאה שלהם, דורגה. היא מחכה בצד השני של היער.']] },
    },
    c1m3: {
      en: { name: 'No Bows in the Fog', goal: 'Destroy the orc camp without archers', chip: '🚫🏹 No archers',
        pre: [['tobin', 'I have never seen fog like this. Our archers cannot see the tips of their own arrows.'], ['elin', 'Then the bows stay in the wagon. We fight up close.'], ['tobin', 'I know some axe fighters in the north. They are not cheap, but a market will pay for them.']],
        post: [['elin', 'Did you hear that? Something whispered in the fog.'], ['tobin', 'Only the wind, Commander.'], ['elin', 'The wind does not know my name.']] },
      he: { name: 'בלי קשתות בערפל', goal: 'השמידו את מחנה האורקים בלי קשתים', chip: '🚫🏹 בלי קשתים',
        pre: [['tobin', 'ערפל כזה לא ראיתי מימיי. הקשתים שלנו לא רואים את קצה החץ.'], ['elin', 'אז הקשתות נשארות בעגלה. נילחם מקרוב.'], ['tobin', 'אני מכיר לוחמי גרזן מהצפון. הם לא זולים, אבל שוק טוב ישלם עליהם.']],
        post: [['elin', 'שמעת את זה? משהו לחש בתוך הערפל.'], ['tobin', 'זו רק הרוח, המפקדת.'], ['elin', 'הרוח לא יודעת איך קוראים לי.']] },
    },
    c1m4: {
      en: { name: 'The Broken Camp', goal: 'Bring down the 3 spike towers within 10 minutes', chip: '🗼 Towers {n}/3',
        pre: [['tobin', 'Our forward camp… They got here before us. Half of it is ash.'], ['elin', 'What is still standing?'], ['tobin', 'A cracked keep, a barracks and a market. Three spike towers block the road, and more orcs will be here by nightfall.'], ['elin', 'Then the towers fall first. Bring up the catapults.']],
        post: [['tobin', 'The last tower is down! The road to the gate is open.'], ['dorga', 'Little commander! You burned three of my towers. Come to the gate, and we will see how brave you are up close.'], ['elin', 'I am coming, Dorga. And I am coming for the horn.']] },
      he: { name: 'המחנה השבור', goal: 'הפילו את 3 מגדלי הקוצים תוך 10 דקות', chip: '🗼 מגדלים {n}/3',
        pre: [['tobin', 'המחנה הקדמי שלנו… הם הגיעו לפנינו. חצי ממנו אפר.'], ['elin', 'מה עוד עומד?'], ['tobin', 'מבצר סדוק, מחנה ושוק. שלושה מגדלי קוצים חוסמים את הדרך, ועד הלילה יגיעו עוד אורקים.'], ['elin', 'אז המגדלים ייפלו קודם. תביאו את הקטפולטות.']],
        post: [['tobin', 'המגדל האחרון נפל! הדרך אל השער פתוחה.'], ['dorga', 'מפקדת קטנה! שרפת לי שלושה מגדלים. בואי אל השער, ונראה כמה את אמיצה מקרוב.'], ['elin', 'אני באה, דורגה. ואני באה בשביל הקרן.']] },
    },
    c1m5: {
      en: { name: "The Warchief's Gate", goal: "Destroy Dorga's fortress", chip: '🏰 Destroy the fortress',
        pre: [['dorga', 'First that horn ruins my sleep, and now you ruin my gate.'], ['elin', 'Give back the piece you stole, and my army goes home.'], ['dorga', 'Stole? Orcs do not steal. We win things in battle. So come and win it.']],
        post: [['dorga', 'Enough. You won fairly, so here is a fair answer: we found this piece lying in a field. We did not break the horn.'], ['elin', 'We found ours the same way. But if it was not you, and it was not us…'], ['voice', '…then who?'], ['dorga', 'That wind is too cold for the season. It blows from the land of graves.']] },
      he: { name: 'השער של המצביאה', goal: 'השמידו את המבצר של דורגה', chip: '🏰 השמידו את המבצר',
        pre: [['dorga', 'קודם הקרן הזאת הורסת לי את השינה, ועכשיו את הורסת לי את השער.'], ['elin', 'תחזירי את החלק שגנבת, והצבא שלי יחזור הביתה.'], ['dorga', 'גנבתי? אורקים לא גונבים. אנחנו זוכים בקרב. אז בואי תזכי בו.']],
        post: [['dorga', 'מספיק. ניצחת ביושר, אז קבלי תשובה ישרה: מצאנו את החלק הזה זרוק בשדה. לא אנחנו שברנו את הקרן.'], ['elin', 'גם אנחנו מצאנו את שלנו ככה. אבל אם זה לא אתם, וזה לא אנחנו…'], ['voice', '…אז מי?'], ['dorga', 'הרוח הזאת קרה מדי לעונה. היא נושבת מארץ הקברים.']] },
    },
  };
  const txt = (m) => STORY[m.id][WM.lang()] || STORY[m.id].en;

  // ---- portraits, drawn here ---------------------------------------------------------------------
  const O = 'stroke="#2b1650" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
  const N = 'stroke="#2b1650" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const eye = (x, y, c, r) => `<ellipse cx="${x}" cy="${y}" rx="${r || 9}" ry="${(r || 9) * 1.15}" fill="#fff" stroke="#2b1650" stroke-width="3.5"/><circle cx="${x + 1.5}" cy="${y + 1}" r="${(r || 9) * 0.58}" fill="${c}"/><circle cx="${x + 1.5}" cy="${y + 1}" r="${(r || 9) * 0.3}" fill="#1c0f33"/><circle cx="${x + 3.5}" cy="${y - 2}" r="2" fill="#fff"/>`;
  const FACE = {
    elin: `
      <path d="M70 118 C52 60 92 24 130 26 C176 26 206 62 190 122 C196 150 186 170 172 178 L86 178 C68 166 62 146 70 118Z" fill="#a8432a" ${O}/>
      <path d="M22 300 C24 236 62 208 100 200 L160 200 C200 208 236 236 238 300Z" fill="#2f6fd6" ${O}/>
      <path d="M100 196 L130 236 L160 196 L160 176 L100 176Z" fill="#e9b088" ${O}/>
      <path d="M84 206 C74 214 76 232 92 238 L130 262 L168 238 C184 232 186 214 176 206 L130 240Z" fill="#ffcf3a" ${O}/>
      <path d="M20 262 C16 222 48 200 82 208 C90 232 82 256 64 272Z" fill="#dfe6f2" ${O}/><path d="M32 246 C44 228 60 222 78 226" ${N}/>
      <path d="M240 262 C244 222 212 200 178 208 C170 232 178 256 196 272Z" fill="#dfe6f2" ${O}/><path d="M228 246 C216 228 200 222 182 226" ${N}/>
      <circle cx="130" cy="262" r="13" fill="#ff8a2a" ${O}/>
      <path d="M82 112 C82 72 104 62 130 62 C158 62 178 74 178 112 C178 156 156 186 130 186 C104 186 82 156 82 112Z" fill="#f6c49c" ${O}/>
      <path d="M74 116 C70 62 108 40 136 42 C176 44 192 78 186 118 C178 104 172 94 166 84 C146 92 124 88 112 78 C104 96 92 104 82 128Z" fill="#c9552f" ${O}/>
      <path d="M78 84 C104 66 158 64 184 84 L186 98 C158 80 104 80 77 98Z" fill="#ffcf3a" ${O}/><path d="M131 64 L141 77 L131 90 L121 77Z" fill="#4fb8ff" ${O}/>
      ${eye(109, 122, '#2f8a5a', 10)}${eye(153, 122, '#2f8a5a', 10)}
      <path d="M96 104 C104 98 114 99 120 104 M142 104 C148 99 158 98 166 104" stroke="#7a2c18" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M131 130 C128 138 128 142 134 143 M116 160 C126 168 140 167 148 157" ${N}/>
      <path d="M90 138 l9 3 M91 146 l7 1" stroke="#e08a68" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M176 112 C200 140 202 176 186 206 C180 196 172 188 172 178 C182 156 180 134 176 112Z" fill="#c9552f" ${O}/><path d="M174 180 L192 186" stroke="#ffcf3a" stroke-width="8" stroke-linecap="round"/>`,
    tobin: `
      <path d="M12 300 C14 238 52 210 96 202 L164 202 C210 210 246 238 248 300Z" fill="#6a7690" ${O}/>
      <path d="M92 202 L88 300 L172 300 L168 202Z" fill="#2f6fd6" ${O}/><path d="M130 232 L148 250 L130 274 L112 250Z" fill="#ffcf3a" ${O}/>
      <path d="M78 192 C96 216 164 216 182 192 L180 218 C160 236 100 236 80 218Z" fill="#9aa6bd" ${O}/>
      <path d="M76 110 C74 74 100 60 130 60 C162 60 186 74 184 110 L184 150 C182 184 158 202 130 202 C102 202 78 184 76 150Z" fill="#dc9a74" ${O}/>
      <path d="M70 128 C58 122 56 148 74 154Z M190 128 C202 122 204 148 186 154Z" fill="#dc9a74" ${O}/>
      ${eye(108, 124, '#4a6a9a', 8)}${eye(154, 124, '#4a6a9a', 8)}
      <path d="M90 108 C100 98 114 102 120 110 M142 110 C150 102 164 98 172 108" stroke="#d8d4e4" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M130 122 C118 140 112 150 124 156 C130 160 142 158 144 150 C146 142 138 134 136 124" fill="#cf825e" ${N}/>
      <path d="M130 156 C112 148 88 158 70 184 C88 184 96 192 112 184 C122 184 126 178 130 172 C134 178 140 184 150 184 C164 192 172 184 192 184 C174 158 148 148 130 156Z" fill="#eceaf4" ${O}/>
      <path d="M112 194 C124 190 138 190 148 194" ${N}/>
      <path d="M160 132 L176 150" stroke="#a85c42" stroke-width="5" stroke-linecap="round"/>
      <path d="M42 98 C54 86 72 80 76 80 C82 36 104 22 130 22 C158 22 180 36 184 80 C192 80 208 86 220 98 C190 108 70 108 42 98Z" fill="#aeb9cd" ${O}/>
      <path d="M78 80 C108 88 154 88 183 80" ${N}/><path d="M130 24 L130 82" stroke="#ffcf3a" stroke-width="9"/><path d="M100 40 C92 50 90 60 90 68" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>`,
    dorga: `
      <path d="M4 300 C2 236 40 200 92 196 L168 196 C222 200 258 236 256 300Z" fill="#5a3a2a" ${O}/>
      <path d="M2 262 L10 230 L22 238 L30 208 L46 218 L60 192 L76 208 L96 192 L112 214 L130 200 L148 214 L166 192 L184 208 L200 192 L214 218 L230 208 L238 238 L250 230 L258 262 C220 236 170 242 130 256 C90 242 40 236 2 262Z" fill="#b9683a" ${O}/>
      <path d="M52 78 C34 110 40 160 34 214 C50 226 64 222 70 208 C74 170 70 130 78 100Z M208 78 C226 110 220 160 226 214 C210 226 196 222 190 208 C186 170 190 130 182 100Z" fill="#d6d2e2" ${O}/>
      <path d="M40 140 L74 150 M37 172 L72 180 M220 140 L186 150 M223 172 L188 180" stroke="#ff8a2a" stroke-width="7" stroke-linecap="round"/>
      <path d="M66 112 C44 98 26 100 18 90 C20 122 42 142 68 140Z M194 112 C216 98 234 100 242 90 C240 122 218 142 192 140Z" fill="#6fb04a" ${O}/>
      <circle cx="30" cy="112" r="7" fill="none" stroke="#ffcf3a" stroke-width="5"/>
      <path d="M64 106 C62 60 92 44 130 44 C168 44 198 60 196 106 C196 128 204 146 194 170 C182 200 156 210 130 210 C104 210 78 200 66 170 C56 146 64 128 64 106Z" fill="#7cc454" ${O}/>
      <path d="M60 92 C60 44 98 26 130 26 C162 26 200 44 200 92 C180 66 160 62 130 74 C100 62 80 66 60 92Z" fill="#e6e2f0" ${O}/><path d="M130 30 L130 70 M100 40 C96 50 94 56 92 62 M160 40 C164 50 166 56 168 62" ${N}/>
      <path d="M78 118 C90 108 108 112 120 124 L120 130 L80 126Z M182 118 C170 108 152 112 140 124 L140 130 L180 126Z" fill="#5a9a38"/>
      ${eye(102, 128, '#e08a1a', 9)}${eye(158, 128, '#e08a1a', 9)}
      <path d="M78 110 C92 104 110 110 122 122 M182 110 C168 104 150 110 138 122" stroke="#3a2a4a" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M118 150 C112 158 120 164 130 160 C140 164 148 158 142 150" ${N}/>
      <path d="M94 176 C112 166 148 166 166 176 C152 190 108 190 94 176Z" fill="#4a1c34" ${O}/>
      <path d="M98 184 C92 168 92 158 98 146 C108 156 112 168 112 182Z" fill="#fff6dc" ${O}/><path d="M162 184 C166 172 166 166 162 158 L150 162 C148 170 148 176 148 182Z" fill="#fff6dc" ${O}/><path d="M148 168 L165 164 L163 156 L150 160Z" fill="#ffcf3a" ${O}/>
      <path d="M72 144 L90 150 M72 156 L88 160 M188 144 L170 150 M188 156 L172 160" stroke="#d9442e" stroke-width="6" stroke-linecap="round"/>`,
    voice: `
      <path d="M20 300 C22 210 58 176 72 110 C82 52 108 26 130 26 C152 26 178 52 188 110 C202 176 238 210 240 300 L214 284 L190 300 L160 282 L130 300 L100 282 L70 300 L46 284Z" fill="#4a3a78" ${O}/>
      <path d="M84 124 C86 78 106 58 130 58 C154 58 174 78 176 124 C176 164 154 192 130 192 C106 192 84 164 84 124Z" fill="#1c0f33" ${O}/>
      <ellipse cx="111" cy="124" rx="9" ry="13" fill="#8dffd8"/><ellipse cx="149" cy="124" rx="9" ry="13" fill="#8dffd8"/>
      <path d="M12 180 C50 160 70 196 112 178 M150 226 C186 204 208 240 250 218 M20 252 C46 240 66 258 92 248" stroke="#c8f5ff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".7"/>`,
  };
  const portrait = (who) => `<svg viewBox="0 0 260 300" aria-hidden="true">${FACE[who]}</svg>`;

  // ---- the map of chapter 1, drawn here ------------------------------------------------------------
  const o3 = 'stroke="#2b1650" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-6" width="10" height="20" fill="#7a4a2a" ${o3}/><path d="M0 -58 C24 -50 30 -26 22 -10 C10 0 -10 0 -22 -10 C-30 -26 -24 -50 0 -58Z" fill="${c}" ${o3}/><path d="M-10 -38 C-6 -46 0 -48 6 -48" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-4" width="8" height="16" fill="#5a3a2a" ${o3}/><path d="M0 -74 L20 -40 L11 -40 L27 -4 L-27 -4 L-11 -40 L-20 -40Z" fill="${c}" ${o3}/></g>`;
  const peak = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-92 0 L-20 -118 L4 -92 L26 -126 L98 0Z" fill="#8d86b8" ${o3}/><path d="M-46 -76 L-20 -118 L4 -92 L26 -126 L56 -74 L38 -82 L24 -62 L6 -78 L-12 -58 L-26 -80Z" fill="#fff" ${o3}/><path d="M26 -58 L48 -14" stroke="#6b639a" stroke-width="7" stroke-linecap="round"/></g>`;
  const MAP1 = () => `
    <defs><linearGradient id="cpSea" x1="0" x2="1"><stop offset="0" stop-color="#93d65c"/><stop offset=".5" stop-color="#b5cf57"/><stop offset=".78" stop-color="#e2a24a"/><stop offset="1" stop-color="#8f6a9c"/></linearGradient></defs>
    <rect x="-300" y="-300" width="1800" height="1200" fill="url(#cpSea)"/>
    <path d="M-300 150 C-60 110 120 190 330 130 C520 80 700 170 900 110 C1060 70 1200 130 1500 90 L1500 -300 L-300 -300Z" fill="#7fc3a0" opacity=".55"/>
    <path d="M-300 560 C0 500 180 590 420 540 C640 500 820 590 1040 540 C1200 510 1300 560 1500 540 L1500 900 L-300 900Z" fill="#5f9a48" opacity=".45"/>
    <path d="M262 -300 C300 60 206 170 268 300 C318 400 236 480 292 900" fill="none" stroke="#2b1650" stroke-width="50"/><path d="M262 -300 C300 60 206 170 268 300 C318 400 236 480 292 900" fill="none" stroke="#4fb8ff" stroke-width="42"/>
    <path d="M256 90 C246 140 244 170 256 214 M282 420 C276 450 272 476 276 510" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    ${peak(330, 218, 1.05)}${peak(520, 206, 1.15)}${peak(432, 176, .8)}${peak(650, 176, .7)}
    ${[[480, 390, 1.1], [520, 440, 1.2], [560, 350, 1], [640, 350, 1.05], [690, 420, 1.2], [655, 480, 1.1], [510, 500, 1.1], [590, 505, 1], [450, 450, .95]].map(([x, y, s], i) => pine(x, y, s, i % 2 ? '#2e7a4a' : '#3f935a')).join('')}
    ${[[70, 250, .9, '#58b04a'], [120, 215, 1, '#6cc456'], [60, 480, 1.1, '#58b04a'], [215, 500, .9, '#6cc456'], [355, 480, .9, '#c8b93e'], [860, 470, 1, '#f08a30'], [905, 500, 1.1, '#e8622c'], [770, 460, .9, '#f6b03e'], [905, 200, .9, '#e8622c'], [860, 170, .8, '#f08a30']].map((a) => tree(...a)).join('')}
    <g opacity=".8" fill="#fff"><path d="M440 420 C470 398 500 420 530 408 C570 390 620 420 660 404 C700 396 740 410 746 428 C720 444 680 430 640 442 C590 452 560 432 520 444 C480 450 440 444 440 420Z" opacity=".75"/><path d="M500 356 C530 342 560 356 600 346 C640 338 690 350 700 362 C670 376 620 364 580 374 C550 380 510 374 500 356Z" opacity=".6"/></g>
    <!-- the castle -->
    <g transform="translate(110 350)"><path d="M-46 20 L-46 -34 L46 -34 L46 20Z" fill="#e9e4f4" ${o3}/><path d="M-64 20 L-64 -52 L-36 -52 L-36 20Z M36 20 L36 -52 L64 -52 L64 20Z" fill="#fff" ${o3}/><path d="M-70 -52 L-50 -88 L-30 -52Z M30 -52 L50 -88 L70 -52Z" fill="#2f6fd6" ${o3}/><path d="M-14 -34 L-14 -70 L14 -70 L14 -34Z" fill="#fff" ${o3}/><path d="M-22 -70 L0 -112 L22 -70Z" fill="#2f6fd6" ${o3}/><path d="M0 -112 L0 -136 L24 -128 L0 -120" fill="#ffcf3a" ${o3}/><path d="M-12 20 L-12 -4 C-12 -18 12 -18 12 -4 L12 20Z" fill="#7a4a2a" ${o3}/></g>
    <!-- the broken camp -->
    <g transform="translate(770 210)"><path d="M-44 14 L-20 -34 L8 14Z" fill="#dfe6f2" ${o3}/><path d="M10 14 L22 -20 L30 -12 L36 -26 L52 14Z" fill="#8a7a9a" ${o3}/><path d="M-20 -34 L-14 14" ${o3} fill="none"/><path d="M20 -34 C10 -54 34 -58 24 -80 M40 -40 C34 -56 50 -62 44 -78" stroke="#6b5c8a" stroke-width="8" fill="none" stroke-linecap="round" opacity=".75"/></g>
    <!-- Dorga's gate -->
    <g transform="translate(1056 296)"><path d="M-84 34 L-84 -28 L-72 -48 L-60 -28 L-48 -48 L-36 -28 L36 -28 L48 -48 L60 -28 L72 -48 L84 -28 L84 34Z" fill="#8a5a3a" ${o3}/><path d="M-36 34 L-36 -74 L36 -74 L36 34Z" fill="#a86e44" ${o3}/><path d="M-46 -74 L-30 -106 L-18 -78 L0 -118 L18 -78 L30 -106 L46 -74Z" fill="#c8372d" ${o3}/><path d="M-20 34 L-20 -14 C-20 -34 20 -34 20 -14 L20 34Z" fill="#2b1650" ${o3}/><path d="M-10 34 L-10 -20 M0 34 L0 -24 M10 34 L10 -20" stroke="#8d86b8" stroke-width="4"/><path d="M-72 -48 L-72 -84 L-46 -74 L-72 -64 M72 -48 L72 -84 L98 -74 L72 -64" fill="#c8372d" ${o3}/></g>
    <!-- the grave lands, far away -->
    <g opacity=".85"><path d="M1130 190 C1160 150 1240 150 1500 120 L1500 330 C1300 300 1180 280 1130 190Z" fill="#5b4a8a"/><path d="M1160 214 L1160 190 C1160 176 1182 176 1182 190 L1182 214Z M1204 246 L1204 218 C1204 204 1228 204 1228 218 L1228 246Z" fill="#a79fd0" ${o3}/></g>`;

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
    <div class="cp-talk hidden" id="cpTalk"><div class="cp-who"></div><div class="cp-say"><b></b><p></p><small></small></div><button class="cp-btn cp-skip"></button></div>`;
  document.getElementById('startScreen').appendChild(el);
  const $ = (id) => document.getElementById(id);
  const map = el.querySelector('.cp-map'), card = $('cpCard'), talkEl = $('cpTalk');
  let noteT = 0, cur = null;
  function note(s) { const n = $('cpNote'); n.textContent = s; n.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('show'), 2200); }

  function draw() {
    const L = WM.MISSIONS, now = L.findIndex((m) => !done(m));
    const P = L.map((m) => m.at);
    // a smooth road through all five places
    let d = `M${P[0]}`;
    for (let i = 1; i < P.length; i++) { const mx = (P[i - 1][0] + P[i][0]) / 2; d += ` C${mx} ${P[i - 1][1]} ${mx} ${P[i][1]} ${P[i]}`; }
    const nodes = L.map((m, i) => {
      const st = got(m.id), ok = open_(i), c = done(m) ? '#ffcf3a' : ok ? '#ff7a2a' : '#b9b2cc', r = m.boss ? 38 : 32;
      const stars = [0, 1, 2].map((k) => `<path transform="translate(${(k - 1) * 25} ${r + 15 - (k === 1 ? -5 : 0)}) scale(1.15)" d="M0 -10 L3 -3.5 L10 -3 L4.6 1.8 L6.4 9 L0 5 L-6.4 9 L-4.6 1.8 L-10 -3 L-3 -3.5Z" fill="${st[k] ? '#ffcf3a' : '#fff'}" stroke="#2b1650" stroke-width="3" stroke-linejoin="round"/>`).join('');
      return `<g class="cp-node ${ok ? '' : 'locked'} ${i === now ? 'now' : ''}" data-i="${i}" role="button" tabindex="0" aria-label="${txt(m).name}" transform="translate(${m.at})">
        <circle r="60" fill="transparent"/><circle class="cp-ring" r="${r + 10}" fill="none" stroke="#fff" stroke-width="7"/><circle cy="7" r="${r}" fill="#2b1650" stroke="#2b1650" stroke-width="6"/><circle r="${r}" fill="${c}" stroke="#2b1650" stroke-width="6"/>
        <path d="M${-r * .6} ${-r * .45} A ${r * .76} ${r * .76} 0 0 1 ${r * .3} ${-r * .7}" stroke="#fff" stroke-opacity=".7" stroke-width="6" fill="none" stroke-linecap="round"/>
        <text y="13" text-anchor="middle">${ok ? i + 1 : '🔒'}</text>${ok ? stars : ''}</g>`;
    }).join('');
    map.innerHTML = MAP1() + `<path d="${d}" fill="none" stroke="#2b1650" stroke-width="20" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#ffe9b0" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b8862f" stroke-width="4" stroke-dasharray="2 16" stroke-linecap="round"/>` + nodes;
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
  function fight(m) { card.classList.add('hidden'); talk(txt(m).pre, () => { close(); WM.startGame({ mission: m.id }); }); }

  // a conversation: one speech at a time, a tap goes on
  let say = null;
  function talk(lines, then) {
    let i = -1;
    const who = talkEl.querySelector('.cp-who'), box = talkEl.querySelector('.cp-say');
    const end = () => { say = null; talkEl.classList.add('hidden'); then(); };
    say = { end, next() {
      if (++i >= lines.length) { end(); return; }
      const [w, t] = lines[i];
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
    open,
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
      talk(txt(m).post, () => { draw(); if (nx) showCard(nx); else note(WM.t('campEnd')); });
    },
  };

  const btn = document.createElement('button');
  btn.className = 'st-daily-btn st-camp-btn'; btn.id = 'campBtn'; btn.dataset.t = 'campBtn'; btn.textContent = WM.t('campBtn');
  btn.addEventListener('click', () => { WM.Sound.play('click'); open(); });
  WM.startRow.insertBefore(btn, WM.startRow.firstChild);
})();
