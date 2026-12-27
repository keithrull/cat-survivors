import * as THREE from 'three';
import { MAP_SLOTS, BUILDINGS, ATTACK_LANES } from './constants.js';
import { createPadBadgeSprite, createLaneWarningSprite } from './models.js';

/**
 * Hand-painted style warm ochre wasteland + olive grass meadow ground texture
 * matching Duck Survival's bright sunlit terrain!
 */
function createDuckStyleTerrainTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm sunlit ochre-tan dirt base
  ctx.fillStyle = '#c5a269';
  ctx.fillRect(0, 0, size, size);

  // Soft olive-green mossy meadow blotches around outer terrain
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const distCenter = Math.hypot(x - size / 2, y - size / 2);
    const isOuter = distCenter > size * 0.24;
    const r = 24 + Math.random() * 68;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (isOuter && Math.random() < 0.72) {
      grad.addColorStop(0, 'rgba(118, 138, 72, 0.45)');
      grad.addColorStop(1, 'rgba(118, 138, 72, 0)');
    } else {
      grad.addColorStop(0, Math.random() > 0.5 ? 'rgba(176, 138, 82, 0.28)' : 'rgba(220, 192, 138, 0.24)');
      grad.addColorStop(1, 'rgba(176, 138, 82, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Worn sandy dirt paths leading North, East, South, West into the Campfire HQ
  ctx.strokeStyle = 'rgba(166, 128, 76, 0.55)';
  ctx.lineWidth = 56;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.48, size * 0.52);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.48, size * 0.52);
  ctx.lineTo(size * 0.56, size);
  ctx.moveTo(size * 0.48, size * 0.52);
  ctx.lineTo(0, size * 0.44);
  ctx.stroke();

  // Subtle pebbles & grass blades
  for (let i = 0; i < 550; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.55 ? 'rgba(92, 118, 56, 0.45)' : 'rgba(128, 94, 54, 0.35)';
    ctx.fillRect(px, py, 3 + Math.random() * 4, 2 + Math.random() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldScene {
  constructor(container) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.daySkyColor = new THREE.Color(0x9fb87a);
    this.nightSkyColor = new THREE.Color(0x212c42);
    this.currentSkyColor = this.daySkyColor.clone();
    this.scene.background = this.currentSkyColor;
    this.scene.fog = new THREE.Fog(this.currentSkyColor, 44, 92);

    // Tilted ~62-degree semi-isometric mobile strategy camera (exact Duck Survival angle!)
    this.camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.5, 160);
    this.cameraOffset = new THREE.Vector3(0, 29, 18.5);
    this.cameraTarget = new THREE.Vector3(0, 0, -0.5);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.shakeIntensity = 0;
    this.nightBlend = 0;

    this._setupLights();
    this._buildTerrainAndScenery();
    this._buildSlotPads();

    this.laneArrowGroup = new THREE.Group();
    this.scene.add(this.laneArrowGroup);
    this.laneChevrons = [];

    window.addEventListener('resize', () => this.onResize());
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfff7e2, 0x7b8c52, 1.25);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d9, 1.85);
    this.sunLight.position.set(20, 36, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Readable twilight fill light so night combat stays vibrant and crisp!
    this.twilightFill = new THREE.DirectionalLight(0x7aa2f7, 0.3);
    this.twilightFill.position.set(-18, 24, -16);
    this.scene.add(this.twilightFill);
  }

  _buildTerrainAndScenery() {
    const tex = createDuckStyleTerrainTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 86),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Stylized low-poly pine trees, boulders, crates & grass tufts framing the camp (matching BlueStacks screenshots!)
    const pineDark = new THREE.MeshStandardMaterial({ color: 0x3b5941, roughness: 0.85, flatShading: true });
    const pineLight = new THREE.MeshStandardMaterial({ color: 0x4f7349, roughness: 0.85, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.9 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x877c6e, roughness: 0.88, flatShading: true });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.82 });

    const isClearOfPlay = (x, z) => {
      // Keep roads and slots clear
      if (Math.abs(x) < 3.5 && z < 4) return false;
      if (Math.abs(z) < 3.5 && x > -2) return false;
      if (Math.hypot(x + 2, z - 1.5) < 13.5) return false;
      for (const s of MAP_SLOTS) {
        if (Math.hypot(x - s.x, z - s.z) < 4.2) return false;
      }
      return true;
    };

    // Low-poly pine trees around outer woodland border
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const dist = 18.5 + Math.random() * 14;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (!isClearOfPlay(px, pz)) continue;

      const tree = new THREE.Group();
      const s = 0.85 + Math.random() * 0.55;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 1.2 * s, 6), trunkMat);
      trunk.position.y = 0.6 * s;
      trunk.castShadow = true;
      tree.add(trunk);

      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.35 * s, 2.2 * s, 6), pineDark);
      cone1.position.y = 2.0 * s;
      cone1.castShadow = true;
      tree.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 1.8 * s, 6), pineLight);
      cone2.position.y = 3.1 * s;
      cone2.castShadow = true;
      tree.add(cone2);

      tree.position.set(px, 0, pz);
      this.scene.add(tree);
    }

    // Scattered rocks, wooden supply crates & grass tufts inside/around wasteland
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x678f42, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 36; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const rz = (Math.random() - 0.5) * 44;
      if (!isClearOfPlay(rx, rz)) continue;

      const roll = Math.random();
      if (roll < 0.45) {
        const r = 0.55 + Math.random() * 0.85;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
        rock.position.set(rx, r * 0.42, rz);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.scene.add(rock);
      } else if (roll < 0.7) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), crateMat);
        crate.position.set(rx, 0.45, rz);
        crate.rotation.y = Math.random() * Math.PI;
        crate.castShadow = true;
        this.scene.add(crate);
      } else {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 4), grassMat);
        tuft.position.set(rx, 0.3, rz);
        this.scene.add(tuft);
      }
    }
  }

  _buildSlotPads() {
    this.padMeshes = new Map();
    this.clickablePads = [];

    MAP_SLOTS.forEach((slot) => {
      const def = BUILDINGS[slot.type];
      const group = new THREE.Group();
      group.position.set(slot.x, 0.06, slot.z);

      // Glowing yellow bordered square build pad ("light ring position" from Duck Survival!)
      const size = slot.type === 'hq' ? 4.8 : slot.type === 'wall' ? 3.8 : 2.85;
      const depth = slot.type === 'wall' ? 1.85 : size;

      const fillPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(size, depth),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        })
      );
      fillPlane.rotation.x = -Math.PI / 2;
      if (slot.rotY) fillPlane.rotation.z = -slot.rotY;
      group.add(fillPlane);

      // Crisp yellow border outline
      const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.08, depth));
      const border = new THREE.LineSegments(
        borderGeo,
        new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
      );
      if (slot.rotY) border.rotation.y = slot.rotY;
      border.position.y = 0.04;
      group.add(border);

      // Hovering Gold Cost + Building Icon sprite (for unbuilt slots!)
      let badge = null;
      if (!slot.startBuilt) {
        badge = createPadBadgeSprite(def.icon, def.levels[0].cost, def.name);
        group.add(badge);
      }

      // Click hit box
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(size + 0.5, 1.5, depth + 0.5),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 0.75;
      hitMesh.userData = { slotId: slot.id };
      group.add(hitMesh);
      this.clickablePads.push(hitMesh);

      this.scene.add(group);
      this.padMeshes.set(slot.id, { group, fillPlane, border, badge, slot });
    });
  }

  /**
   * Renders glowing red dashed chevron arrows (> > >) & enemy count skull badges
   * along every lane active for the upcoming Night (signature Duck Survival Day Phase preview!)
   */
  showAttackLanes(waveCfg, visible) {
    while (this.laneArrowGroup.children.length > 0) {
      this.laneArrowGroup.remove(this.laneArrowGroup.children[0]);
    }
    this.laneChevrons = [];
    if (!visible || !waveCfg) return;

    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });

    waveCfg.activeLanes.forEach((laneId) => {
      const lane = ATTACK_LANES[laneId];
      if (!lane) return;
      const pts = lane.waypoints;

      // Place red chevrons pointing along each segment toward camp
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.max(2, Math.floor(segLen / 1.9));
        const ang = Math.atan2(b.x - a.x, b.z - a.z);

        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const cx = THREE.MathUtils.lerp(a.x, b.x, t);
          const cz = THREE.MathUtils.lerp(a.z, b.z, t);

          const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 3), chevronMat.clone());
          arrow.rotation.x = Math.PI / 2;
          arrow.rotation.z = -ang;
          arrow.scale.set(1.1, 1.0, 0.14);
          arrow.position.set(cx, 0.14, cz);
          this.laneArrowGroup.add(arrow);
          this.laneChevrons.push({ mesh: arrow, phase: i * 1.2 + s * 0.45 });
        }
      }

      // Floating red enemy-count skull badge near the lane entrance!
      const count = waveCfg.perLaneCounts[laneId] || 12;
      const isBossLane = Boolean(waveCfg.boss && waveCfg.bossLane === laneId);
      const warnSprite = createLaneWarningSprite(count, isBossLane);
      const badgePt = pts[1] || pts[0];
      warnSprite.position.set(badgePt.x, 2.3, badgePt.z);
      this.laneArrowGroup.add(warnSprite);
    });
  }

  updatePadsAndLanes(isDay, buildingsMap, activeSlotId, hqLevel, gold, elapsed) {
    const pulse = 0.65 + Math.sin(elapsed * 5.2) * 0.35;

    // Animate red lane chevrons marching inward!
    this.laneChevrons.forEach((c) => {
      const wave = 0.35 + Math.max(0, Math.sin(elapsed * 5.5 - c.phase)) * 0.65;
      c.mesh.material.opacity = wave;
    });

    this.padMeshes.forEach((vis, slotId) => {
      const built = buildingsMap.get(slotId);
      const unlocked = !vis.slot.unlockHqLv || hqLevel >= vis.slot.unlockHqLv;
      const isSelected = activeSlotId === slotId;

      if (!unlocked) {
        vis.group.visible = false;
        return;
      }

      if (isDay) {
        vis.group.visible = true;
        if (built) {
          if (vis.badge) vis.badge.visible = false;
          const def = BUILDINGS[built.type];
          const canUp = built.level < def.maxLevel;
          vis.fillPlane.material.opacity = isSelected ? 0.35 : canUp ? 0.12 : 0.04;
          vis.border.material.color.setHex(isSelected ? 0xffffff : canUp ? 0x4ade80 : 0xfacc15);
          vis.border.material.opacity = isSelected ? 1.0 : canUp ? 0.65 : 0.25;
        } else {
          const cost = BUILDINGS[vis.slot.type].levels[0].cost;
          const canAfford = gold >= cost;
          if (vis.badge) {
            vis.badge.visible = true;
            vis.badge.position.y = 1.45 + Math.sin(elapsed * 3.5 + vis.slot.x) * 0.15;
          }
          vis.fillPlane.material.color.setHex(isSelected ? 0x4ade80 : canAfford ? 0xfacc15 : 0x94a3b8);
          vis.fillPlane.material.opacity = isSelected ? 0.42 : (canAfford ? 0.28 : 0.12) * pulse;
          vis.border.material.color.setHex(isSelected ? 0xffffff : canAfford ? 0xfef08a : 0x94a3b8);
          vis.border.material.opacity = isSelected ? 1.0 : canAfford ? 0.95 : 0.45;
        }
      } else {
        vis.group.visible = false;
      }
    });
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(1.2, Math.max(this.shakeIntensity, amount));
  }

  updateAtmosphere(dt, isNight) {
    const target = isNight ? 1 : 0;
    this.nightBlend += (target - this.nightBlend) * Math.min(1, dt * 2.6);

    this.currentSkyColor.copy(this.daySkyColor).lerp(this.nightSkyColor, this.nightBlend);
    this.scene.background.copy(this.currentSkyColor);
    this.scene.fog.color.copy(this.currentSkyColor);

    // Day bright sunlit warmth -> Vibrant readable Twilight Dusk (NOT pitch black!)
    const daySun = new THREE.Color(0xfff4d9);
    const nightMoon = new THREE.Color(0x7c9fe6);
    this.sunLight.color.copy(daySun).lerp(nightMoon, this.nightBlend);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.85, 0.92, this.nightBlend);

    const daySky = new THREE.Color(0xfff7e2);
    const nightSky = new THREE.Color(0x3a4f7a);
    const dayGround = new THREE.Color(0x7b8c52);
    const nightGround = new THREE.Color(0x283244);
    this.hemiLight.color.copy(daySky).lerp(nightSky, this.nightBlend);
    this.hemiLight.groundColor.copy(dayGround).lerp(nightGround, this.nightBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.25, 0.78, this.nightBlend);

    this.twilightFill.intensity = THREE.MathUtils.lerp(0.25, 0.85, this.nightBlend);
  }

  updateCamera(dt, focusPos) {
    const desiredX = THREE.MathUtils.clamp(focusPos.x * 0.55, -10, 10);
    const desiredZ = THREE.MathUtils.clamp(focusPos.z * 0.55, -9, 10);

    this.cameraTarget.x += (desiredX - this.cameraTarget.x) * Math.min(1, dt * 6);
    this.cameraTarget.z += (desiredZ - this.cameraTarget.z) * Math.min(1, dt * 6);

    let sx = 0;
    let sz = 0;
    if (this.shakeIntensity > 0.01) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sz = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.4);
    }

    this.camera.position.set(
      this.cameraTarget.x + this.cameraOffset.x + sx,
      this.cameraOffset.y,
      this.cameraTarget.z + this.cameraOffset.z + sz
    );
    this.camera.lookAt(this.cameraTarget.x, 0.4, this.cameraTarget.z);
  }

  projectToScreen(worldPos) {
    const v = worldPos.clone().project(this.camera);
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }

  onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
