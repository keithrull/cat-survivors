// Core balance, definitions, skills, buildings, companions, waves & meta-armory for Cat Survivors

export const ELEMENTS = {
  physical: { id: 'physical', label: 'Physical', color: '#e2a93b', icon: '⚔️' },
  burning:  { id: 'burning',  label: 'Burning',  color: '#f96532', icon: '🔥' },
  frost:    { id: 'frost',    label: 'Frost',    color: '#38bdf8', icon: '❄️' },
  lightning:{ id: 'lightning',label: 'Lightning',color: '#facc15', icon: '⚡' },
};

// Highlighted circular build pads laid out symmetrically around the central Camp HQ (0, 0)
export const BUILD_PADS = [
  // Inner ring — economy & core support pads (4 pads)
  { id: 'pad-in-nw', x: -7.5, z: -6.5, ring: 'inner', label: 'Inner Pad NW' },
  { id: 'pad-in-ne', x:  7.5, z: -6.5, ring: 'inner', label: 'Inner Pad NE' },
  { id: 'pad-in-sw', x: -7.5, z:  6.5, ring: 'inner', label: 'Inner Pad SW' },
  { id: 'pad-in-se', x:  7.5, z:  6.5, ring: 'inner', label: 'Inner Pad SE' },
  // Mid ring — turret, barracks, EMP & engineering pads (4 pads)
  { id: 'pad-mid-n', x:  0,   z: -12.5, ring: 'mid', label: 'North Defense Pad' },
  { id: 'pad-mid-s', x:  0,   z:  12.5, ring: 'mid', label: 'South Defense Pad' },
  { id: 'pad-mid-w', x: -13.5, z: 0,    ring: 'mid', label: 'West Defense Pad' },
  { id: 'pad-mid-e', x:  13.5, z: 0,    ring: 'mid', label: 'East Defense Pad' },
  // Outer ring — chokepoint walls, outer turrets & artillery (4 pads)
  { id: 'pad-out-nw', x: -14, z: -12, ring: 'outer', label: 'Outer Gate NW' },
  { id: 'pad-out-ne', x:  14, z: -12, ring: 'outer', label: 'Outer Gate NE' },
  { id: 'pad-out-sw', x: -14, z:  12, ring: 'outer', label: 'Outer Gate SW' },
  { id: 'pad-out-se', x:  14, z:  12, ring: 'outer', label: 'Outer Gate SE' },
];

export const BUILDINGS = {
  hq: {
    id: 'hq',
    name: 'Catnip Sanctuary HQ',
    category: 'hq',
    icon: '🏰',
    desc: 'Heart of your base. Generates Daily Gold each dawn. Protect it at all costs!',
    maxLevel: 4,
    levels: [
      { cost: 0,   hp: 550,  dailyGold: 35, auraRegen: 2 },
      { cost: 75,  hp: 850,  dailyGold: 55, auraRegen: 4 },
      { cost: 130, hp: 1250, dailyGold: 85, auraRegen: 6 },
      { cost: 210, hp: 1800, dailyGold: 120, auraRegen: 9 },
    ],
  },
  goldMine: {
    id: 'goldMine',
    name: 'Fishery Gold Mine',
    category: 'economy',
    icon: '⛏️',
    desc: 'Provides steady Daily Gold at dawn to snowball your base defenses.',
    maxLevel: 3,
    levels: [
      { cost: 35,  hp: 180, dailyGold: 35 },
      { cost: 65,  hp: 280, dailyGold: 65 },
      { cost: 110, hp: 400, dailyGold: 110 },
    ],
  },
  turret: {
    id: 'turret',
    name: 'Yarn-Gatling Turret',
    category: 'defense',
    icon: '🔫',
    desc: 'High fire-rate long-range turret targeting the nearest wasteland threat.',
    maxLevel: 3,
    levels: [
      { cost: 40,  hp: 220, damage: 15, fireRate: 2.6, range: 15.5, barrels: 1 },
      { cost: 75,  hp: 340, damage: 23, fireRate: 3.6, range: 17.5, barrels: 2 },
      { cost: 130, hp: 480, damage: 34, fireRate: 4.8, range: 19.5, barrels: 3 },
    ],
  },
  barracks: {
    id: 'barracks',
    name: 'Kitten Barracks',
    category: 'defense',
    icon: '🛡️',
    desc: 'Trains 3 resilient Kitten Soldiers to intercept hordes. Lv. 3 spawns Mecha-Golem Cats!',
    maxLevel: 3,
    levels: [
      { cost: 50,  hp: 260, unitCount: 3, unitHp: 110, unitDmg: 14, unitSpeed: 6.5, respawnTime: 7 },
      { cost: 85,  hp: 380, unitCount: 3, unitHp: 185, unitDmg: 22, unitSpeed: 7.2, respawnTime: 6 },
      { cost: 145, hp: 540, unitCount: 3, unitHp: 310, unitDmg: 35, unitSpeed: 7.8, respawnTime: 5, isGolem: true },
    ],
  },
  empTower: {
    id: 'empTower',
    name: 'EMP Frost Pylon',
    category: 'tempo',
    icon: '⚡',
    desc: 'Emits periodic shock-frost pulses that zap and slow clustered hordes.',
    maxLevel: 3,
    levels: [
      { cost: 55,  hp: 230, damage: 22, interval: 2.8, range: 11.5, slowFactor: 0.55, slowDuration: 2.2 },
      { cost: 90,  hp: 350, damage: 36, interval: 2.3, range: 13.0, slowFactor: 0.45, slowDuration: 2.8 },
      { cost: 145, hp: 480, damage: 55, interval: 1.9, range: 14.5, slowFactor: 0.35, slowDuration: 3.2 },
    ],
  },
  wall: {
    id: 'wall',
    name: 'Bastion Gate Wall',
    category: 'defense',
    icon: '🧱',
    desc: 'Heavy fortified chokepoint barrier that draws aggro and reflects spike damage.',
    maxLevel: 3,
    levels: [
      { cost: 30,  hp: 650,  thorns: 8  },
      { cost: 55,  hp: 1150, thorns: 16 },
      { cost: 95,  hp: 1850, thorns: 28 },
    ],
  },
  nukeMortar: {
    id: 'nukeMortar',
    name: 'Catnip Nuke Lab',
    category: 'defense',
    icon: '☢️',
    desc: 'Engineering silo that drops a devastating nuclear plasma blast every 10 seconds.',
    maxLevel: 3,
    levels: [
      { cost: 95,  hp: 250, damage: 135, interval: 10.5, radius: 6.2, range: 26 },
      { cost: 145, hp: 370, damage: 230, interval: 9.0,  radius: 7.4, range: 28 },
      { cost: 220, hp: 520, damage: 370, interval: 7.5,  radius: 8.8, range: 30 },
    ],
  },
};

export const BUILDABLE_IDS = ['goldMine', 'turret', 'barracks', 'empTower', 'wall', 'nukeMortar'];

// 8 Roguelike Skills — Lv 1..6 (Lv 6 = Awakened Evolution!)
export const SKILLS = {
  dualClaws: {
    id: 'dualClaws',
    name: 'Dual Paw Blasters',
    element: 'physical',
    icon: '🔫',
    maxLevel: 6,
    desc: 'Boosts your primary blaster fire rate & adds multi-shot volleys.',
    evolvedName: 'HYPER GATLING PAWS',
    evolvedDesc: 'Fires 4-round piercing plasma bursts at blazing speed!',
    levelStats: [
      { shots: 2, fireRateMult: 1.15, dmgMult: 1.05, summary: '2 shots, +15% fire rate' },
      { shots: 2, fireRateMult: 1.30, dmgMult: 1.15, summary: '+30% fire rate, +15% dmg' },
      { shots: 3, fireRateMult: 1.40, dmgMult: 1.22, summary: '3-way volley, +40% fire rate' },
      { shots: 3, fireRateMult: 1.55, dmgMult: 1.35, summary: '+55% fire rate, +35% dmg' },
      { shots: 4, fireRateMult: 1.70, dmgMult: 1.48, summary: '4-way volley, +70% fire rate' },
      { shots: 4, fireRateMult: 2.00, dmgMult: 1.75, pierce: 2, summary: 'AWAKENED: Piercing 4-burst hyper-fire!' },
    ],
  },
  flameStrike: {
    id: 'flameStrike',
    name: 'Flame Strike',
    element: 'burning',
    icon: '🔥',
    maxLevel: 6,
    desc: 'Calls down searing fire pillars on enemy clusters, burning targets.',
    evolvedName: 'INFERNO CATACLYSM',
    evolvedDesc: 'Chain-triggers double solar pillars that leave molten pools!',
    levelStats: [
      { count: 1, damage: 45,  radius: 2.8, cooldown: 3.2, summary: '1 fire pillar (45 dmg)' },
      { count: 2, damage: 58,  radius: 3.0, cooldown: 2.9, summary: '2 pillars (58 dmg)' },
      { count: 2, damage: 76,  radius: 3.3, cooldown: 2.6, summary: 'Bigger blast (76 dmg)' },
      { count: 3, damage: 94,  radius: 3.5, cooldown: 2.4, summary: '3 pillars (94 dmg)' },
      { count: 4, damage: 115, radius: 3.8, cooldown: 2.1, summary: '4 pillars (115 dmg)' },
      { count: 5, damage: 155, radius: 4.4, cooldown: 1.8, chain: true, summary: 'AWAKENED: 5 massive inferno pillars!' },
    ],
  },
  focusedLaser: {
    id: 'focusedLaser',
    name: 'Focused Laser',
    element: 'lightning',
    icon: '🔦',
    maxLevel: 6,
    desc: 'Fires a piercing boss-melting beam locked onto the toughest foe.',
    evolvedName: 'ION ANNIHILATOR BEAM',
    evolvedDesc: 'Superheated twin beam that detonates explosive shockwaves on hit!',
    levelStats: [
      { damage: 52,  cooldown: 3.4, width: 0.45, summary: 'Piercing beam (52 dmg)' },
      { damage: 74,  cooldown: 3.0, width: 0.55, summary: 'Stronger beam (74 dmg)' },
      { damage: 102, cooldown: 2.7, width: 0.65, summary: 'Faster recharge (102 dmg)' },
      { damage: 135, cooldown: 2.4, width: 0.75, summary: 'Heavy boss damage (135 dmg)' },
      { damage: 175, cooldown: 2.1, width: 0.85, summary: 'Rapid ion beam (175 dmg)' },
      { damage: 240, cooldown: 1.7, width: 1.10, explode: true, summary: 'AWAKENED: Explosive boss-melter beam!' },
    ],
  },
  freezingIcicle: {
    id: 'freezingIcicle',
    name: 'Freezing Icicle',
    element: 'frost',
    icon: '❄️',
    maxLevel: 6,
    desc: 'Launches piercing frost spears that chill and briefly freeze zombies.',
    evolvedName: 'GLACIAL BARRAGE',
    evolvedDesc: 'Fires a 7-shard frost nova that shatters frozen targets!',
    levelStats: [
      { count: 2, damage: 28, cooldown: 2.8, freeze: 0.8, summary: '2 frost spears (chill + freeze)' },
      { count: 3, damage: 38, cooldown: 2.6, freeze: 1.0, summary: '3 spears (38 dmg)' },
      { count: 4, damage: 48, cooldown: 2.4, freeze: 1.2, summary: '4 spears (48 dmg)' },
      { count: 5, damage: 60, cooldown: 2.1, freeze: 1.4, summary: '5 spears (60 dmg)' },
      { count: 6, damage: 74, cooldown: 1.9, freeze: 1.6, summary: '6 spears (74 dmg)' },
      { count: 7, damage: 100, cooldown: 1.5, freeze: 2.0, shatter: true, summary: 'AWAKENED: 7-shard shattering frost nova!' },
    ],
  },
  meteorShower: {
    id: 'meteorShower',
    name: 'Meteor Yarn-Bomb',
    element: 'burning',
    icon: '☄️',
    maxLevel: 6,
    desc: 'Drops flaming meteors from the sky dealing massive area damage.',
    evolvedName: 'STARFALL APOCALYPSE',
    evolvedDesc: 'Rains giant meteors leaving scorching magma craters!',
    levelStats: [
      { count: 1, damage: 70,  radius: 3.4, cooldown: 4.2, summary: '1 meteor (70 AoE dmg)' },
      { count: 2, damage: 90,  radius: 3.7, cooldown: 3.9, summary: '2 meteors (90 dmg)' },
      { count: 2, damage: 118, radius: 4.1, cooldown: 3.5, summary: 'Wider blast (118 dmg)' },
      { count: 3, damage: 145, radius: 4.4, cooldown: 3.2, summary: '3 meteors (145 dmg)' },
      { count: 4, damage: 175, radius: 4.8, cooldown: 2.9, summary: '4 meteors (175 dmg)' },
      { count: 5, damage: 230, radius: 5.5, cooldown: 2.5, crater: true, summary: 'AWAKENED: 5 giant magma meteors!' },
    ],
  },
  spinningBlade: {
    id: 'spinningBlade',
    name: 'Spinning Saw Discs',
    element: 'physical',
    icon: '⚙️',
    maxLevel: 6,
    desc: 'Orbiting razor discs whirl around your Cat, shredding close swarms.',
    evolvedName: 'PHANTOM CYCLONE BLADES',
    evolvedDesc: '6 blazing high-speed blades with expanded radius and knockback!',
    levelStats: [
      { count: 2, damage: 18, radius: 3.1, speed: 3.2, summary: '2 orbiting blades' },
      { count: 3, damage: 24, radius: 3.3, speed: 3.6, summary: '3 orbiting blades' },
      { count: 3, damage: 34, radius: 3.6, speed: 4.0, summary: 'Faster & sharper (34 dmg)' },
      { count: 4, damage: 44, radius: 3.8, speed: 4.4, summary: '4 orbiting blades' },
      { count: 5, damage: 56, radius: 4.1, speed: 4.8, summary: '5 orbiting blades' },
      { count: 6, damage: 78, radius: 4.8, speed: 6.0, knockback: true, summary: 'AWAKENED: 6 cyclone knockback blades!' },
    ],
  },
  angryKittens: {
    id: 'angryKittens',
    name: 'Angry Volt Kittens',
    element: 'lightning',
    icon: '🐱',
    maxLevel: 6,
    desc: 'Summons electric mini-cat drones that hunt zombies with chain lightning!',
    evolvedName: 'THUNDERCLAW SQUADRON',
    evolvedDesc: '4 supercharged cyber-kittens zapping 3 enemies per arc!',
    levelStats: [
      { count: 1, damage: 26, cooldown: 1.6, chains: 1, summary: '1 Volt Kitten drone' },
      { count: 2, damage: 34, cooldown: 1.45, chains: 2, summary: '2 drones, 2-target arc' },
      { count: 2, damage: 46, cooldown: 1.3, chains: 2, summary: 'Stronger arcs (46 dmg)' },
      { count: 3, damage: 58, cooldown: 1.15, chains: 2, summary: '3 Volt Kitten drones' },
      { count: 3, damage: 74, cooldown: 1.0, chains: 3, summary: '3-target chain lightning' },
      { count: 4, damage: 98, cooldown: 0.8, chains: 4, summary: 'AWAKENED: 4 thunder-chain drones!' },
    ],
  },
  alloyCollar: {
    id: 'alloyCollar',
    name: 'Alloy Survivor Collar',
    element: 'physical',
    icon: '💎',
    maxLevel: 6,
    desc: 'Fortifies Cat & Camp HQ max health and grants steady HP regeneration.',
    evolvedName: 'AEGIS TITANIUM CORE',
    evolvedDesc: '+150% Max HP, rapid regen, and periodic base repair pulses!',
    levelStats: [
      { hpBonus: 45,  regen: 2.5, hqBonus: 120, summary: '+45 Cat HP, +120 HQ HP, regen' },
      { hpBonus: 95,  regen: 4.5, hqBonus: 240, summary: '+95 Cat HP, +240 HQ HP' },
      { hpBonus: 150, regen: 7.0, hqBonus: 380, summary: '+150 Cat HP, +380 HQ HP' },
      { hpBonus: 215, regen: 9.5, hqBonus: 540, summary: '+215 Cat HP, +540 HQ HP' },
      { hpBonus: 290, regen: 12.5, hqBonus: 720, summary: '+290 Cat HP, +720 HQ HP' },
      { hpBonus: 420, regen: 18.0, hqBonus: 1000, hqRegen: 10, summary: 'AWAKENED: Fortress HP + HQ auto-repair!' },
    ],
  },
};

export const SKILL_IDS = Object.keys(SKILLS);

// 4 Playable Companion Cat Heroes (inspired by Duck Survival Hero Bonds & Elemental Synergies)
export const COMPANIONS = [
  {
    id: 'ember',
    name: 'Ember',
    title: 'Pyro Rocket Cat',
    element: 'burning',
    color: '#ff6b35',
    furColor: 0xe66735,
    accentColor: 0xffc857,
    abilityName: 'Blaze Rocket',
    desc: 'Launches explosive fireballs every 2.2s and boosts all Burning skills by +25%.',
    unlockCost: 0,
  },
  {
    id: 'frostpaw',
    name: 'Frostpaw',
    title: 'Polar Commander',
    element: 'frost',
    color: '#38bdf8',
    furColor: 0xcbe8f6,
    accentColor: 0x38bdf8,
    abilityName: 'Cryo Pulse',
    desc: 'Unleashes freezing shockwaves that slow hordes and boosts Frost skills by +25%.',
    unlockCost: 0,
  },
  {
    id: 'volt',
    name: 'Volt',
    title: 'Raging Thunder',
    element: 'lightning',
    color: '#facc15',
    furColor: 0x4b5563,
    accentColor: 0xfacc15,
    abilityName: 'Arc Storm',
    desc: 'Calls rapid chain-lightning strikes on elites and boosts Lightning skills by +25%.',
    unlockCost: 120,
  },
  {
    id: 'aegis',
    name: 'Aegis',
    title: 'Medic Guardian',
    element: 'physical',
    color: '#34d399',
    furColor: 0xf4ece1,
    accentColor: 0x34d399,
    abilityName: 'Sanctuary Heal',
    desc: 'Restores Cat & Camp HQ HP every 4s (counter to Nurse Boss lasers!) +25% Physical dmg.',
    unlockCost: 120,
  },
];

// Permanent Gear Armory upgrades (saved in localStorage)
export const ARMORY_ITEMS = [
  {
    id: 'weapon',
    name: 'Plasma Claws',
    icon: '🔫',
    desc: '+14% Cat & Skill Damage per tier',
    maxLevel: 5,
    baseCost: 50,
    costStep: 55,
  },
  {
    id: 'armor',
    name: 'Kevlar Fur Vest',
    icon: '🦺',
    desc: '+28 Cat Max HP & +80 HQ HP per tier',
    maxLevel: 5,
    baseCost: 45,
    costStep: 50,
  },
  {
    id: 'collar',
    name: 'Golden Bell Collar',
    icon: '🪙',
    desc: '+18 Starting Gold & +10% XP Gain per tier',
    maxLevel: 5,
    baseCost: 55,
    costStep: 60,
  },
  {
    id: 'boots',
    name: 'Turbo Paw Boots',
    icon: '👟',
    desc: '+8% Move Speed & Faster Titan Charge per tier',
    maxLevel: 5,
    baseCost: 40,
    costStep: 45,
  },
];

// Enemy templates
export const ENEMIES = {
  mutatedRat: {
    id: 'mutatedRat',
    name: 'Mutated Rat',
    hp: 36,
    speed: 4.3,
    damage: 10,
    gold: 2,
    xp: 12,
    radius: 0.72,
    color: 0x6c8a4b,
    scale: 0.95,
  },
  scrapHound: {
    id: 'scrapHound',
    name: 'Scrap Hound',
    hp: 78,
    speed: 5.5,
    damage: 16,
    gold: 4,
    xp: 22,
    radius: 0.9,
    color: 0x9e5b3e,
    scale: 1.15,
  },
  cyberCrow: {
    id: 'cyberCrow',
    name: 'Cyber Crow',
    hp: 52,
    speed: 6.8,
    damage: 14,
    gold: 3,
    xp: 18,
    radius: 0.75,
    color: 0x3b4859,
    scale: 1.0,
  },
  plagueBrute: {
    id: 'plagueBrute',
    name: 'Plague Brute',
    hp: 210,
    speed: 2.9,
    damage: 28,
    gold: 8,
    xp: 45,
    radius: 1.3,
    color: 0x526b3d,
    scale: 1.55,
  },
  bossNurseRat: {
    id: 'bossNurseRat',
    name: 'PLAGUE NURSE RAT',
    isBoss: true,
    bossPattern: 'laser',
    hp: 1550,
    speed: 2.8,
    damage: 34,
    gold: 60,
    xp: 180,
    radius: 2.1,
    color: 0xd94b62,
    scale: 2.35,
  },
  bossScrapGolem: {
    id: 'bossScrapGolem',
    name: 'SCRAP JUGGERNAUT',
    isBoss: true,
    bossPattern: 'slam',
    hp: 3200,
    speed: 2.5,
    damage: 45,
    gold: 95,
    xp: 260,
    radius: 2.4,
    color: 0xc26d2d,
    scale: 2.6,
  },
  bossApexHound: {
    id: 'bossApexHound',
    name: 'APEX WASTELAND HOUND',
    isBoss: true,
    bossPattern: 'hybrid',
    hp: 5400,
    speed: 3.3,
    damage: 52,
    gold: 150,
    xp: 400,
    radius: 2.6,
    color: 0xb52b2b,
    scale: 2.8,
  },
};

export function getWaveConfig(night) {
  const scale = 1 + (night - 1) * 0.24 + Math.max(0, night - 10) * 0.35;
  const duration = Math.min(48, 26 + night * 2.2);
  let boss = null;
  if (night === 3) boss = 'bossNurseRat';
  else if (night === 6) boss = 'bossScrapGolem';
  else if (night === 10) boss = 'bossApexHound';
  else if (night > 10 && night % 3 === 0) {
    const cycle = ['bossNurseRat', 'bossScrapGolem', 'bossApexHound'];
    boss = cycle[((night / 3) | 0) % cycle.length];
  }

  const pool = ['mutatedRat'];
  if (night >= 2) pool.push('scrapHound');
  if (night >= 4) pool.push('cyberCrow');
  if (night >= 5) pool.push('plagueBrute');

  const totalEnemies = Math.round(18 + night * 9);
  const spawnInterval = Math.max(0.28, 1.25 - night * 0.085);

  return {
    night,
    duration,
    hpScale: scale,
    dmgScale: 1 + (night - 1) * 0.14,
    totalEnemies,
    spawnInterval,
    pool,
    boss,
  };
}
