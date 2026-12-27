// Authentic Duck Survival-inspired balance, slot-based map layout, buildings, skills, heroes & waves for Cat Survivors

export const ELEMENTS = {
  physical:  { id: 'physical',  label: 'Physical',  color: '#f59e0b', icon: '⚔️' },
  burning:   { id: 'burning',   label: 'Burning',   color: '#f97316', icon: '🔥' },
  frost:     { id: 'frost',     label: 'Frost',     color: '#38bdf8', icon: '❄️' },
  lightning: { id: 'lightning', label: 'Lightning', color: '#eab308', icon: '⚡' },
};

// Fixed strategic build slots ("light ring positions") positioned along real attack lanes around Campfire HQ
// Each slot has a pre-assigned structure type, just like Duck Survival / Thronefall!
export const MAP_SLOTS = [
  // Central Campfire Sanctuary HQ (built automatically at Lv. 1)
  { id: 'hq', type: 'hq', x: -2.0, z: 1.5, lane: 'center', startBuilt: true },

  // Economy — Fishery Gold Mines tucked near camp
  { id: 'mine-1', type: 'goldMine', x: -8.5, z: -2.5, lane: 'west', unlockHqLv: 1 },
  { id: 'mine-2', type: 'goldMine', x: -8.0, z:  6.8, lane: 'south', unlockHqLv: 1 },
  { id: 'mine-3', type: 'goldMine', x: -3.5, z:  9.2, lane: 'south', unlockHqLv: 2 },

  // Chokepoint Defenses — Machine Gun / Repeater Turrets flanking the red-arrow attack lanes
  { id: 'turret-n', type: 'turret', x:  2.2, z: -5.8, lane: 'north', unlockHqLv: 1 },
  { id: 'turret-e', type: 'turret', x:  6.2, z:  1.2, lane: 'east',  unlockHqLv: 1 },
  { id: 'turret-s', type: 'turret', x:  3.0, z:  7.8, lane: 'south', unlockHqLv: 1 },

  // Kitten Infantry Camps / Boulder Barracks right beside the chokepoints
  { id: 'barracks-1', type: 'barracks', x:  3.8, z: -2.0, lane: 'east',  unlockHqLv: 1 },
  { id: 'barracks-2', type: 'barracks', x: -2.2, z: -7.0, lane: 'north', unlockHqLv: 1 },

  // Sawtooth City Walls blocking the main zombie entry roads
  { id: 'wall-n', type: 'wall', x:  0.0, z: -8.8, rotY: 0,           lane: 'north', unlockHqLv: 1 },
  { id: 'wall-e', type: 'wall', x: 10.2, z:  0.2, rotY: Math.PI / 2, lane: 'east',  unlockHqLv: 1 },

  // Advanced Towers — Flame Tower, Mortar Turret & Legend Workshop
  { id: 'flame-1',    type: 'flameTower', x:  7.4, z: -5.8, lane: 'east',  unlockHqLv: 1 },
  { id: 'mortar-1',   type: 'mortar',     x: -6.2, z: -6.8, lane: 'north', unlockHqLv: 2 },
  { id: 'workshop-1', type: 'workshop',   x: -5.8, z:  3.0, lane: 'west',  unlockHqLv: 1 },
];

// Enemy spawn lanes with glowing red dashed chevron arrows (> > >) during Day phase!
export const ATTACK_LANES = {
  north: {
    id: 'north',
    label: 'North Road',
    spawnX: 0.5,
    spawnZ: -20.5,
    waypoints: [
      { x: 0.5, z: -17.0 },
      { x: 3.4, z: -10.8 },
      { x: 0.2, z: -8.5 },
      { x: -1.0, z: -3.0 },
    ],
  },
  east: {
    id: 'east',
    label: 'East Road',
    spawnX: 20.5,
    spawnZ: -0.5,
    waypoints: [
      { x: 18.0, z: -0.4 },
      { x: 13.8, z: -0.1 },
      { x: 9.5,  z: 0.2 },
      { x: 3.0,  z: 0.8 },
    ],
  },
  south: {
    id: 'south',
    label: 'South Ravine',
    spawnX: 5.5,
    spawnZ: 20.5,
    waypoints: [
      { x: 5.0, z: 17.5 },
      { x: 3.5, z: 13.0 },
      { x: 1.8, z: 8.2 },
      { x: -0.5, z: 4.0 },
    ],
  },
  west: {
    id: 'west',
    label: 'West Pines',
    spawnX: -20.0,
    spawnZ: -4.5,
    waypoints: [
      { x: -17.5, z: -4.0 },
      { x: -13.0, z: -2.8 },
      { x: -8.2,  z: -1.2 },
      { x: -3.5,  z: 0.8 },
    ],
  },
};

// Buildings using Duck Survival's crisp small gold numbers (3–10 gold!) and authentic roles
export const BUILDINGS = {
  hq: {
    id: 'hq',
    name: 'Survivor Camp',
    icon: '🔥',
    category: 'hq',
    desc: 'Warm campfire base that generates Daily Gold each dawn. Upgrading unlocks Mortar & extra Mine!',
    maxLevel: 3,
    levels: [
      { cost: 0,  hp: 600,  dailyGold: 4, label: 'Campfire Outpost' },
      { cost: 8,  hp: 1050, dailyGold: 7, label: 'Fortified Command Center' },
      { cost: 14, hp: 1650, dailyGold: 11, label: 'Nuclear Catnip Bastion' },
    ],
  },
  goldMine: {
    id: 'goldMine',
    name: 'Gold Mine',
    icon: '⛏️',
    category: 'economy',
    desc: 'Generates Daily Gold coins at sunrise to rapidly expand your base.',
    maxLevel: 3,
    levels: [
      { cost: 3, hp: 160, dailyGold: 3 },
      { cost: 6, hp: 260, dailyGold: 6 },
      { cost: 10, hp: 390, dailyGold: 10 },
    ],
  },
  turret: {
    id: 'turret',
    name: 'Repeater Turret',
    icon: '🔫',
    category: 'defense',
    desc: 'Rapid-fire turret targeting the nearest zombie with long range and high attack speed.',
    maxLevel: 3,
    levels: [
      { cost: 4,  hp: 240, damage: 16, fireRate: 2.8, range: 13.5 },
      { cost: 7,  hp: 380, damage: 26, fireRate: 3.9, range: 15.0 },
      { cost: 11, hp: 560, damage: 40, fireRate: 5.2, range: 16.5 },
    ],
  },
  barracks: {
    id: 'barracks',
    name: 'Kitten Infantry Camp',
    icon: '🛡️',
    category: 'defense',
    desc: 'Trains 3 Kitten Soldiers with strong survivability to block & fight zombies. Lv.3 trains Boulder Golems!',
    maxLevel: 3,
    levels: [
      { cost: 5,  hp: 280, unitCount: 3, unitHp: 120, unitDmg: 16, unitSpeed: 6.4, respawnTime: 6.5 },
      { cost: 8,  hp: 420, unitCount: 3, unitHp: 210, unitDmg: 26, unitSpeed: 7.0, respawnTime: 5.5 },
      { cost: 13, hp: 620, unitCount: 3, unitHp: 380, unitDmg: 42, unitSpeed: 7.2, respawnTime: 5.0, isGolem: true },
    ],
  },
  wall: {
    id: 'wall',
    name: 'Sawtooth City Wall',
    icon: '🧱',
    category: 'defense',
    desc: 'Heavy spiked chokepoint barricade that funnels hordes and shreds attackers with jagged blades.',
    maxLevel: 3,
    levels: [
      { cost: 4, hp: 700,  thorns: 12 },
      { cost: 7, hp: 1250, thorns: 24 },
      { cost: 11, hp: 2100, thorns: 42 },
    ],
  },
  flameTower: {
    id: 'flameTower',
    name: "Dragon's Breath Tower",
    icon: '🐉',
    category: 'defense',
    desc: 'Blasts sweeping cones of scorching flame that roast clumped zombie swarms.',
    maxLevel: 3,
    levels: [
      { cost: 6,  hp: 260, damage: 26, interval: 1.35, range: 10.5, aoe: 3.6 },
      { cost: 9,  hp: 400, damage: 44, interval: 1.15, range: 11.8, aoe: 4.3 },
      { cost: 14, hp: 580, damage: 72, interval: 0.95, range: 13.0, aoe: 5.0 },
    ],
  },
  mortar: {
    id: 'mortar',
    name: 'Mortar Turret',
    icon: '💣',
    category: 'defense',
    desc: 'Wide-bore artillery cannon firing massive explosive shells into dense enemy packs.',
    maxLevel: 3,
    levels: [
      { cost: 7,  hp: 260, damage: 95,  interval: 4.8, range: 22, radius: 4.6 },
      { cost: 11, hp: 390, damage: 165, interval: 4.1, range: 24, radius: 5.4 },
      { cost: 16, hp: 560, damage: 270, interval: 3.4, range: 26, radius: 6.4 },
    ],
  },
  workshop: {
    id: 'workshop',
    name: 'Legend Workshop',
    icon: '⚒️',
    category: 'support',
    desc: 'Arcane frost-anvil forge that drops glowing Combat Buff Orbs (Frenzy, Heal, Freeze) during battle!',
    maxLevel: 3,
    levels: [
      { cost: 6,  hp: 240, dropInterval: 9.5,  buffPower: 1.0 },
      { cost: 10, hp: 370, dropInterval: 7.5,  buffPower: 1.35 },
      { cost: 15, hp: 520, dropInterval: 5.8,  buffPower: 1.75 },
    ],
  },
};

// 8 Iconic Duck Survival Skills (Cat-themed!) with 5-Star Progression + Lv. 6 Awakened Evolution
export const SKILLS = {
  dualGuns: {
    id: 'dualGuns',
    name: 'Dual Paw Guns',
    slotType: 'attack',
    element: 'physical',
    icon: '🔫',
    maxLevel: 6,
    hot: true,
    desc: 'Rapid Fire with Dual Paw Guns, firing extra multi-shot volleys.',
    evolvedName: 'HYPER GATLING PAWS',
    levelStats: [
      { shots: 2, fireRateMult: 1.20, dmgMult: 1.05, cardText: 'Rapid Fire with Dual Guns (+1 bullet)' },
      { shots: 2, fireRateMult: 1.38, dmgMult: 1.18, cardText: 'Attack Speed +38%, Bullet DMG +18%' },
      { shots: 3, fireRateMult: 1.50, dmgMult: 1.28, cardText: 'Fire 3-Way Spread Volley!' },
      { shots: 3, fireRateMult: 1.68, dmgMult: 1.42, cardText: 'Attack Speed +68%, Bullet DMG +42%' },
      { shots: 4, fireRateMult: 1.85, dmgMult: 1.58, cardText: 'Fire 4-Way Bullet Storm!' },
      { shots: 4, fireRateMult: 2.15, dmgMult: 1.85, pierce: 2, cardText: 'AWAKENED: Piercing 4-Barrel Gatling!' },
    ],
  },
  focusingLaser: {
    id: 'focusingLaser',
    name: 'Focusing Laser',
    slotType: 'attack',
    element: 'lightning',
    icon: '☄️',
    maxLevel: 6,
    hot: true,
    desc: 'Sustained single-target Laser ATK that deals Energy Damage, prioritizing Elite targets.',
    evolvedName: 'ION EXPLOSION BEAM',
    levelStats: [
      { damage: 64,  cooldown: 2.8, width: 0.45, cardText: 'Sustained Laser beam prioritizing Boss/Elite targets' },
      { damage: 92,  cooldown: 2.5, width: 0.55, cardText: 'Laser DMG +45%, Cooldown reduced' },
      { damage: 128, cooldown: 2.2, width: 0.65, cardText: 'High-energy piercing beam (128 DMG)' },
      { damage: 170, cooldown: 1.9, width: 0.78, cardText: 'Boss-melter laser (170 DMG)' },
      { damage: 225, cooldown: 1.6, width: 0.90, cardText: 'Ultra-rapid ion beam (225 DMG)' },
      { damage: 310, cooldown: 1.3, width: 1.15, explode: true, cardText: 'AWAKENED: Every laser hit triggers an explosion!' },
    ],
  },
  wrathOfFlames: {
    id: 'wrathOfFlames',
    name: 'Wrath of Flames',
    slotType: 'attack',
    element: 'burning',
    icon: '🔥',
    maxLevel: 6,
    hot: false,
    desc: 'Calls down blazing Flame Pillars & fiery arrows onto zombie clusters.',
    evolvedName: 'SOLAR INFERNO',
    levelStats: [
      { count: 2, damage: 46,  radius: 2.9, cooldown: 2.8, cardText: 'Call 2 Flame Strikes dealing Burning AoE DMG' },
      { count: 3, damage: 62,  radius: 3.1, cooldown: 2.5, cardText: 'Flame Strikes +1, Burning DMG increased' },
      { count: 3, damage: 82,  radius: 3.4, cooldown: 2.3, cardText: 'Larger blast radius & 82 Burning DMG' },
      { count: 4, damage: 105, radius: 3.7, cooldown: 2.0, cardText: '4 Flame Strikes across the horde' },
      { count: 5, damage: 135, radius: 4.0, cooldown: 1.8, cardText: '5 blistering Flame Strikes (135 DMG)' },
      { count: 6, damage: 185, radius: 4.5, cooldown: 1.5, cardText: 'AWAKENED: 6 massive Solar Inferno pillars!' },
    ],
  },
  lightningChain: {
    id: 'lightningChain',
    name: 'Lightning Chain',
    slotType: 'attack',
    element: 'lightning',
    icon: '⚡',
    maxLevel: 6,
    hot: false,
    desc: 'Unleash Lightning Chains that bounce 3+ times, dealing Lightning Damage.',
    evolvedName: 'THUNDERSTORM ARC',
    levelStats: [
      { count: 1, bounces: 3, damage: 34, cooldown: 2.1, cardText: 'Unleash 1 Lightning Chain that bounces 3 times' },
      { count: 1, bounces: 4, damage: 48, cooldown: 1.9, cardText: 'Bounces 4 times, Lightning DMG +40%' },
      { count: 2, bounces: 4, damage: 60, cooldown: 1.7, cardText: 'Unleash 2 simultaneous Lightning Chains' },
      { count: 2, bounces: 5, damage: 78, cooldown: 1.5, cardText: '5 bounces per chain (78 DMG)' },
      { count: 3, bounces: 5, damage: 98, cooldown: 1.35, cardText: '3 Lightning Chains frying swarms' },
      { count: 3, bounces: 7, damage: 135, cooldown: 1.1, cardText: 'AWAKENED: 7-bounce Thunderstorm Arcs!' },
    ],
  },
  angryKitten: {
    id: 'angryKitten',
    name: 'Angry Kitten',
    slotType: 'attack',
    element: 'lightning',
    icon: '🐱',
    maxLevel: 6,
    hot: true,
    desc: 'Summons Angry Kitten Soldier(s) to fight, dealing Lightning Damage.',
    evolvedName: 'THUNDERCLAW SQUAD',
    levelStats: [
      { count: 1, damage: 30, cooldown: 1.4, chains: 2, cardText: 'Summons 1 Angry Kitten Soldier dealing Lightning DMG' },
      { count: 2, damage: 40, cooldown: 1.3, chains: 2, cardText: 'Summons 2 Angry Kittens!' },
      { count: 2, damage: 54, cooldown: 1.15, chains: 3, cardText: '3-target lightning zaps (54 DMG)' },
      { count: 3, damage: 68, cooldown: 1.0, chains: 3, cardText: 'Summons 3 Angry Kittens!' },
      { count: 4, damage: 86, cooldown: 0.9, chains: 3, cardText: '4 Angry Kittens patrolling & zapping!' },
      { count: 5, damage: 118, cooldown: 0.72, chains: 4, cardText: 'AWAKENED: 5 supercharged Thunderclaw Kittens!' },
    ],
  },
  freezingIcicle: {
    id: 'freezingIcicle',
    name: 'Freezing Icicle',
    slotType: 'defense',
    element: 'frost',
    icon: '❄️',
    maxLevel: 6,
    hot: false,
    desc: 'Launch Freezing Icicles, dealing Frost damage and Freezing enemies for 2s.',
    evolvedName: 'GLACIAL SHATTER',
    levelStats: [
      { count: 2, damage: 30, cooldown: 2.5, freeze: 1.4, cardText: 'Launch 2 Freezing Icicles that [Freeze] enemies' },
      { count: 3, damage: 42, cooldown: 2.3, freeze: 1.6, cardText: 'Launch 3 Icicles, Freeze duration +0.2s' },
      { count: 4, damage: 54, cooldown: 2.1, freeze: 1.8, cardText: 'Launch 4 piercing Icicles (54 DMG)' },
      { count: 5, damage: 68, cooldown: 1.85, freeze: 2.0, cardText: '5 Icicles locking down zombies for 2.0s' },
      { count: 6, damage: 85, cooldown: 1.65, freeze: 2.2, cardText: '6 Icicles with rapid recharge' },
      { count: 8, damage: 115, cooldown: 1.35, freeze: 2.5, cardText: 'AWAKENED: 8-shard Glacial Frost Nova!' },
    ],
  },
  meteorStrike: {
    id: 'meteorStrike',
    name: 'Meteor Strike',
    slotType: 'attack',
    element: 'burning',
    icon: '🌠',
    maxLevel: 6,
    hot: false,
    desc: 'Drops flaming meteors from above with massive explosion radius.',
    evolvedName: 'STARFALL CATACLYSM',
    levelStats: [
      { count: 1, damage: 80,  radius: 3.5, cooldown: 3.8, cardText: 'Drop 1 blazing Meteor (80 AoE DMG)' },
      { count: 2, damage: 102, radius: 3.8, cooldown: 3.5, cardText: 'Drop 2 Meteors with wider blast' },
      { count: 2, damage: 132, radius: 4.2, cooldown: 3.1, cardText: 'Heavier impact (132 AoE DMG)' },
      { count: 3, damage: 164, radius: 4.5, cooldown: 2.8, cardText: '3 Meteors crushing incoming lanes' },
      { count: 4, damage: 200, radius: 4.9, cooldown: 2.5, cardText: '4 Meteors raining down rapidly' },
      { count: 5, damage: 265, radius: 5.6, cooldown: 2.1, cardText: 'AWAKENED: 5 giant Starfall Meteors!' },
    ],
  },
  alloyArmor: {
    id: 'alloyArmor',
    name: 'Alloy Armor',
    slotType: 'defense',
    element: 'physical',
    icon: '🛡️',
    maxLevel: 6,
    hot: false,
    desc: 'Boosts Hero & Camp HQ Max HP, grants HP regen, and orbits protective Saw Blades.',
    evolvedName: 'TITAN AEGIS',
    levelStats: [
      { hpBonus: 80,  hqBonus: 150, regen: 4,  blades: 2, bladeDmg: 22, cardText: '+80 Hero HP, +150 Camp HP & 2 Guard Blades' },
      { hpBonus: 160, hqBonus: 300, regen: 7,  blades: 3, bladeDmg: 30, cardText: '+160 HP, 3 Guard Blades & faster Regen' },
      { hpBonus: 250, hqBonus: 480, regen: 10, blades: 3, bladeDmg: 42, cardText: '+250 HP, +480 Camp HP (42 Blade DMG)' },
      { hpBonus: 360, hqBonus: 680, regen: 14, blades: 4, bladeDmg: 56, cardText: '4 Orbiting Guard Blades + Fortress HP' },
      { hpBonus: 490, hqBonus: 920, regen: 18, blades: 5, bladeDmg: 74, cardText: '5 Guard Blades + Rapid Regeneration' },
      { hpBonus: 680, hqBonus: 1300, regen: 26, blades: 6, bladeDmg: 105, hqRegen: 12, cardText: 'AWAKENED: 6 Cyclone Blades + Camp Auto-Repair!' },
    ],
  },
};

export const SKILL_IDS = Object.keys(SKILLS);

// 4 Chibi Cat Heroes (deploy 2 in battle, just like Duck Survival's 2 active battlefield heroes!)
export const HEROES = [
  {
    id: 'cole',
    name: 'Ember',
    role: 'Pyro Rocket Cat',
    rarity: 'MYTH',
    element: 'burning',
    color: '#f97316',
    furColor: 0xf97316,
    accentColor: 0xfef08a,
    desc: 'Fires explosive Pyro Rockets every 2.0s. Bond: +25% Burning Skill DMG.',
    unlockCost: 0,
  },
  {
    id: 'mir',
    name: 'Frostpaw',
    role: 'Polar Commander',
    rarity: 'LEGEND',
    element: 'frost',
    color: '#38bdf8',
    furColor: 0xe0f2fe,
    accentColor: 0x38bdf8,
    desc: 'Casts Cryo Nova freezing hordes. Bond: +25% Frost Skill DMG.',
    unlockCost: 0,
  },
  {
    id: 'bell',
    name: 'Volt',
    role: 'Raging Thunder',
    rarity: 'LEGEND',
    element: 'lightning',
    color: '#facc15',
    furColor: 0x475569,
    accentColor: 0xfacc15,
    desc: 'Zaps elites with rapid Arc Lightning. Bond: +25% Lightning Skill DMG.',
    unlockCost: 100,
  },
  {
    id: 'eric',
    name: 'Aegis',
    role: 'Medic Guardian',
    rarity: 'EPIC',
    element: 'physical',
    color: '#22c55e',
    furColor: 0xfef3c7,
    accentColor: 0x22c55e,
    desc: 'Heals Hero & Camp HQ every 3.8s (counters Nurse Boss lasers!). Bond: +25% Physical DMG.',
    unlockCost: 100,
  },
];

// 6 Gear Slots (matching Duck Survival Gear UI!)
export const GEAR_SLOTS = [
  { id: 'weapon', name: 'Paw Rifle',    icon: '🔫', bonusText: '+14% ATK',           baseCost: 45, step: 50, maxLevel: 6 },
  { id: 'helmet', name: 'Tactical Cap', icon: '🪖', bonusText: '+40 Hero HP',        baseCost: 40, step: 45, maxLevel: 6 },
  { id: 'armor',  name: 'Flak Vest',    icon: '🦺', bonusText: '+100 Camp HP',       baseCost: 45, step: 50, maxLevel: 6 },
  { id: 'gloves', name: 'Trigger Paws', icon: '🧤', bonusText: '+8% Fire Rate',      baseCost: 50, step: 55, maxLevel: 6 },
  { id: 'collar', name: 'Lucky Bell',   icon: '🔔', bonusText: '+2 Start Gold',      baseCost: 55, step: 65, maxLevel: 5 },
  { id: 'boots',  name: 'Sprint Boots', icon: '👟', bonusText: '+7% Move & Titan',   baseCost: 40, step: 45, maxLevel: 6 },
];

// Cartoon Chibi Zombie Horde templates (dense swarms just like Duck Survival!)
export const ENEMIES = {
  walkerZombie: {
    id: 'walkerZombie',
    name: 'Wasteland Zombie',
    hp: 34,
    speed: 3.9,
    damage: 10,
    xp: 12,
    radius: 0.62,
    skinColor: 0x76b041,
    shirtColor: 0x5c677d,
    scale: 0.92,
  },
  runnerZombie: {
    id: 'runnerZombie',
    name: 'Sprinter Ghoul',
    hp: 46,
    speed: 5.4,
    damage: 13,
    xp: 16,
    radius: 0.6,
    skinColor: 0x8ac926,
    shirtColor: 0xc94a38,
    scale: 0.88,
  },
  coneZombie: {
    id: 'coneZombie',
    name: 'Helmeted Raider',
    hp: 92,
    speed: 3.5,
    damage: 16,
    xp: 22,
    radius: 0.72,
    skinColor: 0x6a994e,
    shirtColor: 0x3a5a40,
    hasHelmet: true,
    scale: 1.05,
  },
  bruteZombie: {
    id: 'bruteZombie',
    name: 'Toxic Juggernaut',
    hp: 250,
    speed: 2.5,
    damage: 28,
    xp: 45,
    radius: 1.15,
    skinColor: 0x4f772d,
    shirtColor: 0x3b2f2f,
    isBrute: true,
    scale: 1.48,
  },
  bossNurse: {
    id: 'bossNurse',
    name: 'PLAGUE NURSE BOSS',
    isBoss: true,
    bossPattern: 'laser',
    hp: 1750,
    speed: 2.6,
    damage: 38,
    xp: 180,
    radius: 1.85,
    skinColor: 0x86c166,
    shirtColor: 0xf8fafc,
    scale: 2.15,
  },
  bossButcher: {
    id: 'bossButcher',
    name: 'WASTELAND BUTCHER',
    isBoss: true,
    bossPattern: 'slam',
    hp: 3400,
    speed: 2.4,
    damage: 48,
    xp: 280,
    radius: 2.1,
    skinColor: 0x5f8d3e,
    shirtColor: 0x991b1b,
    scale: 2.4,
  },
  bossOverlord: {
    id: 'bossOverlord',
    name: 'DOOMSDAY TITAN ZOMBIE',
    isBoss: true,
    bossPattern: 'hybrid',
    hp: 5600,
    speed: 2.9,
    damage: 56,
    xp: 420,
    radius: 2.3,
    skinColor: 0x4a7c2c,
    shirtColor: 0x7c2d12,
    scale: 2.6,
  },
};

/**
 * Returns the exact multi-lane wave plan for Night N, so Day Phase can show
 * red dashed chevron arrows & exact enemy-count badges on the lanes being attacked!
 */
export function getWaveConfig(night) {
  const hpScale = 1 + (night - 1) * 0.25 + Math.max(0, night - 10) * 0.38;
  const dmgScale = 1 + (night - 1) * 0.14;

  let boss = null;
  if (night === 3) boss = 'bossNurse';
  else if (night === 6) boss = 'bossButcher';
  else if (night === 10) boss = 'bossOverlord';
  else if (night > 10 && night % 3 === 0) {
    const cycle = ['bossNurse', 'bossButcher', 'bossOverlord'];
    boss = cycle[((night / 3) | 0) % cycle.length];
  }

  // Decide which lanes are active this night (1 lane on Night 1, 2 lanes on Night 2-3, 3-4 lanes later!)
  const laneOrder = ['north', 'east', 'south', 'west'];
  const activeLaneCount = night === 1 ? 2 : night <= 3 ? 2 : night <= 6 ? 3 : 4;
  const activeLanes = [];
  for (let i = 0; i < activeLaneCount; i++) {
    const laneId = laneOrder[(i + (night > 2 ? (night - 1) % 2 : 0)) % laneOrder.length];
    if (!activeLanes.includes(laneId)) activeLanes.push(laneId);
  }

  const totalEnemies = Math.round(24 + night * 12);
  const perLaneCounts = {};
  let left = totalEnemies;
  activeLanes.forEach((laneId, idx) => {
    const share = idx === activeLanes.length - 1 ? left : Math.round(totalEnemies / activeLanes.length);
    perLaneCounts[laneId] = share;
    left -= share;
  });

  const pool = ['walkerZombie'];
  if (night >= 2) pool.push('runnerZombie');
  if (night >= 3) pool.push('coneZombie');
  if (night >= 5) pool.push('bruteZombie');

  return {
    night,
    hpScale,
    dmgScale,
    totalEnemies,
    activeLanes,
    perLaneCounts,
    bossLane: activeLanes[0],
    boss,
    pool,
    spawnInterval: Math.max(0.22, 0.78 - night * 0.055),
    durationLimit: 45 + night * 3,
  };
}
