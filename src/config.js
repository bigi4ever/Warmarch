// Warmarch — game balance and layout constants.
window.WM = window.WM || {};

WM.W = 1600;            // logical world width
WM.H = 900;             // logical world height
WM.CELL = 60;           // build grid cell size
WM.COLS = 4;
WM.ROWS = 12;
WM.ZONE_TOP = 90;
WM.ZONE_X = [165, 1195]; // left edge of each side's build zone (in front of the keep)
WM.KEEP_X = [85, 1515];  // keeps sit at the far ends, behind the courtyards
WM.ROAD = [420, 1180];   // open battlefield between the courtyards
WM.KEEP_Y = 450;
WM.LANE_TOP = 110;
WM.LANE_BOTTOM = 790;

WM.WAVE_TIME = 20;      // seconds between spawn waves
WM.START_GOLD = 250;
WM.BASE_INCOME = 30;    // gold per wave before markets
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
  footman:  { names: ['Footman', 'Swordsman', 'Champion'], hp: 130, armor: 2, dmg: 11, range: 22, cd: 1.0, speed: 52, radius: 12, bounty: 6 },
  archer:   { names: ['Archer', 'Longbowman', 'Ranger'],   hp: 70,  armor: 0, dmg: 9,  range: 150, cd: 1.1, speed: 50, radius: 11, bounty: 6, proj: 'arrow' },
  knight:   { names: ['Knight', 'Paladin', 'Warlord'],     hp: 320, armor: 4, dmg: 20, range: 26, cd: 1.2, speed: 74, radius: 16, bounty: 14 },
  mage:     { names: ['Mage', 'Sorcerer', 'Archmage'],     hp: 80,  armor: 0, dmg: 18, range: 170, cd: 1.8, speed: 46, radius: 12, bounty: 14, proj: 'fire', splash: 45 },
  cleric:   { names: ['Cleric', 'Priest', 'High Priest'],  hp: 95,  armor: 1, dmg: 5,  range: 120, cd: 1.2, speed: 48, radius: 12, bounty: 12, proj: 'holy', heal: 16, healRange: 150 },
  catapult: { names: ['Catapult', 'Trebuchet', 'Bombard'], hp: 170, armor: 2, dmg: 38, range: 320, cd: 3.2, speed: 34, radius: 17, bounty: 20, proj: 'rock', splash: 50, vsBuilding: 3 },
};

WM.BUILDINGS = {
  barracks:  { name: 'Barracks',       cost: 100, hp: 800, unit: 'footman',  count: 2, up: [150, 250], desc: 'Two sturdy melee soldiers every wave.' },
  range:     { name: 'Archery Range',  cost: 120, hp: 720, unit: 'archer',   count: 2, up: [170, 280], desc: 'Two archers every wave. Fragile, good damage.' },
  stable:    { name: 'Stable',         cost: 180, hp: 880, unit: 'knight',   count: 1, up: [220, 340], desc: 'A fast, heavily armoured knight.' },
  magetower: { name: 'Mage Tower',     cost: 220, hp: 720, unit: 'mage',     count: 1, up: [260, 380], desc: 'A mage whose fireballs hit groups.' },
  temple:    { name: 'Temple',         cost: 160, hp: 720, unit: 'cleric',   count: 1, up: [200, 300], desc: 'A cleric who heals nearby allies.' },
  workshop:  { name: 'Siege Workshop', cost: 260, hp: 880, unit: 'catapult', count: 1, up: [280, 400], desc: 'Long range, triple damage to buildings.' },
  tower:     { name: 'Watchtower',     cost: 140, hp: 1200, defense: { dmg: 16, range: 240, cd: 1.0 }, up: [160, 260], desc: 'Shoots enemies that reach your base.' },
  market:    { name: 'Market',         cost: 120, hp: 640, income: [12, 24, 40], up: [150, 220], desc: 'Extra gold every wave.' },
};
WM.BUILD_ORDER = ['barracks', 'range', 'stable', 'magetower', 'temple', 'workshop', 'tower', 'market'];

WM.KEEP = { hp: 4000, armor: 3, dmg: 24, range: 340, cd: 1.1, size: 110 };
WM.BUILDING_ARMOR = 2;
WM.BUILDING_SIZE = 50;

WM.UPGRADES = {
  weapons: { name: 'Weapons', cost: [150, 300, 500], desc: '+15% damage for all your units' },
  armor:   { name: 'Armor',   cost: [150, 300, 500], desc: '+2 armor for all your units' },
};

WM.DIFFICULTY = {
  easy:   { income: 0.75, think: 2.6, label: 'Easy' },
  normal: { income: 1.0,  think: 1.4, label: 'Normal' },
  hard:   { income: 1.3,  think: 0.8, label: 'Hard' },
};
