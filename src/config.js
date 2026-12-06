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
  footman:   { names: ['Footman', 'Swordsman', 'Champion'],      hp: 130, armor: 2, dmg: 11, range: 22,  cd: 1.0, speed: 84,  radius: 12, bounty: 6,  sfx: 'sword' },
  archer:    { names: ['Archer', 'Longbowman', 'Ranger'],        hp: 70,  armor: 0, dmg: 9,  range: 150, cd: 1.1, speed: 80,  radius: 11, bounty: 6,  proj: 'arrow', sfx: 'bow' },
  spearman:  { names: ['Spearman', 'Pikeman', 'Halberdier'],     hp: 120, armor: 2, dmg: 10, range: 34,  cd: 1.0, speed: 82,  radius: 12, bounty: 7,  vsMounted: 2.5, sfx: 'stab' },
  berserker: { names: ['Berserker', 'Raider', 'Warchief'],       hp: 200, armor: 0, dmg: 24, range: 22,  cd: 0.9, speed: 96,  radius: 13, bounty: 10, sfx: 'axe' },
  knight:    { names: ['Knight', 'Paladin', 'Warlord'],          hp: 320, armor: 4, dmg: 20, range: 26,  cd: 1.2, speed: 118, radius: 16, bounty: 14, mounted: true, sfx: 'sword' },
  mage:      { names: ['Mage', 'Sorcerer', 'Archmage'],          hp: 80,  armor: 0, dmg: 18, range: 170, cd: 1.8, speed: 74,  radius: 12, bounty: 14, proj: 'fire', splash: 45, sfx: 'fire' },
  cleric:    { names: ['Cleric', 'Priest', 'High Priest'],       hp: 95,  armor: 1, dmg: 5,  range: 120, cd: 1.2, speed: 76,  radius: 12, bounty: 12, proj: 'holy', heal: 16, healRange: 150 },
  gryphon:   { names: ['Gryphon Rider', 'Sky Knight', 'Storm Lord'], hp: 260, armor: 2, dmg: 22, range: 40, cd: 1.1, speed: 140, radius: 16, bounty: 22, mounted: true, flying: true, sfx: 'screech' },
  catapult:  { names: ['Catapult', 'Trebuchet', 'Bombard'],      hp: 170, armor: 2, dmg: 38, range: 320, cd: 3.2, speed: 56,  radius: 17, bounty: 20, proj: 'rock', splash: 50, vsBuilding: 3, sfx: 'launch' },
};

WM.BUILDINGS = {
  barracks:  { name: 'Barracks',       cost: 100, every: 22, hp: 800, unit: 'footman',  count: 2, up: [150, 250], desc: 'Two sturdy melee soldiers.' },
  range:     { name: 'Archery Range',  cost: 120, every: 22, hp: 720, unit: 'archer',   count: 2, up: [170, 280], desc: 'Two archers. Fragile, good damage.' },
  stable:    { name: 'Stable',         cost: 180, every: 26, hp: 880, unit: 'knight',   count: 1, up: [220, 340], desc: 'A fast, heavily armoured knight.' },
  magetower: { name: 'Mage Tower',     cost: 220, every: 28, hp: 720, unit: 'mage',     count: 1, up: [260, 380], desc: 'A mage whose fireballs hit groups.' },
  pikeyard:  { name: 'Pike Yard',      cost: 130, every: 22, hp: 760, unit: 'spearman', count: 2, up: [170, 270], desc: 'Two spearmen. Deal 2.5× damage to riders.' },
  warlodge:  { name: 'War Lodge',      cost: 200, every: 26, hp: 800, unit: 'berserker', count: 1, up: [240, 360], desc: 'A fast berserker who hits very hard but wears no armour.' },
  aerie:     { name: 'Gryphon Aerie',  cost: 320, every: 32, hp: 800, unit: 'gryphon',  count: 1, up: [340, 460], desc: 'A flying gryphon rider. Fast, flies over buildings.' },
  temple:    { name: 'Temple',         cost: 160, every: 26, hp: 720, unit: 'cleric',   count: 1, up: [200, 300], desc: 'A cleric who heals nearby allies.' },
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

WM.DIFFICULTY = {
  easy:   { income: 0.8,  think: 2.2, smart: false, label: 'Easy' },
  normal: { income: 1.1,  think: 1.0, smart: true,  lead: 1.0,  label: 'Normal' },
  hard:   { income: 1.6,  think: 0.6, smart: true,  lead: 1.15, label: 'Hard' },
  expert: { income: 2.0,  think: 0.4, smart: true,  lead: 1.3,  label: 'Expert' },
};
