import * as THREE from 'three';

// Shared material helper for clean tactile stylized look
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    flatShading: opts.flat ?? true,
  });
}

/**
 * Create the playable armed Cat Hero mesh with animated limbs, swishing tail,
 * twin paw blasters, tactical goggles, and a toggleable Mecha-Cat Titan golden aura.
 */
export function createCatHeroMesh() {
  const group = new THREE.Group();

  const furOrange = mat(0xe88d3a, { roughness: 0.72 });
  const furCream = mat(0xfff1dc, { roughness: 0.75 });
  const stripeDark = mat(0xb2581d, { roughness: 0.72 });
  const earPink = mat(0xf497a9, { roughness: 0.8 });
  const vestMat = mat(0x2d3a45, { roughness: 0.5, metalness: 0.25 });
  const gunMat = mat(0x3a434d, { roughness: 0.35, metalness: 0.65 });
  const glowAmber = mat(0xffb703, { emissive: 0xffa200, emissiveIntensity: 1.4, roughness: 0.2 });

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Torso with tactical vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.75), vestMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Chest cream patch
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.78), furCream);
  chest.position.set(0, 0.92, 0.04);
  bodyRoot.add(chest);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.86, 0.88), furOrange);
  head.position.set(0, 1.66, 0.05);
  head.castShadow = true;
  bodyRoot.add(head);

  // Forehead tabby stripes
  for (let i = -1; i <= 1; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.9), stripeDark);
    stripe.position.set(i * 0.2, 1.98, 0.05);
    bodyRoot.add(stripe);
  }

  // Muzzle
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.25), furCream);
  muzzle.position.set(0, 1.46, 0.48);
  bodyRoot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), earPink);
  nose.position.set(0, 1.54, 0.6);
  bodyRoot.add(nose);

  // Pointed cat ears
  const earGeo = new THREE.ConeGeometry(0.24, 0.46, 4);
  const innerEarGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, furOrange);
    ear.position.set(side * 0.32, 2.24, 0.02);
    ear.rotation.y = Math.PI * 0.25;
    ear.rotation.z = -side * 0.14;
    ear.castShadow = true;
    bodyRoot.add(ear);

    const inner = new THREE.Mesh(innerEarGeo, earPink);
    inner.position.set(side * 0.32, 2.2, 0.09);
    inner.rotation.y = Math.PI * 0.25;
    inner.rotation.z = -side * 0.14;
    bodyRoot.add(inner);
  });

  // Tactical goggles with glowing lenses
  const goggleBand = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.22, 0.92), vestMat);
  goggleBand.position.set(0, 1.72, 0.06);
  bodyRoot.add(goggleBand);

  [-0.24, 0.24].forEach((x) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 8), glowAmber);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 1.72, 0.48);
    bodyRoot.add(lens);
  });

  // Legs
  const legs = [];
  [-0.27, 0.27].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.34), furOrange);
    leg.position.set(x, 0.24, 0);
    leg.castShadow = true;
    bodyRoot.add(leg);
    legs.push(leg);
  });

  // Arms + Twin Paw Plasma Blasters
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, 1.0, 0.15);
  bodyRoot.add(gunGroup);

  [-0.64, 0.64].forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.45), furOrange);
    arm.position.set(x, 0, 0.15);
    gunGroup.add(arm);

    const blaster = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.72), gunMat);
    blaster.position.set(x, 0.02, 0.52);
    blaster.castShadow = true;
    gunGroup.add(blaster);

    const muzzleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), glowAmber);
    muzzleGlow.position.set(x, 0.02, 0.9);
    gunGroup.add(muzzleGlow);
  });

  // Swishing Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.7, -0.36);
  bodyRoot.add(tailPivot);

  const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.58), furOrange);
  tailSeg1.position.set(0, 0.12, -0.26);
  tailSeg1.rotation.x = 0.45;
  tailPivot.add(tailSeg1);

  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.32), furCream);
  tailTip.position.set(0, 0.32, -0.58);
  tailTip.rotation.x = 0.85;
  tailPivot.add(tailTip);

  // Mecha-Cat Titan golden crown & aura ring (hidden unless Titan active)
  const titanAura = new THREE.Group();
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.55, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffc83d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  titanAura.add(auraRing);

  const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.55), glowAmber);
  shoulderL.position.set(-0.78, 1.38, 0);
  titanAura.add(shoulderL);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.78;
  titanAura.add(shoulderR);

  titanAura.visible = false;
  group.add(titanAura);

  // Subtle ground shadow ring under player
  const playerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf4b942,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    })
  );
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.05;
  group.add(playerRing);

  group.userData = { bodyRoot, legs, tailPivot, gunGroup, titanAura, auraRing };
  return group;
}

/**
 * Create a Companion Hero Cat mesh (Ember, Frostpaw, Volt, Aegis)
 */
export function createCompanionMesh(companionDef) {
  const group = new THREE.Group();
  const fur = mat(companionDef.furColor, { roughness: 0.7 });
  const accent = mat(companionDef.accentColor, {
    emissive: companionDef.accentColor,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.58), fur);
  body.position.y = 0.62;
  body.castShadow = true;
  group.add(body);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.2, 0.64), accent);
  scarf.position.y = 0.92;
  group.add(scarf);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.64, 0.66), fur);
  head.position.y = 1.24;
  head.castShadow = true;
  group.add(head);

  [-0.22, 0.22].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 4), fur);
    ear.position.set(x, 1.66, 0);
    ear.rotation.y = Math.PI * 0.25;
    group.add(ear);
  });

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), accent);
  eyeL.position.set(-0.18, 1.28, 0.33);
  group.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  group.add(eyeR);

  // Floating elemental orb hovering above companion
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accent);
  orb.position.set(0.55, 1.55, 0);
  group.add(orb);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.64, 20),
    new THREE.MeshBasicMaterial({
      color: companionDef.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  group.userData = { orb };
  return group;
}

/**
 * Create a Kitten Soldier / Lv3 Mecha-Golem Cat spawned by Kitten Barracks
 */
export function createKittenUnitMesh(isGolem = false) {
  const group = new THREE.Group();
  const s = isGolem ? 1.38 : 0.85;
  const fur = mat(isGolem ? 0x6c7a89 : 0xf2c278, { roughness: 0.55, metalness: isGolem ? 0.55 : 0.1 });
  const armor = mat(isGolem ? 0x38bdf8 : 0x3c6e71, {
    emissive: isGolem ? 0x0ea5e9 : 0x000000,
    emissiveIntensity: isGolem ? 0.55 : 0,
    roughness: 0.4,
    metalness: 0.45,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65 * s, 0.65 * s, 0.55 * s), armor);
  body.position.y = 0.52 * s;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.56 * s, 0.56 * s), fur);
  head.position.y = 1.06 * s;
  head.castShadow = true;
  group.add(head);

  [-0.2 * s, 0.2 * s].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.28 * s, 4), fur);
    ear.position.set(x, 1.44 * s, 0);
    ear.rotation.y = Math.PI * 0.25;
    group.add(ear);
  });

  // Shield on front-left
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.62 * s, 0.5 * s), armor);
  shield.position.set(-0.42 * s, 0.58 * s, 0.26 * s);
  group.add(shield);

  return group;
}

/**
 * Create an electric Angry Volt Kitten drone (from Angry Volt Kittens skill)
 */
export function createVoltDroneMesh() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.42, 0.5),
    mat(0x28323e, { roughness: 0.3, metalness: 0.6 })
  );
  body.castShadow = true;
  group.add(body);

  const glow = mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.5, roughness: 0.2 });
  [-0.16, 0.16].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), glow);
    ear.position.set(x, 0.3, 0);
    group.add(ear);
  });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), glow);
  visor.position.set(0, 0.04, 0.26);
  group.add(visor);

  return group;
}

/**
 * Create stylized wasteland enemy & boss meshes
 */
export function createEnemyMesh(template) {
  const group = new THREE.Group();
  const s = template.scale;

  const skin = mat(template.color, { roughness: 0.78 });
  const dark = mat(0x22272c, { roughness: 0.6, metalness: 0.3 });
  const eyeGlow = mat(template.isBoss ? 0xff2244 : 0xff5a36, {
    emissive: template.isBoss ? 0xff1133 : 0xff4411,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  if (template.id === 'cyberCrow') {
    // Winged hovering mutant crow
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 1.1 * s, 5), skin);
    body.rotation.x = Math.PI / 2;
    body.position.y = 1.35;
    body.castShadow = true;
    group.add(body);

    const wingGeo = new THREE.BoxGeometry(1.15 * s, 0.1, 0.48 * s);
    const leftWing = new THREE.Mesh(wingGeo, dark);
    leftWing.position.set(-0.65 * s, 1.4, 0);
    const rightWing = new THREE.Mesh(wingGeo, dark);
    rightWing.position.set(0.65 * s, 1.4, 0);
    group.add(leftWing, rightWing);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.14 * s, 0.14 * s), eyeGlow);
    eye.position.set(0, 1.42, 0.45 * s);
    group.add(eye);

    group.userData = { leftWing, rightWing, isFlying: true };
  } else {
    // Ground quadruped / hunched brute / boss
    const bodyW = template.id === 'plagueBrute' || template.isBoss ? 1.05 * s : 0.74 * s;
    const bodyH = template.id === 'plagueBrute' || template.isBoss ? 1.05 * s : 0.68 * s;
    const bodyL = 0.9 * s;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), skin);
    torso.position.y = bodyH * 0.55 + 0.25 * s;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.72, bodyH * 0.62, bodyL * 0.65), skin);
    head.position.set(0, bodyH + 0.32 * s, bodyL * 0.28);
    head.castShadow = true;
    group.add(head);

    // Snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.36, bodyH * 0.28, bodyL * 0.42), dark);
    snout.position.set(0, bodyH + 0.22 * s, bodyL * 0.64);
    group.add(snout);

    // Glowing eyes
    [-0.18 * s, 0.18 * s].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.11 * s, 0.1 * s), eyeGlow);
      eye.position.set(x, bodyH + 0.38 * s, bodyL * 0.6);
      group.add(eye);
    });

    // Ears / Horns
    [-0.28 * s, 0.28 * s].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 0.36 * s, 4), dark);
      ear.position.set(x, bodyH + 0.72 * s, bodyL * 0.16);
      group.add(ear);
    });

    // Special Nurse Rat Boss nurse cap + syringe laser cannon
    if (template.id === 'bossNurseRat') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.38 * s, 0.45 * s), mat(0xf8fafc));
      cap.position.set(0, bodyH + 0.85 * s, bodyL * 0.25);
      group.add(cap);

      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.12 * s, 0.48 * s), eyeGlow);
      crossH.position.set(0, bodyH + 0.85 * s, bodyL * 0.26);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.32 * s, 0.48 * s), eyeGlow);
      crossV.position.set(0, bodyH + 0.85 * s, bodyL * 0.26);
      group.add(crossH, crossV);

      // Giant crimson syringe laser cannon
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.45 * s, 8), eyeGlow);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(bodyW * 0.65, bodyH * 0.75, bodyL * 0.48);
      group.add(cannon);
    }

    // Plague Brute glowing toxic shoulder pods
    if (template.id === 'plagueBrute') {
      const toxic = mat(0xa3e635, { emissive: 0x84cc16, emissiveIntensity: 1.2 });
      [-0.58 * s, 0.58 * s].forEach((x) => {
        const pod = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 7, 7), toxic);
        pod.position.set(x, bodyH + 0.12 * s, 0);
        group.add(pod);
      });
    }

    // Boss ground aura ring
    if (template.isBoss) {
      const bossRing = new THREE.Mesh(
        new THREE.RingGeometry(template.radius * 0.9, template.radius * 1.15, 28),
        new THREE.MeshBasicMaterial({
          color: 0xff2a4b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        })
      );
      bossRing.rotation.x = -Math.PI / 2;
      bossRing.position.y = 0.07;
      group.add(bossRing);
      group.userData.bossRing = bossRing;
    }
  }

  // World-space miniature HP bar (shown when damaged)
  const hpGroup = new THREE.Group();
  hpGroup.position.y = template.isBoss ? 4.8 : 2.1 * s;
  const barW = template.isBoss ? 3.2 : 1.15;
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x16191e, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(barW - 0.06, 0.11),
    new THREE.MeshBasicMaterial({ color: template.isBoss ? 0xff3b5c : 0xe85d4a, side: THREE.DoubleSide })
  );
  fill.position.z = 0.01;
  hpGroup.add(bg, fill);
  hpGroup.visible = false;
  group.add(hpGroup);

  group.userData.hpGroup = hpGroup;
  group.userData.hpFill = fill;
  group.userData.hpBarW = barW - 0.06;

  return group;
}

/**
 * Create a 3D Building mesh tailored by type & upgrade level (1..4)
 */
export function createBuildingMesh(type, level = 1) {
  const group = new THREE.Group();
  const scaleBoost = 1 + (level - 1) * 0.09;

  const concrete = mat(0x7c7468, { roughness: 0.85 });
  const steel = mat(0x3f4a56, { roughness: 0.45, metalness: 0.55 });
  const timber = mat(0x9a6b3f, { roughness: 0.82 });
  const goldMat = mat(0xf6bd3a, { roughness: 0.28, metalness: 0.72, emissive: 0xc27b00, emissiveIntensity: 0.25 });
  const amberGlow = mat(0xffa938, { emissive: 0xff8c1a, emissiveIntensity: 1.4, roughness: 0.2 });

  // Stone foundation slab
  const slabRadius = type === 'hq' ? 3.2 : 1.75;
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(slabRadius, slabRadius * 1.08, 0.32, 8), concrete);
  slab.position.y = 0.16;
  slab.receiveShadow = true;
  slab.castShadow = true;
  group.add(slab);

  if (type === 'hq') {
    // Catnip Sanctuary HQ — fortified cat-eared bunker with beacon & spinning radar
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 2.2, 8), steel);
    base.position.y = 1.3;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.4, 0.9, 8), mat(0xc45a2c, { roughness: 0.6 }));
    roof.position.y = 2.8;
    roof.castShadow = true;
    group.add(roof);

    // Giant Cat Ears on the HQ Roof!
    [-1.05, 1.05].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.15, 4), mat(0xd96b38));
      ear.position.set(x, 3.65, 0);
      ear.rotation.y = Math.PI * 0.25;
      ear.castShadow = true;
      group.add(ear);
    });

    // Warm glowing sanctuary windows & beacon
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.15), amberGlow);
      win.position.set(Math.sin(ang) * 2.38, 1.45, Math.cos(ang) * 2.38);
      win.rotation.y = ang;
      group.add(win);
    }

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 + level * 0.08, 0), amberGlow);
    beacon.position.y = 4.35;
    group.add(beacon);

    // Warm sanctuary campfire/lantern light for night ambiance
    const hqLight = new THREE.PointLight(0xffa43b, 3.2, 18, 1.4);
    hqLight.position.set(0, 4.4, 0);
    group.add(hqLight);

    group.userData.spinPart = beacon;
  } else if (type === 'goldMine') {
    // Fishery Gold Mine with rotating brass extractor wheel & gold bars
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 1.8), timber);
    shed.position.y = 1.0;
    shed.castShadow = true;
    group.add(shed);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.9, 4), mat(0xb04e27));
    roof.position.y = 2.15;
    roof.rotation.y = Math.PI * 0.25;
    roof.castShadow = true;
    group.add(roof);

    // Spinning gold derrick crystal
    const spinner = new THREE.Group();
    spinner.position.set(0, 2.85, 0);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.22), goldMat);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.4), goldMat);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + level * 0.08, 0), goldMat);
    spinner.add(bar1, bar2, gem);
    group.add(spinner);

    // Gold ingots around base
    for (let i = 0; i < level + 1; i++) {
      const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.25), goldMat);
      ingot.position.set(-0.6 + i * 0.42, 0.44, 1.15);
      group.add(ingot);
    }
    group.userData.spinPart = spinner;
  } else if (type === 'turret') {
    // Yarn-Gatling Turret with rotating head and level-scaled barrels
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 1.15, 8), steel);
    pedestal.position.y = 0.85;
    pedestal.castShadow = true;
    group.add(pedestal);

    const turretHead = new THREE.Group();
    turretHead.position.y = 1.75;
    group.add(turretHead);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 1.35), mat(0xd98a2b, { roughness: 0.45, metalness: 0.35 }));
    housing.castShadow = true;
    turretHead.add(housing);

    const barrelCount = Math.min(3, level);
    const offsets = barrelCount === 1 ? [0] : barrelCount === 2 ? [-0.28, 0.28] : [-0.34, 0, 0.34];
    offsets.forEach((ox) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.45, 7), steel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(ox, 0.05, 1.05);
      barrel.castShadow = true;
      turretHead.add(barrel);

      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 7), amberGlow);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ox, 0.05, 1.78);
      turretHead.add(tip);
    });

    group.userData.turretHead = turretHead;
  } else if (type === 'barracks') {
    // Kitten Barracks bunker + waving cat banner
    const tent = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.35, 1.9), mat(0x3e6b68, { roughness: 0.72 }));
    tent.position.y = 0.98;
    tent.castShadow = true;
    group.add(tent);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.85, 4), mat(0x284b49));
    roof.position.y = 2.08;
    roof.rotation.y = Math.PI * 0.25;
    group.add(roof);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), steel);
    pole.position.set(1.05, 2.0, 0.75);
    group.add(pole);

    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.5, 0.06),
      mat(level >= 3 ? 0x38bdf8 : 0xf4a261, { emissive: level >= 3 ? 0x0ea5e9 : 0x000000, emissiveIntensity: 0.4 })
    );
    flag.position.set(1.48, 2.8, 0.75);
    group.add(flag);
    group.userData.flag = flag;
  } else if (type === 'empTower') {
    // EMP Frost Pylon with rotating energy rings and glowing core
    const frostGlow = mat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.2 });
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.92, 2.4, 6), steel);
    spire.position.y = 1.45;
    spire.castShadow = true;
    group.add(spire);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52 + level * 0.07, 0), frostGlow);
    core.position.y = 3.0;
    group.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.08, 6, 18), frostGlow);
    ring.position.y = 2.65;
    ring.rotation.x = Math.PI * 0.35;
    group.add(ring);

    const light = new THREE.PointLight(0x38bdf8, 1.8, 10, 1.6);
    light.position.y = 3.0;
    group.add(light);

    group.userData.spinPart = ring;
  } else if (type === 'wall') {
    // Heavy Bastion Gate Wall with steel spikes
    const wallBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.7 + level * 0.22, 1.15), steel);
    wallBody.position.y = 1.05;
    wallBody.castShadow = true;
    wallBody.receiveShadow = true;
    group.add(wallBody);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.28, 1.2), mat(0xe89b2d));
    stripe.position.y = 1.55;
    group.add(stripe);

    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 4), mat(0xd1d5db, { metalness: 0.75 }));
      spike.position.set(i * 0.62, 2.0 + level * 0.22, 0);
      group.add(spike);
    }
  } else if (type === 'nukeMortar') {
    // Catnip Nuke Engineering Silo
    const toxicGlow = mat(0xa3e635, { emissive: 0x84cc16, emissiveIntensity: 1.6, roughness: 0.2 });
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.4, 1.8, 8), steel);
    silo.position.y = 1.15;
    silo.castShadow = true;
    group.add(silo);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 6, 16), mat(0xf59e0b));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.02;
    group.add(collar);

    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.45, 8), toxicGlow);
    warhead.position.y = 2.48;
    warhead.castShadow = true;
    group.add(warhead);

    const light = new THREE.PointLight(0xa3e635, 2.0, 11, 1.6);
    light.position.y = 2.8;
    group.add(light);

    group.userData.spinPart = warhead;
  }

  group.scale.setScalar(scaleBoost);

  // Level stars indicator (floating golden pips)
  for (let i = 0; i < level; i++) {
    const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
    const offset = (i - (level - 1) / 2) * 0.36;
    pip.position.set(offset, type === 'hq' ? 5.2 : 3.6, 0);
    group.add(pip);
  }

  // Miniature HP bar above damaged buildings
  const hpGroup = new THREE.Group();
  hpGroup.position.y = type === 'hq' ? 5.6 : 4.05;
  const barW = type === 'hq' ? 3.2 : 2.1;
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x16191e, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(barW - 0.08, 0.13),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
  );
  fill.position.z = 0.01;
  hpGroup.add(bg, fill);
  hpGroup.visible = false;
  group.add(hpGroup);

  group.userData.hpGroup = hpGroup;
  group.userData.hpFill = fill;
  group.userData.hpBarW = barW - 0.08;

  return group;
}
