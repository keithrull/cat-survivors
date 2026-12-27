import * as THREE from 'three';
import {
  MAP_SLOTS,
  ATTACK_LANES,
  BUILDINGS,
  SKILLS,
  SKILL_IDS,
  HEROES,
  GEAR_SLOTS,
  ENEMIES,
  getWaveConfig,
} from './constants.js';
import {
  createChibiCatHeroMesh,
  createCompanionMesh,
  createKittenUnitMesh,
  createAngryKittenMesh,
  createZombieMesh,
  createBuildingMesh,
} from './models.js';
import { WorldScene } from './world.js';
import { sound } from './audio.js';

const SAVE_KEY = 'cat_survivors_meta_v2';
const ARENA_LIMIT = 23.5;

export function loadMetaProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        banknotes: p.banknotes ?? 80,
        activeHeroes: Array.isArray(p.activeHeroes) && p.activeHeroes.length ? p.activeHeroes.slice(0, 2) : ['cole', 'mir'],
        unlockedHeroes: Array.isArray(p.unlockedHeroes) ? p.unlockedHeroes : ['cole', 'mir'],
        gear: {
          weapon: p.gear?.weapon ?? 0,
          helmet: p.gear?.helmet ?? 0,
          armor:  p.gear?.armor ?? 0,
          gloves: p.gear?.gloves ?? 0,
          collar: p.gear?.collar ?? 0,
          boots:  p.gear?.boots ?? 0,
        },
        bestNight: p.bestNight ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    banknotes: 80,
    activeHeroes: ['cole', 'mir'],
    unlockedHeroes: ['cole', 'mir'],
    gear: { weapon: 0, helmet: 0, armor: 0, gloves: 0, collar: 0, boots: 0 },
    bestNight: 0,
  };
}

export function saveMetaProgress(meta) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export class GameEngine {
  constructor(canvasContainer, callbacks) {
    this.world = new WorldScene(canvasContainer);
    this.cb = callbacks;
    this.meta = loadMetaProgress();

    this.state = 'title'; // title | day | night | skillDraft | paused | summary
    this.prevStateBeforePause = 'day';
    this.elapsed = 0;
    this.night = 1;
    this.endlessMode = false;

    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.dynamicGroup = new THREE.Group();
    this.world.scene.add(this.dynamicGroup);

    this.buildings = new Map(); // slotId -> building
    this.enemies = [];
    this.projectiles = [];
    this.kittens = [];
    this.pickups = []; // xp, gold, buff
    this.effects = [];
    this.bladeMeshes = [];
    this.angryKittens = [];
    this.bossLasers = [];

    this.gold = 10;
    this.kills = 0;
    this.bossKills = 0;
    this.damageStats = { protagonist: 0, skills: 0, buildings: 0, companion: 0 };

    this.player = null;
    this.companions = [];
    this.activeSlotId = null;

    this.wave = null;
    this.laneSpawnQueues = [];
    this.waveSpawnTimer = 0;
    this.waveElapsed = 0;
    this.bossSpawned = false;
    this.activeBoss = null;

    this.skills = {};
    this.skillTimers = {};
    this.bladeAngle = 0;
    this.frenzyTimer = 0;

    this._setupTitlePreview();
    this._bindCanvasClick();

    this.lastTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _setupTitlePreview() {
    this._clearDynamic();
    const hqMesh = createBuildingMesh('hq', 1);
    hqMesh.position.set(-2.0, 0, 1.5);
    this.dynamicGroup.add(hqMesh);
    const cat = createChibiCatHeroMesh();
    cat.position.set(1.2, 0, 4.2);
    cat.userData.hpBar.update(650, 650, true);
    this.dynamicGroup.add(cat);
    this._previewCat = cat;
    this._previewHq = hqMesh;
    this.world.showAttackLanes(getWaveConfig(1), true);
  }

  _clearDynamic() {
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.buildings.clear();
    this.enemies = [];
    this.projectiles = [];
    this.kittens = [];
    this.pickups = [];
    this.effects = [];
    this.bladeMeshes = [];
    this.angryKittens = [];
    this.bossLasers = [];
    this.companions = [];
    this.activeBoss = null;
    this.activeSlotId = null;
  }

  _bindCanvasClick() {
    const dom = this.world.renderer.domElement;
    dom.addEventListener('pointerdown', (ev) => {
      if (this.state !== 'day') return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.world.camera);
      const hits = this.raycaster.intersectObjects(this.world.clickablePads, false);
      if (hits.length > 0) {
        const slotId = hits[0].object.userData.slotId;
        const slot = MAP_SLOTS.find((s) => s.id === slotId);
        const hqLv = this.buildings.get('hq')?.level ?? 1;
        if (slot && (!slot.unlockHqLv || hqLv >= slot.unlockHqLv)) {
          this.selectSlot(slotId);
        }
      }
    });
  }

  // ---- META: HERO LINEUP & 6-SLOT GEAR ----

  toggleHeroDeploy(heroId) {
    if (!this.meta.unlockedHeroes.includes(heroId)) {
      const def = HEROES.find((h) => h.id === heroId);
      if (!def || this.meta.banknotes < def.unlockCost) return false;
      this.meta.banknotes -= def.unlockCost;
      this.meta.unlockedHeroes.push(heroId);
      sound.playBuild();
    }

    const idx = this.meta.activeHeroes.indexOf(heroId);
    if (idx !== -1) {
      if (this.meta.activeHeroes.length > 1) {
        this.meta.activeHeroes.splice(idx, 1);
      }
    } else {
      if (this.meta.activeHeroes.length >= 2) {
        this.meta.activeHeroes.shift();
      }
      this.meta.activeHeroes.push(heroId);
    }
    saveMetaProgress(this.meta);
    return true;
  }

  upgradeGear(slotId) {
    const def = GEAR_SLOTS.find((g) => g.id === slotId);
    if (!def) return false;
    const lvl = this.meta.gear[slotId] ?? 0;
    if (lvl >= def.maxLevel) return false;
    const cost = def.baseCost + lvl * def.step;
    if (this.meta.banknotes < cost) return false;
    this.meta.banknotes -= cost;
    this.meta.gear[slotId] = lvl + 1;
    saveMetaProgress(this.meta);
    sound.playBuild();
    return true;
  }

  // ---- RUN LIFECYCLE ----

  startNewRun() {
    sound.init();
    this._clearDynamic();

    const g = this.meta.gear;
    this.night = 1;
    this.endlessMode = false;
    // Duck Survival tight tactical starting gold!
    this.gold = 11 + g.collar * 2;
    this.kills = 0;
    this.bossKills = 0;
    this.frenzyTimer = 0;
    this.damageStats = { protagonist: 0, skills: 0, buildings: 0, companion: 0 };
    this.skills = {};
    this.skillTimers = {
      focusingLaser: 1.6,
      wrathOfFlames: 1.8,
      lightningChain: 1.4,
      freezingIcicle: 1.5,
      meteorStrike: 2.2,
    };

    // Place Campfire Survivor Camp HQ at Lv. 1
    this._placeBuilding('hq', 1, true);

    // Chibi Cat Hero
    const maxHp = 220 + g.helmet * 40;
    const catMesh = createChibiCatHeroMesh();
    catMesh.position.set(1.5, 0, 4.5);
    this.dynamicGroup.add(catMesh);

    this.player = {
      mesh: catMesh,
      pos: catMesh.position,
      facing: 0,
      hp: maxHp,
      maxHp,
      baseMaxHp: maxHp,
      speed: 9.0 * (1 + g.boots * 0.07),
      baseDamage: 20 * (1 + g.weapon * 0.14),
      fireRateBonus: 1 + g.gloves * 0.08,
      fireCooldown: 0,
      xp: 0,
      xpNeeded: 42,
      level: 1,
      titanCharge: 0,
      titanActiveTimer: 0,
      dashCooldown: 0,
      dashActiveTimer: 0,
      dashDir: new THREE.Vector3(0, 0, 1),
      invulnTimer: 0,
      walkCycle: 0,
    };
    this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);

    // Spawn 2 Deployed Companion Cat Heroes trailing behind your Cat!
    this.meta.activeHeroes.forEach((heroId, idx) => {
      const def = HEROES.find((h) => h.id === heroId);
      if (!def) return;
      const mesh = createCompanionMesh(def);
      mesh.position.set(1.5 + (idx === 0 ? -1.8 : 1.8), 0, 6.2);
      this.dynamicGroup.add(mesh);
      this.companions.push({
        def,
        mesh,
        pos: mesh.position,
        offsetX: idx === 0 ? -1.9 : 1.9,
        offsetZ: 1.7,
        cooldown: 1.4 + idx * 0.5,
        bobPhase: idx * 2,
      });
    });

    this.state = 'day';
    const wave1 = getWaveConfig(1);
    this.world.showAttackLanes(wave1, true);

    this.cb.onRunStarted?.();
    this.cb.onPhaseChange?.('day', this.night, wave1);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onCoachHint?.('Walk onto a glowing yellow pad or click it to build defenses along the red attack arrows!');
  }

  returnToTitle() {
    this.state = 'title';
    this.activeSlotId = null;
    this._setupTitlePreview();
    this.cb.onTitleReturn?.();
  }

  togglePause() {
    if (this.state === 'day' || this.state === 'night') {
      this.prevStateBeforePause = this.state;
      this.state = 'paused';
      this.cb.onPauseChange?.(true);
    } else if (this.state === 'paused') {
      this.state = this.prevStateBeforePause;
      this.cb.onPauseChange?.(false);
    }
  }

  continueEndless() {
    this.endlessMode = true;
    this.state = 'day';
    this.night += 1;
    this._burstDawnGoldCoins();
    const w = getWaveConfig(this.night);
    this.world.showAttackLanes(w, true);
    this.cb.onPhaseChange?.('day', this.night, w);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  // ---- SLOT-BASED BUILDING (Exact Duck Survival flow!) ----

  getDailyGoldIncome() {
    let total = 0;
    this.buildings.forEach((b) => {
      const ld = BUILDINGS[b.type].levels[b.level - 1];
      if (ld.dailyGold) total += ld.dailyGold;
    });
    return total;
  }

  selectSlot(slotId) {
    if (this.state !== 'day') return;
    const slot = MAP_SLOTS.find((s) => s.id === slotId);
    if (!slot) return;
    this.activeSlotId = slotId;
    const built = this.buildings.get(slotId) || null;
    this.cb.onSlotSelected?.(slot, built, this.gold);
  }

  closeSlotSelection() {
    this.activeSlotId = null;
    this.cb.onSlotClosed?.();
  }

  /**
   * Builds or Upgrades the currently selected slot (or nearest slot if none selected)
   */
  actOnSlot(slotId = this.activeSlotId) {
    if (this.state !== 'day') return false;
    if (!slotId) {
      this.interactNearestSlot();
      return false;
    }
    const slot = MAP_SLOTS.find((s) => s.id === slotId);
    if (!slot) return false;
    const def = BUILDINGS[slot.type];
    const existing = this.buildings.get(slotId);

    if (!existing) {
      const cost = def.levels[0].cost;
      if (this.gold < cost) return false;
      this.gold -= cost;
      this._placeBuilding(slotId, 1, false);
      sound.playBuild();
      this.world.addShake(0.18);
      this.selectSlot(slotId);
      this.cb.onHudUpdate?.(this.getHudSnapshot());
      return true;
    }

    if (existing.level < def.maxLevel) {
      const cost = def.levels[existing.level].cost;
      if (this.gold < cost) return false;
      this.gold -= cost;
      this._placeBuilding(slotId, existing.level + 1, false);
      sound.playBuild();
      this.world.addShake(0.22);
      if (slotId === 'hq' && existing.level + 1 === 2) {
        this.cb.onCoachHint?.('Camp Lv. 2 unlocked the Mortar Turret & 3rd Gold Mine pads!');
      }
      this.selectSlot(slotId);
      this.cb.onHudUpdate?.(this.getHudSnapshot());
      return true;
    }

    return false;
  }

  repairSlot(slotId = this.activeSlotId) {
    if (this.state !== 'day' || !slotId) return false;
    const b = this.buildings.get(slotId);
    if (!b || b.hp >= b.maxHp - 1) return false;
    const cost = Math.max(1, Math.round(((b.maxHp - b.hp) / b.maxHp) * 4));
    if (this.gold < cost) return false;
    this.gold -= cost;
    b.hp = b.maxHp;
    b.mesh.userData.hpBar.sprite.visible = false;
    sound.playBuild();
    this.selectSlot(slotId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  interactNearestSlot() {
    if (this.state !== 'day' || !this.player) return;
    const hqLv = this.buildings.get('hq')?.level ?? 1;
    let best = null;
    let bestDist = 4.2;
    for (const slot of MAP_SLOTS) {
      if (slot.unlockHqLv && hqLv < slot.unlockHqLv) continue;
      const d = Math.hypot(this.player.pos.x - slot.x, this.player.pos.z - slot.z);
      if (d < bestDist) {
        bestDist = d;
        best = slot;
      }
    }
    if (best) {
      if (this.activeSlotId === best.id) {
        this.actOnSlot(best.id);
      } else {
        this.selectSlot(best.id);
      }
    }
  }

  _placeBuilding(slotId, level, silent) {
    const slot = MAP_SLOTS.find((s) => s.id === slotId);
    if (!slot) return;
    if (this.buildings.has(slotId)) {
      this._removeBuilding(slotId);
    }

    const def = BUILDINGS[slot.type];
    const lvlData = def.levels[level - 1];
    const gearHqBonus = slot.type === 'hq' ? this.meta.gear.armor * 100 : 0;
    const skillHqBonus = slot.type === 'hq' && this.skills.alloyArmor
      ? SKILLS.alloyArmor.levelStats[this.skills.alloyArmor - 1].hqBonus
      : 0;
    const maxHp = lvlData.hp + gearHqBonus + skillHqBonus;

    const mesh = createBuildingMesh(slot.type, level);
    mesh.position.set(slot.x, 0, slot.z);
    if (slot.rotY) mesh.rotation.y = slot.rotY;
    this.dynamicGroup.add(mesh);

    const b = {
      slotId,
      type: slot.type,
      level,
      x: slot.x,
      z: slot.z,
      radius: slot.type === 'hq' ? 2.5 : slot.type === 'wall' ? 2.1 : 1.45,
      hp: maxHp,
      maxHp,
      mesh,
      cooldown: 0.4,
      respawnTimer: 0,
    };
    this.buildings.set(slotId, b);

    if (slot.type === 'barracks') {
      this._spawnBarracksUnits(b);
    }

    if (!silent) {
      this._spawnRingEffect(slot.x, slot.z, 0.5, 3.0, 0xfacc15, 0.38);
      this._spawnFloatingText(new THREE.Vector3(slot.x, 3.0, slot.z), `${def.name} Lv.${level}!`, '#fde047');
    }
  }

  _removeBuilding(slotId) {
    const b = this.buildings.get(slotId);
    if (!b) return;
    this.dynamicGroup.remove(b.mesh);
    if (b.type === 'barracks') {
      this.kittens = this.kittens.filter((k) => {
        if (k.slotId === slotId) {
          this.dynamicGroup.remove(k.mesh);
          return false;
        }
        return true;
      });
    }
    this.buildings.delete(slotId);
  }

  _spawnBarracksUnits(building) {
    const ld = BUILDINGS.barracks.levels[building.level - 1];
    const existing = this.kittens.filter((k) => k.slotId === building.slotId);
    const needed = ld.unitCount - existing.length;
    for (let i = 0; i < needed; i++) {
      const ang = ((existing.length + i) / ld.unitCount) * Math.PI * 2;
      const mesh = createKittenUnitMesh(Boolean(ld.isGolem));
      mesh.position.set(building.x + Math.cos(ang) * 2.1, 0, building.z + Math.sin(ang) * 2.1);
      this.dynamicGroup.add(mesh);
      this.kittens.push({
        slotId: building.slotId,
        homeX: building.x,
        homeZ: building.z,
        mesh,
        pos: mesh.position,
        hp: ld.unitHp,
        maxHp: ld.unitHp,
        damage: ld.unitDmg,
        speed: ld.unitSpeed,
        attackCd: 0,
      });
    }
  }

  // ---- NIGHT SIEGE & DAWN COIN BURST ----

  startNight() {
    if (this.state !== 'day') return;
    sound.init();
    sound.playNightStart();
    this.closeSlotSelection();
    this.world.showAttackLanes(null, false);

    this.state = 'night';
    this.wave = getWaveConfig(this.night);
    this.waveElapsed = 0;
    this.bossSpawned = false;
    this.activeBoss = null;

    // Build per-lane spawn queue matching the exact Day Phase counts!
    this.laneSpawnQueues = [];
    this.wave.activeLanes.forEach((laneId) => {
      const cnt = this.wave.perLaneCounts[laneId] || 10;
      for (let i = 0; i < cnt; i++) {
        this.laneSpawnQueues.push(laneId);
      }
    });
    // Interleave lanes cleanly
    this.laneSpawnQueues.sort(() => Math.random() - 0.5);
    this.waveSpawnTimer = 0.15;

    // Immediate opening squad of 4 zombies so combat starts within 1.5s!
    for (let i = 0; i < 4 && this.laneSpawnQueues.length > 0; i++) {
      const laneId = this.laneSpawnQueues.pop();
      const type = this.wave.pool[Math.floor(Math.random() * this.wave.pool.length)];
      this._spawnEnemyOnLane(type, laneId);
    }

    // Refill barracks units
    this.buildings.forEach((b) => {
      if (b.type === 'barracks') this._spawnBarracksUnits(b);
    });

    this.cb.onPhaseChange?.('night', this.night, this.wave);
    this.cb.onHudUpdate?.(this.getHudSnapshot());

    if (this.wave.boss) {
      sound.playBossWarn();
      this.cb.onCoachHint?.(`☠ BOSS WAVE: ${ENEMIES[this.wave.boss].name} approaching from ${ATTACK_LANES[this.wave.bossLane].label}!`);
    } else {
      this.cb.onCoachHint?.('');
    }
  }

  _completeNight() {
    sound.playDawn();
    this._clearBossLasers();

    // Auto-scoop remaining XP & Gold drops
    for (const p of this.pickups) {
      if (p.kind === 'xp') this._gainXp(p.value, true);
      else if (p.kind === 'gold') this.gold += p.value;
      this.dynamicGroup.remove(p.mesh);
    }
    this.pickups = [];

    if (this.night === 10 && !this.endlessMode) {
      this._finishRun(true);
      return;
    }

    this.night += 1;
    this.state = 'day';

    // Heal Hero 35% & structures 30% at Dawn
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.35);
    this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);

    this.buildings.forEach((b) => {
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.3);
      if (b.hp >= b.maxHp - 1) b.mesh.userData.hpBar.sprite.visible = false;
      else b.mesh.userData.hpBar.update(b.hp, b.maxHp, false);
      if (b.type === 'barracks') this._spawnBarracksUnits(b);
    });

    // Pop physical spinning gold coins out of HQ and every Gold Mine!
    this._burstDawnGoldCoins();

    const nextWave = getWaveConfig(this.night);
    this.world.showAttackLanes(nextWave, true);
    this.cb.onPhaseChange?.('day', this.night, nextWave);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  _burstDawnGoldCoins() {
    let total = 0;
    this.buildings.forEach((b) => {
      const ld = BUILDINGS[b.type].levels[b.level - 1];
      if (!ld.dailyGold) return;
      total += ld.dailyGold;
      // Pop individual physical gold coins around the mine/HQ that magnetize straight to the Cat!
      for (let i = 0; i < ld.dailyGold; i++) {
        const ang = (i / ld.dailyGold) * Math.PI * 2 + Math.random() * 0.5;
        const r = 1.6 + Math.random() * 1.4;
        this._spawnPickup('gold', b.x + Math.cos(ang) * r, b.z + Math.sin(ang) * r, 1, true);
      }
      this._spawnFloatingText(new THREE.Vector3(b.x, 3.2, b.z), `+${ld.dailyGold} 🪙`, '#fde047');
    });
    sound.playCoin();
    this.cb.onCoachHint?.(`DAWN (Day ${this.night})! Collected +${total} Daily Gold — expand defenses along the red arrows!`);
  }

  _finishRun(victory) {
    this.state = 'summary';
    this.closeSlotSelection();
    this.world.showAttackLanes(null, false);

    const nightsCleared = victory ? this.night : Math.max(0, this.night - 1);
    const notesEarned = Math.round(
      30 + nightsCleared * 25 + this.kills * 0.4 + this.bossKills * 50 + (victory ? 150 : 0)
    );
    this.meta.banknotes += notesEarned;
    this.meta.bestNight = Math.max(this.meta.bestNight, nightsCleared);
    saveMetaProgress(this.meta);

    this.cb.onRunSummary?.({
      victory,
      nightsSurvived: nightsCleared,
      kills: this.kills,
      level: this.player.level,
      notesEarned,
      damageStats: { ...this.damageStats },
      canContinueEndless: victory && !this.endlessMode,
    });
  }

  // ---- SKILL SELECTION (3-Card Pennant Draft!) ----

  _gainXp(amount, suppressDraft = false) {
    this.player.xp += amount;
    while (this.player.xp >= this.player.xpNeeded) {
      this.player.xp -= this.player.xpNeeded;
      this.player.level += 1;
      this.player.xpNeeded = Math.round(42 + this.player.level * 24 + Math.pow(this.player.level, 1.32) * 7);
      if (!suppressDraft && this.state === 'night') {
        this._triggerSkillDraft();
        break;
      }
    }
  }

  _triggerSkillDraft() {
    const eligible = SKILL_IDS.filter((id) => (this.skills[id] ?? 0) < SKILLS[id].maxLevel);
    if (eligible.length === 0) {
      this.gold += 4;
      this.player.hp = this.player.maxHp;
      this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);
      return;
    }

    const shuffled = [...eligible].sort((a, b) => {
      const ownA = this.skills[a] ? 0.32 : 0;
      const ownB = this.skills[b] ? 0.32 : 0;
      return (Math.random() - ownA) - (Math.random() - ownB);
    });

    const activeElements = new Set(this.companions.map((c) => c.def.element));
    const choices = shuffled.slice(0, 3).map((id) => {
      const def = SKILLS[id];
      const curLvl = this.skills[id] ?? 0;
      const nextLvl = curLvl + 1;
      return {
        id,
        def,
        curLvl,
        nextLvl,
        isAwakening: nextLvl === def.maxLevel,
        hasSynergy: activeElements.has(def.element),
        cardText: def.levelStats[nextLvl - 1].cardText,
      };
    });

    this.state = 'skillDraft';
    sound.playLevelUp();
    this.cb.onSkillDraft?.(choices, this.player.level, this.skills);
  }

  chooseSkill(skillId) {
    if (this.state !== 'skillDraft') return;
    const def = SKILLS[skillId];
    if (!def) return;
    const nextLvl = Math.min(def.maxLevel, (this.skills[skillId] ?? 0) + 1);
    this.skills[skillId] = nextLvl;

    if (skillId === 'alloyArmor') {
      const st = def.levelStats[nextLvl - 1];
      const oldMax = this.player.maxHp;
      this.player.maxHp = this.player.baseMaxHp + st.hpBonus;
      this.player.hp += Math.max(30, this.player.maxHp - oldMax);
      this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);

      const hq = this.buildings.get('hq');
      if (hq) {
        const baseHq = BUILDINGS.hq.levels[hq.level - 1].hp + this.meta.gear.armor * 100;
        const oldHq = hq.maxHp;
        hq.maxHp = baseHq + st.hqBonus;
        hq.hp += Math.max(50, hq.maxHp - oldHq);
      }
      this._rebuildGuardBlades();
    }

    if (skillId === 'angryKitten') {
      this._rebuildAngryKittens();
    }

    if (nextLvl === def.maxLevel) {
      this._spawnFloatingText(
        this.player.pos.clone().add(new THREE.Vector3(0, 3.2, 0)),
        `★ AWAKENED: ${def.evolvedName}!`,
        '#fde047'
      );
      this.world.addShake(0.35);
    }

    this.state = 'night';
    this.cb.onSkillChosen?.();
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  _rebuildGuardBlades() {
    this.bladeMeshes.forEach((m) => this.dynamicGroup.remove(m));
    this.bladeMeshes = [];
    const lvl = this.skills.alloyArmor;
    if (!lvl) return;
    const st = SKILLS.alloyArmor.levelStats[lvl - 1];
    for (let i = 0; i < st.blades; i++) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.1, 8),
        new THREE.MeshStandardMaterial({
          color: lvl === 6 ? 0xfacc15 : 0xe2e8f0,
          emissive: lvl === 6 ? 0xf97316 : 0x38bdf8,
          emissiveIntensity: 0.65,
          metalness: 0.7,
        })
      );
      this.dynamicGroup.add(m);
      this.bladeMeshes.push(m);
    }
  }

  _rebuildAngryKittens() {
    this.angryKittens.forEach((k) => this.dynamicGroup.remove(k.mesh));
    this.angryKittens = [];
    const lvl = this.skills.angryKitten;
    if (!lvl) return;
    const st = SKILLS.angryKitten.levelStats[lvl - 1];
    for (let i = 0; i < st.count; i++) {
      const mesh = createAngryKittenMesh();
      this.dynamicGroup.add(mesh);
      this.angryKittens.push({
        mesh,
        angleOffset: (i / st.count) * Math.PI * 2,
        cooldown: 0.3 + i * 0.2,
      });
    }
  }

  // ---- ACTIVE ABILITIES ----

  triggerTitan() {
    if (this.state !== 'night' || !this.player) return false;
    if (this.player.titanCharge < 100 || this.player.titanActiveTimer > 0) return false;

    this.player.titanCharge = 0;
    this.player.titanActiveTimer = 7.5;
    this.player.mesh.scale.setScalar(1.48);
    this.player.mesh.userData.titanAura.visible = true;
    sound.playTitan();
    this.world.addShake(0.6);

    this._spawnRingEffect(this.player.pos.x, this.player.pos.z, 1.0, 11.5, 0xfacc15, 0.55);
    this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), '⚡ MECHA-CAT TITAN!', '#fde047');

    const blastDmg = this.player.baseDamage * 5.8;
    for (const e of this.enemies) {
      if (e.pos.distanceTo(this.player.pos) < 11.5) {
        this._damageEnemy(e, blastDmg, 'protagonist', '#fde047');
        if (!e.isBoss) {
          const push = e.pos.clone().sub(this.player.pos).normalize().multiplyScalar(4.0);
          e.pos.add(push);
        }
      }
    }
    return true;
  }

  triggerDash() {
    if (this.state !== 'night' || !this.player) return false;
    if (this.player.dashCooldown > 0) return false;

    const mv = this._getMoveInput();
    if (mv.lengthSq() > 0.01) {
      this.player.dashDir.set(mv.x, 0, mv.z).normalize();
    } else {
      this.player.dashDir.set(Math.sin(this.player.facing), 0, Math.cos(this.player.facing));
    }
    this.player.dashActiveTimer = 0.18;
    this.player.dashCooldown = 2.2;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.35);
    sound.playDash();
    this._spawnRingEffect(this.player.pos.x, this.player.pos.z, 0.3, 1.8, 0xfef08a, 0.25);
    return true;
  }

  // ---- MAIN SIMULATION LOOP ----

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.state === 'title') {
      this.world.updateAtmosphere(dt, false);
      if (this._previewHq?.userData.flamePart) {
        const s = 0.92 + Math.sin(this.elapsed * 12) * 0.12;
        this._previewHq.userData.flamePart.scale.set(s, 1 + Math.cos(this.elapsed * 14) * 0.14, s);
      }
      if (this._previewCat) {
        this._previewCat.rotation.y = Math.sin(this.elapsed * 0.9) * 0.5;
        this._previewCat.userData.tailPivot.rotation.y = Math.sin(this.elapsed * 6) * 0.35;
      }
      this.world.updatePadsAndLanes(true, new Map(), null, 1, 12, this.elapsed);
      const ang = Math.sin(this.elapsed * 0.15) * 0.3;
      this.world.camera.position.set(Math.sin(ang) * 20, 24, 18);
      this.world.camera.lookAt(0, 0.5, 0);
      this.world.render();
      return;
    }

    if (this.state === 'paused' || this.state === 'skillDraft' || this.state === 'summary') {
      this.world.render();
      return;
    }

    const isNight = this.state === 'night';
    this.world.updateAtmosphere(dt, isNight);

    this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);

    this._updatePlayer(dt, isNight);
    this._updateCompanions(dt, isNight);
    this._updateBuildings(dt, isNight);
    this._updateKittens(dt, isNight);

    if (isNight) {
      this._updateWaveSpawner(dt);
      this._updateEnemies(dt);
      this._updateBossLasers(dt);
      this._updateSkills(dt);
      this._updateProjectiles(dt);
      this._updatePickups(dt);

      if (this.laneSpawnQueues.length === 0 && (!this.wave.boss || this.bossSpawned) && this.enemies.length === 0) {
        this._completeNight();
      }
    } else {
      this._updatePickups(dt);
      this._updateProjectiles(dt);
      this._checkWalkOnSlot();
    }

    this._updateEffects(dt);
    const hqLv = this.buildings.get('hq')?.level ?? 1;
    this.world.updatePadsAndLanes(!isNight, this.buildings, this.activeSlotId, hqLv, this.gold, this.elapsed);
    this.world.updateCamera(dt, this.player.pos);
    this.world.render();

    if (!this._hudSyncTimer || this.elapsed - this._hudSyncTimer > 0.065) {
      this._hudSyncTimer = this.elapsed;
      this.cb.onHudUpdate?.(this.getHudSnapshot());
    }
  }

  _getMoveInput() {
    let x = this.joyVec.x;
    let z = this.joyVec.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const v = new THREE.Vector3(x, 0, z);
    if (v.lengthSq() > 1) v.normalize();
    return v;
  }

  _updatePlayer(dt, isNight) {
    const p = this.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    // Passive HP regen
    const armorLvl = this.skills.alloyArmor ?? 0;
    const regen = armorLvl > 0 ? SKILLS.alloyArmor.levelStats[armorLvl - 1].regen : 1.2;
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + regen * dt);
      p.mesh.userData.hpBar.update(p.hp, p.maxHp, true);
    }

    if (armorLvl === 6) {
      const hq = this.buildings.get('hq');
      if (hq && hq.hp < hq.maxHp) {
        hq.hp = Math.min(hq.maxHp, hq.hp + SKILLS.alloyArmor.levelStats[5].hqRegen * dt);
        hq.mesh.userData.hpBar.update(hq.hp, hq.maxHp, false);
      }
    }

    if (p.titanActiveTimer > 0) {
      p.titanActiveTimer -= dt;
      p.mesh.userData.auraRing.rotation.z += dt * 4.5;
      if (p.titanActiveTimer <= 0) {
        p.mesh.scale.setScalar(1);
        p.mesh.userData.titanAura.visible = false;
      }
    }

    const moveVec = new THREE.Vector3();
    const spd = p.speed * (p.titanActiveTimer > 0 ? 1.25 : 1) * (this.frenzyTimer > 0 ? 1.22 : 1);
    if (p.dashActiveTimer > 0) {
      p.dashActiveTimer -= dt;
      moveVec.copy(p.dashDir).multiplyScalar(25 * dt);
    } else {
      const inp = this._getMoveInput();
      if (inp.lengthSq() > 0.001) {
        moveVec.copy(inp).multiplyScalar(spd * dt);
      }
    }

    if (moveVec.lengthSq() > 0.0001) {
      p.pos.add(moveVec);
      const dist = Math.hypot(p.pos.x, p.pos.z);
      if (dist > ARENA_LIMIT) {
        p.pos.x = (p.pos.x / dist) * ARENA_LIMIT;
        p.pos.z = (p.pos.z / dist) * ARENA_LIMIT;
      }

      p.walkCycle += dt * 14;
      const swing = Math.sin(p.walkCycle) * 0.4;
      p.mesh.userData.legs[0].position.z = 0.05 + swing * 0.28;
      p.mesh.userData.legs[1].position.z = 0.05 - swing * 0.28;
      p.mesh.userData.bodyRoot.position.y = Math.abs(Math.sin(p.walkCycle)) * 0.16;
      p.facing = Math.atan2(moveVec.x, moveVec.z);
    } else {
      p.mesh.userData.bodyRoot.position.y *= 0.82;
    }

    p.mesh.userData.tailPivot.rotation.y = Math.sin(this.elapsed * 7) * 0.4;

    if (isNight) {
      const target = this._findNearestEnemy(p.pos, 18);
      if (target) {
        p.facing = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z);
      }
      p.fireCooldown -= dt;
      if (target && p.fireCooldown <= 0) {
        this._firePlayerPrimary(target);
      }
    }

    const diff = Math.atan2(Math.sin(p.facing - p.mesh.rotation.y), Math.cos(p.facing - p.mesh.rotation.y));
    p.mesh.rotation.y += diff * Math.min(1, dt * 15);
  }

  _firePlayerPrimary(target) {
    const p = this.player;
    const dualLvl = this.skills.dualGuns ?? 0;
    const dualStat = dualLvl > 0 ? SKILLS.dualGuns.levelStats[dualLvl - 1] : null;
    const isTitan = p.titanActiveTimer > 0;
    const frenzyMult = this.frenzyTimer > 0 ? 1.4 : 1;

    const fireRate = 3.4 * p.fireRateBonus * (dualStat ? dualStat.fireRateMult : 1) * (isTitan ? 1.85 : 1) * frenzyMult;
    p.fireCooldown = 1 / fireRate;

    const shots = isTitan ? Math.max(4, dualStat?.shots ?? 2) : (dualStat?.shots ?? 1);
    const dmg =
      p.baseDamage *
      (dualStat ? dualStat.dmgMult : 1) *
      (isTitan ? 1.8 : 1) *
      this._getElementSynergyMult('physical');
    const pierce = (dualStat?.pierce ?? 0) + (isTitan ? 2 : 0);

    const baseAngle = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z);
    for (let i = 0; i < shots; i++) {
      const ang = baseAngle + (i - (shots - 1) / 2) * 0.13;
      this._spawnProjectile({
        x: p.pos.x + Math.sin(ang) * 0.9,
        y: 0.95,
        z: p.pos.z + Math.cos(ang) * 0.9,
        vx: Math.sin(ang) * 29,
        vz: Math.cos(ang) * 29,
        damage: dmg,
        pierce,
        color: isTitan ? 0xfef08a : 0xffb703,
        radius: isTitan ? 0.34 : 0.22,
        source: 'protagonist',
        life: 1.0,
      });
    }
    sound.playShot(false);
  }

  _checkWalkOnSlot() {
    const hqLv = this.buildings.get('hq')?.level ?? 1;
    let stood = null;
    for (const slot of MAP_SLOTS) {
      if (slot.unlockHqLv && hqLv < slot.unlockHqLv) continue;
      const r = slot.type === 'hq' ? 3.2 : 2.1;
      if (Math.hypot(this.player.pos.x - slot.x, this.player.pos.z - slot.z) < r) {
        stood = slot.id;
        break;
      }
    }
    if (stood && stood !== this._lastStoodSlot) {
      this._lastStoodSlot = stood;
      this.selectSlot(stood);
    } else if (!stood && this._lastStoodSlot) {
      this._lastStoodSlot = null;
      this.closeSlotSelection();
    }
  }

  _updateCompanions(dt, isNight) {
    this.companions.forEach((c) => {
      c.bobPhase += dt * 6.5;
      const desiredX = this.player.pos.x + c.offsetX;
      const desiredZ = this.player.pos.z + c.offsetZ;
      const dx = desiredX - c.pos.x;
      const dz = desiredZ - c.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.5) {
        const step = Math.min(dist, 9.5 * dt);
        c.pos.x += (dx / dist) * step;
        c.pos.z += (dz / dist) * step;
        c.mesh.rotation.y = Math.atan2(dx, dz);
      }
      c.mesh.userData.orb.position.y = 1.55 + Math.sin(c.bobPhase) * 0.18;
      c.mesh.userData.orb.rotation.y += dt * 3;

      if (!isNight) return;
      c.cooldown -= dt;
      if (c.cooldown <= 0) {
        const dmgBase = (24 + this.player.level * 5.5) * (1 + this.meta.gear.weapon * 0.14);
        if (c.def.id === 'eric') {
          // Aegis Sanctuary Heal
          c.cooldown = 3.9;
          const heal = Math.round(this.player.maxHp * 0.15);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
          this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);
          const hq = this.buildings.get('hq');
          if (hq) {
            hq.hp = Math.min(hq.maxHp, hq.hp + Math.round(hq.maxHp * 0.08));
            if (hq.hp >= hq.maxHp - 1) hq.mesh.userData.hpBar.sprite.visible = false;
            else hq.mesh.userData.hpBar.update(hq.hp, hq.maxHp, false);
          }
          this._spawnRingEffect(c.pos.x, c.pos.z, 0.5, 4.8, 0x22c55e, 0.5);
          this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), `+${heal} HP`, '#4ade80');
        } else {
          const target = this._findNearestEnemy(c.pos, 17);
          if (!target) {
            c.cooldown = 0.35;
            return;
          }
          c.mesh.rotation.y = Math.atan2(target.pos.x - c.pos.x, target.pos.z - c.pos.z);

          if (c.def.id === 'cole') {
            c.cooldown = 2.0;
            const ang = Math.atan2(target.pos.x - c.pos.x, target.pos.z - c.pos.z);
            this._spawnProjectile({
              x: c.pos.x,
              y: 1.0,
              z: c.pos.z,
              vx: Math.sin(ang) * 21,
              vz: Math.cos(ang) * 21,
              damage: dmgBase * 1.5,
              aoeRadius: 3.1,
              color: 0xf97316,
              radius: 0.34,
              source: 'companion',
              life: 1.2,
            });
          } else if (c.def.id === 'mir') {
            c.cooldown = 2.6;
            sound.playFrost();
            this._spawnRingEffect(target.pos.x, target.pos.z, 0.4, 4.2, 0x38bdf8, 0.45);
            for (const e of this.enemies) {
              if (e.pos.distanceTo(target.pos) < 4.2) {
                this._damageEnemy(e, dmgBase * 1.25, 'companion', '#38bdf8');
                e.slowTimer = Math.max(e.slowTimer, 2.4);
                e.slowFactor = Math.min(e.slowFactor, 0.48);
              }
            }
          } else if (c.def.id === 'bell') {
            c.cooldown = 1.9;
            sound.playEmp();
            this._chainLightning(c.pos, target, 3, dmgBase * 1.25, 'companion');
          }
        }
      }
    });
  }

  _updateBuildings(dt, isNight) {
    this.buildings.forEach((b) => {
      if (b.mesh.userData.spinPart) b.mesh.userData.spinPart.rotation.y += dt * 2.1;
      if (b.mesh.userData.flag) b.mesh.userData.flag.rotation.y = Math.sin(this.elapsed * 5 + b.x) * 0.25;
      if (b.mesh.userData.flamePart) {
        const s = 0.92 + Math.sin(this.elapsed * 12) * 0.12;
        b.mesh.userData.flamePart.scale.set(s, 1 + Math.cos(this.elapsed * 15) * 0.15, s);
      }

      if (!isNight) return;

      const ld = BUILDINGS[b.type].levels[b.level - 1];
      b.cooldown -= dt;

      if (b.type === 'turret') {
        const target = this._findNearestEnemy(new THREE.Vector3(b.x, 0, b.z), ld.range);
        if (target && b.mesh.userData.turretHead) {
          const ang = Math.atan2(target.pos.x - b.x, target.pos.z - b.z);
          b.mesh.userData.turretHead.rotation.y = ang;
          if (b.cooldown <= 0) {
            b.cooldown = 1 / ld.fireRate;
            this._spawnProjectile({
              x: b.x + Math.sin(ang) * 1.3,
              y: 1.55,
              z: b.z + Math.cos(ang) * 1.3,
              vx: Math.sin(ang) * 30,
              vz: Math.cos(ang) * 30,
              damage: ld.damage,
              color: 0xfde047,
              radius: 0.2,
              source: 'buildings',
              life: 0.85,
            });
            sound.playShot(true);
          }
        }
      } else if (b.type === 'flameTower') {
        const target = this._findNearestEnemy(new THREE.Vector3(b.x, 0, b.z), ld.range);
        if (target && b.mesh.userData.turretHead) {
          const ang = Math.atan2(target.pos.x - b.x, target.pos.z - b.z);
          b.mesh.userData.turretHead.rotation.y = ang;
          if (b.cooldown <= 0) {
            b.cooldown = ld.interval;
            sound.playExplosion();
            this._spawnFlamePillar(target.pos.x, target.pos.z, ld.aoe * 0.85);
            for (const e of this.enemies) {
              if (e.pos.distanceTo(target.pos) <= ld.aoe + e.radius) {
                this._damageEnemy(e, ld.damage, 'buildings', '#fb923c');
              }
            }
          }
        }
      } else if (b.type === 'mortar') {
        if (b.cooldown <= 0 && this.enemies.length > 0) {
          const target = this._findHighestHpEnemy(new THREE.Vector3(b.x, 0, b.z), ld.range) || this.enemies[0];
          if (target) {
            b.cooldown = ld.interval;
            this._launchMortarShell(b, target.pos.clone(), ld);
          }
        }
      } else if (b.type === 'workshop') {
        if (b.cooldown <= 0) {
          b.cooldown = ld.dropInterval;
          const ang = Math.random() * Math.PI * 2;
          this._spawnPickup('buff', b.x + Math.cos(ang) * 2.6, b.z + Math.sin(ang) * 2.6, ld.buffPower);
          this._spawnRingEffect(b.x, b.z, 0.5, 3.0, 0x38bdf8, 0.45);
        }
      } else if (b.type === 'barracks') {
        const alive = this.kittens.filter((k) => k.slotId === b.slotId).length;
        if (alive < ld.unitCount) {
          b.respawnTimer += dt;
          if (b.respawnTimer >= ld.respawnTime) {
            b.respawnTimer = 0;
            this._spawnBarracksUnits(b);
          }
        }
      }
    });
  }

  _launchMortarShell(building, targetPos, ld) {
    this._spawnRingEffect(targetPos.x, targetPos.z, ld.radius * 0.9, ld.radius, 0xf97316, 0.72);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    shell.position.set(building.x, 2.5, building.z);
    this.dynamicGroup.add(shell);

    this.effects.push({
      mesh: shell,
      age: 0,
      duration: 0.72,
      update: (t) => {
        shell.position.x = THREE.MathUtils.lerp(building.x, targetPos.x, t);
        shell.position.z = THREE.MathUtils.lerp(building.z, targetPos.z, t);
        shell.position.y = 2.5 + Math.sin(t * Math.PI) * 9.5;
      },
      onDone: () => {
        sound.playExplosion();
        this.world.addShake(0.35);
        this._spawnRingEffect(targetPos.x, targetPos.z, 0.5, ld.radius, 0xff5722, 0.4);
        this._spawnBurstParticles(targetPos.x, 0.8, targetPos.z, 0xff7b00, 12);
        for (const e of this.enemies) {
          if (e.pos.distanceTo(targetPos) <= ld.radius + e.radius) {
            this._damageEnemy(e, ld.damage, 'buildings', '#fb923c');
          }
        }
      },
    });
  }

  _updateKittens(dt, isNight) {
    for (let i = this.kittens.length - 1; i >= 0; i--) {
      const k = this.kittens[i];
      k.attackCd = Math.max(0, k.attackCd - dt);

      const target = isNight ? this._findNearestEnemy(new THREE.Vector3(k.homeX, 0, k.homeZ), 12.5) : null;
      if (target) {
        const dx = target.pos.x - k.pos.x;
        const dz = target.pos.z - k.pos.z;
        const dist = Math.hypot(dx, dz);
        k.mesh.rotation.y = Math.atan2(dx, dz);
        if (dist > target.radius + 0.8) {
          k.pos.x += (dx / dist) * k.speed * dt;
          k.pos.z += (dz / dist) * k.speed * dt;
        } else if (k.attackCd <= 0) {
          k.attackCd = 0.68;
          this._damageEnemy(target, k.damage, 'buildings', '#fde047');
        }
      } else {
        const ang = this.elapsed * 0.9 + i * 2.1;
        const tx = k.homeX + Math.cos(ang) * 2.1;
        const tz = k.homeZ + Math.sin(ang) * 2.1;
        const dx = tx - k.pos.x;
        const dz = tz - k.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.2) {
          k.pos.x += (dx / dist) * k.speed * 0.6 * dt;
          k.pos.z += (dz / dist) * k.speed * 0.6 * dt;
          k.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }

      if (k.hp <= 0) {
        this._spawnBurstParticles(k.pos.x, 0.8, k.pos.z, 0xfbbf24, 5);
        this.dynamicGroup.remove(k.mesh);
        this.kittens.splice(i, 1);
      }
    }
  }

  // ---- MULTI-LANE HORDE SPAWNING ----

  _updateWaveSpawner(dt) {
    this.waveElapsed += dt;
    this.waveSpawnTimer -= dt;

    if (this.laneSpawnQueues.length > 0 && this.waveSpawnTimer <= 0) {
      const batch = Math.min(this.laneSpawnQueues.length, this.night >= 3 ? 3 : 2);
      for (let i = 0; i < batch; i++) {
        const laneId = this.laneSpawnQueues.pop();
        const type = this.wave.pool[Math.floor(Math.random() * this.wave.pool.length)];
        this._spawnEnemyOnLane(type, laneId);
      }
      this.waveSpawnTimer = this.wave.spawnInterval;
    }

    if (this.wave.boss && !this.bossSpawned && this.laneSpawnQueues.length <= Math.floor(this.wave.totalEnemies * 0.55)) {
      this.bossSpawned = true;
      const boss = this._spawnEnemyOnLane(this.wave.boss, this.wave.bossLane);
      this.activeBoss = boss;
      sound.playBossWarn();
      this.world.addShake(0.5);
      this.cb.onCoachHint?.(`☠ ${boss.template.name} HAS ARRIVED!`);
    }
  }

  _spawnEnemyOnLane(typeId, laneId) {
    const tpl = ENEMIES[typeId];
    const lane = ATTACK_LANES[laneId] || ATTACK_LANES.north;
    const jitterX = (Math.random() - 0.5) * 4.0;
    const jitterZ = (Math.random() - 0.5) * 4.0;

    const mesh = createZombieMesh(tpl);
    mesh.position.set(lane.spawnX + jitterX, 0, lane.spawnZ + jitterZ);
    this.dynamicGroup.add(mesh);

    const hp = Math.round(tpl.hp * (tpl.isBoss ? 1 + (this.night - 3) * 0.16 : this.wave.hpScale));
    const dmg = Math.round(tpl.damage * this.wave.dmgScale);

    const enemy = {
      id: typeId,
      template: tpl,
      isBoss: Boolean(tpl.isBoss),
      mesh,
      pos: mesh.position,
      hp,
      maxHp: hp,
      speed: tpl.speed,
      damage: dmg,
      radius: tpl.radius,
      attackCd: 0,
      slowTimer: 0,
      slowFactor: 1,
      freezeTimer: 0,
      bossAbilityCd: 3.2,
      wobble: Math.random() * 6,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  _updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      e.attackCd = Math.max(0, e.attackCd - dt);
      e.wobble += dt * 10;

      let speedMult = 1;
      if (e.freezeTimer > 0) {
        e.freezeTimer -= dt;
        speedMult = e.isBoss ? 0.5 : 0;
      } else if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        speedMult = e.slowFactor;
      } else {
        e.slowFactor = 1;
      }

      // Cute zombie shuffle wobble!
      e.mesh.position.y = speedMult > 0 ? Math.abs(Math.sin(e.wobble)) * 0.12 : 0;
      if (e.mesh.userData.bossRing) e.mesh.userData.bossRing.rotation.z += dt * 1.6;

      if (e.isBoss && e.freezeTimer <= 0) {
        e.bossAbilityCd -= dt;
        if (e.bossAbilityCd <= 0) this._triggerBossSpecial(e);
      }

      const targetObj = this._pickEnemyTarget(e);
      if (targetObj) {
        const dx = targetObj.x - e.pos.x;
        const dz = targetObj.z - e.pos.z;
        const dist = Math.hypot(dx, dz);
        e.mesh.rotation.y = Math.atan2(dx, dz);

        const stopDist = e.radius + targetObj.radius + 0.12;
        if (dist > stopDist) {
          e.pos.x += (dx / dist) * e.speed * speedMult * dt;
          e.pos.z += (dz / dist) * e.speed * speedMult * dt;
        } else if (e.attackCd <= 0 && e.freezeTimer <= 0) {
          e.attackCd = e.isBoss ? 1.0 : 0.9;
          this._enemyDealMelee(e, targetObj);
        }
      }

      // Crowd separation for dense zombie hordes
      for (let j = i - 1; j >= Math.max(0, i - 10); j--) {
        const other = this.enemies[j];
        const sx = e.pos.x - other.pos.x;
        const sz = e.pos.z - other.pos.z;
        const minSep = e.radius + other.radius;
        const d2 = sx * sx + sz * sz;
        if (d2 > 0.001 && d2 < minSep * minSep) {
          const d = Math.sqrt(d2);
          const push = (minSep - d) * 0.35;
          e.pos.x += (sx / d) * push;
          e.pos.z += (sz / d) * push;
          other.pos.x -= (sx / d) * push;
          other.pos.z -= (sz / d) * push;
        }
      }
    }
  }

  _pickEnemyTarget(e) {
    let bestK = null;
    let bestKD = 5.5;
    for (const k of this.kittens) {
      const d = Math.hypot(k.pos.x - e.pos.x, k.pos.z - e.pos.z);
      if (d < bestKD) { bestKD = d; bestK = k; }
    }
    if (bestK) return { kind: 'kitten', ref: bestK, x: bestK.pos.x, z: bestK.pos.z, radius: 0.65 };

    const pDist = Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z);
    if (pDist < 6.4) {
      return { kind: 'player', ref: this.player, x: this.player.pos.x, z: this.player.pos.z, radius: 0.78 };
    }

    let bestB = null;
    let bestScore = Infinity;
    this.buildings.forEach((b) => {
      const d = Math.hypot(b.x - e.pos.x, b.z - e.pos.z);
      const bias = b.type === 'wall' ? -4.2 : b.type === 'hq' ? 2.5 : 0;
      if (d + bias < bestScore) { bestScore = d + bias; bestB = b; }
    });
    if (bestB) return { kind: 'building', ref: bestB, x: bestB.x, z: bestB.z, radius: bestB.radius };
    return { kind: 'player', ref: this.player, x: this.player.pos.x, z: this.player.pos.z, radius: 0.78 };
  }

  _enemyDealMelee(enemy, target) {
    if (target.kind === 'player') {
      this._damagePlayer(enemy.damage);
    } else if (target.kind === 'kitten') {
      target.ref.hp -= enemy.damage;
    } else if (target.kind === 'building') {
      const b = target.ref;
      b.hp -= enemy.damage;
      b.mesh.userData.hpBar.sprite.visible = true;
      b.mesh.userData.hpBar.update(b.hp, b.maxHp, false);

      if (b.type === 'wall') {
        const thorns = BUILDINGS.wall.levels[b.level - 1].thorns;
        this._damageEnemy(enemy, thorns, 'buildings', '#facc15');
      }

      if (b.hp <= 0) {
        sound.playExplosion();
        this.world.addShake(0.42);
        this._spawnBurstParticles(b.x, 1.0, b.z, 0xef4444, 14);
        const wasHq = b.type === 'hq';
        this._removeBuilding(b.slotId);
        if (wasHq) this._finishRun(false);
        else this.cb.onCoachHint?.(`${BUILDINGS[b.type].name} fell! Rebuild it at dawn.`);
      }
    }
  }

  _damagePlayer(amount) {
    if (this.player.invulnTimer > 0 || this.player.titanActiveTimer > 0) return;
    this.player.hp -= amount;
    this.player.invulnTimer = 0.4;
    this.player.mesh.userData.hpBar.update(Math.max(0, this.player.hp), this.player.maxHp, true);
    sound.playDamage();
    this.world.addShake(0.25);
    this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), `-${Math.round(amount)}`, '#ff5c6c');
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this._finishRun(false);
    }
  }

  // ---- BOSS SPECIALS ----

  _triggerBossSpecial(boss) {
    const pattern = boss.template.bossPattern;
    const useLaser = pattern === 'laser' || (pattern === 'hybrid' && Math.random() < 0.6);

    if (useLaser) {
      boss.bossAbilityCd = 6.0;
      const startAng = Math.atan2(this.player.pos.x - boss.pos.x, this.player.pos.z - boss.pos.z) - 0.55;
      const len = 26;
      const geo = new THREE.BoxGeometry(0.36, 0.25, len);
      geo.translate(0, 0, len / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff99aa, transparent: true, opacity: 0.45 }));
      mesh.position.set(boss.pos.x, 1.15, boss.pos.z);
      mesh.rotation.y = startAng;
      this.dynamicGroup.add(mesh);

      this.bossLasers.push({
        boss,
        mesh,
        angle: startAng,
        sweepSpeed: 0.72,
        length: len,
        telegraphTimer: 1.15,
        activeTimer: 1.75,
        damageTick: 0,
      });
      this.cb.onBossTelegraph?.(true);
      sound.playBossWarn();
    } else {
      boss.bossAbilityCd = 5.2;
      const slamPos = boss.pos.clone();
      const r = 7.2;
      this._spawnRingEffect(slamPos.x, slamPos.z, r * 0.9, r, 0xf97316, 0.9);
      this.effects.push({
        mesh: null,
        age: 0,
        duration: 0.9,
        update: () => {},
        onDone: () => {
          sound.playExplosion();
          this.world.addShake(0.5);
          this._spawnRingEffect(slamPos.x, slamPos.z, 0.5, r, 0xef4444, 0.4);
          if (this.player.pos.distanceTo(slamPos) < r) {
            this._damagePlayer(boss.damage * 1.15);
          }
          if (pattern === 'hybrid') {
            this._spawnEnemyOnLane('runnerZombie', this.wave.bossLane);
            this._spawnEnemyOnLane('runnerZombie', this.wave.bossLane);
          }
        },
      });
    }
  }

  _updateBossLasers(dt) {
    for (let i = this.bossLasers.length - 1; i >= 0; i--) {
      const l = this.bossLasers[i];
      if (l.boss.hp <= 0) {
        this.dynamicGroup.remove(l.mesh);
        this.bossLasers.splice(i, 1);
        continue;
      }
      l.mesh.position.set(l.boss.pos.x, 1.15, l.boss.pos.z);

      if (l.telegraphTimer > 0) {
        l.telegraphTimer -= dt;
        l.mesh.material.opacity = 0.25 + Math.abs(Math.sin(this.elapsed * 18)) * 0.4;
        if (l.telegraphTimer <= 0) {
          l.mesh.material.color.setHex(0xff1e42);
          l.mesh.material.opacity = 0.95;
          l.mesh.scale.set(2.4, 2.2, 1);
          sound.playLaser();
        }
      } else {
        l.activeTimer -= dt;
        l.angle += l.sweepSpeed * dt;
        l.mesh.rotation.y = l.angle;

        l.damageTick -= dt;
        if (l.damageTick <= 0) {
          const dirX = Math.sin(l.angle);
          const dirZ = Math.cos(l.angle);
          const px = this.player.pos.x - l.boss.pos.x;
          const pz = this.player.pos.z - l.boss.pos.z;
          const proj = px * dirX + pz * dirZ;
          if (proj > 0 && proj < l.length) {
            const perp = Math.abs(px * dirZ - pz * dirX);
            if (perp < 1.05) {
              l.damageTick = 0.3;
              this._damagePlayer(l.boss.damage * 0.85);
            }
          }
        }
        if (l.activeTimer <= 0) {
          this.dynamicGroup.remove(l.mesh);
          this.bossLasers.splice(i, 1);
        }
      }
    }
    if (this.bossLasers.length === 0) this.cb.onBossTelegraph?.(false);
  }

  _clearBossLasers() {
    this.bossLasers.forEach((l) => this.dynamicGroup.remove(l.mesh));
    this.bossLasers = [];
    this.cb.onBossTelegraph?.(false);
  }

  // ---- ROGUELIKE SKILLS ----

  _getElementSynergyMult(element) {
    const weaponMult = 1 + this.meta.gear.weapon * 0.14;
    const matchCount = this.companions.filter((c) => c.def.element === element).length;
    return weaponMult * (1 + matchCount * 0.25);
  }

  _updateSkills(dt) {
    // 1. Focusing Laser
    const laserLvl = this.skills.focusingLaser ?? 0;
    if (laserLvl > 0 && this.enemies.length > 0) {
      const st = SKILLS.focusingLaser.levelStats[laserLvl - 1];
      this.skillTimers.focusingLaser -= dt;
      if (this.skillTimers.focusingLaser <= 0) {
        const target = this._findHighestHpEnemy(this.player.pos, 24);
        if (target) {
          this.skillTimers.focusingLaser = st.cooldown;
          sound.playLaser();
          this._fireFocusedLaser(this.player.pos, target.pos, st, st.damage * this._getElementSynergyMult('lightning'));
        }
      }
    }

    // 2. Wrath of Flames
    const flameLvl = this.skills.wrathOfFlames ?? 0;
    if (flameLvl > 0 && this.enemies.length > 0) {
      const st = SKILLS.wrathOfFlames.levelStats[flameLvl - 1];
      this.skillTimers.wrathOfFlames -= dt;
      if (this.skillTimers.wrathOfFlames <= 0) {
        this.skillTimers.wrathOfFlames = st.cooldown;
        const dmg = st.damage * this._getElementSynergyMult('burning');
        const targets = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, st.count);
        sound.playExplosion();
        targets.forEach((t) => {
          const pos = t.pos.clone();
          this._spawnFlamePillar(pos.x, pos.z, st.radius);
          for (const e of this.enemies) {
            if (e.pos.distanceTo(pos) <= st.radius + e.radius) {
              this._damageEnemy(e, dmg, 'skills', '#fb923c');
            }
          }
        });
      }
    }

    // 3. Lightning Chain
    const chainLvl = this.skills.lightningChain ?? 0;
    if (chainLvl > 0 && this.enemies.length > 0) {
      const st = SKILLS.lightningChain.levelStats[chainLvl - 1];
      this.skillTimers.lightningChain -= dt;
      if (this.skillTimers.lightningChain <= 0) {
        this.skillTimers.lightningChain = st.cooldown;
        const dmg = st.damage * this._getElementSynergyMult('lightning');
        const picks = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, st.count);
        sound.playEmp();
        picks.forEach((t) => this._chainLightning(this.player.pos, t, st.bounces, dmg, 'skills'));
      }
    }

    // 4. Freezing Icicle
    const iceLvl = this.skills.freezingIcicle ?? 0;
    if (iceLvl > 0 && this.enemies.length > 0) {
      const st = SKILLS.freezingIcicle.levelStats[iceLvl - 1];
      this.skillTimers.freezingIcicle -= dt;
      if (this.skillTimers.freezingIcicle <= 0) {
        const target = this._findNearestEnemy(this.player.pos, 20);
        if (target) {
          this.skillTimers.freezingIcicle = st.cooldown;
          sound.playFrost();
          const dmg = st.damage * this._getElementSynergyMult('frost');
          const baseAng = Math.atan2(target.pos.x - this.player.pos.x, target.pos.z - this.player.pos.z);
          for (let i = 0; i < st.count; i++) {
            const ang = baseAng + (i - (st.count - 1) / 2) * 0.22;
            this._spawnProjectile({
              x: this.player.pos.x,
              y: 1.0,
              z: this.player.pos.z,
              vx: Math.sin(ang) * 23,
              vz: Math.cos(ang) * 23,
              damage: dmg,
              pierce: 3,
              freeze: st.freeze,
              color: 0x38bdf8,
              radius: 0.3,
              source: 'skills',
              life: 1.15,
            });
          }
        }
      }
    }

    // 5. Meteor Strike
    const metLvl = this.skills.meteorStrike ?? 0;
    if (metLvl > 0 && this.enemies.length > 0) {
      const st = SKILLS.meteorStrike.levelStats[metLvl - 1];
      this.skillTimers.meteorStrike -= dt;
      if (this.skillTimers.meteorStrike <= 0) {
        this.skillTimers.meteorStrike = st.cooldown;
        const dmg = st.damage * this._getElementSynergyMult('burning');
        const picks = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, st.count);
        picks.forEach((t) => this._dropMeteor(t.pos.clone(), st.radius, dmg));
      }
    }

    // 6. Alloy Armor Orbiting Guard Blades
    const armorLvl = this.skills.alloyArmor ?? 0;
    if (armorLvl > 0 && this.bladeMeshes.length > 0) {
      const st = SKILLS.alloyArmor.levelStats[armorLvl - 1];
      this.bladeAngle += 4.2 * dt;
      const dmg = st.bladeDmg * this._getElementSynergyMult('physical');
      this.bladeMeshes.forEach((disc, idx) => {
        const ang = this.bladeAngle + (idx / this.bladeMeshes.length) * Math.PI * 2;
        const bx = this.player.pos.x + Math.cos(ang) * 3.1;
        const bz = this.player.pos.z + Math.sin(ang) * 3.1;
        disc.position.set(bx, 1.0, bz);
        disc.rotation.y += dt * 14;
        for (const e of this.enemies) {
          if (e._bladeHitCd > 0) continue;
          if (Math.hypot(e.pos.x - bx, e.pos.z - bz) < e.radius + 0.65) {
            e._bladeHitCd = 0.3;
            this._damageEnemy(e, dmg, 'skills', '#e2e8f0');
          }
        }
      });
      for (const e of this.enemies) {
        if (e._bladeHitCd > 0) e._bladeHitCd -= dt;
      }
    }

    // 7. Angry Kittens Lightning Drones
    const kLvl = this.skills.angryKitten ?? 0;
    if (kLvl > 0 && this.angryKittens.length > 0) {
      const st = SKILLS.angryKitten.levelStats[kLvl - 1];
      const dmg = st.damage * this._getElementSynergyMult('lightning');
      this.angryKittens.forEach((k) => {
        const ang = this.elapsed * 2.2 + k.angleOffset;
        k.mesh.position.set(
          this.player.pos.x + Math.cos(ang) * 2.8,
          1.9 + Math.sin(this.elapsed * 5 + k.angleOffset) * 0.25,
          this.player.pos.z + Math.sin(ang) * 2.8
        );
        k.cooldown -= dt;
        if (k.cooldown <= 0 && this.enemies.length > 0) {
          const t = this._findNearestEnemy(k.mesh.position, 13.5);
          if (t) {
            k.cooldown = st.cooldown;
            sound.playEmp();
            this._chainLightning(k.mesh.position, t, st.chains, dmg, 'skills');
          }
        }
      });
    }
  }

  _fireFocusedLaser(origin, targetPos, st, damage) {
    const dir = new THREE.Vector3(targetPos.x - origin.x, 0, targetPos.z - origin.z).normalize();
    const len = 26;
    const geo = new THREE.BoxGeometry(st.width, st.width, len);
    geo.translate(0, 0, len / 2);
    const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }));
    beam.position.set(origin.x, 1.1, origin.z);
    beam.rotation.y = Math.atan2(dir.x, dir.z);
    this.dynamicGroup.add(beam);

    for (const e of this.enemies) {
      const px = e.pos.x - origin.x;
      const pz = e.pos.z - origin.z;
      const proj = px * dir.x + pz * dir.z;
      if (proj > 0 && proj < len) {
        const perp = Math.abs(px * dir.z - pz * dir.x);
        if (perp < e.radius + st.width) {
          this._damageEnemy(e, damage, 'skills', '#fde047');
          if (st.explode) {
            this._spawnRingEffect(e.pos.x, e.pos.z, 0.3, 3.0, 0xfacc15, 0.35);
            for (const o of this.enemies) {
              if (o !== e && o.pos.distanceTo(e.pos) < 3.0) {
                this._damageEnemy(o, damage * 0.45, 'skills', '#fde047');
              }
            }
          }
        }
      }
    }

    this.effects.push({
      mesh: beam,
      age: 0,
      duration: 0.3,
      update: (t) => {
        beam.material.opacity = 1 - t;
        beam.scale.x = 1 - t * 0.65;
      },
    });
  }

  _chainLightning(startPos, firstTarget, chains, damage, source) {
    const hitSet = new Set();
    let curPos = startPos.clone();
    let curTarget = firstTarget;
    for (let step = 0; step < chains && curTarget; step++) {
      hitSet.add(curTarget);
      this._damageEnemy(curTarget, damage, source, '#38bdf8');
      this._spawnLightningBolt(curPos, curTarget.pos);
      curPos = curTarget.pos.clone();
      let nextBest = null;
      let nextDist = 8.5;
      for (const e of this.enemies) {
        if (hitSet.has(e) || e.hp <= 0) continue;
        const d = e.pos.distanceTo(curPos);
        if (d < nextDist) { nextDist = d; nextBest = e; }
      }
      curTarget = nextBest;
    }
  }

  _dropMeteor(targetPos, radius, damage) {
    this._spawnRingEffect(targetPos.x, targetPos.z, radius * 0.9, radius, 0xf97316, 0.6);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.7, 0),
      new THREE.MeshBasicMaterial({ color: 0xff6b2b })
    );
    rock.position.set(targetPos.x + 4, 15, targetPos.z - 4);
    this.dynamicGroup.add(rock);

    this.effects.push({
      mesh: rock,
      age: 0,
      duration: 0.58,
      update: (t) => {
        rock.position.x = THREE.MathUtils.lerp(targetPos.x + 4, targetPos.x, t);
        rock.position.y = THREE.MathUtils.lerp(15, 0.6, t * t);
        rock.position.z = THREE.MathUtils.lerp(targetPos.z - 4, targetPos.z, t);
      },
      onDone: () => {
        sound.playExplosion();
        this.world.addShake(0.3);
        this._spawnRingEffect(targetPos.x, targetPos.z, 0.5, radius, 0xff5722, 0.38);
        this._spawnBurstParticles(targetPos.x, 0.8, targetPos.z, 0xff7b00, 10);
        for (const e of this.enemies) {
          if (e.pos.distanceTo(targetPos) <= radius + e.radius) {
            this._damageEnemy(e, damage, 'skills', '#fb923c');
          }
        }
      },
    });
  }

  // ---- PROJECTILES, DAMAGE & PICKUPS ----

  _spawnProjectile(cfg) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.radius, 6, 6),
      new THREE.MeshBasicMaterial({ color: cfg.color })
    );
    mesh.position.set(cfg.x, cfg.y, cfg.z);
    this.dynamicGroup.add(mesh);
    this.projectiles.push({ ...cfg, mesh, pos: mesh.position, pierceLeft: cfg.pierce ?? 0, hitIds: new Set() });
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.x += p.vx * dt;
      p.pos.z += p.vz * dt;
      let remove = p.life <= 0;
      if (!remove) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.hitIds.has(e)) continue;
          if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < e.radius + p.radius + 0.22) {
            p.hitIds.add(e);
            if (p.aoeRadius) {
              sound.playExplosion();
              this._spawnRingEffect(p.pos.x, p.pos.z, 0.3, p.aoeRadius, p.color, 0.35);
              for (const o of this.enemies) {
                if (o.pos.distanceTo(p.pos) <= p.aoeRadius + o.radius) {
                  this._damageEnemy(o, p.damage, p.source, '#fb923c');
                }
              }
              remove = true;
              break;
            } else {
              this._damageEnemy(e, p.damage, p.source, p.freeze ? '#38bdf8' : '#fef08a');
              if (p.freeze) {
                e.freezeTimer = Math.max(e.freezeTimer, p.freeze);
                e.slowTimer = Math.max(e.slowTimer, 2.2);
                e.slowFactor = Math.min(e.slowFactor, 0.5);
              }
              if (p.pierceLeft > 0) p.pierceLeft -= 1;
              else { remove = true; break; }
            }
          }
        }
      }
      if (remove) {
        this.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _damageEnemy(enemy, rawDamage, sourceKey, floatColor = '#ffffff') {
    if (enemy.hp <= 0) return;
    const dmg = Math.max(1, Math.round(rawDamage));
    enemy.hp -= dmg;
    if (this.damageStats[sourceKey] !== undefined) this.damageStats[sourceKey] += dmg;

    enemy.mesh.userData.hpBar.sprite.visible = true;
    enemy.mesh.userData.hpBar.update(enemy.hp, enemy.maxHp, false);

    if (enemy.isBoss || Math.random() < 0.5) {
      this._spawnFloatingText(
        enemy.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, enemy.isBoss ? 3.8 : 1.9, 0)),
        `${dmg}`,
        floatColor
      );
    }

    if (enemy.hp <= 0) this._onEnemyKilled(enemy);
  }

  _onEnemyKilled(enemy) {
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);
    this.dynamicGroup.remove(enemy.mesh);

    this.kills += 1;
    if (enemy.isBoss) {
      this.bossKills += 1;
      if (this.activeBoss === enemy) this.activeBoss = null;
      sound.playExplosion();
      this.world.addShake(0.65);
      this._spawnRingEffect(enemy.pos.x, enemy.pos.z, 1.0, 9.0, 0xfde047, 0.65);
      this._spawnFloatingText(enemy.pos.clone().add(new THREE.Vector3(0, 3.4, 0)), 'BOSS SLAIN!', '#fde047');
      // Boss drops a fountain of 5 gold coins!
      for (let c = 0; c < 5; c++) {
        const a = (c / 5) * Math.PI * 2;
        this._spawnPickup('gold', enemy.pos.x + Math.cos(a) * 1.4, enemy.pos.z + Math.sin(a) * 1.4, 1, false);
      }
    }

    const titanGain = (enemy.isBoss ? 45 : 3.4) * (1 + this.meta.gear.boots * 0.1);
    this.player.titanCharge = Math.min(100, this.player.titanCharge + titanGain);
    this._spawnBurstParticles(enemy.pos.x, 0.9, enemy.pos.z, enemy.template.skinColor, enemy.isBoss ? 20 : 5);

    this._spawnPickup('xp', enemy.pos.x, enemy.pos.z, enemy.template.xp, false);
    if (!enemy.isBoss && Math.random() < 0.14) {
      this._spawnPickup('gold', enemy.pos.x + 0.4, enemy.pos.z - 0.3, 1, false);
    }
  }

  _spawnPickup(kind, x, z, value, autoMagnet = false) {
    let mesh;
    if (kind === 'xp') {
      mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf })
      );
    } else if (kind === 'gold') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      mesh.rotation.x = Math.PI / 2;
    } else {
      // Legend Workshop glowing Buff Orb!
      mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
    }
    mesh.position.set(x, 0.5, z);
    this.dynamicGroup.add(mesh);
    this.pickups.push({ kind, mesh, pos: mesh.position, value, autoMagnet });
  }

  _updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 4.2;
      const dx = this.player.pos.x - p.pos.x;
      const dz = this.player.pos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      const range = p.autoMagnet ? 40 : 6.5;
      if (dist < range) {
        const pull = (p.autoMagnet ? 14 : 16) * dt;
        p.pos.x += (dx / Math.max(0.01, dist)) * pull;
        p.pos.z += (dz / Math.max(0.01, dist)) * pull;
      }

      if (dist < 1.2) {
        if (p.kind === 'xp') {
          sound.playXp();
          this._gainXp(p.value, false);
        } else if (p.kind === 'gold') {
          sound.playCoin();
          this.gold += p.value;
        } else if (p.kind === 'buff') {
          sound.playLevelUp();
          this.frenzyTimer = 6.5;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
          this.player.mesh.userData.hpBar.update(this.player.hp, this.player.maxHp, true);
          this._spawnRingEffect(this.player.pos.x, this.player.pos.z, 0.5, 5.5, 0x38bdf8, 0.45);
          this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), '⚒️ WORKSHOP FRENZY!', '#38bdf8');
        }
        this.dynamicGroup.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  // ---- VFX HELPERS ----

  _spawnRingEffect(x, z, startR, endR, color, duration) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    mesh.scale.setScalar(startR);
    this.dynamicGroup.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      duration,
      update: (t) => {
        mesh.scale.setScalar(THREE.MathUtils.lerp(startR, endR, t));
        mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  _spawnFlamePillar(x, z, radius) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.85, 5.0, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff6b2b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    mesh.position.set(x, 2.5, z);
    this.dynamicGroup.add(mesh);
    this._spawnRingEffect(x, z, 0.4, radius, 0xf97316, 0.38);

    this.effects.push({
      mesh,
      age: 0,
      duration: 0.42,
      update: (t) => {
        mesh.rotation.y += 0.22;
        mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  _spawnLightningBolt(fromPos, toPos) {
    const pts = [
      new THREE.Vector3(fromPos.x, 1.3, fromPos.z),
      new THREE.Vector3((fromPos.x + toPos.x) * 0.5 + (Math.random() - 0.5) * 0.9, 1.7, (fromPos.z + toPos.z) * 0.5 + (Math.random() - 0.5) * 0.9),
      new THREE.Vector3(toPos.x, 1.0, toPos.z),
    ];
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 1 })
    );
    this.dynamicGroup.add(line);
    this.effects.push({
      mesh: line,
      age: 0,
      duration: 0.22,
      update: (t) => { line.material.opacity = 1 - t; },
    });
  }

  _spawnBurstParticles(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
      );
      m.position.set(x, y, z);
      const vx = (Math.random() - 0.5) * 7.5;
      const vy = 2.4 + Math.random() * 4.5;
      const vz = (Math.random() - 0.5) * 7.5;
      this.dynamicGroup.add(m);
      this.effects.push({
        mesh: m,
        age: 0,
        duration: 0.4,
        update: (t, dt) => {
          m.position.x += vx * dt;
          m.position.y += (vy - 11 * t) * dt;
          m.position.z += vz * dt;
          m.scale.setScalar(1 - t);
          m.material.opacity = 1 - t;
        },
      });
    }
  }

  _updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.update?.(t, dt);
      if (fx.age >= fx.duration) {
        fx.onDone?.();
        if (fx.mesh) this.dynamicGroup.remove(fx.mesh);
        this.effects.splice(i, 1);
      }
    }
  }

  _spawnFloatingText(worldPos, text, color) {
    const sc = this.world.projectToScreen(worldPos);
    if (!sc.visible) return;
    this.cb.onFloatingText?.(sc.x, sc.y, text, color);
  }

  _findNearestEnemy(origin, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  _findHighestHpEnemy(origin, maxRange) {
    let best = null;
    let bestHp = -1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (d <= maxRange && e.hp > bestHp) { bestHp = e.hp; best = e; }
    }
    return best;
  }

  getHudSnapshot() {
    const hq = this.buildings.get('hq');
    const remaining = this.state === 'night'
      ? this.laneSpawnQueues.length + this.enemies.length + (this.wave?.boss && !this.bossSpawned ? 1 : 0)
      : 0;
    return {
      state: this.state,
      night: this.night,
      gold: this.gold,
      dailyIncome: this.getDailyGoldIncome(),
      kills: this.kills,
      waveElapsed: Math.floor(this.waveElapsed),
      waveRemaining: remaining,
      hqHp: hq ? Math.ceil(hq.hp) : 0,
      hqMaxHp: hq ? Math.ceil(hq.maxHp) : 600,
      heroHp: this.player ? Math.ceil(this.player.hp) : 220,
      heroMaxHp: this.player ? Math.ceil(this.player.maxHp) : 220,
      heroLevel: this.player?.level ?? 1,
      heroXpRatio: this.player ? this.player.xp / this.player.xpNeeded : 0,
      titanCharge: Math.floor(this.player?.titanCharge ?? 0),
      titanActive: (this.player?.titanActiveTimer ?? 0) > 0,
      dashReady: (this.player?.dashCooldown ?? 0) <= 0,
      activeBoss: this.activeBoss
        ? { name: this.activeBoss.template.name, hp: Math.max(0, Math.ceil(this.activeBoss.hp)), maxHp: Math.ceil(this.activeBoss.maxHp) }
        : null,
      skills: { ...this.skills },
      companions: this.companions.map((c) => c.def),
    };
  }
}
