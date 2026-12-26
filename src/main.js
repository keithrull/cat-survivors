import './style.css';
import {
  BUILDINGS,
  BUILDABLE_IDS,
  COMPANIONS,
  ARMORY_ITEMS,
  ELEMENTS,
  SKILLS,
} from './game/constants.js';
import { GameEngine } from './game/GameEngine.js';
import { sound } from './game/audio.js';

// ---- DOM REFERENCES ----
const $ = (id) => document.getElementById(id);

const canvasContainer = $('canvas-container');
const floatingLayer = $('floating-layer');

const titleScreen = $('title-screen');
const hudTop = $('hud-top');
const hudBottom = $('hud-bottom');
const bossHud = $('boss-hud');
const bossNameEl = $('boss-name');
const bossHpNumEl = $('boss-hp-num');
const bossBarFill = $('boss-bar-fill');
const bossTelegraphHint = $('boss-telegraph-hint');

const dayBanner = $('day-banner');
const dayBannerText = $('day-banner-text');

const phaseBadge = $('phase-badge');
const phaseIcon = $('phase-icon');
const phaseLabel = $('phase-label');
const waveTitle = $('wave-title');
const waveBarFill = $('wave-bar-fill');
const bossBadge = $('boss-badge');

const hqHpText = $('hq-hp-text');
const hqHpFill = $('hq-hp-fill');
const goldValue = $('gold-value');
const goldIncome = $('gold-income');
const killsValue = $('kills-value');

const heroLevelEl = $('hero-level');
const heroNameTag = $('hero-name-tag');
const heroHpText = $('hero-hp-text');
const heroHpFill = $('hero-hp-fill');
const heroXpFill = $('hero-xp-fill');
const skillsDock = $('skills-dock');

const btnTitan = $('btn-titan');
const titanFill = $('titan-fill');
const titanPct = $('titan-pct');
const btnDash = $('btn-dash');
const btnStartNight = $('btn-start-night');

const buildPanel = $('build-panel');
const buildPadTag = $('build-pad-tag');
const buildPanelTitle = $('build-panel-title');
const buildOptionsGrid = $('build-options-grid');

const skillModal = $('skill-modal');
const skillModalTitle = $('skill-modal-title');
const skillCardsContainer = $('skill-cards-container');

const pauseModal = $('pause-modal');
const summaryModal = $('summary-modal');

const pawCoinsBank = $('paw-coins-bank');
const companionGrid = $('companion-grid');
const armoryGrid = $('armory-grid');

let currentSkillChoices = [];
let toastTimer = null;

// ---- ENGINE INITIALIZATION ----
const engine = new GameEngine(canvasContainer, {
  onRunStarted() {
    titleScreen.classList.add('hidden');
    summaryModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    skillModal.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    if ('ontouchstart' in window) {
      $('touch-joystick').classList.remove('hidden');
    }
  },

  onTitleReturn() {
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    bossHud.classList.add('hidden');
    dayBanner.classList.add('hidden');
    buildPanel.classList.add('hidden');
    pauseModal.classList.add('hidden');
    summaryModal.classList.add('hidden');
    skillModal.classList.add('hidden');
    $('touch-joystick').classList.add('hidden');
    titleScreen.classList.remove('hidden');
    renderTitleMenus();
  },

  onPhaseChange(phase, night, waveCfg) {
    if (phase === 'day') {
      phaseBadge.classList.remove('is-night');
      phaseIcon.textContent = '☀️';
      phaseLabel.textContent = `DAY ${night}`;
      waveTitle.textContent = 'BUILD & FORTIFY';
      btnStartNight.classList.remove('hidden');
      btnDash.classList.add('hidden');
      bossHud.classList.add('hidden');
      bossBadge.classList.toggle('hidden', !(waveCfg && waveCfg.boss));
    } else {
      phaseBadge.classList.add('is-night');
      phaseIcon.textContent = '🌙';
      phaseLabel.textContent = `NIGHT ${night}`;
      waveTitle.textContent = waveCfg?.boss ? 'BOSS SIEGE' : 'HORDE INVASION';
      btnStartNight.classList.add('hidden');
      btnDash.classList.remove('hidden');
      buildPanel.classList.add('hidden');
      bossBadge.classList.toggle('hidden', !(waveCfg && waveCfg.boss));
    }
  },

  onHudUpdate(snap) {
    hqHpText.textContent = `${snap.hqHp} / ${snap.hqMaxHp}`;
    hqHpFill.style.width = `${Math.max(0, Math.min(100, (snap.hqHp / Math.max(1, snap.hqMaxHp)) * 100))}%`;

    goldValue.textContent = `${snap.gold}`;
    goldIncome.textContent = `+${snap.dailyIncome}/day`;
    killsValue.textContent = `${snap.kills}`;

    heroLevelEl.textContent = `LV ${snap.heroLevel}`;
    heroNameTag.textContent = snap.companion
      ? `STRIKER CAT + ${snap.companion.name.toUpperCase()}`
      : 'STRIKER CAT';
    heroHpText.textContent = `${snap.heroHp} / ${snap.heroMaxHp}`;
    heroHpFill.style.width = `${Math.max(0, Math.min(100, (snap.heroHp / Math.max(1, snap.heroMaxHp)) * 100))}%`;
    heroXpFill.style.width = `${Math.max(0, Math.min(100, snap.heroXpRatio * 100))}%`;

    if (snap.state === 'night') {
      waveTitle.textContent = `${snap.waveRemaining} HOSTILES LEFT`;
      waveBarFill.style.width = `${Math.round(snap.waveProgress * 100)}%`;
    } else {
      waveBarFill.style.width = '100%';
    }

    // Titan meter
    titanPct.textContent = snap.titanActive ? 'ACTIVE!' : `${snap.titanCharge}%`;
    titanFill.style.width = `${snap.titanActive ? 100 : snap.titanCharge}%`;
    btnTitan.disabled = !(snap.state === 'night' && snap.titanCharge >= 100 && !snap.titanActive);

    btnDash.classList.toggle('cooldown', !snap.dashReady);

    // Boss bar
    if (snap.activeBoss) {
      bossHud.classList.remove('hidden');
      bossNameEl.textContent = snap.activeBoss.name;
      bossHpNumEl.textContent = `${snap.activeBoss.hp} / ${snap.activeBoss.maxHp}`;
      bossBarFill.style.width = `${Math.max(0, (snap.activeBoss.hp / snap.activeBoss.maxHp) * 100)}%`;
    } else {
      bossHud.classList.add('hidden');
    }

    renderSkillsDock(snap.skills);
  },

  onBossTelegraph(active) {
    bossTelegraphHint.classList.toggle('hidden', !active);
  },

  onPadSelected(padId, padInfo, existingBuilding, gold) {
    renderBuildPanel(padId, padInfo, existingBuilding, gold);
  },

  onPadClosed() {
    buildPanel.classList.add('hidden');
  },

  onSkillDraft(choices, newLevel) {
    currentSkillChoices = choices;
    skillModalTitle.textContent = `Hero reached Level ${newLevel} — pick a card (Keys 1–3)`;
    skillCardsContainer.innerHTML = '';

    choices.forEach((c, idx) => {
      const elInfo = ELEMENTS[c.def.element];
      const card = document.createElement('button');
      card.className = `skill-card${c.isAwakening ? ' awakening' : ''}`;
      card.innerHTML = `
        <div class="skill-card-top">
          <div class="skill-icon-big">${c.def.icon}</div>
          <span class="skill-lvl-tag">${c.isAwakening ? '★ AWAKEN LV 6' : c.curLvl === 0 ? 'NEW LV 1' : `LV ${c.curLvl} → ${c.nextLvl}`}</span>
        </div>
        <h3>${c.isAwakening ? c.def.evolvedName : c.def.name}</h3>
        <span class="el-pill" style="color:${elInfo.color}; align-self:flex-start">${elInfo.icon} ${elInfo.label}</span>
        <p class="skill-card-desc">${c.isAwakening ? c.def.evolvedDesc : c.def.desc}</p>
        <div class="skill-card-stat">${c.statPreview}</div>
        ${c.hasSynergy ? `<div class="synergy-tag">✦ +25% Companion Elemental Synergy</div>` : ''}
        <div class="skill-key-hint">Press <kbd>${idx + 1}</kbd> or click</div>
      `;
      card.addEventListener('click', () => engine.chooseSkill(c.id));
      skillCardsContainer.appendChild(card);
    });

    skillModal.classList.remove('hidden');
  },

  onSkillChosen() {
    skillModal.classList.add('hidden');
    currentSkillChoices = [];
  },

  onPauseChange(paused) {
    pauseModal.classList.toggle('hidden', !paused);
  },

  onRunSummary(data) {
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    bossHud.classList.add('hidden');
    dayBanner.classList.add('hidden');
    buildPanel.classList.add('hidden');

    const badge = $('summary-badge');
    badge.textContent = data.victory ? 'VICTORY' : 'BASE FALLEN';
    badge.classList.toggle('defeat', !data.victory);

    $('summary-title').textContent = data.victory ? 'WASTELAND SECURED!' : 'OVERRUN IN THE DARK';
    $('summary-subtitle').textContent = data.victory
      ? 'You survived all 10 Nights and defeated the Apex Wasteland Hound!'
      : 'Spend your Paw Coins in the Armory to grow permanently stronger for your next run.';

    $('sum-nights').textContent = `${data.nightsSurvived}`;
    $('sum-kills').textContent = `${data.kills}`;
    $('sum-level').textContent = `${data.level}`;
    $('sum-coins').textContent = `+${data.coinsEarned}`;

    const continueBtn = $('btn-continue-endless');
    continueBtn.classList.toggle('hidden', !data.canContinueEndless);

    // Damage Contribution Breakdown (inspired by Duck Survival post-battle report)
    const entries = [
      { label: '🐱 Protagonist Cat', val: data.damageStats.protagonist, color: '#f4a635' },
      { label: '✨ Roguelike Skills', val: data.damageStats.skills, color: '#df5b2f' },
      { label: '🔫 Turrets & Buildings', val: data.damageStats.buildings, color: '#2dd4bf' },
      { label: '🐾 Companion Hero', val: data.damageStats.companion, color: '#38bdf8' },
    ];
    const total = Math.max(1, entries.reduce((acc, e) => acc + e.val, 0));
    const barsEl = $('damage-bars');
    barsEl.innerHTML = '';
    entries.forEach((e) => {
      const pct = Math.round((e.val / total) * 100);
      const row = document.createElement('div');
      row.innerHTML = `
        <div class="dmg-row-head">
          <span>${e.label}</span>
          <strong>${e.val.toLocaleString()} (${pct}%)</strong>
        </div>
        <div class="dmg-track">
          <div class="dmg-fill" style="width:${pct}%; background:${e.color}"></div>
        </div>
      `;
      barsEl.appendChild(row);
    });

    summaryModal.classList.remove('hidden');
  },

  onToast(msg) {
    dayBannerText.textContent = msg;
    dayBanner.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (engine.state === 'night') {
        dayBanner.classList.add('hidden');
      }
    }, 4200);
  },

  onFloatingText(x, y, text, color) {
    const el = document.createElement('div');
    el.className = 'float-num';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    floatingLayer.appendChild(el);
    setTimeout(() => el.remove(), 860);
  },
});

// ---- UI RENDERERS ----

let lastSkillsKey = '';
function renderSkillsDock(skillsMap) {
  const key = JSON.stringify(skillsMap);
  if (key === lastSkillsKey) return;
  lastSkillsKey = key;

  skillsDock.innerHTML = '';
  Object.entries(skillsMap).forEach(([id, lvl]) => {
    const def = SKILLS[id];
    const chip = document.createElement('div');
    chip.className = `skill-chip${lvl >= def.maxLevel ? ' awakened' : ''}`;
    chip.title = `${lvl >= def.maxLevel ? def.evolvedName : def.name} (Lv.${lvl}/${def.maxLevel})`;
    chip.innerHTML = `
      <span>${def.icon}</span>
      <span class="skill-chip-lvl">${lvl >= def.maxLevel ? 'MAX' : `L${lvl}`}</span>
    `;
    skillsDock.appendChild(chip);
  });
}

function renderBuildPanel(padId, padInfo, existing, gold) {
  buildPadTag.textContent = padInfo?.label || 'BUILD PAD';
  buildOptionsGrid.innerHTML = '';

  if (!existing) {
    buildPanelTitle.textContent = 'Construct Structure';
    BUILDABLE_IDS.forEach((typeId) => {
      const def = BUILDINGS[typeId];
      const cost = def.levels[0].cost;
      const btn = document.createElement('button');
      btn.className = 'build-opt-btn';
      btn.disabled = gold < cost;
      btn.innerHTML = `
        <div class="build-opt-icon">${def.icon}</div>
        <div class="build-opt-info">
          <div class="build-opt-title">${def.name}</div>
          <div class="build-opt-desc">${def.desc}</div>
        </div>
        <div class="build-opt-cost">${cost} 🪙</div>
      `;
      btn.addEventListener('click', () => engine.buildOnPad(padId, typeId));
      buildOptionsGrid.appendChild(btn);
    });
  } else {
    const def = BUILDINGS[existing.type];
    buildPanelTitle.textContent = `${def.name} (Lv. ${existing.level})`;

    // Upgrade button
    if (existing.level < def.maxLevel) {
      const next = def.levels[existing.level];
      const upBtn = document.createElement('button');
      upBtn.className = 'build-opt-btn';
      upBtn.disabled = gold < next.cost;
      const bonusLine = next.dailyGold
        ? `Daily Gold → +${next.dailyGold}/day, HP → ${next.hp}`
        : next.unitHp
          ? `Squad HP → ${next.unitHp}, DMG → ${next.unitDmg}${next.isGolem ? ' (Mecha-Golem!)' : ''}`
          : next.damage
            ? `DMG → ${next.damage}, HP → ${next.hp}`
            : `HP → ${next.hp}, Thorns → ${next.thorns}`;

      upBtn.innerHTML = `
        <div class="build-opt-icon">⬆️</div>
        <div class="build-opt-info">
          <div class="build-opt-title">Upgrade to Lv. ${existing.level + 1}</div>
          <div class="build-opt-desc">${bonusLine}</div>
        </div>
        <div class="build-opt-cost">${next.cost} 🪙</div>
      `;
      upBtn.addEventListener('click', () => engine.upgradePad(padId));
      buildOptionsGrid.appendChild(upBtn);
    } else {
      const maxNote = document.createElement('div');
      maxNote.className = 'build-opt-btn';
      maxNote.style.cursor = 'default';
      maxNote.innerHTML = `
        <div class="build-opt-icon">★</div>
        <div class="build-opt-info">
          <div class="build-opt-title">Maximum Level Reached</div>
          <div class="build-opt-desc">HP: ${Math.ceil(existing.hp)} / ${Math.ceil(existing.maxHp)}</div>
        </div>
      `;
      buildOptionsGrid.appendChild(maxNote);
    }

    // Repair button if damaged
    if (existing.hp < existing.maxHp - 1) {
      const missingRatio = (existing.maxHp - existing.hp) / existing.maxHp;
      const repCost = Math.max(8, Math.round(missingRatio * 35));
      const repBtn = document.createElement('button');
      repBtn.className = 'build-opt-btn';
      repBtn.disabled = gold < repCost;
      repBtn.innerHTML = `
        <div class="build-opt-icon">🔧</div>
        <div class="build-opt-info">
          <div class="build-opt-title">Repair Structure</div>
          <div class="build-opt-desc">Restore HP from ${Math.ceil(existing.hp)} to ${Math.ceil(existing.maxHp)}</div>
        </div>
        <div class="build-opt-cost">${repCost} 🪙</div>
      `;
      repBtn.addEventListener('click', () => engine.repairPad(padId));
      buildOptionsGrid.appendChild(repBtn);
    }

    // Salvage button (non-HQ)
    if (padId !== 'hq') {
      let spent = 0;
      for (let i = 0; i < existing.level; i++) spent += def.levels[i].cost;
      const refund = Math.round(spent * 0.6);
      const salBtn = document.createElement('button');
      salBtn.className = 'build-opt-btn danger-btn';
      salBtn.innerHTML = `
        <div class="build-opt-icon">♻️</div>
        <div class="build-opt-info">
          <div class="build-opt-title">Salvage Building</div>
          <div class="build-opt-desc">Clear this pad and recover 60% of Gold spent</div>
        </div>
        <div class="build-opt-cost">+${refund} 🪙</div>
      `;
      salBtn.addEventListener('click', () => engine.salvagePad(padId));
      buildOptionsGrid.appendChild(salBtn);
    }
  }

  buildPanel.classList.remove('hidden');
}

function renderTitleMenus() {
  const meta = engine.meta;
  pawCoinsBank.textContent = `${meta.pawCoins}`;

  // Companion Hero cards
  companionGrid.innerHTML = '';
  COMPANIONS.forEach((c) => {
    const unlocked = meta.unlockedCompanions.includes(c.id);
    const selected = meta.selectedCompanion === c.id;
    const elInfo = ELEMENTS[c.element];

    const card = document.createElement('button');
    card.className = `comp-card${selected ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="comp-top">
        <span class="comp-name">${c.name}</span>
        <span class="el-pill" style="color:${elInfo.color}">${elInfo.icon} ${elInfo.label}</span>
      </div>
      <div class="comp-title">${c.title}</div>
      <div class="comp-desc">${c.desc}</div>
      <div class="comp-status${unlocked ? '' : ' locked'}">
        ${selected ? '✓ DEPLOYED' : unlocked ? 'SELECT HERO' : `UNLOCK (${c.unlockCost} 🪙)`}
      </div>
    `;
    card.addEventListener('click', () => {
      sound.init();
      if (unlocked) {
        engine.selectCompanion(c.id);
        renderTitleMenus();
      } else if (engine.unlockCompanion(c.id)) {
        renderTitleMenus();
      }
    });
    companionGrid.appendChild(card);
  });

  // Armory Permanent Gear cards
  armoryGrid.innerHTML = '';
  ARMORY_ITEMS.forEach((item) => {
    const lvl = meta.armory[item.id] ?? 0;
    const maxed = lvl >= item.maxLevel;
    const cost = item.baseCost + lvl * item.costStep;

    const card = document.createElement('button');
    card.className = 'armory-card';
    card.disabled = maxed || meta.pawCoins < cost;
    card.innerHTML = `
      <div class="armory-head">
        <span class="armory-name">${item.icon} ${item.name}</span>
        <span class="armory-lvl">LV ${lvl}/${item.maxLevel}</span>
      </div>
      <div class="armory-desc">${item.desc}</div>
      <div class="armory-cost">${maxed ? '★ MAXED' : `UPGRADE • ${cost} 🪙`}</div>
    `;
    card.addEventListener('click', () => {
      sound.init();
      if (engine.upgradeArmory(item.id)) {
        renderTitleMenus();
      }
    });
    armoryGrid.appendChild(card);
  });
}

// ---- BUTTON & KEYBOARD WIRING ----

$('btn-play').addEventListener('click', () => engine.startNewRun());
$('btn-start-night').addEventListener('click', () => engine.startNight());
$('btn-titan').addEventListener('click', () => engine.triggerTitan());
$('btn-dash').addEventListener('click', () => engine.triggerDash());
$('btn-close-build').addEventListener('click', () => engine.closePadSelection());
$('btn-pause').addEventListener('click', () => engine.togglePause());
$('btn-resume').addEventListener('click', () => engine.togglePause());
$('btn-quit-run').addEventListener('click', () => engine.returnToTitle());
$('btn-play-again').addEventListener('click', () => engine.startNewRun());
$('btn-back-armory').addEventListener('click', () => engine.returnToTitle());
$('btn-continue-endless').addEventListener('click', () => {
  summaryModal.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  engine.continueEndless();
});

$('btn-mute').addEventListener('click', () => {
  sound.init();
  const muted = sound.toggleMute();
  $('btn-mute').textContent = muted ? '🔇' : '🔊';
});

window.addEventListener('keydown', (e) => {
  engine.keys.add(e.code);

  if (e.code === 'Escape') {
    if (!buildPanel.classList.contains('hidden')) {
      engine.closePadSelection();
    } else if (engine.state === 'day' || engine.state === 'night' || engine.state === 'paused') {
      engine.togglePause();
    }
    return;
  }

  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    $('btn-mute').textContent = muted ? '🔇' : '🔊';
  }

  if (engine.state === 'skillDraft') {
    if (e.code === 'Digit1' && currentSkillChoices[0]) engine.chooseSkill(currentSkillChoices[0].id);
    if (e.code === 'Digit2' && currentSkillChoices[1]) engine.chooseSkill(currentSkillChoices[1].id);
    if (e.code === 'Digit3' && currentSkillChoices[2]) engine.chooseSkill(currentSkillChoices[2].id);
    return;
  }

  if (e.code === 'KeyE' && engine.state === 'day') {
    engine.interactNearestPad();
  }
  if (e.code === 'Space') {
    if (engine.state === 'day') {
      e.preventDefault();
      engine.startNight();
    } else if (engine.state === 'night') {
      e.preventDefault();
      engine.triggerDash();
    }
  }
  if (e.code === 'KeyQ' && engine.state === 'night') {
    engine.triggerTitan();
  }
});

window.addEventListener('keyup', (e) => {
  engine.keys.delete(e.code);
});

// ---- VIRTUAL TOUCH JOYSTICK ----
const joyBase = document.querySelector('.joy-base');
const joyKnob = $('joy-knob');
let joyActiveId = null;

if (joyBase) {
  const updateJoy = (clientX, clientY) => {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    engine.joyVec.x = dx / maxR;
    engine.joyVec.y = dy / maxR;
  };

  joyBase.addEventListener('pointerdown', (e) => {
    joyActiveId = e.pointerId;
    joyBase.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId === joyActiveId) updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId === joyActiveId) {
      joyActiveId = null;
      joyKnob.style.transform = 'translate(-50%, -50%)';
      engine.joyVec.x = 0;
      engine.joyVec.y = 0;
    }
  };
  joyBase.addEventListener('pointerup', resetJoy);
  joyBase.addEventListener('pointercancel', resetJoy);
}

// Render initial title screen menus
renderTitleMenus();
