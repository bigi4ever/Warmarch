// Warmarch — game balance and layout constants.
window.WM = window.WM || {};

WM.W = 4800;            // logical world width (a long lane; the camera shows about a third)
WM.H = 900;             // logical world height
WM.CELL = 60;           // build grid cell size
WM.COLS = 7;            // territory width in tiles; the keep takes 2×2 of them
WM.ROWS = 12;
WM.ZONE_TOP = 90;
WM.ZONE_X = [40, 4340];  // left edge of each side's territory
WM.ROAD = [480, 4320];   // open battlefield between the territories
WM.SETUP_COUNTDOWN = 3;  // seconds between both keeps placed and the battle starting
WM.FOG_CELL = 50;        // fog-of-war grid resolution
WM.VISION = { unit: 230, flyer: 280, building: 190, keep: 420, builder: 140 };
WM.PAN_SPEED = 1500;     // camera speed for A/D and arrow keys, world px per second
WM.KEEP_Y = 450;
WM.LANE_TOP = 110;
WM.LANE_BOTTOM = 790;

WM.KEEP_INCOME_TIME = 20; // the keep pays base income on its own timer
WM.WAVE_TIME = 20;      // pacing unit used by the AI (seconds)
WM.START_GOLD = 250;
WM.BASE_INCOME = 30;    // gold the keep pays each time its timer fills
WM.BUILD_TIME = 2.5;    // seconds for the builder to raise a building
WM.BUILDER_SPEED = 260;
WM.SELL_RATE = 0.5;

WM.SIDE_COLORS = [
  { main: '#2f6fd6', dark: '#173a7a', light: '#9cc2ff', name: 'Azure' },
  { main: '#c8372d', dark: '#6e1a14', light: '#ffb3a8', name: 'Crimson' },
];

// Stats are for tier 1. Higher building levels multiply hp and damage by TIER_MULT.
WM.TIER_MULT = [1, 1.6, 2.4];

WM.UNITS = {
  footman:   { names: ['Footman', 'Swordsman', 'Champion'],      hp: 145, armor: 1, dmg: 12, range: 22,  cd: 1.0, speed: 84,  radius: 12, bounty: 6,  sfx: 'sword'},
  archer:    { names: ['Archer', 'Longbowman', 'Ranger'],        hp: 70,  armor: 0, dmg: 9,  range: 150, cd: 1.1, speed: 80,  radius: 11, bounty: 6,  proj: 'arrow', sfx: 'bow'},
  spearman:  { names: ['Spearman', 'Pikeman', 'Halberdier'],     hp: 130, armor: 1, dmg: 10, range: 34,  cd: 1.0, speed: 82,  radius: 12, bounty: 7,  sfx: 'stab'},
  berserker: { names: ['Berserker', 'Raider', 'Warchief'],       hp: 200, armor: 0, dmg: 24, range: 22,  cd: 0.9, speed: 96,  radius: 13, bounty: 10, sfx: 'axe', pierce: true },
  knight:    { names: ['Knight', 'Paladin', 'Warlord'],          hp: 340, armor: 4, dmg: 20, range: 26,  cd: 1.2, speed: 118, radius: 16, bounty: 14, mounted: true, sfx: 'sword' },
  mage:      { names: ['Mage', 'Sorcerer', 'Archmage'],          hp: 80,  armor: 0, dmg: 18, range: 170, cd: 1.8, speed: 74,  radius: 12, bounty: 14, proj: 'fire', splash: 45, sfx: 'fire', plague: 0.02 },
  cleric:    { names: ['Cleric', 'Priest', 'High Priest'],       hp: 95,  armor: 1, dmg: 5,  range: 120, cd: 1.2, speed: 76,  radius: 12, bounty: 12, proj: 'holy', heal: 20, healRange: 150},
  gryphon:   { names: ['Gryphon Rider', 'Sky Knight', 'Storm Lord'], hp: 260, armor: 2, dmg: 22, range: 40, cd: 1.1, speed: 140, radius: 16, bounty: 22, mounted: true, flying: true, sfx: 'screech' },
  catapult:  { names: ['Catapult', 'Trebuchet', 'Bombard'],      hp: 170, armor: 2, dmg: 38, range: 320, cd: 3.2, speed: 56,  radius: 17, bounty: 20, proj: 'rock', splash: 50, vsBuilding: 3, sfx: 'launch' },
};

// ---- Orc clans: big health pools and heavy blows, little armour ---------------
Object.assign(WM.UNITS, {
  grunt:      { names: ['Grunt', 'Brute', 'Ravager'],                 hp: 150, armor: 1, dmg: 12.5, range: 22,  cd: 1.0, speed: 78,  radius: 13, bounty: 7,  sfx: 'axe' },
  axethrower: { names: ['Axe Thrower', 'Headhunter', 'Skullsplitter'], hp: 85,  armor: 0, dmg: 12, range: 120, cd: 1.2, speed: 78,  radius: 12, bounty: 7,  proj: 'axe', sfx: 'bow' },
  trapper:    { names: ['Trapper', 'Beast Hunter', 'Beastmaster'],    hp: 160, armor: 0, dmg: 12, range: 32,  cd: 1.0, speed: 80,  radius: 12, bounty: 7,  sfx: 'stab' },
  bloodrager: { names: ['Bloodrager', 'Reaver', 'Blood King'],        hp: 260, armor: 0, dmg: 26, range: 24,  cd: 1.0, speed: 100, radius: 14, bounty: 11, cleave: 0.6, sfx: 'axe', pierce: true },
  wolfrider:  { names: ['Wolf Rider', 'Pack Leader', 'Alpha Rider'],  hp: 320, armor: 1, dmg: 20, range: 26,  cd: 1.1, speed: 135, radius: 16, bounty: 14, mounted: true, sfx: 'axe' },
  shaman:     { names: ['Fire Shaman', 'Flame Caller', 'Ash Prophet'], hp: 110,  armor: 0, dmg: 18, range: 150, cd: 1.9, speed: 74,  radius: 12, bounty: 14, proj: 'fire', splash: 45, sfx: 'fire', plague: 0.02 },
  drummer:    { names: ['War Drummer', 'Drum Master', 'Thunder Drummer'], hp: 140, armor: 1, dmg: 6, range: 24, cd: 1.2, speed: 76, radius: 13, bounty: 12, aura: 0.25, auraRange: 150, sfx: 'stab', regen: 0.012 },
  vulture:    { names: ['Vulture Rider', 'Sky Raider', 'Storm Vulture'], hp: 280, armor: 1, dmg: 22, range: 40, cd: 1.1, speed: 140, radius: 16, bounty: 22, mounted: true, flying: true, sfx: 'screech' },
  boulder:    { names: ['Boulder Thrower', 'Rock Hurler', 'Mountain Breaker'], hp: 200, armor: 1, dmg: 44, range: 280, cd: 3.4, speed: 52, radius: 17, bounty: 20, proj: 'rock', splash: 50, vsBuilding: 3, sfx: 'launch' },
});

// ---- The undead: many weak bodies, lifesteal, raised dead ----------------------
Object.assign(WM.UNITS, {
  skeleton:   { names: ['Skeleton', 'Skeleton Warrior', 'Bone Knight'], hp: 80, armor: 1, dmg: 7.5, range: 22, cd: 1.0, speed: 82, radius: 11, bounty: 3, undead: true, sfx: 'sword' },
  bonearcher: { names: ['Bone Archer', 'Grave Archer', 'Death Archer'], hp: 65, armor: 0, dmg: 10, range: 155, cd: 1.1, speed: 80, radius: 11, bounty: 5, proj: 'arrow', undead: true, sfx: 'bow', lifesteal: 0.2 },
  bonepike:   { names: ['Bone Pikeman', 'Grave Guard', 'Crypt Lord'], hp: 105, armor: 2, dmg: 10, range: 34, cd: 1.0, speed: 82, radius: 12, bounty: 6, undead: true, sfx: 'stab'},
  ghoul:      { names: ['Ghoul', 'Ghast', 'Flesh Fiend'],             hp: 140, armor: 0, dmg: 12, range: 22,  cd: 0.7, speed: 110, radius: 12, bounty: 7,  lifesteal: 0.3, undead: true, sfx: 'stab', pierce: true },
  deathrider: { names: ['Death Rider', 'Dread Knight', 'Doom Rider'], hp: 300, armor: 3, dmg: 19, range: 26,  cd: 1.2, speed: 120, radius: 16, bounty: 14, mounted: true, undead: true, sfx: 'sword' },
  hexer:      { names: ['Hexer', 'Plaguecaller', 'Lich'],             hp: 80,  armor: 0, dmg: 14, range: 165, cd: 1.8, speed: 74,  radius: 12, bounty: 14, proj: 'plague', splash: 45, undead: true, sfx: 'fire', plague: 0.02 },
  necro:      { names: ['Necromancer', 'Bone Master', 'Death Lord'],  hp: 100, armor: 0, dmg: 6,  range: 130, cd: 1.4, speed: 74,  radius: 12, bounty: 12, proj: 'plague', raise: 5, raiseRange: 180, undead: true },
  wraith:     { names: ['Wraith', 'Specter', 'Banshee Queen'],        hp: 220, armor: 1, dmg: 20, range: 40,  cd: 1.0, speed: 145, radius: 15, bounty: 22, flying: true, lifesteal: 0.6, undead: true, sfx: 'screech' },
  bonecart:   { names: ['Corpse Cart', 'Plague Cart', 'Doom Engine'], hp: 170, armor: 2, dmg: 36, range: 320, cd: 3.2, speed: 56,  radius: 17, bounty: 20, proj: 'corpse', splash: 55, vsBuilding: 3, undead: true, sfx: 'launch' },
});

// Peoples. Each fills the same building slots with its own soldiers and names.
// No people is built to beat another: each has the same nine kinds of soldier, and the
// counters below go by kind (pikes beat riders, riders beat archers, ...), the same for all.
WM.FACTIONS = {
  kingdom: {
    name: 'Kingdom',
    units: { barracks: 'footman', range: 'archer', pikeyard: 'spearman', warlodge: 'berserker', stable: 'knight', magetower: 'mage', temple: 'cleric', aerie: 'gryphon', workshop: 'catapult' },
    counts: {},
    b: {}, // uses WM.BUILDINGS names
  },
  orcs: {
    name: 'Orc Clans',
    units: { barracks: 'grunt', range: 'axethrower', pikeyard: 'trapper', warlodge: 'bloodrager', stable: 'wolfrider', magetower: 'shaman', temple: 'drummer', aerie: 'vulture', workshop: 'boulder' },
    counts: {},
    b: {
      barracks: ['War Camp', 'Two tough grunts.'],
      range: ['Axe Range', 'Two axe throwers. Shorter range, more health.'],
      pikeyard: ['Hunter Lodge', 'Two trappers.'],
      warlodge: ['Blood Pit', 'A bloodrager whose swings ignore armour and hit everyone around.'],
      stable: ['Wolf Den', 'A fast wolf rider.'],
      magetower: ['Shaman Hut', 'A fire shaman whose blasts hit groups and burn.'],
      temple: ['War Drums', 'A drummer. Nearby allies hit 25% harder and slowly heal.'],
      aerie: ['Vulture Roost', 'A flying vulture rider. Flies over buildings.'],
      workshop: ['Boulder Works', 'Hurls boulders: long range, triple damage to buildings.'],
      tower: ['Spike Tower', 'Shoots enemies that reach your base.'],
      market: ['Trade Post', 'Pays gold each time its timer fills.'],
    },
  },
  undead: {
    name: 'The Undead',
    units: { barracks: 'skeleton', range: 'bonearcher', pikeyard: 'bonepike', warlodge: 'ghoul', stable: 'deathrider', magetower: 'hexer', temple: 'necro', aerie: 'wraith', workshop: 'bonecart' },
    counts: { barracks: 3, warlodge: 2 },
    b: {
      barracks: ['Crypt', 'Three skeletons. Weak alone, deadly in a swarm.'],
      range: ['Ossuary', 'Two bone archers whose arrows drain life back into them.'],
      pikeyard: ['Barrow', 'Two bone pikemen.'],
      warlodge: ['Ghoul Pit', 'Two fast ghouls whose bites ignore armour and heal them.'],
      stable: ['Dread Stable', 'A heavily armoured death rider.'],
      magetower: ['Hex Spire', 'A hexer whose plague bolts hit groups and eat away health.'],
      temple: ['Bone Altar', 'A necromancer who raises the fallen as skeletons.'],
      aerie: ['Haunted Tower', 'A flying wraith that drains life.'],
      workshop: ['Corpse Works', 'Hurls corpses: long range, triple damage to buildings.'],
      tower: ['Bone Tower', 'Shoots enemies that reach your base.'],
      market: ['Grave Market', 'Pays gold each time its timer fills.'],
    },
  },
};
WM.FACTION_ORDER = ['kingdom', 'orcs', 'undead'];

// Every building slot holds the same kind of soldier for every people. Counters go by kind:
// the attacker's damage is multiplied when it hits a soldier of the listed kind.
WM.ROLES = { barracks: 'infantry', range: 'ranged', pikeyard: 'pike', warlodge: 'heavy', stable: 'mounted', magetower: 'caster', temple: 'support', aerie: 'flyer', workshop: 'siege' };
WM.COUNTERS = {
  infantry: { pike: 1.5 },                               // close in under the pikes
  ranged:   { flyer: 1.75 },                             // shoot the flyers down
  pike:     { mounted: 2.5 },                            // stop a charge
  heavy:    { infantry: 1.5 },                           // cut through the front line
  mounted:  { ranged: 1.75, caster: 1.75, support: 1.75 }, // ride down the back line
  caster:   { heavy: 1.5 },                              // blast the big brutes
  support:  {},
  flyer:    { siege: 2 },                                // dive on the war machines
  siege:    {},
};
for (const f of Object.values(WM.FACTIONS)) for (const [b, u] of Object.entries(f.units)) { WM.UNITS[u].role = WM.ROLES[b]; WM.UNITS[u].vs = WM.COUNTERS[WM.ROLES[b]]; }
// who can hit a flyer: other flyers, and everyone who shoots arrows, axes or spells. Not hand weapons, not siege stones.
// (Towers, the keep and the player's spells can too.) Flyers themselves can hit everything.
for (const u of Object.values(WM.UNITS)) u.air = !!(u.flying || (u.proj && u.proj !== 'rock' && u.proj !== 'corpse'));
WM.PLAGUE_TIME = 4; // seconds a burn or plague lasts (refreshed by new hits)
WM.RAISE_TIME = 1.8;    // seconds a raised skeleton takes to climb out of the ground
WM.unitFor = (fac, type) => (WM.FACTIONS[fac] || WM.FACTIONS.kingdom).units[type] || (WM.BUILDINGS[type] && WM.BUILDINGS[type].unit);
WM.countFor = (fac, type) => ((WM.FACTIONS[fac] || WM.FACTIONS.kingdom).counts[type]) || (WM.BUILDINGS[type] && WM.BUILDINGS[type].count) || 1;

WM.BUILDINGS = {
  barracks:  { name: 'Barracks',       cost: 100, every: 22, hp: 800, unit: 'footman',  count: 2, up: [150, 250], desc: 'Two sturdy melee soldiers.' },
  range:     { name: 'Archery Range',  cost: 120, every: 22, hp: 720, unit: 'archer',   count: 2, up: [170, 280], desc: 'Two archers. Fragile, good damage.' },
  stable:    { name: 'Stable',         cost: 180, every: 26, hp: 880, unit: 'knight',   count: 1, up: [220, 340], desc: 'A fast, armoured knight.' },
  magetower: { name: 'Mage Tower',     cost: 220, every: 28, hp: 720, unit: 'mage',     count: 1, up: [260, 380], desc: 'A mage whose fireballs hit groups and burn.' },
  pikeyard:  { name: 'Pike Yard',      cost: 130, every: 22, hp: 760, unit: 'spearman', count: 2, up: [170, 270], desc: 'Two spearmen.' },
  warlodge:  { name: 'War Lodge',      cost: 200, every: 26, hp: 800, unit: 'berserker', count: 1, up: [240, 360], desc: 'A fast berserker whose axe ignores armour. Wears none himself.' },
  aerie:     { name: 'Gryphon Aerie',  cost: 320, every: 32, hp: 800, unit: 'gryphon',  count: 1, up: [340, 460], desc: 'A flying gryphon rider. Fast, flies over buildings.' },
  temple:    { name: 'Temple',         cost: 160, every: 26, hp: 720, unit: 'cleric',   count: 1, up: [200, 300], desc: 'A cleric who heals allies and cures burns and plague.' },
  workshop:  { name: 'Siege Workshop', cost: 260, every: 34, hp: 880, unit: 'catapult', count: 1, up: [280, 400], desc: 'Long range, triple damage to buildings.' },
  tower:     { name: 'Watchtower',     cost: 140, hp: 1200, defense: { dmg: 16, range: 240, cd: 1.0 }, up: [160, 260], desc: 'Shoots enemies that reach your base.' },
  market:    { name: 'Market',         cost: 120, every: 20, hp: 640, income: [12, 24, 40], up: [150, 220], desc: 'Pays gold each time its timer fills.' },
};
WM.BUILD_ORDER = ['barracks', 'range', 'pikeyard', 'warlodge', 'stable', 'magetower', 'temple', 'aerie', 'workshop', 'tower', 'market'];
// the build menu always lists buildings from cheapest to most expensive
WM.BUILD_ORDER.sort((a, b) => WM.BUILDINGS[a].cost - WM.BUILDINGS[b].cost);
WM.HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'];

WM.KEEP = { hp: 6000, armor: 3, dmg: 24, range: 340, cd: 1.1, size: 110 };
WM.BUILDING_ARMOR = 2;
WM.BUILDING_SIZE = 50;

WM.UPGRADES = {
  weapons: { name: 'Weapons', cost: [150, 300, 500], desc: '+15% damage for all your units' },
  armor:   { name: 'Armor',   cost: [150, 300, 500], desc: '+2 armor for all your units' },
};

// Spells the player casts on the battlefield, each on its own recharge timer (cd, seconds).
// r is the radius in world pixels. A battle has them only when the Game gets opts.spells.
WM.SPELLS = {
  bolt:   { cd: 35, r: 60,  dmg: 50,  vsBuilding: 0.7 },  // strikes the enemy nearest the point, and those beside it
  heal:   { cd: 45, r: 130, heal: 0.35 },                 // gives back this share of full health, cures plague
  freeze: { cd: 50, r: 130, time: 3 },                    // enemy soldiers stand still
};
WM.SPELL_ORDER = ['bolt', 'heal', 'freeze'];
WM.SPELL_KEYS = ['q', 'w', 'e'];
WM.SPELL_FIRST = 0.5; // the first charge takes this share of the recharge time

WM.DIFFICULTY = {
  easy:   { income: 0.8,  think: 2.2, smart: false, label: 'Easy' },
  normal: { income: 1.1,  think: 1.0, smart: true,  lead: 1.0,  label: 'Normal' },
  hard:   { income: 1.6,  think: 0.6, smart: true,  lead: 1.15, label: 'Hard' },
  expert: { income: 2.0,  think: 0.4, smart: true,  lead: 1.3,  label: 'Expert' },
};
