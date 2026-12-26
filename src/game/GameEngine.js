import * as THREE from 'three';
import {
  BUILD_PADS,
  BUILDINGS,
  SKILLS,
  SKILL_IDS,
  COMPANIONS,
  ARMORY_ITEMS,
  ENEMIES,
  getWaveConfig,
} from './constants.js';
import {
  createCatHeroMesh,
  createCompanionMesh,
  createKittenUnitMesh,
  createVoltDroneMesh,
  createEnemyMesh,
  createBuildingMesh,
} from './models.js';
import { WorldScene } from './world.js';
import { sound } from './audio.js';

const SAVE_KEY = 'cat_survivors_meta_v1';
const ARENA_LIMIT = 27.5;

export function loadMetaProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        pawCoins: parsed.pawCoins ?? 60,
        selectedCompanion: parsed.selectedCompanion ?? 'ember',
        unlockedCompanions: parsed.unlockedCompanions ?? ['ember', 'frostpaw'],
        armory: {
          weapon: parsed.armory?.weapon ?? 0,
          armor: parsed.armory?.armor ?? 0,
          collar: parsed.armory?.collar ?? 0,
          boots: parsed.armory?.boots ?? 0,
        },
        bestNight: parsed.bestNight ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    pawCoins: 60,
    selectedCompanion: 'ember',
    unlockedCompanions: ['ember', 'frostpaw'],
    armory: { weapon: 0, armor: 0, collar: 0, boots: 0 },
    bestNight: 0,
  };
}

export function saveMetaProgress(meta) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export class GameEngine {
  constructor(canvasContainer, callbacks) {
    this.world = new WorldScene(canvasContainer);
    this.cb = callbacks; // UI sync hooks
    this.meta = loadMetaProgress();

    // State
    this.state = 'title'; // title | day | night | skillDraft | paused | summary
    this.prevStateBeforePause = 'day';
    this.elapsed = 0;
    this.night = 1;
    this.endlessMode = false;

    // Input
    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    // Entities container group (easy clean reset between runs)
    this.dynamicGroup = new THREE.Group();
    this.world.scene.add(this.dynamicGroup);

    // Core simulation collections
    this.buildings = new Map(); // padId -> building obj
    this.enemies = [];
    this.projectiles = [];
    this.kittens = []; // barracks units
    this.pickups = []; // xp gems & gold coins
    this.effects = []; // transient 3D VFX
    this.bladeMeshes = [];
    this.voltDrones = [];
    this.bossLasers = [];

    // Run stats & damage contribution tracking
    this.gold = 80;
    this.kills = 0;
    this.bossKills = 0;
    this.damageStats = { protagonist: 0, skills: 0, buildings: 0, companion: 0 };

    // Player & Companion
    this.player = null;
    this.companion = null;
    this.activePadId = null;

    // Wave tracking
    this.wave = null;
    this.waveSpawned = 0;
    this.waveSpawnTimer = 0;
    this.waveElapsed = 0;
    this.bossSpawned = false;
    this.activeBoss = null;

    // Skills state
    this.skills = {}; // skillId -> level (1..6)
    this.skillTimers = {};
    this.bladeAngle = 0;

    // Setup ambient title demo camera & HQ preview
    this._setupTitlePreview();
    this._bindCanvasClick();

    // Start loop
    this.lastTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _setupTitlePreview() {
    this._clearDynamic();
    const hqMesh = createBuildingMesh('hq', 1);
    this.dynamicGroup.add(hqMesh);
    const previewCat = createCatHeroMesh();
    previewCat.position.set(0, 0, 5.2);
    this.dynamicGroup.add(previewCat);
    this._previewCat = previewCat;
    this._previewHq = hqMesh;
  }

  _clearDynamic() {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.dynamicGroup.remove(child);
    }
    this.buildings.clear();
    this.enemies = [];
    this.projectiles = [];
    this.kittens = [];
    this.pickups = [];
    this.effects = [];
    this.bladeMeshes = [];
    this.voltDrones = [];
    this.bossLasers = [];
    this.activeBoss = null;
    this.activePadId = null;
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
        const padId = hits[0].object.userData.padId;
        this.selectPad(padId);
      }
    });
  }

  // ---- META / ARMORY ACTIONS ----

  selectCompanion(companionId) {
    if (!this.meta.unlockedCompanions.includes(companionId)) return false;
    this.meta.selectedCompanion = companionId;
    saveMetaProgress(this.meta);
    return true;
  }

  unlockCompanion(companionId) {
    const def = COMPANIONS.find((c) => c.id === companionId);
    if (!def) return false;
    if (this.meta.unlockedCompanions.includes(companionId)) return true;
    if (this.meta.pawCoins < def.unlockCost) return false;
    this.meta.pawCoins -= def.unlockCost;
    this.meta.unlockedCompanions.push(companionId);
    this.meta.selectedCompanion = companionId;
    saveMetaProgress(this.meta);
    sound.playBuild();
    return true;
  }

  upgradeArmory(itemId) {
    const def = ARMORY_ITEMS.find((a) => a.id === itemId);
    if (!def) return false;
    const lvl = this.meta.armory[itemId] ?? 0;
    if (lvl >= def.maxLevel) return false;
    const cost = def.baseCost + lvl * def.costStep;
    if (this.meta.pawCoins < cost) return false;
    this.meta.pawCoins -= cost;
    this.meta.armory[itemId] = lvl + 1;
    saveMetaProgress(this.meta);
    sound.playBuild();
    return true;
  }

  // ---- RUN LIFECYCLE ----

  startNewRun() {
    sound.init();
    this._clearDynamic();

    const armory = this.meta.armory;
    this.night = 1;
    this.endlessMode = false;
    this.gold = 85 + armory.collar * 18;
    this.kills = 0;
    this.bossKills = 0;
    this.damageStats = { protagonist: 0, skills: 0, buildings: 0, companion: 0 };
    this.skills = {};
    this.skillTimers = {
      flameStrike: 1.5,
      focusedLaser: 2.0,
      freezingIcicle: 1.8,
      meteorShower: 2.5,
      angryKittens: 1.2,
    };

    // Place Central Catnip Sanctuary HQ at (0,0)
    this._placeBuilding('hq', 'hq', 1, true);

    // Create Cat Hero
    const maxHp = 150 + armory.armor * 28;
    const catMesh = createCatHeroMesh();
    catMesh.position.set(0, 0, 5.4);
    this.dynamicGroup.add(catMesh);

    this.player = {
      mesh: catMesh,
      pos: catMesh.position,
      facing: 0,
      hp: maxHp,
      maxHp,
      baseMaxHp: maxHp,
      speed: 9.2 * (1 + armory.boots * 0.08),
      baseDamage: 18 * (1 + armory.weapon * 0.14),
      fireCooldown: 0,
      xp: 0,
      xpNeeded: 50,
      level: 1,
      titanCharge: 0, // 0..100
      titanActiveTimer: 0,
      dashCooldown: 0,
      dashActiveTimer: 0,
      dashDir: new THREE.Vector3(0, 0, 1),
      invulnTimer: 0,
      walkCycle: 0,
    };

    // Create Chosen Companion Cat Hero
    const compDef = COMPANIONS.find((c) => c.id === this.meta.selectedCompanion) || COMPANIONS[0];
    const compMesh = createCompanionMesh(compDef);
    compMesh.position.set(2.4, 0, 5.8);
    this.dynamicGroup.add(compMesh);

    this.companion = {
      def: compDef,
      mesh: compMesh,
      pos: compMesh.position,
      cooldown: 1.8,
      bobPhase: 0,
    };

    this.state = 'day';
    this.activePadId = null;
    this.cb.onRunStarted?.();
    this.cb.onPhaseChange?.('day', this.night, null);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onToast?.('DAY 1 — Build a Gold Mine & Turret, then press SPACE to start Night!');
  }

  returnToTitle() {
    this.state = 'title';
    this.activePadId = null;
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
    this._payoutDailyGold();
    this.cb.onPhaseChange?.('day', this.night, getWaveConfig(this.night));
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onToast?.(`ENDLESS MODE — Prepare for Night ${this.night}!`);
  }

  // ---- BUILDING SYSTEM ----

  getDailyGoldIncome() {
    let total = 0;
    this.buildings.forEach((b) => {
      const lvlData = BUILDINGS[b.type].levels[b.level - 1];
      if (lvlData.dailyGold) total += lvlData.dailyGold;
    });
    return total;
  }

  getPadPosition(padId) {
    if (padId === 'hq') return { x: 0, z: 0, label: 'Catnip Sanctuary HQ' };
    return BUILD_PADS.find((p) => p.id === padId) || null;
  }

  selectPad(padId) {
    if (this.state !== 'day') return;
    this.activePadId = padId;
    const pad = this.getPadPosition(padId);
    const existing = this.buildings.get(padId) || null;
    this.cb.onPadSelected?.(padId, pad, existing, this.gold);
  }

  closePadSelection() {
    this.activePadId = null;
    this.cb.onPadClosed?.();
  }

  interactNearestPad() {
    if (this.state !== 'day' || !this.player) return;
    let bestId = null;
    let bestDist = 4.6;

    // Check HQ
    const hqDist = Math.hypot(this.player.pos.x, this.player.pos.z);
    if (hqDist < 5.2) {
      bestId = 'hq';
      bestDist = hqDist;
    }

    for (const pad of BUILD_PADS) {
      const d = Math.hypot(this.player.pos.x - pad.x, this.player.pos.z - pad.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = pad.id;
      }
    }

    if (bestId) {
      this.selectPad(bestId);
    } else {
      this.cb.onToast?.('Move onto a glowing pad or click any pad to build!');
    }
  }

  buildOnPad(padId, type) {
    if (this.state !== 'day') return false;
    if (this.buildings.has(padId)) return false;
    const def = BUILDINGS[type];
    if (!def) return false;
    const cost = def.levels[0].cost;
    if (this.gold < cost) return false;

    this.gold -= cost;
    this._placeBuilding(padId, type, 1, false);
    sound.playBuild();
    this.world.addShake(0.18);
    this.selectPad(padId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  upgradePad(padId) {
    if (this.state !== 'day') return false;
    const b = this.buildings.get(padId);
    if (!b) return false;
    const def = BUILDINGS[b.type];
    if (b.level >= def.maxLevel) return false;
    const nextLvl = def.levels[b.level];
    if (this.gold < nextLvl.cost) return false;

    this.gold -= nextLvl.cost;
    this._placeBuilding(padId, b.type, b.level + 1, false);
    sound.playBuild();
    this.world.addShake(0.22);
    this.selectPad(padId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  repairPad(padId) {
    if (this.state !== 'day') return false;
    const b = this.buildings.get(padId);
    if (!b || b.hp >= b.maxHp) return false;
    const missingRatio = (b.maxHp - b.hp) / b.maxHp;
    const cost = Math.max(8, Math.round(missingRatio * 35));
    if (this.gold < cost) return false;

    this.gold -= cost;
    b.hp = b.maxHp;
    this._updateMeshHpBar(b.mesh, b.hp, b.maxHp);
    sound.playBuild();
    this.selectPad(padId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  salvagePad(padId) {
    if (this.state !== 'day' || padId === 'hq') return false;
    const b = this.buildings.get(padId);
    if (!b) return false;
    const def = BUILDINGS[b.type];
    let spent = 0;
    for (let i = 0; i < b.level; i++) spent += def.levels[i].cost;
    const refund = Math.round(spent * 0.6);

    this.gold += refund;
    this._removeBuilding(padId);
    sound.playCoin();
    this.selectPad(padId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  _placeBuilding(padId, type, level, silent) {
    const existing = this.buildings.get(padId);
    if (existing) {
      this._removeBuilding(padId);
    }

    const posInfo = this.getPadPosition(padId);
    const def = BUILDINGS[type];
    const lvlData = def.levels[level - 1];
    const armorHqBonus = type === 'hq' ? this.meta.armory.armor * 80 : 0;
    const collarHqBonus = type === 'hq' && this.skills.alloyCollar
      ? SKILLS.alloyCollar.levelStats[this.skills.alloyCollar - 1].hqBonus
      : 0;
    const maxHp = lvlData.hp + armorHqBonus + collarHqBonus;

    const mesh = createBuildingMesh(type, level);
    mesh.position.set(posInfo.x, 0, posInfo.z);
    // Orient outer walls toward the perimeter
    if (type === 'wall') {
      mesh.rotation.y = Math.atan2(posInfo.x, posInfo.z);
    }
    this.dynamicGroup.add(mesh);

    const b = {
      padId,
      type,
      level,
      x: posInfo.x,
      z: posInfo.z,
      radius: type === 'hq' ? 2.9 : 1.8,
      hp: maxHp,
      maxHp,
      mesh,
      cooldown: 0.4,
      respawnTimer: 0,
    };
    this.buildings.set(padId, b);

    if (type === 'barracks') {
      this._spawnBarracksUnits(b);
    }

    if (!silent) {
      this._spawnRingEffect(posInfo.x, posInfo.z, 0.5, 3.2, 0x38d9a9, 0.4);
      this._spawnFloatingText(new THREE.Vector3(posInfo.x, 3.2, posInfo.z), `${def.name} Lv.${level}`, '#5eead4');
    }
  }

  _removeBuilding(padId) {
    const b = this.buildings.get(padId);
    if (!b) return;
    this.dynamicGroup.remove(b.mesh);
    // Remove kittens owned by this barracks
    if (b.type === 'barracks') {
      this.kittens = this.kittens.filter((k) => {
        if (k.padId === padId) {
          this.dynamicGroup.remove(k.mesh);
          return false;
        }
        return true;
      });
    }
    this.buildings.delete(padId);
  }

  _spawnBarracksUnits(building) {
    const lvlData = BUILDINGS.barracks.levels[building.level - 1];
    const existing = this.kittens.filter((k) => k.padId === building.padId);
    const needed = lvlData.unitCount - existing.length;
    for (let i = 0; i < needed; i++) {
      const ang = ((existing.length + i) / lvlData.unitCount) * Math.PI * 2;
      const mesh = createKittenUnitMesh(Boolean(lvlData.isGolem));
      const sx = building.x + Math.cos(ang) * 2.4;
      const sz = building.z + Math.sin(ang) * 2.4;
      mesh.position.set(sx, 0, sz);
      this.dynamicGroup.add(mesh);

      this.kittens.push({
        padId: building.padId,
        homeX: building.x,
        homeZ: building.z,
        mesh,
        pos: mesh.position,
        hp: lvlData.unitHp,
        maxHp: lvlData.unitHp,
        damage: lvlData.unitDmg,
        speed: lvlData.unitSpeed,
        isGolem: Boolean(lvlData.isGolem),
        attackCd: 0,
      });
    }
  }

  // ---- NIGHT SIEGE & DAWN ----

  startNight() {
    if (this.state !== 'day') return;
    sound.init();
    sound.playNightStart();
    this.closePadSelection();

    this.state = 'night';
    this.wave = getWaveConfig(this.night);
    this.waveSpawned = 0;
    this.waveSpawnTimer = 0.2;
    this.waveElapsed = 0;
    this.bossSpawned = false;
    this.activeBoss = null;

    // Spawn an immediate 3-enemy vanguard so action begins right away at dusk
    const vanguard = Math.min(3, this.wave.totalEnemies);
    for (let i = 0; i < vanguard; i++) {
      const type = this.wave.pool[Math.floor(Math.random() * this.wave.pool.length)];
      this._spawnEnemy(type);
      this.waveSpawned += 1;
    }

    // Top up barracks squads at nightfall
    this.buildings.forEach((b) => {
      if (b.type === 'barracks') this._spawnBarracksUnits(b);
    });

    this.cb.onPhaseChange?.('night', this.night, this.wave);
    this.cb.onHudUpdate?.(this.getHudSnapshot());

    if (this.wave.boss) {
      sound.playBossWarn();
      this.cb.onToast?.(`NIGHT ${this.night} — BOSS INCOMING: ${ENEMIES[this.wave.boss].name}!`);
    } else {
      this.cb.onToast?.(`NIGHT ${this.night} — Hold the line until dawn!`);
    }
  }

  _completeNight() {
    sound.playDawn();

    // Auto-collect all remaining XP & Gold drops on the field
    for (const p of this.pickups) {
      if (p.kind === 'xp') this._gainXp(p.value, true);
      else this.gold += p.value;
      this.dynamicGroup.remove(p.mesh);
    }
    this.pickups = [];

    // Clear enemy projectiles / boss lasers
    this._clearBossLasers();

    // Check Campaign Victory at Night 10 (first time)
    if (this.night === 10 && !this.endlessMode) {
      this._finishRun(true);
      return;
    }

    // Transition to next Day!
    this.night += 1;
    this.state = 'day';
    this._payoutDailyGold();

    // Heal Cat 30% & gently repair structures 25% at sunrise
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.3);
    this.buildings.forEach((b) => {
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.25);
      this._updateMeshHpBar(b.mesh, b.hp, b.maxHp);
      if (b.type === 'barracks') this._spawnBarracksUnits(b);
    });

    this.cb.onPhaseChange?.('day', this.night, getWaveConfig(this.night));
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  _payoutDailyGold() {
    let earned = 0;
    this.buildings.forEach((b) => {
      const lvlData = BUILDINGS[b.type].levels[b.level - 1];
      if (lvlData.dailyGold) {
        earned += lvlData.dailyGold;
        this._spawnFloatingText(
          new THREE.Vector3(b.x, 3.6, b.z),
          `+${lvlData.dailyGold}🪙`,
          '#fde047'
        );
      }
    });
    this.gold += earned;
    sound.playCoin();
    this.cb.onToast?.(`DAWN! Day ${this.night} — Collected +${earned} Daily Gold!`);
  }

  _finishRun(victory) {
    this.state = 'summary';
    this.closePadSelection();

    const nightsCleared = victory ? this.night : Math.max(0, this.night - 1);
    const coinsEarned = Math.round(
      25 + nightsCleared * 22 + this.kills * 0.35 + this.bossKills * 45 + (victory ? 120 : 0)
    );
    this.meta.pawCoins += coinsEarned;
    this.meta.bestNight = Math.max(this.meta.bestNight, nightsCleared);
    saveMetaProgress(this.meta);

    this.cb.onRunSummary?.({
      victory,
      nightsSurvived: nightsCleared,
      kills: this.kills,
      level: this.player.level,
      coinsEarned,
      damageStats: { ...this.damageStats },
      canContinueEndless: victory && !this.endlessMode,
    });
  }

  // ---- SKILL DRAFT & LEVEL UP ----

  _gainXp(amount, suppressDraft = false) {
    const mult = 1 + this.meta.armory.collar * 0.1;
    this.player.xp += amount * mult;
    while (this.player.xp >= this.player.xpNeeded) {
      this.player.xp -= this.player.xpNeeded;
      this.player.level += 1;
      this.player.xpNeeded = Math.round(50 + this.player.level * 28 + Math.pow(this.player.level, 1.35) * 8);
      if (!suppressDraft && this.state === 'night') {
        this._triggerSkillDraft();
        break;
      }
    }
  }

  _triggerSkillDraft() {
    // Pick 3 eligible skills (< Lv 6)
    const eligible = SKILL_IDS.filter((id) => (this.skills[id] ?? 0) < SKILLS[id].maxLevel);
    if (eligible.length === 0) {
      // All maxed — grant bonus gold & full heal!
      this.gold += 45;
      this.player.hp = this.player.maxHp;
      this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), 'MAX POWER! +45🪙', '#fde047');
      return;
    }

    // Favor offering upgrades to already owned skills slightly so player can reach Lv 6 Awakened!
    const shuffled = [...eligible].sort((a, b) => {
      const ownedA = this.skills[a] ? 0.35 : 0;
      const ownedB = this.skills[b] ? 0.35 : 0;
      return (Math.random() - ownedA) - (Math.random() - ownedB);
    });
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
        hasSynergy: this.companion?.def.element === def.element,
        statPreview: def.levelStats[nextLvl - 1].summary,
      };
    });

    this.state = 'skillDraft';
    sound.playLevelUp();
    this.cb.onSkillDraft?.(choices, this.player.level);
  }

  chooseSkill(skillId) {
    if (this.state !== 'skillDraft') return;
    const def = SKILLS[skillId];
    if (!def) return;
    const nextLvl = Math.min(def.maxLevel, (this.skills[skillId] ?? 0) + 1);
    this.skills[skillId] = nextLvl;

    // Apply immediate passive effects
    if (skillId === 'alloyCollar') {
      const stat = def.levelStats[nextLvl - 1];
      const oldMax = this.player.maxHp;
      this.player.maxHp = this.player.baseMaxHp + stat.hpBonus;
      this.player.hp += Math.max(25, this.player.maxHp - oldMax);

      const hq = this.buildings.get('hq');
      if (hq) {
        const hqBase = BUILDINGS.hq.levels[hq.level - 1].hp + this.meta.armory.armor * 80;
        const oldHqMax = hq.maxHp;
        hq.maxHp = hqBase + stat.hqBonus;
        hq.hp += Math.max(40, hq.maxHp - oldHqMax);
        this._updateMeshHpBar(hq.mesh, hq.hp, hq.maxHp);
      }
    }

    if (skillId === 'spinningBlade') {
      this._rebuildSpinningBlades();
    }

    if (skillId === 'angryKittens') {
      this._rebuildVoltDrones();
    }

    if (nextLvl === def.maxLevel) {
      this._spawnFloatingText(
        this.player.pos.clone().add(new THREE.Vector3(0, 3.0, 0)),
        `★ AWAKENED: ${def.evolvedName}!`,
        '#fde047'
      );
      this.world.addShake(0.35);
    }

    this.state = 'night';
    this.cb.onSkillChosen?.();
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  _rebuildSpinningBlades() {
    this.bladeMeshes.forEach((m) => this.dynamicGroup.remove(m));
    this.bladeMeshes = [];
    const lvl = this.skills.spinningBlade;
    if (!lvl) return;
    const stat = SKILLS.spinningBlade.levelStats[lvl - 1];
    const isEvo = lvl === 6;

    for (let i = 0; i < stat.count; i++) {
      const disc = new THREE.Group();
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.1, 8),
        new THREE.MeshStandardMaterial({
          color: isEvo ? 0xffb703 : 0xdbeafe,
          emissive: isEvo ? 0xff7b00 : 0x60a5fa,
          emissiveIntensity: isEvo ? 1.1 : 0.4,
          metalness: 0.75,
          roughness: 0.25,
        })
      );
      disc.add(rim);
      this.dynamicGroup.add(disc);
      this.bladeMeshes.push(disc);
    }
  }

  _rebuildVoltDrones() {
    this.voltDrones.forEach((d) => this.dynamicGroup.remove(d.mesh));
    this.voltDrones = [];
    const lvl = this.skills.angryKittens;
    if (!lvl) return;
    const stat = SKILLS.angryKittens.levelStats[lvl - 1];
    for (let i = 0; i < stat.count; i++) {
      const mesh = createVoltDroneMesh();
      this.dynamicGroup.add(mesh);
      this.voltDrones.push({
        mesh,
        angleOffset: (i / stat.count) * Math.PI * 2,
        cooldown: 0.4 + i * 0.25,
      });
    }
  }

  // ---- ACTIVE PLAYER ABILITIES ----

  triggerTitan() {
    if (this.state !== 'night' || !this.player) return false;
    if (this.player.titanCharge < 100 || this.player.titanActiveTimer > 0) return false;

    this.player.titanCharge = 0;
    this.player.titanActiveTimer = 7.5;
    this.player.mesh.scale.setScalar(1.48);
    this.player.mesh.userData.titanAura.visible = true;
    sound.playTitan();
    this.world.addShake(0.65);

    // Opening golden shockwave that knocks back & damages nearby enemies!
    this._spawnRingEffect(this.player.pos.x, this.player.pos.z, 1.0, 11.5, 0xffc83d, 0.55);
    this._spawnFloatingText(
      this.player.pos.clone().add(new THREE.Vector3(0, 3.2, 0)),
      '⚡ MECHA-CAT TITAN!',
      '#fde047'
    );

    const blastDmg = this.player.baseDamage * 5.5;
    for (const e of this.enemies) {
      const dist = e.pos.distanceTo(this.player.pos);
      if (dist < 11.5) {
        this._damageEnemy(e, blastDmg, 'protagonist', '#fde047');
        if (!e.isBoss) {
          const push = e.pos.clone().sub(this.player.pos).normalize().multiplyScalar(4.2);
          e.pos.add(push);
        }
      }
    }

    this.cb.onHudUpdate?.(this.getHudSnapshot());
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

    this.player.dashActiveTimer = 0.2;
    this.player.dashCooldown = 2.4;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.35);
    sound.playDash();
    this._spawnRingEffect(this.player.pos.x, this.player.pos.z, 0.3, 1.8, 0xf4c97a, 0.28);
    return true;
  }

  // ---- MAIN SIMULATION LOOP ----

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.state === 'title') {
      // Gentle scenic orbit on Title screen
      this.world.updateAtmosphere(dt, false, this.elapsed);
      if (this._previewHq?.userData.spinPart) {
        this._previewHq.userData.spinPart.rotation.y += dt * 1.4;
      }
      if (this._previewCat) {
        this._previewCat.rotation.y = Math.sin(this.elapsed * 0.8) * 0.45;
        this._previewCat.userData.tailPivot.rotation.y = Math.sin(this.elapsed * 5) * 0.35;
      }
      const camAng = this.elapsed * 0.16;
      this.world.camera.position.set(Math.sin(camAng) * 24, 18, Math.cos(camAng) * 24);
      this.world.camera.lookAt(0, 1.5, 0);
      this.world.render();
      return;
    }

    if (this.state === 'paused' || this.state === 'skillDraft' || this.state === 'summary') {
      this.world.render();
      return;
    }

    const isNight = this.state === 'night';
    this.world.updateAtmosphere(dt, isNight, this.elapsed);

    // Update Hero & Companion
    this._updatePlayer(dt, isNight);
    this._updateCompanion(dt, isNight);

    // Animate buildings & run turrets / barracks / EMP / Nuke during Night
    this._updateBuildings(dt, isNight);
    this._updateKittens(dt, isNight);

    if (isNight) {
      this._updateWaveSpawner(dt);
      this._updateEnemies(dt);
      this._updateBossLasers(dt);
      this._updateSkills(dt);
      this._updateProjectiles(dt);
      this._updatePickups(dt);

      // Check night clear!
      if (this.waveSpawned >= this.wave.totalEnemies && (!this.wave.boss || this.bossSpawned) && this.enemies.length === 0) {
        this._completeNight();
      }
    } else {
      // Day phase: keep pickups magnetizing & update pad highlights
      this._updatePickups(dt);
      this._updateProjectiles(dt);
      // Auto-check proximity highlight when player walks onto pads
      this._checkWalkOnPad();
    }

    this._updateEffects(dt);
    this.world.updatePadsVisual(!isNight, this.buildings, this.activePadId, this.elapsed);
    this.world.updateCamera(dt, this.player.pos);
    this.world.render();

    // Throttled HUD sync (~15Hz)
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

    // Passive HP regen from Alloy Collar & HQ aura
    const hq = this.buildings.get('hq');
    const collarLvl = this.skills.alloyCollar ?? 0;
    const collarRegen = collarLvl > 0 ? SKILLS.alloyCollar.levelStats[collarLvl - 1].regen : 0;
    const hqRegen = hq ? BUILDINGS.hq.levels[hq.level - 1].auraRegen : 0;
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + (collarRegen + hqRegen * 0.4) * dt);
    }
    if (hq && collarLvl === 6 && hq.hp < hq.maxHp) {
      hq.hp = Math.min(hq.maxHp, hq.hp + SKILLS.alloyCollar.levelStats[5].hqRegen * dt);
      this._updateMeshHpBar(hq.mesh, hq.hp, hq.maxHp);
    }

    // Titan countdown
    if (p.titanActiveTimer > 0) {
      p.titanActiveTimer -= dt;
      p.mesh.userData.auraRing.rotation.z += dt * 4.5;
      if (p.titanActiveTimer <= 0) {
        p.mesh.scale.setScalar(1);
        p.mesh.userData.titanAura.visible = false;
      }
    }

    // Movement
    let speed = p.speed * (p.titanActiveTimer > 0 ? 1.25 : 1);
    const moveVec = new THREE.Vector3();
    if (p.dashActiveTimer > 0) {
      p.dashActiveTimer -= dt;
      moveVec.copy(p.dashDir).multiplyScalar(26 * dt);
    } else {
      const inp = this._getMoveInput();
      if (inp.lengthSq() > 0.001) {
        moveVec.copy(inp).multiplyScalar(speed * dt);
      }
    }

    if (moveVec.lengthSq() > 0.0001) {
      p.pos.add(moveVec);
      // Keep outside HQ center slightly so Cat doesn't clip inside HQ mesh
      const hqDist = Math.hypot(p.pos.x, p.pos.z);
      if (hqDist < 3.4) {
        const pushAng = Math.atan2(p.pos.z, p.pos.x);
        p.pos.x = Math.cos(pushAng) * 3.4;
        p.pos.z = Math.sin(pushAng) * 3.4;
      }
      // Arena boundary
      const dist = Math.hypot(p.pos.x, p.pos.z);
      if (dist > ARENA_LIMIT) {
        p.pos.x = (p.pos.x / dist) * ARENA_LIMIT;
        p.pos.z = (p.pos.z / dist) * ARENA_LIMIT;
      }

      p.walkCycle += dt * 13;
      const swing = Math.sin(p.walkCycle) * 0.45;
      p.mesh.userData.legs[0].rotation.x = swing;
      p.mesh.userData.legs[1].rotation.x = -swing;
      p.mesh.userData.bodyRoot.position.y = Math.abs(Math.sin(p.walkCycle)) * 0.14;
      p.facing = Math.atan2(moveVec.x, moveVec.z);
    } else {
      p.mesh.userData.legs[0].rotation.x *= 0.8;
      p.mesh.userData.legs[1].rotation.x *= 0.8;
      p.mesh.userData.bodyRoot.position.y *= 0.8;
    }

    p.mesh.userData.tailPivot.rotation.y = Math.sin(this.elapsed * 6.5) * 0.38;

    // Auto-aim & Primary Shooting during Night
    if (isNight) {
      const target = this._findNearestEnemy(p.pos, 20);
      if (target) {
        p.facing = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z);
      }
      p.fireCooldown -= dt;
      if (target && p.fireCooldown <= 0) {
        this._firePlayerPrimary(target);
      }
    }

    // Smoothly rotate Cat toward facing direction
    const diff = Math.atan2(Math.sin(p.facing - p.mesh.rotation.y), Math.cos(p.facing - p.mesh.rotation.y));
    p.mesh.rotation.y += diff * Math.min(1, dt * 14);
  }

  _firePlayerPrimary(target) {
    const p = this.player;
    const dualLvl = this.skills.dualClaws ?? 0;
    const dualStat = dualLvl > 0 ? SKILLS.dualClaws.levelStats[dualLvl - 1] : null;
    const isTitan = p.titanActiveTimer > 0;

    const fireRate = 3.2 * (dualStat ? dualStat.fireRateMult : 1) * (isTitan ? 1.8 : 1);
    p.fireCooldown = 1 / fireRate;

    const shots = isTitan ? Math.max(4, dualStat?.shots ?? 2) : (dualStat?.shots ?? 1);
    const dmg =
      p.baseDamage *
      (dualStat ? dualStat.dmgMult : 1) *
      (isTitan ? 1.75 : 1) *
      this._getElementSynergyMult('physical');
    const pierce = (dualStat?.pierce ?? 0) + (isTitan ? 2 : 0);

    const baseAngle = Math.atan2(target.pos.x - p.pos.x, target.pos.z - p.pos.z);
    const spread = 0.13;
    for (let i = 0; i < shots; i++) {
      const ang = baseAngle + (i - (shots - 1) / 2) * spread;
      this._spawnProjectile({
        x: p.pos.x + Math.sin(ang) * 0.9,
        y: 1.05,
        z: p.pos.z + Math.cos(ang) * 0.9,
        vx: Math.sin(ang) * 28,
        vz: Math.cos(ang) * 28,
        damage: dmg,
        pierce,
        color: isTitan ? 0xffd43b : 0xffa938,
        radius: isTitan ? 0.34 : 0.22,
        source: 'protagonist',
        life: 1.15,
      });
    }
    sound.playShot(false);
  }

  _checkWalkOnPad() {
    // If player walks directly onto a pad they haven't dismissed, highlight it nicely
    let standingPad = null;
    for (const pad of BUILD_PADS) {
      if (Math.hypot(this.player.pos.x - pad.x, this.player.pos.z - pad.z) < 2.2) {
        standingPad = pad.id;
        break;
      }
    }
    if (standingPad && standingPad !== this._lastStoodPad) {
      this._lastStoodPad = standingPad;
      this.selectPad(standingPad);
    } else if (!standingPad) {
      this._lastStoodPad = null;
    }
  }

  _updateCompanion(dt, isNight) {
    const c = this.companion;
    if (!c) return;
    c.bobPhase += dt * 6;

    // Follow Cat hero at a comfortable flank offset
    const desiredX = this.player.pos.x + 2.3;
    const desiredZ = this.player.pos.z + 1.4;
    const dx = desiredX - c.pos.x;
    const dz = desiredZ - c.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.6) {
      const step = Math.min(dist, 9.5 * dt);
      c.pos.x += (dx / dist) * step;
      c.pos.z += (dz / dist) * step;
      c.mesh.rotation.y = Math.atan2(dx, dz);
    }

    c.mesh.userData.orb.position.y = 1.55 + Math.sin(c.bobPhase) * 0.2;
    c.mesh.userData.orb.rotation.y += dt * 3;

    if (!isNight) return;

    c.cooldown -= dt;
    if (c.cooldown <= 0) {
      const dmgBase = (24 + this.player.level * 5) * (1 + this.meta.armory.weapon * 0.14);

      if (c.def.id === 'aegis') {
        // Sanctuary Heal Pulse (Cat + HQ + nearby Kittens)
        c.cooldown = 4.2;
        const healHero = Math.round(this.player.maxHp * 0.14);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healHero);
        const hq = this.buildings.get('hq');
        if (hq) {
          hq.hp = Math.min(hq.maxHp, hq.hp + Math.round(hq.maxHp * 0.08));
          this._updateMeshHpBar(hq.mesh, hq.hp, hq.maxHp);
        }
        this._spawnRingEffect(c.pos.x, c.pos.z, 0.5, 5.2, 0x34d399, 0.55);
        this._spawnFloatingText(this.player.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), `+${healHero} HP`, '#34d399');
        // Also deal light pulse damage to close enemies
        for (const e of this.enemies) {
          if (e.pos.distanceTo(c.pos) < 5.5) {
            this._damageEnemy(e, dmgBase * 1.1, 'companion', '#34d399');
          }
        }
      } else {
        const target = this._findNearestEnemy(c.pos, 18);
        if (!target) {
          c.cooldown = 0.4;
          return;
        }
        c.mesh.rotation.y = Math.atan2(target.pos.x - c.pos.x, target.pos.z - c.pos.z);

        if (c.def.id === 'ember') {
          c.cooldown = 2.2;
          const ang = Math.atan2(target.pos.x - c.pos.x, target.pos.z - c.pos.z);
          this._spawnProjectile({
            x: c.pos.x,
            y: 1.1,
            z: c.pos.z,
            vx: Math.sin(ang) * 20,
            vz: Math.cos(ang) * 20,
            damage: dmgBase * 1.55,
            aoeRadius: 3.3,
            color: 0xff6b35,
            radius: 0.35,
            source: 'companion',
            life: 1.3,
          });
          sound.playShot(false);
        } else if (c.def.id === 'frostpaw') {
          c.cooldown = 2.7;
          sound.playFrost();
          this._spawnRingEffect(target.pos.x, target.pos.z, 0.4, 4.4, 0x38bdf8, 0.5);
          for (const e of this.enemies) {
            if (e.pos.distanceTo(target.pos) < 4.4) {
              this._damageEnemy(e, dmgBase * 1.25, 'companion', '#38bdf8');
              e.slowTimer = Math.max(e.slowTimer, 2.4);
              e.slowFactor = Math.min(e.slowFactor, 0.48);
            }
          }
        } else if (c.def.id === 'volt') {
          c.cooldown = 2.0;
          sound.playEmp();
          this._chainLightning(c.pos, target, 3, dmgBase * 1.3, 'companion');
        }
      }
    }
  }

  _updateBuildings(dt, isNight) {
    this.buildings.forEach((b) => {
      // Spin ambient animated parts
      if (b.mesh.userData.spinPart) {
        b.mesh.userData.spinPart.rotation.y += dt * (b.type === 'goldMine' ? 1.8 : 1.5);
      }
      if (b.mesh.userData.flag) {
        b.mesh.userData.flag.rotation.y = Math.sin(this.elapsed * 5 + b.x) * 0.25;
      }

      if (!isNight) return;

      const lvlData = BUILDINGS[b.type].levels[b.level - 1];
      b.cooldown -= dt;

      if (b.type === 'turret') {
        const target = this._findNearestEnemy(new THREE.Vector3(b.x, 0, b.z), lvlData.range);
        if (target && b.mesh.userData.turretHead) {
          const ang = Math.atan2(target.pos.x - b.x, target.pos.z - b.z);
          b.mesh.userData.turretHead.rotation.y = ang;
          if (b.cooldown <= 0) {
            b.cooldown = 1 / lvlData.fireRate;
            this._spawnProjectile({
              x: b.x + Math.sin(ang) * 1.4,
              y: 1.8,
              z: b.z + Math.cos(ang) * 1.4,
              vx: Math.sin(ang) * 30,
              vz: Math.cos(ang) * 30,
              damage: lvlData.damage,
              color: 0xfbbf24,
              radius: 0.2,
              source: 'buildings',
              life: 0.9,
            });
            sound.playShot(true);
          }
        }
      } else if (b.type === 'empTower') {
        if (b.cooldown <= 0) {
          const near = this._findNearestEnemy(new THREE.Vector3(b.x, 0, b.z), lvlData.range);
          if (near) {
            b.cooldown = lvlData.interval;
            sound.playEmp();
            this._spawnRingEffect(b.x, b.z, 0.8, lvlData.range, 0x38bdf8, 0.45);
            for (const e of this.enemies) {
              const d = Math.hypot(e.pos.x - b.x, e.pos.z - b.z);
              if (d <= lvlData.range) {
                this._damageEnemy(e, lvlData.damage, 'buildings', '#38bdf8');
                e.slowTimer = Math.max(e.slowTimer, lvlData.slowDuration);
                e.slowFactor = Math.min(e.slowFactor, lvlData.slowFactor);
              }
            }
          }
        }
      } else if (b.type === 'nukeMortar') {
        if (b.cooldown <= 0 && this.enemies.length > 0) {
          // Target densest enemy / boss within range
          const target = this._findHighestHpEnemy(new THREE.Vector3(b.x, 0, b.z), lvlData.range) || this.enemies[0];
          if (target) {
            b.cooldown = lvlData.interval;
            this._launchNukeBomb(b, target.pos.clone(), lvlData);
          }
        }
      } else if (b.type === 'barracks') {
        const alive = this.kittens.filter((k) => k.padId === b.padId).length;
        if (alive < lvlData.unitCount) {
          b.respawnTimer += dt;
          if (b.respawnTimer >= lvlData.respawnTime) {
            b.respawnTimer = 0;
            this._spawnBarracksUnits(b);
          }
        }
      }
    });
  }

  _launchNukeBomb(building, targetPos, lvlData) {
    // Telegraph impact ring + falling glowing warhead
    this._spawnRingEffect(targetPos.x, targetPos.z, lvlData.radius * 0.92, lvlData.radius, 0xa3e635, 0.85);
    const bomb = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xa3e635 })
    );
    bomb.position.set(building.x, 3.2, building.z);
    this.dynamicGroup.add(bomb);

    this.effects.push({
      mesh: bomb,
      age: 0,
      duration: 0.85,
      update: (t) => {
        bomb.position.x = THREE.MathUtils.lerp(building.x, targetPos.x, t);
        bomb.position.z = THREE.MathUtils.lerp(building.z, targetPos.z, t);
        bomb.position.y = 3.2 + Math.sin(t * Math.PI) * 11;
      },
      onDone: () => {
        sound.playExplosion();
        this.world.addShake(0.45);
        this._spawnRingEffect(targetPos.x, targetPos.z, 0.5, lvlData.radius, 0xa3e635, 0.45);
        this._spawnBurstParticles(targetPos.x, 1.0, targetPos.z, 0xa3e635, 14);
        for (const e of this.enemies) {
          if (e.pos.distanceTo(targetPos) <= lvlData.radius + e.radius) {
            this._damageEnemy(e, lvlData.damage, 'buildings', '#a3e635');
          }
        }
      },
    });
  }

  _updateKittens(dt, isNight) {
    for (let i = this.kittens.length - 1; i >= 0; i--) {
      const k = this.kittens[i];
      k.attackCd = Math.max(0, k.attackCd - dt);

      const target = isNight ? this._findNearestEnemy(new THREE.Vector3(k.homeX, 0, k.homeZ), 13.5) : null;
      if (target) {
        const dx = target.pos.x - k.pos.x;
        const dz = target.pos.z - k.pos.z;
        const dist = Math.hypot(dx, dz);
        k.mesh.rotation.y = Math.atan2(dx, dz);
        if (dist > target.radius + 0.85) {
          k.pos.x += (dx / dist) * k.speed * dt;
          k.pos.z += (dz / dist) * k.speed * dt;
        } else if (k.attackCd <= 0) {
          k.attackCd = 0.72;
          this._damageEnemy(target, k.damage, 'buildings', '#5eead4');
          this._spawnBurstParticles(target.pos.x, 0.9, target.pos.z, 0xf4a261, 3);
        }
      } else {
        // Patrol peacefully near home barracks
        const patrolAng = this.elapsed * 0.9 + i * 2.1;
        const tx = k.homeX + Math.cos(patrolAng) * 2.5;
        const tz = k.homeZ + Math.sin(patrolAng) * 2.5;
        const dx = tx - k.pos.x;
        const dz = tz - k.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          k.pos.x += (dx / dist) * k.speed * 0.6 * dt;
          k.pos.z += (dz / dist) * k.speed * 0.6 * dt;
          k.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }

      if (k.hp <= 0) {
        this._spawnBurstParticles(k.pos.x, 0.8, k.pos.z, 0xf4a261, 6);
        this.dynamicGroup.remove(k.mesh);
        this.kittens.splice(i, 1);
      }
    }
  }

  // ---- WAVE SPAWNING & ENEMY / BOSS AI ----

  _updateWaveSpawner(dt) {
    this.waveElapsed += dt;
    this.waveSpawnTimer -= dt;

    if (this.waveSpawned < this.wave.totalEnemies && this.waveSpawnTimer <= 0) {
      // Spawn small clusters for satisfying horde density
      const batch = Math.min(this.wave.totalEnemies - this.waveSpawned, this.night >= 4 ? 2 : 1);
      for (let i = 0; i < batch; i++) {
        const pool = this.wave.pool;
        const type = pool[Math.floor(Math.random() * pool.length)];
        this._spawnEnemy(type);
        this.waveSpawned += 1;
      }
      this.waveSpawnTimer = this.wave.spawnInterval;
    }

    // Spawn Boss halfway through the night
    if (this.wave.boss && !this.bossSpawned && this.waveSpawned >= Math.floor(this.wave.totalEnemies * 0.45)) {
      this.bossSpawned = true;
      const boss = this._spawnEnemy(this.wave.boss);
      this.activeBoss = boss;
      sound.playBossWarn();
      this.world.addShake(0.5);
      this.cb.onToast?.(`⚠ ${boss.template.name} HAS ENTERED THE WASTELAND!`);
    }
  }

  _spawnEnemy(typeId) {
    const tpl = ENEMIES[typeId];
    const ang = Math.random() * Math.PI * 2;
    const dist = tpl.isBoss ? 25.5 : 21.5 + Math.random() * 3.5;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;

    const mesh = createEnemyMesh(tpl);
    mesh.position.set(x, 0, z);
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
      hitFlash: 0,
      bossAbilityCd: 3.5,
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
      e.wobble += dt * 9;

      // Status timers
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

      // Flying crow wing animation
      if (e.mesh.userData.leftWing) {
        const flap = Math.sin(e.wobble * 1.6) * 0.45;
        e.mesh.userData.leftWing.rotation.z = flap;
        e.mesh.userData.rightWing.rotation.z = -flap;
      }
      if (e.mesh.userData.bossRing) {
        e.mesh.userData.bossRing.rotation.z += dt * 1.5;
      }

      // Boss special patterns (Nurse Rat Laser Sweep, Scrap Juggernaut Slam, Apex Hybrid!)
      if (e.isBoss && e.freezeTimer <= 0) {
        e.bossAbilityCd -= dt;
        if (e.bossAbilityCd <= 0) {
          this._triggerBossSpecial(e);
        }
      }

      // Choose target: nearby Kitten Soldier > nearby Player > nearest Wall/Building > HQ
      const targetObj = this._pickEnemyTarget(e);
      if (targetObj) {
        const dx = targetObj.x - e.pos.x;
        const dz = targetObj.z - e.pos.z;
        const dist = Math.hypot(dx, dz);
        e.mesh.rotation.y = Math.atan2(dx, dz);

        const stopDist = e.radius + targetObj.radius + 0.15;
        if (dist > stopDist) {
          e.pos.x += (dx / dist) * e.speed * speedMult * dt;
          e.pos.z += (dz / dist) * e.speed * speedMult * dt;
        } else if (e.attackCd <= 0 && e.freezeTimer <= 0) {
          e.attackCd = e.isBoss ? 1.05 : 0.95;
          this._enemyDealMelee(e, targetObj);
        }
      }

      // Soft separation between enemies so hordes don't collapse into a single point
      for (let j = i - 1; j >= Math.max(0, i - 10); j--) {
        const other = this.enemies[j];
        const sx = e.pos.x - other.pos.x;
        const sz = e.pos.z - other.pos.z;
        const minSep = e.radius + other.radius;
        const d2 = sx * sx + sz * sz;
        if (d2 > 0.001 && d2 < minSep * minSep) {
          const d = Math.sqrt(d2);
          const push = (minSep - d) * 0.35;
          const nx = sx / d;
          const nz = sz / d;
          e.pos.x += nx * push;
          e.pos.z += nz * push;
          other.pos.x -= nx * push;
          other.pos.z -= nz * push;
        }
      }

      // Face HP bar toward camera
      if (e.mesh.userData.hpGroup?.visible) {
        e.mesh.userData.hpGroup.lookAt(this.world.camera.position);
      }
    }
  }

  _pickEnemyTarget(e) {
    // 1. Close Kitten Soldier intercepting
    let bestKitten = null;
    let bestKDist = 6.5;
    for (const k of this.kittens) {
      const d = Math.hypot(k.pos.x - e.pos.x, k.pos.z - e.pos.z);
      if (d < bestKDist) {
        bestKDist = d;
        bestKitten = k;
      }
    }
    if (bestKitten) {
      return { kind: 'kitten', ref: bestKitten, x: bestKitten.pos.x, z: bestKitten.pos.z, radius: 0.7 };
    }

    // 2. Player Cat if nearby
    const pDist = Math.hypot(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z);
    if (pDist < 7.2) {
      return { kind: 'player', ref: this.player, x: this.player.pos.x, z: this.player.pos.z, radius: 0.85 };
    }

    // 3. Nearest defensive wall/building on path to HQ
    let bestB = null;
    let bestScore = Infinity;
    this.buildings.forEach((b) => {
      const d = Math.hypot(b.x - e.pos.x, b.z - e.pos.z);
      const priorityBias = b.type === 'wall' ? -3.5 : b.type === 'hq' ? 2.0 : 0;
      const score = d + priorityBias;
      if (score < bestScore) {
        bestScore = score;
        bestB = b;
      }
    });

    if (bestB) {
      return { kind: 'building', ref: bestB, x: bestB.x, z: bestB.z, radius: bestB.radius };
    }
    return { kind: 'player', ref: this.player, x: this.player.pos.x, z: this.player.pos.z, radius: 0.85 };
  }

  _enemyDealMelee(enemy, target) {
    if (target.kind === 'player') {
      this._damagePlayer(enemy.damage);
    } else if (target.kind === 'kitten') {
      target.ref.hp -= enemy.damage;
    } else if (target.kind === 'building') {
      const b = target.ref;
      b.hp -= enemy.damage;
      this._updateMeshHpBar(b.mesh, b.hp, b.maxHp);

      // Bastion Wall reflects spike thorns damage!
      if (b.type === 'wall') {
        const thorns = BUILDINGS.wall.levels[b.level - 1].thorns;
        this._damageEnemy(enemy, thorns, 'buildings', '#f59e0b');
      }

      if (b.hp <= 0) {
        sound.playExplosion();
        this.world.addShake(0.45);
        this._spawnBurstParticles(b.x, 1.2, b.z, 0xe85d4a, 14);
        const wasHq = b.type === 'hq';
        this._removeBuilding(b.padId);
        if (wasHq) {
          this._finishRun(false);
        } else {
          this.cb.onToast?.(`A ${BUILDINGS[b.type].name} was destroyed!`);
        }
      }
    }
  }

  _damagePlayer(amount) {
    if (this.player.invulnTimer > 0 || this.player.titanActiveTimer > 0) return;
    this.player.hp -= amount;
    this.player.invulnTimer = 0.42;
    sound.playDamage();
    this.world.addShake(0.28);
    this._spawnFloatingText(
      this.player.pos.clone().add(new THREE.Vector3(0, 2.3, 0)),
      `-${Math.round(amount)}`,
      '#ff5c6c'
    );
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this._finishRun(false);
    }
  }

  // ---- BOSS SPECIAL ATTACKS (Sweeping Laser + Shockwave Slam!) ----

  _triggerBossSpecial(boss) {
    const pattern = boss.template.bossPattern;
    const useLaser = pattern === 'laser' || (pattern === 'hybrid' && Math.random() < 0.6);

    if (useLaser) {
      boss.bossAbilityCd = 6.2;
      const startAng = Math.atan2(this.player.pos.x - boss.pos.x, this.player.pos.z - boss.pos.z) - 0.55;
      const beamLen = 28;
      const beamGeo = new THREE.BoxGeometry(0.35, 0.25, beamLen);
      beamGeo.translate(0, 0, beamLen / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xff99aa,
        transparent: true,
        opacity: 0.45,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.set(boss.pos.x, 1.15, boss.pos.z);
      beamMesh.rotation.y = startAng;
      this.dynamicGroup.add(beamMesh);

      this.bossLasers.push({
        boss,
        mesh: beamMesh,
        angle: startAng,
        sweepSpeed: 0.72,
        length: beamLen,
        telegraphTimer: 1.15,
        activeTimer: 1.75,
        damageTick: 0,
      });
      this.cb.onBossTelegraph?.(true);
      sound.playBossWarn();
    } else {
      // Scrap Juggernaut / Apex Ground Slam Shockwave
      boss.bossAbilityCd = 5.4;
      const slamPos = boss.pos.clone();
      const slamRadius = 7.5;
      this._spawnRingEffect(slamPos.x, slamPos.z, slamRadius * 0.9, slamRadius, 0xff6b35, 0.95);
      this.effects.push({
        mesh: null,
        age: 0,
        duration: 0.95,
        update: () => {},
        onDone: () => {
          sound.playExplosion();
          this.world.addShake(0.55);
          this._spawnRingEffect(slamPos.x, slamPos.z, 0.5, slamRadius, 0xff4422, 0.45);
          if (this.player.pos.distanceTo(slamPos) < slamRadius) {
            this._damagePlayer(boss.damage * 1.15);
          }
          // Apex Hound also summons 2 fast Scrap Hounds
          if (pattern === 'hybrid') {
            this._spawnEnemy('scrapHound');
            this._spawnEnemy('scrapHound');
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

        // Check line-segment distance to Cat Hero so manual dodging works cleanly!
        l.damageTick -= dt;
        if (l.damageTick <= 0) {
          const dirX = Math.sin(l.angle);
          const dirZ = Math.cos(l.angle);
          const px = this.player.pos.x - l.boss.pos.x;
          const pz = this.player.pos.z - l.boss.pos.z;
          const proj = px * dirX + pz * dirZ;
          if (proj > 0 && proj < l.length) {
            const perp = Math.abs(px * dirZ - pz * dirX);
            if (perp < 1.1) {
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

    if (this.bossLasers.length === 0) {
      this.cb.onBossTelegraph?.(false);
    }
  }

  _clearBossLasers() {
    this.bossLasers.forEach((l) => this.dynamicGroup.remove(l.mesh));
    this.bossLasers = [];
    this.cb.onBossTelegraph?.(false);
  }

  // ---- ROGUELIKE SKILLS EXECUTION ----

  _getElementSynergyMult(element) {
    const weaponMult = 1 + this.meta.armory.weapon * 0.14;
    const compMult = this.companion?.def.element === element ? 1.25 : 1.0;
    return weaponMult * compMult;
  }

  _updateSkills(dt) {
    // 1. Flame Strike
    const flameLvl = this.skills.flameStrike ?? 0;
    if (flameLvl > 0 && this.enemies.length > 0) {
      const stat = SKILLS.flameStrike.levelStats[flameLvl - 1];
      this.skillTimers.flameStrike -= dt;
      if (this.skillTimers.flameStrike <= 0) {
        this.skillTimers.flameStrike = stat.cooldown;
        const dmg = stat.damage * this._getElementSynergyMult('burning');
        const targets = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, stat.count);
        sound.playExplosion();
        targets.forEach((t) => {
          const pos = t.pos.clone();
          this._spawnFlamePillar(pos.x, pos.z, stat.radius);
          for (const e of this.enemies) {
            if (e.pos.distanceTo(pos) <= stat.radius + e.radius) {
              this._damageEnemy(e, dmg, 'skills', '#fb923c');
            }
          }
        });
      }
    }

    // 2. Focused Laser (Boss Melter!)
    const laserLvl = this.skills.focusedLaser ?? 0;
    if (laserLvl > 0 && this.enemies.length > 0) {
      const stat = SKILLS.focusedLaser.levelStats[laserLvl - 1];
      this.skillTimers.focusedLaser -= dt;
      if (this.skillTimers.focusedLaser <= 0) {
        const target = this._findHighestHpEnemy(this.player.pos, 26);
        if (target) {
          this.skillTimers.focusedLaser = stat.cooldown;
          const dmg = stat.damage * this._getElementSynergyMult('lightning');
          sound.playLaser();
          this._fireFocusedLaser(this.player.pos, target.pos, stat, dmg);
        }
      }
    }

    // 3. Freezing Icicle
    const iceLvl = this.skills.freezingIcicle ?? 0;
    if (iceLvl > 0 && this.enemies.length > 0) {
      const stat = SKILLS.freezingIcicle.levelStats[iceLvl - 1];
      this.skillTimers.freezingIcicle -= dt;
      if (this.skillTimers.freezingIcicle <= 0) {
        const target = this._findNearestEnemy(this.player.pos, 22);
        if (target) {
          this.skillTimers.freezingIcicle = stat.cooldown;
          sound.playFrost();
          const dmg = stat.damage * this._getElementSynergyMult('frost');
          const baseAng = Math.atan2(target.pos.x - this.player.pos.x, target.pos.z - this.player.pos.z);
          for (let i = 0; i < stat.count; i++) {
            const ang = baseAng + (i - (stat.count - 1) / 2) * 0.24;
            this._spawnProjectile({
              x: this.player.pos.x,
              y: 1.0,
              z: this.player.pos.z,
              vx: Math.sin(ang) * 23,
              vz: Math.cos(ang) * 23,
              damage: dmg,
              pierce: 3,
              freeze: stat.freeze,
              color: 0x38bdf8,
              radius: 0.3,
              source: 'skills',
              life: 1.25,
            });
          }
        }
      }
    }

    // 4. Meteor Yarn-Bomb
    const metLvl = this.skills.meteorShower ?? 0;
    if (metLvl > 0 && this.enemies.length > 0) {
      const stat = SKILLS.meteorShower.levelStats[metLvl - 1];
      this.skillTimers.meteorShower -= dt;
      if (this.skillTimers.meteorShower <= 0) {
        this.skillTimers.meteorShower = stat.cooldown;
        const dmg = stat.damage * this._getElementSynergyMult('burning');
        const picks = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, stat.count);
        picks.forEach((t) => this._dropMeteor(t.pos.clone(), stat.radius, dmg));
      }
    }

    // 5. Spinning Saw Discs
    const bladeLvl = this.skills.spinningBlade ?? 0;
    if (bladeLvl > 0 && this.bladeMeshes.length > 0) {
      const stat = SKILLS.spinningBlade.levelStats[bladeLvl - 1];
      this.bladeAngle += stat.speed * dt;
      const dmg = stat.damage * this._getElementSynergyMult('physical');
      this.bladeMeshes.forEach((disc, idx) => {
        const ang = this.bladeAngle + (idx / this.bladeMeshes.length) * Math.PI * 2;
        const bx = this.player.pos.x + Math.cos(ang) * stat.radius;
        const bz = this.player.pos.z + Math.sin(ang) * stat.radius;
        disc.position.set(bx, 1.05, bz);
        disc.rotation.y += dt * 14;

        for (const e of this.enemies) {
          if (e._bladeHitCd > 0) continue;
          const d = Math.hypot(e.pos.x - bx, e.pos.z - bz);
          if (d < e.radius + 0.72) {
            e._bladeHitCd = 0.28;
            this._damageEnemy(e, dmg, 'skills', '#e2e8f0');
            if (stat.knockback && !e.isBoss) {
              const push = e.pos.clone().sub(this.player.pos).normalize().multiplyScalar(1.3);
              e.pos.add(push);
            }
          }
        }
      });
      for (const e of this.enemies) {
        if (e._bladeHitCd > 0) e._bladeHitCd -= dt;
      }
    }

    // 6. Angry Volt Kittens
    const voltLvl = this.skills.angryKittens ?? 0;
    if (voltLvl > 0 && this.voltDrones.length > 0) {
      const stat = SKILLS.angryKittens.levelStats[voltLvl - 1];
      const dmg = stat.damage * this._getElementSynergyMult('lightning');
      this.voltDrones.forEach((d) => {
        const ang = this.elapsed * 2.1 + d.angleOffset;
        d.mesh.position.set(
          this.player.pos.x + Math.cos(ang) * 3.0,
          2.05 + Math.sin(this.elapsed * 5 + d.angleOffset) * 0.25,
          this.player.pos.z + Math.sin(ang) * 3.0
        );
        d.mesh.rotation.y = -ang;
        d.cooldown -= dt;
        if (d.cooldown <= 0 && this.enemies.length > 0) {
          const target = this._findNearestEnemy(d.mesh.position, 14);
          if (target) {
            d.cooldown = stat.cooldown;
            sound.playEmp();
            this._chainLightning(d.mesh.position, target, stat.chains, dmg, 'skills');
          }
        }
      });
    }
  }

  _fireFocusedLaser(origin, targetPos, stat, damage) {
    const dir = new THREE.Vector3(targetPos.x - origin.x, 0, targetPos.z - origin.z).normalize();
    const len = 28;
    const beamGeo = new THREE.BoxGeometry(stat.width, stat.width, len);
    beamGeo.translate(0, 0, len / 2);
    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
    );
    beam.position.set(origin.x, 1.15, origin.z);
    beam.rotation.y = Math.atan2(dir.x, dir.z);
    this.dynamicGroup.add(beam);

    // Damage all enemies along the beam line!
    for (const e of this.enemies) {
      const px = e.pos.x - origin.x;
      const pz = e.pos.z - origin.z;
      const proj = px * dir.x + pz * dir.z;
      if (proj > 0 && proj < len) {
        const perp = Math.abs(px * dir.z - pz * dir.x);
        if (perp < e.radius + stat.width * 0.9) {
          this._damageEnemy(e, damage, 'skills', '#fde047');
          if (stat.explode) {
            this._spawnRingEffect(e.pos.x, e.pos.z, 0.3, 3.2, 0xfacc15, 0.35);
            for (const other of this.enemies) {
              if (other !== e && other.pos.distanceTo(e.pos) < 3.2) {
                this._damageEnemy(other, damage * 0.45, 'skills', '#fde047');
              }
            }
          }
        }
      }
    }

    this.effects.push({
      mesh: beam,
      age: 0,
      duration: 0.32,
      update: (t) => {
        beam.material.opacity = 1 - t;
        beam.scale.x = 1 - t * 0.7;
      },
    });
  }

  _chainLightning(startPos, firstTarget, chains, damage, source) {
    const hitSet = new Set();
    let currentPos = startPos.clone();
    let currentTarget = firstTarget;

    for (let step = 0; step < chains && currentTarget; step++) {
      hitSet.add(currentTarget);
      this._damageEnemy(currentTarget, damage, source, '#facc15');
      this._spawnLightningBolt(currentPos, currentTarget.pos);

      currentPos = currentTarget.pos.clone();
      let nextBest = null;
      let nextDist = 8.5;
      for (const e of this.enemies) {
        if (hitSet.has(e) || e.hp <= 0) continue;
        const d = e.pos.distanceTo(currentPos);
        if (d < nextDist) {
          nextDist = d;
          nextBest = e;
        }
      }
      currentTarget = nextBest;
    }
  }

  _dropMeteor(targetPos, radius, damage) {
    this._spawnRingEffect(targetPos.x, targetPos.z, radius * 0.88, radius, 0xf97316, 0.65);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75, 0),
      new THREE.MeshBasicMaterial({ color: 0xff6b2b })
    );
    rock.position.set(targetPos.x + 5, 16, targetPos.z - 5);
    this.dynamicGroup.add(rock);

    this.effects.push({
      mesh: rock,
      age: 0,
      duration: 0.62,
      update: (t) => {
        rock.position.x = THREE.MathUtils.lerp(targetPos.x + 5, targetPos.x, t);
        rock.position.y = THREE.MathUtils.lerp(16, 0.6, t * t);
        rock.position.z = THREE.MathUtils.lerp(targetPos.z - 5, targetPos.z, t);
        rock.rotation.x += 0.25;
      },
      onDone: () => {
        sound.playExplosion();
        this.world.addShake(0.32);
        this._spawnRingEffect(targetPos.x, targetPos.z, 0.5, radius, 0xff5722, 0.42);
        this._spawnBurstParticles(targetPos.x, 0.9, targetPos.z, 0xff7b29, 10);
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

    this.projectiles.push({
      ...cfg,
      mesh,
      pos: mesh.position,
      pierceLeft: cfg.pierce ?? 0,
      hitIds: new Set(),
    });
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
          const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
          if (d < e.radius + p.radius + 0.22) {
            p.hitIds.add(e);
            if (p.aoeRadius) {
              sound.playExplosion();
              this._spawnRingEffect(p.pos.x, p.pos.z, 0.3, p.aoeRadius, p.color, 0.35);
              for (const other of this.enemies) {
                if (other.pos.distanceTo(p.pos) <= p.aoeRadius + other.radius) {
                  this._damageEnemy(other, p.damage, p.source, '#fb923c');
                }
              }
              remove = true;
              break;
            } else {
              this._damageEnemy(e, p.damage, p.source, p.freeze ? '#38bdf8' : '#fef08a');
              if (p.freeze) {
                e.freezeTimer = Math.max(e.freezeTimer, p.freeze);
                e.slowTimer = Math.max(e.slowTimer, 2.2);
                e.slowFactor = Math.min(e.slowFactor, 0.55);
              }
              if (p.pierceLeft > 0) {
                p.pierceLeft -= 1;
              } else {
                remove = true;
                break;
              }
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
    if (this.damageStats[sourceKey] !== undefined) {
      this.damageStats[sourceKey] += dmg;
    }

    this._updateMeshHpBar(enemy.mesh, enemy.hp, enemy.maxHp);

    // Floating damage number (throttled slightly for cleanliness)
    if (enemy.isBoss || Math.random() < 0.55) {
      this._spawnFloatingText(
        enemy.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, enemy.isBoss ? 3.8 : 1.9, 0)),
        `${dmg}`,
        floatColor
      );
    }

    if (enemy.hp <= 0) {
      this._onEnemyKilled(enemy);
    }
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
      this.world.addShake(0.7);
      this._spawnRingEffect(enemy.pos.x, enemy.pos.z, 1.0, 9.5, 0xfde047, 0.7);
      this._spawnFloatingText(enemy.pos.clone().add(new THREE.Vector3(0, 3.5, 0)), 'BOSS DEFEATED!', '#fde047');
    }

    // Charge Mecha-Cat Titan Ultimate
    const titanGain = (enemy.isBoss ? 45 : 3.2) * (1 + this.meta.armory.boots * 0.12);
    this.player.titanCharge = Math.min(100, this.player.titanCharge + titanGain);

    this._spawnBurstParticles(enemy.pos.x, 0.9, enemy.pos.z, enemy.template.color, enemy.isBoss ? 22 : 6);

    // Drop XP Gem + Gold Coin
    this._spawnPickup('xp', enemy.pos.x, enemy.pos.z, enemy.template.xp);
    if (enemy.isBoss || Math.random() < 0.55) {
      this._spawnPickup('gold', enemy.pos.x + 0.5, enemy.pos.z - 0.4, enemy.template.gold);
    }
  }

  _spawnPickup(kind, x, z, value) {
    const isXp = kind === 'xp';
    const mesh = new THREE.Mesh(
      isXp ? new THREE.OctahedronGeometry(0.28, 0) : new THREE.CylinderGeometry(0.26, 0.26, 0.1, 10),
      new THREE.MeshBasicMaterial({ color: isXp ? 0x2dd4bf : 0xfacc15 })
    );
    mesh.position.set(x, 0.45, z);
    if (!isXp) mesh.rotation.x = Math.PI / 2;
    this.dynamicGroup.add(mesh);

    this.pickups.push({ kind, mesh, pos: mesh.position, value });
  }

  _updatePickups(dt) {
    const magnetRange = 6.2;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 3.5;
      const dx = this.player.pos.x - p.pos.x;
      const dz = this.player.pos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < magnetRange) {
        const pull = 16 * dt;
        p.pos.x += (dx / Math.max(0.01, dist)) * pull;
        p.pos.z += (dz / Math.max(0.01, dist)) * pull;
      }

      if (dist < 1.15) {
        if (p.kind === 'xp') {
          sound.playXp();
          this._gainXp(p.value, false);
        } else {
          sound.playCoin();
          this.gold += p.value;
          this._spawnFloatingText(
            this.player.pos.clone().add(new THREE.Vector3(0, 2.2, 0)),
            `+${p.value}🪙`,
            '#fde047'
          );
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
        const s = THREE.MathUtils.lerp(startR, endR, t);
        mesh.scale.setScalar(s);
        mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  _spawnFlamePillar(x, z, radius) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.55, radius * 0.85, 5.5, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff6b2b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    mesh.position.set(x, 2.7, z);
    this.dynamicGroup.add(mesh);
    this._spawnRingEffect(x, z, 0.5, radius, 0xff922b, 0.4);

    this.effects.push({
      mesh,
      age: 0,
      duration: 0.45,
      update: (t) => {
        mesh.rotation.y += 0.2;
        mesh.scale.set(1 + t * 0.25, 1 - t * 0.35, 1 + t * 0.25);
        mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  _spawnLightningBolt(fromPos, toPos) {
    const points = [
      new THREE.Vector3(fromPos.x, 1.3, fromPos.z),
      new THREE.Vector3(
        (fromPos.x + toPos.x) * 0.5 + (Math.random() - 0.5) * 0.9,
        1.7,
        (fromPos.z + toPos.z) * 0.5 + (Math.random() - 0.5) * 0.9
      ),
      new THREE.Vector3(toPos.x, 1.0, toPos.z),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 1 }));
    this.dynamicGroup.add(line);

    this.effects.push({
      mesh: line,
      age: 0,
      duration: 0.22,
      update: (t) => {
        line.material.opacity = 1 - t;
      },
    });
  }

  _spawnBurstParticles(x, y, z, color, count) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
      );
      m.position.set(x, y, z);
      const vx = (Math.random() - 0.5) * 8;
      const vy = 2.5 + Math.random() * 5;
      const vz = (Math.random() - 0.5) * 8;
      this.dynamicGroup.add(m);

      this.effects.push({
        mesh: m,
        age: 0,
        duration: 0.42,
        update: (t, dt) => {
          m.position.x += vx * dt;
          m.position.y += (vy - 12 * t) * dt;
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

  _updateMeshHpBar(mesh, hp, maxHp) {
    const u = mesh?.userData;
    if (!u || !u.hpGroup) return;
    const ratio = THREE.MathUtils.clamp(hp / maxHp, 0, 1);
    u.hpGroup.visible = ratio < 0.995 && ratio > 0;
    u.hpFill.scale.x = Math.max(0.001, ratio);
    u.hpFill.position.x = -u.hpBarW * (1 - ratio) * 0.5;
  }

  _spawnFloatingText(worldPos, text, color) {
    const screen = this.world.projectToScreen(worldPos);
    if (!screen.visible) return;
    this.cb.onFloatingText?.(screen.x, screen.y, text, color);
  }

  _findNearestEnemy(origin, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  _findHighestHpEnemy(origin, maxRange) {
    let best = null;
    let bestHp = -1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (d <= maxRange && e.hp > bestHp) {
        bestHp = e.hp;
        best = e;
      }
    }
    return best;
  }

  getHudSnapshot() {
    const hq = this.buildings.get('hq');
    const totalWave = this.wave ? this.wave.totalEnemies + (this.wave.boss ? 1 : 0) : 1;
    const remaining = this.wave
      ? Math.max(0, (this.wave.totalEnemies - this.waveSpawned) + this.enemies.length + (this.wave.boss && !this.bossSpawned ? 1 : 0))
      : 0;

    return {
      state: this.state,
      night: this.night,
      gold: this.gold,
      dailyIncome: this.getDailyGoldIncome(),
      kills: this.kills,
      hqHp: hq ? Math.ceil(hq.hp) : 0,
      hqMaxHp: hq ? Math.ceil(hq.maxHp) : 550,
      heroHp: this.player ? Math.ceil(this.player.hp) : 150,
      heroMaxHp: this.player ? Math.ceil(this.player.maxHp) : 150,
      heroLevel: this.player?.level ?? 1,
      heroXpRatio: this.player ? this.player.xp / this.player.xpNeeded : 0,
      titanCharge: Math.floor(this.player?.titanCharge ?? 0),
      titanActive: (this.player?.titanActiveTimer ?? 0) > 0,
      dashReady: (this.player?.dashCooldown ?? 0) <= 0,
      waveProgress: this.state === 'night' ? Math.min(1, 1 - remaining / totalWave) : 1,
      waveRemaining: remaining,
      hasBossThisNight: Boolean(getWaveConfig(this.night).boss),
      activeBoss: this.activeBoss
        ? {
            name: this.activeBoss.template.name,
            hp: Math.max(0, Math.ceil(this.activeBoss.hp)),
            maxHp: Math.ceil(this.activeBoss.maxHp),
          }
        : null,
      skills: { ...this.skills },
      companion: this.companion?.def ?? null,
    };
  }
}
