import * as THREE from 'three';

function cartoonMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.08,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

/**
 * Crisp floating health bar sprite/plane with exact HP text support (just like Duck Survival!)
 */
function createWorldHpBar(width = 1.4, yOffset = 2.5, fillColor = '#3ad657') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 36;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(width, width * (36 / 128), 1);
  sprite.position.y = yOffset;
  sprite.renderOrder = 20;

  const update = (hp, maxHp, showNumber = false) => {
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.clearRect(0, 0, 128, 36);

    // Rounded dark background
    ctx.fillStyle = 'rgba(15, 18, 22, 0.88)';
    ctx.beginPath();
    ctx.roundRect(4, 14, 120, 18, 6);
    ctx.fill();

    // Fill bar
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.roundRect(7, 17, Math.max(0, 114 * ratio), 12, 4);
    ctx.fill();

    // Specular highlight strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(8, 18, Math.max(0, 112 * ratio), 4);

    if (showNumber) {
      ctx.font = '800 15px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#181410';
      ctx.strokeText(`${Math.ceil(hp)}`, 64, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${Math.ceil(hp)}`, 64, 12);
    }

    tex.needsUpdate = true;
  };

  return { sprite, update };
}

/**
 * Plump, adorable Chibi 3D Cat Hero (1:1.5 head-to-body ratio, bright white/cream fur,
 * fierce determined brows, green explorer neckerchief, tactical vest, oversized rifle/minigun!)
 */
export function createChibiCatHeroMesh() {
  const group = new THREE.Group();

  const whiteFur = cartoonMat(0xfffaf0, { roughness: 0.6 });
  const creamFur = cartoonMat(0xfde6c4, { roughness: 0.65 });
  const earPink = cartoonMat(0xff9eb5, { roughness: 0.7 });
  const scarfGreen = cartoonMat(0x2fb344, { roughness: 0.65 });
  const vestOlive = cartoonMat(0x4b5e40, { roughness: 0.62 });
  const darkEye = cartoonMat(0x18181b, { roughness: 0.2, metalness: 0.2 });
  const gunSteel = cartoonMat(0x363d47, { roughness: 0.35, metalness: 0.6 });
  const goldAccent = cartoonMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.25 });

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Plump rounded chibi body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), whiteFur);
  torso.scale.set(1.0, 1.05, 0.9);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Tactical olive vest strap
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.52, 12), vestOlive);
  vest.position.y = 0.7;
  bodyRoot.add(vest);

  // Iconic green explorer neckerchief (nod to Duck Survival!)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 16), scarfGreen);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.08;
  bodyRoot.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), scarfGreen);
  scarfTail.position.set(0, 0.9, -0.48);
  scarfTail.rotation.x = -0.6;
  bodyRoot.add(scarfTail);

  // Big round adorable Chibi Cat Head!
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 14), whiteFur);
  head.scale.set(1.08, 0.95, 1.0);
  head.position.set(0, 1.66, 0.04);
  head.castShadow = true;
  bodyRoot.add(head);

  // Cute forehead orange tabby markings
  const patchMat = cartoonMat(0xf59e0b, { roughness: 0.65 });
  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), patchMat);
  patch.scale.set(1.1, 0.4, 0.8);
  patch.position.set(0, 2.18, 0.1);
  bodyRoot.add(patch);

  // Pointed Cat Ears with bright pink inner ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 4), whiteFur);
    ear.position.set(side * 0.44, 2.28, 0.02);
    ear.rotation.z = -side * 0.28;
    ear.rotation.y = Math.PI * 0.25;
    ear.castShadow = true;
    bodyRoot.add(ear);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), earPink);
    inner.position.set(side * 0.43, 2.25, 0.12);
    inner.rotation.z = -side * 0.28;
    inner.rotation.y = Math.PI * 0.25;
    bodyRoot.add(inner);
  });

  // Expressive determined eyes + furrowed angry chibi brows (classic Duck Survival expression!)
  [-0.26, 0.26].forEach((x, idx) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), darkEye);
    eye.position.set(x, 1.68, 0.62);
    bodyRoot.add(eye);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), cartoonMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.8 }));
    shine.position.set(x + 0.03, 1.72, 0.71);
    bodyRoot.add(shine);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), darkEye);
    brow.position.set(x, 1.84, 0.66);
    brow.rotation.z = idx === 0 ? -0.32 : 0.32;
    bodyRoot.add(brow);
  });

  // Cute pink nose & rosy cheeks
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), earPink);
  nose.position.set(0, 1.54, 0.7);
  bodyRoot.add(nose);

  [-0.44, 0.44].forEach((x) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), earPink);
    cheek.scale.set(1.2, 0.6, 0.4);
    cheek.position.set(x, 1.5, 0.54);
    bodyRoot.add(cheek);
  });

  // Stubby chibi feet
  const legs = [];
  [-0.24, 0.24].forEach((x) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), creamFur);
    foot.scale.set(0.9, 0.75, 1.25);
    foot.position.set(x, 0.18, 0.05);
    foot.castShadow = true;
    bodyRoot.add(foot);
    legs.push(foot);
  });

  // Oversized Chunky Blaster Rifle held in front-right paw
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.5, 0.85, 0.28);
  bodyRoot.add(gunGroup);

  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 1.05), gunSteel);
  gunBody.position.z = 0.35;
  gunBody.castShadow = true;
  gunGroup.add(gunBody);

  const gunDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), goldAccent);
  gunDrum.rotation.z = Math.PI / 2;
  gunDrum.position.set(0, -0.18, 0.32);
  gunGroup.add(gunDrum);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.25, 8), goldAccent);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.04, 0.92);
  gunGroup.add(muzzle);

  // Cute animated swishing tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.58, -0.45);
  bodyRoot.add(tailPivot);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.45, 5, 8), whiteFur);
  tail.position.set(0, 0.24, -0.22);
  tail.rotation.x = -0.65;
  tailPivot.add(tail);

  // Golden Mecha-Cat Titan Halo/Armor (hidden until Titan activates)
  const titanAura = new THREE.Group();
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.55, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  titanAura.add(auraRing);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 6, 16), goldAccent);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 2.62;
  titanAura.add(crown);
  titanAura.visible = false;
  group.add(titanAura);

  // Crisp bright ring under Cat hero so player always spots themselves instantly
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.88, 24),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  group.add(footRing);

  // Floating green HP bar with exact HP number right above Cat's head (signature Duck Survival visual!)
  const hpBar = createWorldHpBar(1.85, 3.0, '#3ad657');
  group.add(hpBar.sprite);

  group.userData = { bodyRoot, legs, tailPivot, gunGroup, titanAura, auraRing, hpBar };
  return group;
}

/**
 * Adorable round Chibi Companion Cat Hero (Ember, Frostpaw, Volt, Aegis)
 */
export function createCompanionMesh(heroDef) {
  const group = new THREE.Group();
  const fur = cartoonMat(heroDef.furColor, { roughness: 0.6 });
  const accent = cartoonMat(heroDef.accentColor, {
    emissive: heroDef.accentColor,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  const darkEye = cartoonMat(0x18181b, { roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), fur);
  body.position.y = 0.5;
  body.castShadow = true;
  group.add(body);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 6, 14), accent);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.82;
  group.add(scarf);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), fur);
  head.position.y = 1.24;
  head.castShadow = true;
  group.add(head);

  [-0.3, 0.3].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 4), fur);
    ear.position.set(x, 1.68, 0);
    ear.rotation.z = x > 0 ? -0.25 : 0.25;
    group.add(ear);
  });

  [-0.18, 0.18].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), darkEye);
    eye.position.set(x, 1.26, 0.45);
    group.add(eye);
  });

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accent);
  orb.position.set(0.58, 1.55, 0);
  group.add(orb);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.6, 20),
    new THREE.MeshBasicMaterial({ color: heroDef.accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  group.userData = { orb };
  return group;
}

/**
 * Tiny cute Kitten Infantry Soldier (or chunky Lava/Rock Boulder Golem at Barracks Lv. 3!)
 */
export function createKittenUnitMesh(isGolem = false) {
  const group = new THREE.Group();
  const s = isGolem ? 1.45 : 0.82;

  if (isGolem) {
    // Boulder Barracks Golem Cat (inspired by LDShop's Boulder Barracks Golem!)
    const rock = cartoonMat(0x7c7267, { roughness: 0.85 });
    const lava = cartoonMat(0xf97316, { emissive: 0xff5722, emissiveIntensity: 1.2 });
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * s, 0), rock);
    torso.position.y = 0.85 * s;
    torso.castShadow = true;
    group.add(torso);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 8, 8), lava);
    core.position.set(0, 0.9 * s, 0.45 * s);
    group.add(core);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 * s, 0), rock);
    head.position.y = 1.55 * s;
    group.add(head);

    [-0.25 * s, 0.25 * s].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.32 * s, 4), lava);
      ear.position.set(x, 1.95 * s, 0);
      group.add(ear);
    });
  } else {
    // Cute helmeted Chibi Kitten Soldier
    const fur = cartoonMat(0xfde68a, { roughness: 0.65 });
    const helmet = cartoonMat(0x3b82f6, { roughness: 0.45, metalness: 0.25 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 10, 10), helmet);
    body.position.y = 0.45 * s;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48 * s, 12, 10), fur);
    head.position.y = 0.98 * s;
    head.castShadow = true;
    group.add(head);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), helmet);
    cap.position.y = 1.02 * s;
    group.add(cap);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.55 * s, 0.46 * s), cartoonMat(0xfbbf24, { metalness: 0.4 }));
    shield.position.set(-0.42 * s, 0.52 * s, 0.24 * s);
    group.add(shield);
  }

  return group;
}

/**
 * Angry Kitten Lightning Drone (from Angry Kitten skill!)
 */
export function createAngryKittenMesh() {
  const group = new THREE.Group();
  const fur = cartoonMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.35 });
  const bolt = cartoonMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.4 });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), fur);
  sphere.castShadow = true;
  group.add(sphere);

  [-0.2, 0.2].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 4), bolt);
    ear.position.set(x, 0.34, 0);
    group.add(ear);
  });

  return group;
}

/**
 * Cartoon Chibi Green Wasteland Zombie & Giant Bosses (matching Duck Survival screenshots!)
 */
export function createZombieMesh(tpl) {
  const group = new THREE.Group();
  const s = tpl.scale;

  const skin = cartoonMat(tpl.skinColor, { roughness: 0.7 });
  const shirt = cartoonMat(tpl.shirtColor, { roughness: 0.75 });
  const eyeGlow = cartoonMat(tpl.isBoss ? 0xff2244 : 0x38bdf8, {
    emissive: tpl.isBoss ? 0xff1133 : 0x0ea5e9,
    emissiveIntensity: 1.5,
  });

  // Chunky cartoon body
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * s, 0.42 * s, 0.68 * s, 10), shirt);
  torso.position.y = 0.58 * s;
  torso.castShadow = true;
  group.add(torso);

  // Oversized round chibi green zombie head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46 * s, 12, 10), skin);
  head.position.y = 1.24 * s;
  head.castShadow = true;
  group.add(head);

  // Glowing zombie eyes
  [-0.17 * s, 0.17 * s].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09 * s, 8, 8), eyeGlow);
    eye.position.set(x, 1.28 * s, 0.4 * s);
    group.add(eye);
  });

  // Outstretched zombie arms!
  const armGeo = new THREE.CapsuleGeometry(0.11 * s, 0.45 * s, 4, 6);
  const leftArm = new THREE.Mesh(armGeo, skin);
  leftArm.rotation.x = Math.PI * 0.48;
  leftArm.position.set(-0.42 * s, 0.78 * s, 0.35 * s);
  const rightArm = leftArm.clone();
  rightArm.position.x = 0.42 * s;
  group.add(leftArm, rightArm);

  if (tpl.hasHelmet) {
    const helm = new THREE.Mesh(
      new THREE.ConeGeometry(0.36 * s, 0.52 * s, 8),
      cartoonMat(0xf97316, { roughness: 0.5 })
    );
    helm.position.y = 1.76 * s;
    group.add(helm);
  }

  if (tpl.isBrute) {
    const podMat = cartoonMat(0xa3e635, { emissive: 0x84cc16, emissiveIntensity: 1.2 });
    [-0.55 * s, 0.55 * s].forEach((x) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 8, 8), podMat);
      shoulder.position.set(x, 0.92 * s, 0);
      group.add(shoulder);
    });
  }

  if (tpl.id === 'bossNurse') {
    // Plague Nurse Boss white cap + red cross + laser syringe cannon
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.34 * s, 0.4 * s), cartoonMat(0xffffff));
    cap.position.set(0, 1.8 * s, 0.05 * s);
    group.add(cap);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.1 * s, 0.44 * s), eyeGlow);
    crossH.position.set(0, 1.8 * s, 0.06 * s);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.28 * s, 0.44 * s), eyeGlow);
    crossV.position.set(0, 1.8 * s, 0.06 * s);
    group.add(crossH, crossV);
  }

  if (tpl.isBoss) {
    const bossRing = new THREE.Mesh(
      new THREE.RingGeometry(tpl.radius * 0.9, tpl.radius * 1.15, 28),
      new THREE.MeshBasicMaterial({ color: 0xff2244, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    bossRing.rotation.x = -Math.PI / 2;
    bossRing.position.y = 0.06;
    group.add(bossRing);
    group.userData.bossRing = bossRing;
  }

  // Crisp enemy HP bar (shown once damaged)
  const hpBar = createWorldHpBar(tpl.isBoss ? 2.6 : 1.05, tpl.isBoss ? 4.4 : 2.0 * s, tpl.isBoss ? '#f43f5e' : '#ef4444');
  hpBar.sprite.visible = false;
  group.add(hpBar.sprite);

  group.userData.hpBar = hpBar;
  group.userData.leftArm = leftArm;
  group.userData.rightArm = rightArm;
  return group;
}

/**
 * Chunky stylized 3D Buildings modeled closely after real Duck Survival in-game screenshots
 * (Campfire Outpost -> Nuclear Command Center, Sawtooth City Wall, Golden Repeater Tower,
 * Dragon's Breath Tower, Mortar Turret, Legend Workshop, Gold Mine, Kitten Infantry Camp!)
 */
export function createBuildingMesh(type, level = 1) {
  const group = new THREE.Group();
  const boost = 1 + (level - 1) * 0.09;

  const wood = cartoonMat(0xa47148, { roughness: 0.8 });
  const darkWood = cartoonMat(0x6f4e37, { roughness: 0.85 });
  const steel = cartoonMat(0x475569, { roughness: 0.45, metalness: 0.5 });
  const crimson = cartoonMat(0xdc2626, { roughness: 0.5, metalness: 0.2 });
  const gold = cartoonMat(0xfbbf24, { roughness: 0.3, metalness: 0.65, emissive: 0xd97706, emissiveIntensity: 0.25 });
  const fireGlow = cartoonMat(0xff7b00, { emissive: 0xff5500, emissiveIntensity: 1.8 });

  // Raised wooden/stone square platform (signature Duck Survival look!)
  const platSize = type === 'hq' ? 4.2 : type === 'wall' ? 3.8 : 2.5;
  const platDepth = type === 'wall' ? 1.5 : platSize;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(platSize, 0.3, platDepth), type === 'hq' ? steel : wood);
  platform.position.y = 0.15;
  platform.receiveShadow = true;
  platform.castShadow = true;
  group.add(platform);

  if (type === 'hq') {
    // Roaring Campfire Survivor Camp at Lv. 1 -> Fortified Red/Steel Nuclear Command Center at Lv. 2-3!
    const fireBase = new THREE.Group();
    if (level === 1) {
      // Crossed campfire logs + roaring bright orange animated flame + tent shelter
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 6), darkWood);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i * Math.PI) / 4;
        log.position.set(0.5, 0.42, 0.4);
        fireBase.add(log);
      }
      const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.3, 6), fireGlow);
      flame1.position.set(0.5, 1.4, 0.4);
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.7, 5), cartoonMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.9 }));
      flame2.position.set(0.5, 1.25, 0.4);
      fireBase.add(flame1, flame2);
      group.userData.flamePart = flame1;

      // Cozy survivor tent beside campfire
      const tent = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.9, 4), cartoonMat(0xd97706));
      tent.rotation.y = Math.PI * 0.25;
      tent.position.set(-1.1, 1.2, -0.8);
      tent.castShadow = true;
      group.add(tent);
    } else {
      // Armored Red & Steel Nuclear Command Center (inspired by LDShop screenshot!)
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.2, 1.7, 6), steel);
      hull.position.y = 1.1;
      hull.castShadow = true;
      group.add(hull);

      const armorPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.95, 0.7, 6), crimson);
      armorPlate.position.y = 2.05;
      armorPlate.castShadow = true;
      group.add(armorPlate);

      // Cat Ears on the Command Center dome!
      [-0.75, 0.75].forEach((x) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.75, 4), crimson);
        ear.position.set(x, 2.75, 0);
        group.add(ear);
      });

      const core = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), fireGlow);
      core.position.y = 2.55;
      group.add(core);
      group.userData.flamePart = core;
    }
    group.add(fireBase);

    // Warm radiant campfire glow ring on the ground (iconic Duck Survival Day/Night look!)
    const glowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(6.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.16 })
    );
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.04;
    group.add(glowDisc);

    const campLight = new THREE.PointLight(0xff8c24, 4.8, 22, 1.3);
    campLight.position.set(0.3, 3.6, 0.3);
    group.add(campLight);
    group.userData.campLight = campLight;
  } else if (type === 'goldMine') {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.6), darkWood);
    arch.position.y = 0.95;
    arch.castShadow = true;
    group.add(arch);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.85, 4), cartoonMat(0xb45309));
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 2.0;
    group.add(roof);

    // Big shiny gold nugget pile & spinning coin sign
    const coinSpin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), gold);
    coinSpin.rotation.x = Math.PI / 2;
    coinSpin.position.y = 2.85;
    group.add(coinSpin);
    group.userData.spinPart = coinSpin;

    for (let i = 0; i < level + 2; i++) {
      const nugget = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), gold);
      nugget.position.set(-0.6 + i * 0.34, 0.46, 0.88);
      group.add(nugget);
    }
  } else if (type === 'turret') {
    // Repeater Turret (Golden Rapid-Fire Turret / Crossbow Repeater!)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.0, 8), steel);
    base.position.y = 0.78;
    base.castShadow = true;
    group.add(base);

    const head = new THREE.Group();
    head.position.y = 1.55;
    group.add(head);

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 1.15), level >= 2 ? gold : cartoonMat(0xeab308));
    box.castShadow = true;
    head.add(box);

    // Repeating bow arms + rapid barrels
    const bowArm = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.22), gold);
    bowArm.position.set(0, 0.08, 0.55);
    head.add(bowArm);

    const barrels = Math.min(3, level);
    const offs = barrels === 1 ? [0] : barrels === 2 ? [-0.24, 0.24] : [-0.3, 0, 0.3];
    offs.forEach((ox) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.3, 7), steel);
      b.rotation.x = Math.PI / 2;
      b.position.set(ox, 0.05, 0.9);
      head.add(b);
    });
    group.userData.turretHead = head;
  } else if (type === 'barracks') {
    // Kitten Infantry Camp / Boulder Golem Barracks
    const hut = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 1.6), cartoonMat(level >= 3 ? 0x7c2d12 : 0x2a6f97));
    hut.position.y = 0.85;
    hut.castShadow = true;
    group.add(hut);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 4), cartoonMat(level >= 3 ? 0xf97316 : 0x1d4e89));
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 1.85;
    group.add(roof);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6), steel);
    pole.position.set(0.95, 1.8, 0.7);
    group.add(pole);

    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.06), cartoonMat(0xfacc15));
    flag.position.set(1.32, 2.55, 0.7);
    group.add(flag);
    group.userData.flag = flag;
  } else if (type === 'wall') {
    // Sawtooth City Wall (Red & Steel Wall with jagged outward sawtooth blades!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.45 + level * 0.2, 1.1), crimson);
    body.position.y = 0.92;
    body.castShadow = true;
    group.add(body);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.25, 1.2), steel);
    topTrim.position.y = 1.65 + level * 0.2;
    group.add(topTrim);

    // Sawtooth outward blades on both faces
    const bladeMat = cartoonMat(0xe2e8f0, { metalness: 0.8, roughness: 0.25 });
    for (let i = -2; i <= 2; i++) {
      const toothF = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 3), bladeMat);
      toothF.rotation.x = Math.PI / 2;
      toothF.position.set(i * 0.68, 0.85, 0.75);
      const toothB = toothF.clone();
      toothB.rotation.x = -Math.PI / 2;
      toothB.position.z = -0.75;
      group.add(toothF, toothB);
    }
  } else if (type === 'flameTower') {
    // Dragon's Breath Tower (Golden Dragon-Head Flamethrower Turret!)
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.15, 8), crimson);
    pillar.position.y = 0.85;
    pillar.castShadow = true;
    group.add(pillar);

    const head = new THREE.Group();
    head.position.y = 1.75;
    group.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 1.45), gold);
    snout.castShadow = true;
    head.add(snout);

    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.4, 8), fireGlow);
    mouth.rotation.x = Math.PI / 2;
    mouth.position.set(0, -0.05, 0.82);
    head.add(mouth);

    group.userData.turretHead = head;
  } else if (type === 'mortar') {
    // Wide-Bore Mortar Artillery Turret
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.85, 8), steel);
    base.position.y = 0.7;
    base.castShadow = true;
    group.add(base);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.55, 10), cartoonMat(0x27272a, { metalness: 0.7 }));
    barrel.position.set(0, 1.55, 0.15);
    barrel.rotation.x = 0.42;
    barrel.castShadow = true;
    group.add(barrel);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 6, 14), gold);
    rim.position.set(0, 2.22, 0.46);
    rim.rotation.x = Math.PI / 2 + 0.42;
    group.add(rim);
  } else if (type === 'workshop') {
    // Legend Workshop (Icy-blue glowing arcane anvil forge!)
    const frostMat = cartoonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.2, roughness: 0.2 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.4), cartoonMat(0x94a3b8));
    plinth.position.y = 0.7;
    plinth.castShadow = true;
    group.add(plinth);

    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.75), frostMat);
    anvil.position.y = 1.45;
    group.add(anvil);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), frostMat);
    crystal.position.y = 2.45;
    group.add(crystal);
    group.userData.spinPart = crystal;
  }

  group.scale.setScalar(boost);

  // Floating HP bar for buildings (shown when damaged)
  const hpBar = createWorldHpBar(type === 'hq' ? 2.4 : 1.5, type === 'hq' ? 4.4 : 3.4, '#3ad657');
  hpBar.sprite.visible = false;
  group.add(hpBar.sprite);
  group.userData.hpBar = hpBar;

  return group;
}

/**
 * Create a floating world-space Gold Cost + Icon badge hovering over each unbuilt yellow build pad!
 */
export function createPadBadgeSprite(icon, cost, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 74;
  const ctx = canvas.getContext('2d');

  // Pill background
  ctx.fillStyle = 'rgba(20, 22, 26, 0.86)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(6, 6, 148, 62, 16);
  ctx.fill();
  ctx.stroke();

  // Icon + Coin cost
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(icon, 42, 46);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px Inter, sans-serif';
  ctx.fillText(`🪙${cost}`, 106, 45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.5, 1.15, 1);
  sprite.position.y = 1.5;
  sprite.renderOrder = 15;
  return sprite;
}

/**
 * Create a glowing red skull enemy-count badge hovering at the edge of an active attack lane during Day!
 */
export function createLaneWarningSprite(count, isBoss) {
  const canvas = document.createElement('canvas');
  canvas.width = 140;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');

  // Red circular emblem
  ctx.fillStyle = isBoss ? '#991b1b' : '#dc2626';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(70, 70, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Icon
  ctx.font = '46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isBoss ? '☠️' : '🧟', 70, 82);

  // Count badge in top-right corner
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(80, 12, 54, 34, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${count}`, 107, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(2.8, 2.8, 1);
  sprite.position.y = 2.0;
  sprite.renderOrder = 18;
  return sprite;
}
