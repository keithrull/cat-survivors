import * as THREE from 'three';
import { BUILD_PADS } from './constants.js';

/**
 * Generates a rich procedural wasteland desert/cracked-earth canvas texture
 * so the ground looks handcrafted and tactile rather than flat plastic.
 */
function createWastelandTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm sun-baked desert sand base
  ctx.fillStyle = '#c89d6c';
  ctx.fillRect(0, 0, size, size);

  // Organic sandy mottling patches
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 44;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(165, 118, 72, 0.18)' : 'rgba(222, 186, 134, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle dried earth cracks & pebbles
  ctx.strokeStyle = 'rgba(92, 62, 38, 0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 42; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 42;
      y += (Math.random() - 0.5) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = Math.random() > 0.4 ? 'rgba(104, 72, 44, 0.35)' : 'rgba(240, 214, 174, 0.32)';
    const s = 1.5 + Math.random() * 3;
    ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldScene {
  constructor(container) {
    this.container = container;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.daySkyColor = new THREE.Color(0xe6be8a);
    this.nightSkyColor = new THREE.Color(0x131d2d);
    this.currentSkyColor = this.daySkyColor.clone();
    this.scene.background = this.currentSkyColor;
    this.scene.fog = new THREE.Fog(this.currentSkyColor, 38, 86);

    // Camera — angled top-down tactical view
    this.camera = new THREE.PerspectiveCamera(46, container.clientWidth / container.clientHeight, 0.5, 160);
    this.cameraOffset = new THREE.Vector3(0, 25, 21);
    this.cameraTarget = new THREE.Vector3(0, 0, 0);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.shakeIntensity = 0;
    this.nightBlend = 0; // 0 = full day, 1 = full night

    // Lights
    this._setupLights();
    this._buildTerrainAndProps();
    this._buildPadVisuals();

    window.addEventListener('resize', () => this.onResize());
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffeed4, 0x7c5c3e, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    // Subtle rim light during night so units stay crisp and readable
    this.moonRim = new THREE.DirectionalLight(0x6da4ff, 0.25);
    this.moonRim.position.set(-20, 22, -18);
    this.scene.add(this.moonRim);
  }

  _buildTerrainAndProps() {
    const groundTex = createWastelandTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.94,
        metalness: 0.04,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.groundPlane = ground;

    // Central sandy base courtyard circle
    const courtyard = new THREE.Mesh(
      new THREE.CircleGeometry(16.8, 48),
      new THREE.MeshStandardMaterial({
        color: 0xb78b5b,
        roughness: 0.92,
      })
    );
    courtyard.rotation.x = -Math.PI / 2;
    courtyard.position.y = 0.02;
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // Painted camp perimeter ring
    const perimeterRing = new THREE.Mesh(
      new THREE.RingGeometry(16.4, 16.95, 64),
      new THREE.MeshBasicMaterial({
        color: 0xf4c97a,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      })
    );
    perimeterRing.rotation.x = -Math.PI / 2;
    perimeterRing.position.y = 0.04;
    this.scene.add(perimeterRing);

    // Dirt roads radiating N/S/E/W from HQ
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x99734c, roughness: 0.95 });
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 62), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.y = 0.03;
    roadNS.receiveShadow = true;
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(62, 3.4), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.y = 0.03;
    roadEW.receiveShadow = true;
    this.scene.add(roadNS, roadEW);

    // Decorative wasteland ruins, rusted barrels, desert rocks & cacti outside combat base
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8c6d52, roughness: 0.9, flatShading: true });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x8f4328, roughness: 0.72, metalness: 0.35 });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4f7d4d, roughness: 0.85, flatShading: true });

    const propCount = 44;
    for (let i = 0; i < propCount; i++) {
      const ang = (i / propCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = 23 + Math.random() * 24;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (Math.abs(px) < 2.8 || Math.abs(pz) < 2.8) continue; // keep roads clear

      const roll = Math.random();
      if (roll < 0.48) {
        const r = 0.8 + Math.random() * 1.6;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
        rock.position.set(px, r * 0.45, pz);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.rotation.y = Math.random() * Math.PI;
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.scene.add(rock);
      } else if (roll < 0.76) {
        // Wasteland rusted barrel / concrete pillar
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.25, 8), rustMat);
        barrel.position.set(px, 0.62, pz);
        barrel.rotation.z = (Math.random() - 0.5) * 0.25;
        barrel.castShadow = true;
        barrel.receiveShadow = true;
        this.scene.add(barrel);
      } else {
        // Desert saguaro cactus
        const cGroup = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.3, 6), cactusMat);
        stem.position.y = 1.15;
        stem.castShadow = true;
        cGroup.add(stem);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.95, 6), cactusMat);
        arm.position.set(0.45, 1.35, 0);
        arm.rotation.z = -0.35;
        arm.castShadow = true;
        cGroup.add(arm);
        cGroup.position.set(px, 0, pz);
        cGroup.rotation.y = Math.random() * Math.PI;
        this.scene.add(cGroup);
      }
    }

    // Glowing Camp Torches framing the courtyard perimeter (clear of all build pads & roads)
    this.torchLights = [];
    const torchPositions = [
      { x: -18.2, z: -5.2 },
      { x:  18.2, z: -5.2 },
      { x: -18.2, z:  5.2 },
      { x:  18.2, z:  5.2 },
      { x: -5.5,  z: -18.0 },
      { x:  5.5,  z: -18.0 },
      { x: -5.5,  z:  18.0 },
      { x:  5.5,  z:  18.0 },
    ];
    torchPositions.forEach(({ x: tx, z: tz }) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.9 })
      );
      post.position.set(tx, 1.2, tz);
      post.castShadow = true;
      this.scene.add(post);

      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: 0xff9f2e })
      );
      flame.position.set(tx, 2.6, tz);
      this.scene.add(flame);

      const light = new THREE.PointLight(0xff8e2b, 0, 14, 1.6);
      light.position.set(tx, 2.8, tz);
      this.scene.add(light);
      this.torchLights.push({ light, flame });
    });
  }

  _buildPadVisuals() {
    this.padMeshes = new Map();
    this.clickablePads = [];

    // HQ interaction ring (always at 0,0)
    const hqRing = new THREE.Mesh(
      new THREE.RingGeometry(3.45, 3.82, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffcf56,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    hqRing.rotation.x = -Math.PI / 2;
    hqRing.position.set(0, 0.06, 0);
    hqRing.userData = { padId: 'hq' };
    this.scene.add(hqRing);

    const hqHit = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 3.8, 0.5, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hqHit.position.set(0, 0.25, 0);
    hqHit.userData = { padId: 'hq' };
    this.scene.add(hqHit);
    this.clickablePads.push(hqHit);
    this.padMeshes.set('hq', { outerRing: hqRing, innerDisc: null });

    // 12 Highlighted circular build pads (Duck Survival style!)
    BUILD_PADS.forEach((pad) => {
      const group = new THREE.Group();
      group.position.set(pad.x, 0.05, pad.z);

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 2.1, 28),
        new THREE.MeshBasicMaterial({
          color: 0x38d9a9,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      group.add(outerRing);

      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.72, 24),
        new THREE.MeshBasicMaterial({
          color: 0x38d9a9,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.16,
        })
      );
      innerDisc.rotation.x = -Math.PI / 2;
      group.add(innerDisc);

      // Plus sign marker on empty pads during Day
      const plusMat = new THREE.MeshBasicMaterial({ color: 0xe6fff5, transparent: true, opacity: 0.9 });
      const plusH = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.24), plusMat);
      plusH.rotation.x = -Math.PI / 2;
      plusH.position.y = 0.02;
      const plusV = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.1), plusMat);
      plusV.rotation.x = -Math.PI / 2;
      plusV.position.y = 0.02;
      const plusGroup = new THREE.Group();
      plusGroup.add(plusH, plusV);
      group.add(plusGroup);

      // Invisible click collider
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(2.25, 2.25, 0.8, 14),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 0.4;
      hitMesh.userData = { padId: pad.id };
      group.add(hitMesh);
      this.clickablePads.push(hitMesh);

      this.scene.add(group);
      this.padMeshes.set(pad.id, { group, outerRing, innerDisc, plusGroup });
    });
  }

  updatePadsVisual(isDay, buildingsMap, activePadId, elapsed) {
    const pulse = 0.72 + Math.sin(elapsed * 4.5) * 0.28;

    this.padMeshes.forEach((vis, padId) => {
      const building = buildingsMap.get(padId);
      const isSelected = activePadId === padId;

      if (padId === 'hq') {
        vis.outerRing.material.opacity = isDay ? (isSelected ? 0.98 : 0.45 * pulse) : 0.18;
        vis.outerRing.material.color.setHex(isSelected ? 0xffe066 : 0xf4b942);
        return;
      }

      if (isDay) {
        vis.group.visible = true;
        if (building) {
          vis.plusGroup.visible = false;
          vis.outerRing.material.color.setHex(isSelected ? 0xffe066 : 0xf59f00);
          vis.outerRing.material.opacity = isSelected ? 0.98 : 0.55;
          vis.innerDisc.material.opacity = isSelected ? 0.22 : 0.06;
        } else {
          vis.plusGroup.visible = true;
          vis.outerRing.material.color.setHex(isSelected ? 0xffe066 : 0x38d9a9);
          vis.outerRing.material.opacity = isSelected ? 0.98 : 0.75 * pulse;
          vis.innerDisc.material.color.setHex(isSelected ? 0xffe066 : 0x38d9a9);
          vis.innerDisc.material.opacity = isSelected ? 0.34 : 0.15 * pulse;
        }
      } else {
        // Hide empty build circles cleanly during night combat so battle stays crisp
        vis.group.visible = Boolean(building);
        if (building) {
          vis.plusGroup.visible = false;
          vis.outerRing.material.opacity = 0.16;
          vis.innerDisc.material.opacity = 0.02;
        }
      }
    });
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(1.4, Math.max(this.shakeIntensity, amount));
  }

  updateAtmosphere(dt, isNight, elapsed) {
    const target = isNight ? 1 : 0;
    this.nightBlend += (target - this.nightBlend) * Math.min(1, dt * 2.4);

    // Sky & fog color blend
    this.currentSkyColor.copy(this.daySkyColor).lerp(this.nightSkyColor, this.nightBlend);
    this.scene.background.copy(this.currentSkyColor);
    this.scene.fog.color.copy(this.currentSkyColor);

    // Directional sun -> cool moon
    const daySun = new THREE.Color(0xfff1d6);
    const nightMoon = new THREE.Color(0x6d93d6);
    this.sunLight.color.copy(daySun).lerp(nightMoon, this.nightBlend);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.9, 0.72, this.nightBlend);

    // Hemisphere ambient
    const daySky = new THREE.Color(0xffeed4);
    const nightSky = new THREE.Color(0x283e63);
    const dayGround = new THREE.Color(0x7c5c3e);
    const nightGround = new THREE.Color(0x1b2230);
    this.hemiLight.color.copy(daySky).lerp(nightSky, this.nightBlend);
    this.hemiLight.groundColor.copy(dayGround).lerp(nightGround, this.nightBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.58, this.nightBlend);

    this.moonRim.intensity = THREE.MathUtils.lerp(0.15, 0.85, this.nightBlend);

    // Campfire torches flicker warmly at night
    this.torchLights.forEach((t, idx) => {
      const flicker = 0.88 + Math.sin(elapsed * 9 + idx * 1.7) * 0.14;
      t.light.intensity = this.nightBlend * 3.4 * flicker;
      t.flame.scale.setScalar(0.65 + this.nightBlend * 0.55 * flicker);
    });
  }

  updateCamera(dt, focusPos) {
    // Follow cat hero smoothly with gentle clamp so base stays visible
    const desiredX = THREE.MathUtils.clamp(focusPos.x * 0.55, -13, 13);
    const desiredZ = THREE.MathUtils.clamp(focusPos.z * 0.55, -11, 13);

    this.cameraTarget.x += (desiredX - this.cameraTarget.x) * Math.min(1, dt * 6);
    this.cameraTarget.z += (desiredZ - this.cameraTarget.z) * Math.min(1, dt * 6);

    let sx = 0;
    let sz = 0;
    if (this.shakeIntensity > 0.01) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sz = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.2);
    }

    this.camera.position.set(
      this.cameraTarget.x + this.cameraOffset.x + sx,
      this.cameraOffset.y,
      this.cameraTarget.z + this.cameraOffset.z + sz
    );
    this.camera.lookAt(this.cameraTarget.x, 0.5, this.cameraTarget.z);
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
