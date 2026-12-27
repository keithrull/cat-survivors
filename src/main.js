import './style.css';
import {
  BUILDINGS,
  HEROES,
  GEAR_SLOTS,
  ELEMENTS,
  SKILLS,
} from './game/constants.js';
import { GameEngine } from './game/GameEngine.js';
import { sound } from './game/audio.js';

const $ = (id) => document.getElementById(id);

const canvasContainer = $('canvas-container');
const floatingLayer = $('floating-layer');

const titleScreen = $('title-screen');
const hudTop = $('hud-top');
const hudBottom = $('hud-bottom');
const bossHud = $('boss-hud');
const rightSkillRail = $('right-skill-rail');
const coachBubble = $('coach-bubble');
const coachText = $('coach-text');

const waveTimerEl = $('wave-timer');
const heroLevelEl = $('hero-level');
const heroXpFill = $('hero-xp-fill');
const goldValueEl = $('gold-value');
const goldIncomeEl = $('gold-income');
const waveNodesBar = $('wave-nodes-bar');
const hqHpText = $('hq-hp-text');
const hqHpFill = $('hq-hp-fill');
const hostilesPill = $('hostiles-pill');
const hostilesCount = $('hostiles-count');

const slotBuildPopup = $('slot-build-popup');
const slotIconEl = $('slot-icon');
const slotTitleEl = $('slot-title');
const slotSubEl = $('slot-sub');
const slotDescEl = $('slot-desc');
const btnSlotBuild = $('btn-slot-build');
const btnSlotLabel = $('btn-slot-label');
const btnSlotCost = $('btn-slot-cost');
const btnSlotRepair = $('btn-slot-repair');
const btnRepairCost = $('btn-repair-cost');

const btnStartNight = $('btn-start-night');
const btnTitan = $('btn-titan');
const titanFill = $('titan-fill');
const titanPct = $('titan-pct');
const btnDash = $('btn-dash');

const skillModal = $('skill-modal');
const eqAttackSlots = $('eq-attack-slots');
const eqDefenseSlots = $('eq-defense-slots');
const skillCardsContainer = $('skill-cards-container');

const pauseModal = $('pause-modal');
const summaryModal = $('summary-modal');

const banknotesVal = $('banknotes-val');
const heroGrid = $('hero-grid');
const gearGrid = $('gear-grid');

let currentSkillChoices = [];
let coachTimer = null;

function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function renderWaveNodes(currentNight) {
  const start = Math.max(1, currentNight - 1);
  const end = start + 4;
  waveNodesBar.innerHTML = '';
  for (let n = start; n <= end; n++) {
    const isBoss = n === 3 || n === 6 || n === 10 || (n > 10 && n % 3 === 0);
    const node = document.createElement('div');
    node.className = `wave-node${n < currentNight ? ' cleared' : ''}${n === currentNight ? ' current' : ''}${isBoss ? ' boss-node' : ''}`;
    node.title = isBoss ? `Night ${n} (Boss Wave)` : `Night ${n}`;
    node.textContent = isBoss ? '☠' : `${n}`;
    waveNodesBar.appendChild(node);
  }
}

let lastRailKey = '';
function renderRightSkillRail(skillsMap) {
  const key = JSON.stringify(skillsMap);
  if (key === lastRailKey) return;
  lastRailKey = key;

  rightSkillRail.innerHTML = '';
  const entries = Object.entries(skillsMap);
  const slotCount = Math.max(4, entries.length);
  for (let i = 0; i < slotCount; i++) {
    const slot = document.createElement('div');
    if (entries[i]) {
      const [id, lvl] = entries[i];
      const def = SKILLS[id];
      slot.className = `rail-slot filled${lvl >= def.maxLevel ? ' awakened' : ''}`;
      slot.title = `${lvl >= def.maxLevel ? def.evolvedName : def.name} (Lv.${lvl})`;
      slot.innerHTML = `<span>${def.icon}</span><span class="rail-lvl">${lvl >= def.maxLevel ? '★' : lvl}</span>`;
    } else {
      slot.className = 'rail-slot';
    }
    rightSkillRail.appendChild(slot);
  }
}

const engine = new GameEngine(canvasContainer, {
  onRunStarted() {
    titleScreen.classList.add('hidden');
    summaryModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    skillModal.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    rightSkillRail.classList.remove('hidden');
    lastRailKey = '';
    renderRightSkillRail({});
  },

  onTitleReturn() {
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    rightSkillRail.classList.add('hidden');
    bossHud.classList.add('hidden');
    coachBubble.classList.add('hidden');
    slotBuildPopup.classList.add('hidden');
    pauseModal.classList.add('hidden');
    summaryModal.classList.add('hidden');
    skillModal.classList.add('hidden');
    titleScreen.classList.remove('hidden');
    renderLobby();
  },

  onPhaseChange(phase, night) {
    renderWaveNodes(night);
    if (phase === 'day') {
      waveTimerEl.classList.add('hidden');
      hostilesPill.classList.add('hidden');
      btnStartNight.classList.remove('hidden');
      btnTitan.classList.add('hidden');
      btnDash.classList.add('hidden');
      bossHud.classList.add('hidden');
    } else {
      waveTimerEl.classList.remove('hidden');
      hostilesPill.classList.remove('hidden');
      btnStartNight.classList.add('hidden');
      btnTitan.classList.remove('hidden');
      btnDash.classList.remove('hidden');
      slotBuildPopup.classList.add('hidden');
    }
  },

  onHudUpdate(snap) {
    heroLevelEl.textContent = `Lv.${snap.heroLevel}`;
    heroXpFill.style.width = `${Math.max(0, Math.min(100, snap.heroXpRatio * 100))}%`;
    goldValueEl.textContent = `${snap.gold}`;
    goldIncomeEl.textContent = `+${snap.dailyIncome}/d`;

    hqHpText.textContent = `${snap.hqHp}/${snap.hqMaxHp}`;
    hqHpFill.style.width = `${Math.max(0, Math.min(100, (snap.hqHp / Math.max(1, snap.hqMaxHp)) * 100))}%`;

    if (snap.state === 'night') {
      waveTimerEl.textContent = formatTimer(snap.waveElapsed);
      hostilesCount.textContent = `${snap.waveRemaining}`;
    }

    titanPct.textContent = snap.titanActive ? 'ON!' : `${snap.titanCharge}%`;
    titanFill.style.height = `${snap.titanActive ? 100 : snap.titanCharge}%`;
    btnTitan.disabled = !(snap.state === 'night' && snap.titanCharge >= 100 && !snap.titanActive);
    btnDash.classList.toggle('cooldown', !snap.dashReady);

    if (snap.activeBoss) {
      bossHud.classList.remove('hidden');
      $('boss-name').textContent = snap.activeBoss.name;
      $('boss-hp-num').textContent = `${snap.activeBoss.hp} / ${snap.activeBoss.maxHp}`;
      $('boss-bar-fill').style.width = `${Math.max(0, (snap.activeBoss.hp / snap.activeBoss.maxHp) * 100)}%`;
    } else {
      bossHud.classList.add('hidden');
    }

    renderRightSkillRail(snap.skills);
  },

  onBossTelegraph(active) {
    $('boss-telegraph-hint').classList.toggle('hidden', !active);
  },

  onSlotSelected(slot, built, gold) {
    const def = BUILDINGS[slot.type];
    slotIconEl.textContent = def.icon;

    if (!built) {
      const cost = def.levels[0].cost;
      slotTitleEl.textContent = `${def.name} Lv.1`;
      slotSubEl.textContent = 'READY TO CONSTRUCT';
      slotDescEl.textContent = def.desc;
      btnSlotLabel.textContent = 'Build';
      btnSlotCost.textContent = `🪙 ${cost}`;
      btnSlotBuild.disabled = gold < cost;
      btnSlotBuild.classList.remove('hidden');
      btnSlotRepair.classList.add('hidden');
    } else {
      slotTitleEl.textContent = `${def.name} Lv.${built.level}`;
      if (built.level < def.maxLevel) {
        const next = def.levels[built.level];
        slotSubEl.textContent = `HP ${Math.ceil(built.hp)}/${Math.ceil(built.maxHp)} • NEXT LV.${built.level + 1}`;
        const preview = next.dailyGold
          ? `Upgrade Daily Gold → +${next.dailyGold}/day & Max HP → ${next.hp}`
          : next.unitHp
            ? `Upgrade Squad HP → ${next.unitHp}, DMG → ${next.unitDmg}${next.isGolem ? ' (Boulder Golems!)' : ''}`
            : next.damage
              ? `Upgrade DMG → ${next.damage}, Max HP → ${next.hp}`
              : next.thorns
                ? `Upgrade Wall HP → ${next.hp}, Sawtooth Thorns → ${next.thorns}`
                : `Faster Buff Orbs & Max HP → ${next.hp}`;
        slotDescEl.textContent = preview;
        btnSlotLabel.textContent = 'Upgrade';
        btnSlotCost.textContent = `🪙 ${next.cost}`;
        btnSlotBuild.disabled = gold < next.cost;
        btnSlotBuild.classList.remove('hidden');
      } else {
        slotSubEl.textContent = `MAX LEVEL • HP ${Math.ceil(built.hp)}/${Math.ceil(built.maxHp)}`;
        slotDescEl.textContent = def.desc;
        btnSlotBuild.classList.add('hidden');
      }

      if (built.hp < built.maxHp - 1) {
        const repCost = Math.max(1, Math.round(((built.maxHp - built.hp) / built.maxHp) * 4));
        btnRepairCost.textContent = `🪙 ${repCost}`;
        btnSlotRepair.disabled = gold < repCost;
        btnSlotRepair.classList.remove('hidden');
      } else {
        btnSlotRepair.classList.add('hidden');
      }
    }

    slotBuildPopup.classList.remove('hidden');
  },

  onSlotClosed() {
    slotBuildPopup.classList.add('hidden');
  },

  onSkillDraft(choices, _lvl, ownedSkills) {
    currentSkillChoices = choices;

    // Render Attack & Defense equipped skill bars above the 3 pennant cards (matching real screenshot!)
    const atkOwned = Object.entries(ownedSkills).filter(([id]) => SKILLS[id].slotType === 'attack');
    const defOwned = Object.entries(ownedSkills).filter(([id]) => SKILLS[id].slotType === 'defense');

    const fillRow = (container, list, maxSlots) => {
      container.innerHTML = '';
      for (let i = 0; i < maxSlots; i++) {
        const s = document.createElement('div');
        if (list[i]) {
          const [id, lv] = list[i];
          s.className = 'eq-slot filled';
          s.innerHTML = `<span>${SKILLS[id].icon}</span><span class="eq-slot-lvl">${lv}</span>`;
        } else {
          s.className = 'eq-slot';
        }
        container.appendChild(s);
      }
    };
    fillRow(eqAttackSlots, atkOwned, 4);
    fillRow(eqDefenseSlots, defOwned, 3);

    // Render 3 Iconic Golden-Header Pennant Skill Cards!
    skillCardsContainer.innerHTML = '';
    choices.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.className = `pennant-card${c.isAwakening ? ' awakening' : ''}`;

      // 5 Gold Stars representing Lv 1..5 (and glowing Awakened stars at Lv 6!)
      let starsHtml = '';
      for (let s = 1; s <= 5; s++) {
        const filled = c.isAwakening ? true : s <= c.nextLvl;
        starsHtml += `<span class="${filled ? 'star-on' : 'star-off'}">★</span>`;
      }

      const showHot = c.isAwakening || c.hasSynergy || c.def.hot;

      btn.innerHTML = `
        ${showHot ? `<div class="hot-ribbon">${c.isAwakening ? 'MAX!' : 'Hot'}</div>` : ''}
        <div class="pennant-inner">
          <div class="pennant-top">
            <div class="pennant-title">${c.isAwakening ? c.def.evolvedName : c.def.name}</div>
            <div class="pennant-icon-frame">${c.def.icon}</div>
            <div class="pennant-stars">${starsHtml}</div>
          </div>
          <div class="pennant-body">
            <p class="pennant-desc">${c.cardText}</p>
            ${c.hasSynergy ? `<div class="pennant-synergy">✦ +25% Hero Bond Synergy</div>` : ''}
            <div class="pennant-key">Press <kbd>${idx + 1}</kbd> or Tap</div>
          </div>
        </div>
      `;
      btn.addEventListener('click', () => engine.chooseSkill(c.id));
      skillCardsContainer.appendChild(btn);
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

  onCoachHint(msg) {
    if (!msg) {
      coachBubble.classList.add('hidden');
      return;
    }
    coachText.textContent = msg;
    coachBubble.classList.remove('hidden');
    clearTimeout(coachTimer);
    coachTimer = setTimeout(() => {
      coachBubble.classList.add('hidden');
    }, 5200);
  },

  onRunSummary(data) {
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    rightSkillRail.classList.add('hidden');
    bossHud.classList.add('hidden');
    coachBubble.classList.add('hidden');
    slotBuildPopup.classList.add('hidden');

    const badge = $('summary-badge');
    badge.textContent = data.victory ? 'VICTORY' : 'DEFEAT';
    badge.classList.toggle('defeat', !data.victory);

    $('summary-title').textContent = data.victory ? 'WASTELAND SECURED!' : 'CAMP OVERRUN';
    $('summary-subtitle').textContent = data.victory
      ? 'You survived all 10 Nights and defeated the Doomsday Titan Zombie!'
      : 'Use your Banknotes to forge stronger Gear and unlock new Cat Heroes.';

    $('sum-nights').textContent = `${data.nightsSurvived}`;
    $('sum-kills').textContent = `${data.kills}`;
    $('sum-level').textContent = `${data.level}`;
    $('sum-notes').textContent = `+${data.notesEarned} 💵`;

    $('btn-continue-endless').classList.toggle('hidden', !data.canContinueEndless);

    const entries = [
      { label: '🐱 Striker Cat', val: data.damageStats.protagonist, color: '#f59e0b' },
      { label: '⚡ Roguelike Skills', val: data.damageStats.skills, color: '#f97316' },
      { label: '🔫 Towers & Infantry', val: data.damageStats.buildings, color: '#10b981' },
      { label: '🐾 Hero Squad', val: data.damageStats.companion, color: '#38bdf8' },
    ];
    const total = Math.max(1, entries.reduce((a, b) => a + b.val, 0));
    const bars = $('damage-bars');
    bars.innerHTML = '';
    entries.forEach((e) => {
      const pct = Math.round((e.val / total) * 100);
      const row = document.createElement('div');
      row.innerHTML = `
        <div class="dmg-row-head"><span>${e.label}</span><span>${e.val.toLocaleString()} (${pct}%)</span></div>
        <div class="dmg-track"><div class="dmg-fill" style="width:${pct}%; background:${e.color}"></div></div>
      `;
      bars.appendChild(row);
    });

    summaryModal.classList.remove('hidden');
  },

  onFloatingText(x, y, text, color) {
    const el = document.createElement('div');
    el.className = 'float-num';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    floatingLayer.appendChild(el);
    setTimeout(() => el.remove(), 820);
  },
});

// ---- LOBBY RENDERER ----

function renderLobby() {
  const meta = engine.meta;
  banknotesVal.textContent = `${meta.banknotes}`;

  heroGrid.innerHTML = '';
  HEROES.forEach((h) => {
    const unlocked = meta.unlockedHeroes.includes(h.id);
    const deployed = meta.activeHeroes.includes(h.id);
    const el = ELEMENTS[h.element];
    const card = document.createElement('button');
    card.className = `hero-card${deployed ? ' deployed' : ''}`;
    card.innerHTML = `
      <div class="hero-top">
        <span class="hero-name">${el.icon} ${h.name}</span>
        <span class="rarity-tag">${h.rarity}</span>
      </div>
      <div class="hero-desc">${h.desc}</div>
      <div class="hero-foot${unlocked ? '' : ' locked'}">
        ${deployed ? '✓ DEPLOYED IN BATTLE' : unlocked ? 'TAP TO DEPLOY' : `UNLOCK • ${h.unlockCost} 💵`}
      </div>
    `;
    card.addEventListener('click', () => {
      sound.init();
      if (engine.toggleHeroDeploy(h.id)) renderLobby();
    });
    heroGrid.appendChild(card);
  });

  gearGrid.innerHTML = '';
  GEAR_SLOTS.forEach((g) => {
    const lvl = meta.gear[g.id] ?? 0;
    const maxed = lvl >= g.maxLevel;
    const cost = g.baseCost + lvl * g.step;
    const card = document.createElement('button');
    card.className = 'gear-card';
    card.disabled = maxed || meta.banknotes < cost;
    card.innerHTML = `
      <div class="gear-top"><span>${g.icon} ${g.name}</span><span>Lv.${lvl}/${g.maxLevel}</span></div>
      <div class="gear-bonus">${g.bonusText} / lv</div>
      <div class="gear-cost">${maxed ? '★ MAXED' : `FORGE • ${cost} 💵`}</div>
    `;
    card.addEventListener('click', () => {
      sound.init();
      if (engine.upgradeGear(g.id)) renderLobby();
    });
    gearGrid.appendChild(card);
  });
}

// Lobby tabs
$('tab-heroes').addEventListener('click', () => {
  $('tab-heroes').classList.add('active');
  $('tab-gear').classList.remove('active');
  $('panel-heroes').classList.remove('hidden');
  $('panel-gear').classList.add('hidden');
});
$('tab-gear').addEventListener('click', () => {
  $('tab-gear').classList.add('active');
  $('tab-heroes').classList.remove('active');
  $('panel-gear').classList.remove('hidden');
  $('panel-heroes').classList.add('hidden');
});

// Controls wiring
$('btn-play').addEventListener('click', () => engine.startNewRun());
$('btn-start-night').addEventListener('click', () => engine.startNight());
$('btn-slot-build').addEventListener('click', () => engine.actOnSlot());
$('btn-slot-repair').addEventListener('click', () => engine.repairSlot());
$('btn-close-slot').addEventListener('click', () => engine.closeSlotSelection());
$('btn-titan').addEventListener('click', () => engine.triggerTitan());
$('btn-dash').addEventListener('click', () => engine.triggerDash());
$('btn-pause').addEventListener('click', () => engine.togglePause());
$('btn-resume').addEventListener('click', () => engine.togglePause());
$('btn-quit-run').addEventListener('click', () => engine.returnToTitle());
$('btn-play-again').addEventListener('click', () => engine.startNewRun());
$('btn-back-lobby').addEventListener('click', () => engine.returnToTitle());
$('btn-continue-endless').addEventListener('click', () => {
  summaryModal.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  rightSkillRail.classList.remove('hidden');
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
    if (!slotBuildPopup.classList.contains('hidden')) engine.closeSlotSelection();
    else if (engine.state === 'day' || engine.state === 'night' || engine.state === 'paused') engine.togglePause();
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
    if (engine.activeSlotId) engine.actOnSlot();
    else engine.interactNearestSlot();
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

// Interactive Virtual Joystick (works with BOTH mouse drag and touch!)
const joyRing = $('joy-ring');
const joyThumb = $('joy-thumb');
let joyPointerId = null;

const updateJoy = (clientX, clientY) => {
  const rect = joyRing.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.38;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
  }
  joyThumb.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  engine.joyVec.x = dx / maxR;
  engine.joyVec.y = dy / maxR;
};

joyRing.addEventListener('pointerdown', (e) => {
  joyPointerId = e.pointerId;
  joyRing.setPointerCapture(e.pointerId);
  updateJoy(e.clientX, e.clientY);
});
joyRing.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyPointerId) updateJoy(e.clientX, e.clientY);
});
const releaseJoy = (e) => {
  if (e.pointerId === joyPointerId) {
    joyPointerId = null;
    joyThumb.style.transform = 'translate(-50%, -50%)';
    engine.joyVec.x = 0;
    engine.joyVec.y = 0;
  }
};
joyRing.addEventListener('pointerup', releaseJoy);
joyRing.addEventListener('pointercancel', releaseJoy);

renderLobby();
