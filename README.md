# Cat Survivors

A browser-playable 3D Three.js chibi roguelike base-defense and horde survival shooter faithfully inspired by **Duck Survival** (*Build by Day, Shoot by Night*).

## Gameplay & Design

- **Sunlit Wasteland Base Building (Day Phase)**:
  - Defend your blazing **Campfire Survivor Camp** (upgrades into a Fortified Command Center & Nuclear Catnip Bastion!) set on ochre-and-meadow terrain bordered by low-poly pine trees.
  - Glowing **red dashed chevron arrows** (`> > >`) and **skull count badges** show the exact zombie attack lanes for the upcoming night.
  - Walk onto or click glowing yellow **light-ring build pads** — each pre-assigned to a strategic structure with its Gold cost floating right above the pad — to pop up the parchment tooltip and golden **Build / Upgrade** button:
    - **Gold Mine** (`3 🪙`) — Bursts physical spinning Gold Coins at dawn.
    - **Repeater Turret** (`4 🪙`) — High fire-rate rapid turret covering approach lanes.
    - **Kitten Infantry Camp** (`5 🪙`) — Trains 3 chibi Kitten Soldiers (upgrades to **Boulder Golem Cats** at Lv. 3!).
    - **Sawtooth City Wall** (`4 🪙`) — Spiked red-and-steel chokepoint barricade with thorns damage.
    - **Dragon's Breath Tower** (`6 🪙`) — Blasts scorching flame pillars onto clumped swarms.
    - **Mortar Turret** (`7 🪙`) — Wide-bore artillery unlocked at Camp Lv. 2.
    - **Legend Workshop** (`6 🪙`) — Arcane frost anvil that drops collectible **Frenzy / Heal** buff orbs during combat.
- **Twilight Zombie Sieges (Night Phase)**:
  - Click **BATTLE** (`Space`) as dusk falls, your Campfire lights up the camp, and dense chibi green zombie hordes pour down the active lanes alongside multi-phase **Bosses** (**Plague Nurse Boss** with sweeping lasers on Night 3, **Wasteland Butcher** on Night 6, **Doomsday Titan Zombie** on Night 10, plus Endless Mode).
  - Move one-handed via the translucent **Virtual Joystick** (mouse drag or touch) or `WASD` / Arrow keys while your **Chibi Striker Cat** and **2 Deployed Companion Heroes** auto-aim and unleash elemental attacks.
- **3-Card Pennant Skill Selection**:
  - Collect cyan XP gems to open the classic 3-card golden-header pennant Skill Selection screen with 5-star progression and Lv. 6 Awakened Evolutions: **Dual Paw Guns**, **Focusing Laser**, **Wrath of Flames**, **Lightning Chain**, **Angry Kitten**, **Freezing Icicle**, **Meteor Strike**, and **Alloy Armor**.
- **Hero Line-up & 6-Slot Gear Forge**:
  - Deploy **2 Cat Heroes** (**Ember**, **Frostpaw**, **Volt**, **Aegis**) for +25% elemental bond synergy and upgrade **6 permanent Gear slots** with Banknotes earned from every run (saved in `localStorage`).

## Controls

| Action | Input |
| --- | --- |
| Move Cat Hero | `WASD` / `Arrow Keys` / Drag Virtual Joystick |
| Select / Build / Upgrade Pad (Day) | Walk onto yellow pad, Click pad, or press `E` |
| Start Battle (Day) / Evade Dash (Night) | `Space` |
| Mecha-Cat Titan Ultimate | `Q` |
| Pick Skill Card | `1`, `2`, `3` or Click |
| Mute Sound / Pause | `M` / `Esc` |

## Run Locally

```bash
npm install
npm run dev
```
