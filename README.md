# Cat Survivors

A browser-playable 3D Three.js roguelike base-defense and horde survival shooter inspired by **Duck Survival** (*build by day, defend by night*).

## Gameplay Concept

- **Build by Day**: Explore your sunlit wasteland camp around the **Catnip Sanctuary HQ**. Walk onto or click glowing build pads to construct and upgrade economy and defensive structures using Gold:
  - **Fishery Gold Mine** — Generates steady Daily Gold every dawn.
  - **Yarn-Gatling Turret** — Rapid-fire long-range defense targeting the nearest threat.
  - **Kitten Barracks** — Trains 3 resilient Kitten Soldiers to intercept hordes (upgrades to Mecha-Golem Cats at Lv. 3!).
  - **EMP Frost Pylon** — Emits periodic shock-frost waves that zap and slow swarms.
  - **Bastion Gate Wall** — High-HP chokepoint barrier with thorns spike reflection.
  - **Catnip Nuke Lab** — Drops devastating catnip-plasma bombs onto enemy clusters.
- **Defend by Night**: Trigger dusk and survive waves of mutated wasteland foes (**Mutated Rats**, **Scrap Hounds**, **Cyber Crows**, **Plague Brutes**) and multi-phase **Bosses** — including the sweeping-laser **Plague Nurse Rat** (Night 3), **Scrap Juggernaut** (Night 6), and **Apex Wasteland Hound** (Night 10), plus Endless Mode!
- **Roguelike Skill Draft & Lv. 6 Awakened Evolutions**: Collect magnetized XP gems to draft from 8 skills (**Dual Paw Blasters**, **Flame Strike**, **Focused Laser**, **Freezing Icicle**, **Meteor Yarn-Bomb**, **Spinning Saw Discs**, **Angry Volt Kittens**, **Alloy Survivor Collar**). Stack any skill to Lv. 6 to unlock its Awakened Evolution.
- **Companion Heroes & Elemental Synergy**: Deploy with **Ember** (Burning), **Frostpaw** (Frost), **Volt** (Lightning), or **Aegis** (Physical / Healer) for active support and +25% matching elemental skill damage.
- **Mecha-Cat Titan Ultimate**: Defeat enemies to charge your Titan gauge, then press `Q` to unleash golden Mecha-Cat mode with invulnerability, shockwave knockback, and rapid heavy cannons.
- **Permanent Armory Progression**: Earn Paw Coins from every run (saved in `localStorage`) to upgrade Plasma Claws, Kevlar Fur Vest, Golden Bell Collar, and Turbo Paw Boots, and unlock new Companion Heroes.

## Controls

| Action | Input |
| --- | --- |
| Move Cat Hero | `WASD` / `Arrow Keys` / On-screen Touch Joystick |
| Open Build / Upgrade Menu (Day) | Walk onto pad, Click pad, or press `E` |
| Start Night Siege (Day) / Evade Dash (Night) | `Space` |
| Activate Mecha-Cat Titan Ultimate | `Q` |
| Pick Level-Up Skill Card | `1`, `2`, `3` or Click |
| Mute Sound / Pause | `M` / `Esc` |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
