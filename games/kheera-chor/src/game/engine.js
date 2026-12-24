import * as THREE from 'three';
import { createTextures } from './textures.js';
import { SoundEngine } from './audio.js';
import { LEVELS, SABJI_TYPES } from './levels.js';
import {
  createPlayerModel,
  createGuardModel,
  createDogModel,
  createSabjiPickup,
  createVisionCone,
  createBushMesh,
  createObstacleMesh,
  createExitGate,
  createStringLightLine,
  createTree,
  createTripStoneMesh,
  createDryLeafPatch,
  createKhetBed,
} from './models.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Segment-AABB intersection (2D XZ plane) for line-of-sight checks
function segmentHitsRect(x1, z1, x2, z2, r) {
  const minX = r.x - r.w / 2;
  const maxX = r.x + r.w / 2;
  const minZ = r.z - r.d / 2;
  const maxZ = r.z + r.d / 2;

  let tmin = 0;
  let tmax = 1;
  const dx = x2 - x1;
  const dz = z2 - z1;

  if (Math.abs(dx) < 1e-6) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x1) * inv;
    let t2 = (maxX - x1) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z1) * inv;
    let t2 = (maxZ - z1) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return tmax >= tmin && tmin >= 0 && tmin <= 1;
}

function resolveCircleAABB(pos, radius, rect) {
  const hw = rect.w / 2;
  const hd = rect.d / 2;
  const closestX = clamp(pos.x, rect.x - hw, rect.x + hw);
  const closestZ = clamp(pos.z, rect.z - hd, rect.z + hd);
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq < radius * radius) {
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      // Inside box: push out along shallowest axis
      const px = hw - Math.abs(pos.x - rect.x) + radius;
      const pz = hd - Math.abs(pos.z - rect.z) + radius;
      if (px < pz) pos.x += pos.x < rect.x ? -px : px;
      else pos.z += pos.z < rect.z ? -pz : pz;
    }
  }
}

export class GameEngine {
  constructor(canvas, worldLabelsEl, callbacks) {
    this.canvas = canvas;
    this.worldLabelsEl = worldLabelsEl;
    this.callbacks = callbacks;

    this.sound = new SoundEngine();
    this.textures = createTextures();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 160);

    this.levelGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.levelGroup, this.fxGroup);

    // Shared FX geometries & texture cache set (prevents GPU leaks)
    this.sharedTextures = new Set(Object.values(this.textures));
    this.particleGeo = new THREE.SphereGeometry(0.11, 6, 6);
    this.soundRingGeo = new THREE.RingGeometry(0.35, 0.52, 28);
    this.pebbleGeo = new THREE.DodecahedronGeometry(0.14, 0);

    // State
    this.mode = 'title'; // title | playing | paused | win | lose
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.elapsed = 0;
    this.totalTime = 0;
    this.camYaw = 0; // slight orbit offset
    this.camShake = 0;
    this.hitStop = 0;

    // Input
    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.touchSneak = false;
    this.isDraggingCam = false;
    this.lastDragX = 0;

    // Entities
    this.colliders = [];
    this.sightBlockers = [];
    this.kheeras = [];
    this.guards = [];
    this.dogs = [];
    this.pebblePiles = [];
    this.tripStones = [];
    this.projectiles = [];
    this.soundRings = [];
    this.particles = [];
    this.speechBubbles = [];
    this.labelEls = new Map();
    this.exitGate = null;
    this.gateUnlocked = false;
    this.exitArrow = null;

    this.player = {
      x: 0,
      z: 0,
      yaw: Math.PI,
      radius: 0.45,
      model: null,
      hearts: 3,
      maxHearts: 3,
      stolen: 0,
      goldenStolen: 0,
      stolenTypes: [],
      stolenCounts: {},
      speedBoostTimer: 0,
      score: 0,
      pebbles: 3,
      stamina: 1,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: { x: 0, z: -1 },
      invulnTimer: 0,
      knockVx: 0,
      knockVz: 0,
      sneaking: false,
      hidden: false,
      lastHidden: false,
      wasDetected: false,
      timesBonked: 0,
      stepTimer: 0,
      leafCooldown: 0,
      animPhase: 0,
      pluckTimer: 0,
      tripTimer: 0,
      tripDuration: 1.25,
      tripCooldown: 0,
    };

    this._onResize = this._onResize.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._tick = this._tick.bind(this);

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);

    this._onResize();
    this.loadLevel(0, 'title');

    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.sound.stopVoices();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    this._disposeGroup(this.levelGroup);
    this._disposeGroup(this.fxGroup);
    this.particleGeo.dispose();
    this.soundRingGeo.dispose();
    this.pebbleGeo.dispose();
    this.sharedTextures.forEach((tex) => tex.dispose());
    this.renderer.dispose();
  }

  _disposeGroup(group) {
    const sharedGeos = new Set([this.particleGeo, this.soundRingGeo, this.pebbleGeo]);
    while (group.children.length) {
      const child = group.children[0];
      child.traverse((node) => {
        if (node.geometry && !sharedGeos.has(node.geometry)) {
          node.geometry.dispose();
        }
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            if (m.map && !this.sharedTextures.has(m.map)) {
              m.map.dispose();
            }
            m.dispose();
          });
        }
      });
      group.remove(child);
    }
  }

  _onBlur() {
    this.keys.clear();
    this.isDraggingCam = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchSneak = false;
  }

  _onResize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _onKeyDown(e) {
    this.sound.unlock();
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;

    this.keys.add(code);

    if (code === 'KeyM') {
      const muted = this.sound.toggleMute();
      this.callbacks.onMuteChange?.(muted);
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing') this.setPaused(true);
      else if (this.mode === 'paused') this.setPaused(false);
      return;
    }

    if (code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'lose')) {
      this.startLevel(this.levelIndex);
      return;
    }

    if (this.mode !== 'playing') return;

    if (code === 'Space') this.triggerDash();
    if (code === 'KeyF' || code === 'KeyG') this.throwPebble();
    if (code === 'KeyE') this.tryManualPluck();
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _onPointerDown(e) {
    this.sound.unlock();
    if (e.button === 2) {
      if (this.mode === 'playing') this.throwPebble();
      return;
    }
    if (this.mode === 'playing') {
      this.isDraggingCam = true;
      this.lastDragX = e.clientX;
    }
  }

  _onPointerMove(e) {
    if (!this.isDraggingCam || this.mode !== 'playing') return;
    const dx = e.clientX - this.lastDragX;
    this.lastDragX = e.clientX;
    this.camYaw -= dx * 0.0065;
  }

  _onPointerUp() {
    this.isDraggingCam = false;
  }

  setTouchMove(x, y) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  setTouchSneak(val) {
    this.touchSneak = val;
  }

  toggleMute() {
    this.sound.unlock();
    const m = this.sound.toggleMute();
    this.callbacks.onMuteChange?.(m);
    return m;
  }

  startLevel(index) {
    this.sound.unlock();
    this.loadLevel(index, 'playing');
  }

  previewLevel(index) {
    this.loadLevel(index, 'title');
  }

  setPaused(paused) {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
      this.sound.stopVoices();
      this.keys.clear();
      this.isDraggingCam = false;
      this.callbacks.onModeChange?.('paused');
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
      this.callbacks.onModeChange?.('playing');
    }
  }

  returnToTitle() {
    this.loadLevel(this.levelIndex, 'title');
  }

  _clearWorldLabels() {
    this.labelEls.forEach((el) => el.remove());
    this.labelEls.clear();
    this.speechBubbles.forEach((b) => b.el.remove());
    this.speechBubbles = [];
    this.worldLabelsEl.innerHTML = '';
  }

  _sayBubble(text, getPos, style = 'chacha', duration = 1.65) {
    const el = document.createElement('div');
    el.className = `speech-bubble ${style}`;
    el.textContent = text;
    this.worldLabelsEl.appendChild(el);
    this.speechBubbles.push({ el, getPos, life: duration, maxLife: duration });
    if (this.speechBubbles.length > 5) {
      const old = this.speechBubbles.shift();
      old.el.remove();
    }
  }

  _ensureLabel(key, className, text) {
    let el = this.labelEls.get(key);
    if (!el) {
      el = document.createElement('div');
      el.className = className;
      this.worldLabelsEl.appendChild(el);
      this.labelEls.set(key, el);
    }
    if (el.textContent !== text) el.textContent = text;
    return el;
  }

  _projectLabel(el, wx, wy, wz, visible = true) {
    if (!visible) {
      el.style.opacity = '0';
      return;
    }
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    if (v.z > 1 || v.z < -1) {
      el.style.opacity = '0';
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const sx = (v.x * 0.5 + 0.5) * rect.width;
    const sy = (-v.y * 0.5 + 0.5) * rect.height;
    el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    el.style.opacity = '1';
  }

  _buildSkyDome(topHex, horizonHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    const cTop = new THREE.Color(topHex);
    const cHor = new THREE.Color(horizonHex);
    g.addColorStop(0, `#${cTop.getHexString()}`);
    g.addColorStop(0.55, `#${cHor.getHexString()}`);
    g.addColorStop(1, `#${cHor.clone().multiplyScalar(0.55).getHexString()}`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
  }

  loadLevel(index, mode = 'playing') {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    this.mode = mode;
    this.elapsed = 0;
    this.camYaw = 0;
    this.camShake = 0;
    this.hitStop = 0;
    this.gateUnlocked = false;

    this.sound.stopVoices();
    // Dispose & clear previous scene meshes
    this._disposeGroup(this.levelGroup);
    this._disposeGroup(this.fxGroup);
    this._clearWorldLabels();

    this.colliders = [];
    this.sightBlockers = [];
    this.kheeras = [];
    this.guards = [];
    this.dogs = [];
    this.pebblePiles = [];
    this.tripStones = [];
    this.projectiles = [];
    this.soundRings = [];
    this.particles = [];

    const lv = this.level;

    // Atmosphere & lighting
    this.scene.fog = new THREE.Fog(lv.fogColor, lv.fogNear, lv.fogFar);
    this.levelGroup.add(this._buildSkyDome(lv.skyTop, lv.skyHorizon));

    const hemi = new THREE.HemisphereLight(lv.hemiSky, lv.hemiGround, lv.hemiIntensity);
    this.levelGroup.add(hemi);

    const sun = new THREE.DirectionalLight(lv.sunColor, lv.sunIntensity);
    sun.position.set(...lv.sunPos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    const sExt = 24;
    sun.shadow.camera.left = -sExt;
    sun.shadow.camera.right = sExt;
    sun.shadow.camera.top = sExt;
    sun.shadow.camera.bottom = -sExt;
    sun.shadow.bias = -0.0005;
    this.levelGroup.add(sun);

    // Moon or Sunset disc in the sky
    const orbColor = lv.theme === 'moon' ? 0xf8fafc : lv.theme === 'mandi' ? 0xffb703 : 0xffd166;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(lv.theme === 'moon' ? 3.2 : 4.6, 20, 16),
      new THREE.MeshBasicMaterial({ color: orbColor, fog: false })
    );
    orb.position.set(lv.sunPos[0] * 1.9, 26, -68);
    this.levelGroup.add(orb);

    // Twinkling stars for moon & mandi themes
    if (lv.theme !== 'dusk') {
      const starPos = [];
      for (let i = 0; i < 160; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * 0.42 * Math.PI;
        const rad = 82;
        starPos.push(
          Math.sin(phi) * Math.cos(theta) * rad,
          Math.cos(phi) * rad + 6,
          Math.sin(phi) * Math.sin(theta) * rad
        );
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
      this.levelGroup.add(
        new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.45, fog: false }))
      );
    }

    // Courtyard ground
    const groundGeo = new THREE.PlaneGeometry(lv.width, lv.depth);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures[lv.groundKey],
      roughness: 0.94,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.levelGroup.add(ground);

    // Exterior countryside plane
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        color: lv.theme === 'moon' ? 0x263832 : lv.theme === 'mandi' ? 0x3b2c26 : 0x748545,
        roughness: 1,
      })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.06;
    outerGround.receiveShadow = true;
    this.levelGroup.add(outerGround);

    // Surrounding mud walls (with exit gate gap on south wall)
    const wallMat = new THREE.MeshStandardMaterial({ map: this.textures.mudWall, roughness: 0.92 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9c4221, roughness: 0.85 });
    const hw = lv.width / 2;
    const hd = lv.depth / 2;
    const wh = 2.6;
    const wt = 0.8;

    const addWall = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), wallMat);
      m.position.set(x, wh / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, d + 0.16), capMat);
      cap.position.set(x, wh + 0.08, z);
      cap.castShadow = true;
      this.levelGroup.add(m, cap);
      this.colliders.push({ x, z, w, d });
    };

    addWall(0, -hd - wt / 2, lv.width + wt * 2, wt); // North
    addWall(-hw - wt / 2, 0, wt, lv.depth); // West
    addWall(hw + wt / 2, 0, wt, lv.depth); // East
    // South wall split for the exit gate (gap = 4.6 wide)
    const gap = 4.6;
    const segW = (lv.width - gap) / 2;
    addWall(-hw + segW / 2, hd + wt / 2, segW + wt, wt);
    addWall(hw - segW / 2, hd + wt / 2, segW + wt, wt);

    // Exit Gate
    this.exitGate = createExitGate(this.textures);
    this.exitGate.root.position.set(lv.exit.x, 0, hd + 0.18);
    this.levelGroup.add(this.exitGate.root);

    // Floating green beacon arrow pointing at gate once unlocked
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.48, 0.9, 4),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    arrow.rotation.x = Math.PI;
    arrow.position.set(lv.exit.x, 4.4, hd - 0.8);
    arrow.visible = false;
    this.exitArrow = arrow;
    this.levelGroup.add(arrow);

    // Decorative trees outside walls
    const treeCoords = [
      [-hw - 6, -hd - 4],
      [hw + 6, -hd - 3],
      [-hw - 7, 2],
      [hw + 7, 3],
      [0, -hd - 7],
      [-hw - 4, hd + 5],
      [hw + 4, hd + 5],
    ];
    treeCoords.forEach(([tx, tz], i) => {
      const tr = createTree(lv.theme);
      tr.position.set(tx, 0, tz);
      const s = 0.85 + (i % 3) * 0.2;
      tr.scale.set(s, s, s);
      tr.rotation.y = i * 1.1;
      this.levelGroup.add(tr);
    });

    // Raised plowed Indian khet soil beds with furrows, mud bunds & crop sprouts
    lv.beds.forEach((b) => {
      this.levelGroup.add(createKhetBed(b, this.textures));
    });

    // Solid Obstacles
    lv.obstacles.forEach((obs) => {
      const mesh = createObstacleMesh(obs, this.textures);
      mesh.position.set(obs.x, 0, obs.z);
      this.levelGroup.add(mesh);
      const box = { x: obs.x, z: obs.z, w: obs.w, d: obs.d };
      this.colliders.push(box);
      // Low charpai doesn't fully block standing lantern sight as much, but solid walls/hay/well/thela/crates do
      if (obs.type !== 'charpai') {
        this.sightBlockers.push(box);
      }
    });

    // Hiding bushes (mustard/sarson patches)
    lv.bushes.forEach((bush) => {
      const m = createBushMesh(bush.r, lv.theme);
      m.position.set(bush.x, 0, bush.z);
      this.levelGroup.add(m);
    });

    // Crunchy dry leaf traps (curled fallen autumn leaves + twigs)
    lv.leaves.forEach((lf) => {
      const group = createDryLeafPatch(lf.r, this.textures);
      group.position.set(lf.x, 0, lf.z);
      this.levelGroup.add(group);
    });

    // Refillable pebble piles
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.7 });
    lv.pebblePiles.forEach((pp) => {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneMat);
        const a = (i / 5) * Math.PI * 2;
        s.position.set(Math.cos(a) * 0.22, 0.1, Math.sin(a) * 0.22);
        s.castShadow = true;
        g.add(s);
      }
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 20),
        new THREE.MeshBasicMaterial({
          color: 0xe5e7eb,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      g.add(ring);
      g.position.set(pp.x, 0, pp.z);
      this.levelGroup.add(g);
      this.pebblePiles.push({ x: pp.x, z: pp.z, cooldown: 0, mesh: g });
    });

    // Tripping stone hazards (step on one -> fall flat & scatter sabjis!)
    (lv.stones || []).forEach((st, idx) => {
      const r = st.r || 0.78;
      const g = createTripStoneMesh(r, idx * 1.4);
      g.position.set(st.x, 0, st.z);
      this.levelGroup.add(g);
      this.tripStones.push({ x: st.x, z: st.z, r, cooldown: 0, mesh: g });
    });

    // Festive string lights
    (lv.stringLights || []).forEach((sl) => {
      this.levelGroup.add(createStringLightLine(sl.a, sl.b, 10));
    });

    // Ambient drifting fireflies / dusk motes for atmosphere
    const moteCount = lv.theme === 'dusk' ? 28 : 44;
    const motePositions = new Float32Array(moteCount * 3);
    this.fireflySeeds = [];
    for (let i = 0; i < moteCount; i++) {
      const mx = (Math.random() - 0.5) * (lv.width - 2);
      const my = 0.7 + Math.random() * 3.1;
      const mz = (Math.random() - 0.5) * (lv.depth - 2);
      motePositions[i * 3] = mx;
      motePositions[i * 3 + 1] = my;
      motePositions[i * 3 + 2] = mz;
      this.fireflySeeds.push({ x: mx, y: my, z: mz, phase: Math.random() * Math.PI * 2 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.fireflies = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: lv.theme === 'moon' ? 0xfef08a : 0xffd166,
        size: 0.24,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    this.levelGroup.add(this.fireflies);

    // Sabjis (kheera, gajar, muli, tamatar, baingan, mirchi, golden shahi kheera)!
    lv.sabjis.forEach((k, idx) => {
      const elev = k.elevated || (k.onWellEdge ? 1.15 : 0);
      const kind = k.type || 'kheera';
      const meta = SABJI_TYPES[kind] || SABJI_TYPES.kheera;
      const model = createSabjiPickup(this.textures, kind, elev);
      model.root.position.set(k.x, 0, k.z);
      this.levelGroup.add(model.root);
      this.kheeras.push({
        id: idx,
        x: k.x,
        z: k.z,
        type: kind,
        meta,
        golden: !!meta.golden,
        elevated: elev,
        collected: false,
        bobOffset: idx * 0.9,
        model,
        pickupLock: 0,
        scattering: false,
        scatterVx: 0,
        scatterVy: 0,
        scatterVz: 0,
        scatterY: 0,
        scattered: false,
      });
    });

    // Reset player
    const pModel = createPlayerModel(this.textures);
    pModel.root.position.set(lv.spawn.x, 0, lv.spawn.z);
    this.levelGroup.add(pModel.root);

    this.player = {
      x: lv.spawn.x,
      z: lv.spawn.z,
      yaw: Math.PI,
      radius: 0.45,
      model: pModel,
      hearts: 3,
      maxHearts: 3,
      stolen: 0,
      goldenStolen: 0,
      stolenTypes: [],
      stolenCounts: {},
      speedBoostTimer: 0,
      score: 0,
      pebbles: lv.startPebbles,
      stamina: 1,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: { x: 0, z: -1 },
      invulnTimer: 0,
      knockVx: 0,
      knockVz: 0,
      sneaking: false,
      hidden: false,
      lastHidden: false,
      wasDetected: false,
      timesBonked: 0,
      stepTimer: 0,
      leafCooldown: 0,
      animPhase: 0,
      pluckTimer: 0,
      tripTimer: 0,
      tripDuration: 1.25,
      tripCooldown: 0,
    };

    // Guards (Chachas)
    lv.guards.forEach((gDef, idx) => {
      const gm = createGuardModel(this.textures, idx);
      const start = gDef.waypoints[0];
      gm.root.position.set(start.x, 0, start.z);
      const cone = createVisionCone(gDef.viewDist, gDef.viewAngle, 0xffca63);
      gm.root.add(cone);
      this.levelGroup.add(gm.root);
      this.guards.push({
        id: `guard-${idx}`,
        name: gDef.name,
        x: start.x,
        z: start.z,
        yaw: 0,
        radius: 0.56,
        speed: gDef.speed,
        chaseSpeed: gDef.chaseSpeed,
        viewDist: gDef.viewDist,
        viewAngle: gDef.viewAngle,
        waypoints: gDef.waypoints,
        wpIndex: 1 % gDef.waypoints.length,
        waitTimer: 0.6,
        state: 'patrol', // patrol | investigate | chase
        suspicion: 0,
        targetX: start.x,
        targetZ: start.z,
        stateTimer: 0,
        slideSign: idx % 2 === 0 ? 1 : -1,
        slideTimer: 0,
        animPhase: Math.random() * 6,
        model: gm,
        cone,
      });
    });

    // Dogs (Sheru) — pick a fresh random open sleeping spot on every run!
    lv.dogs.forEach((dDef, idx) => {
      const spot = this._pickDogSleepSpot(dDef, lv);
      const dm = createDogModel();
      dm.root.position.set(spot.x, 0, spot.z);
      const cone = createVisionCone(dDef.viewDist, 0.85, 0xffb703);
      cone.material.opacity = 0.14;
      dm.root.add(cone);
      this.levelGroup.add(dm.root);
      this.dogs.push({
        id: `dog-${idx}`,
        name: dDef.name,
        homeX: spot.x,
        homeZ: spot.z,
        x: spot.x,
        z: spot.z,
        yaw: spot.yaw,
        radius: 0.44,
        speed: dDef.speed,
        chaseSpeed: dDef.chaseSpeed,
        hearDist: dDef.hearDist,
        viewDist: dDef.viewDist,
        state: 'sleep', // sleep | investigate | chase | return
        suspicion: 0,
        targetX: spot.x,
        targetZ: spot.z,
        stateTimer: 0,
        barkTimer: 0,
        slideSign: 1,
        slideTimer: 0,
        animPhase: 0,
        model: dm,
        cone,
      });
    });

    // Snap camera immediately
    this._updateCamera(1, true);
    this.callbacks.onModeChange?.(mode);
    this.callbacks.onLevelChange?.(this.levelIndex, this.level);
    this._emitHud();
  }

  _pickDogSleepSpot(dDef, lv) {
    const margin = 2.4;
    const minPlayerDist = 7.0;
    const minX = -lv.width / 2 + margin;
    const maxX = lv.width / 2 - margin;
    const minZ = -lv.depth / 2 + margin;
    // Keep Sheru out of the immediate south entrance corridor
    const maxZ = Math.min(lv.depth / 2 - margin, lv.spawn.z - 4.0);

    for (let attempt = 0; attempt < 80; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const z = minZ + Math.random() * Math.max(2, maxZ - minZ);

      if (Math.hypot(x - lv.spawn.x, z - lv.spawn.z) < minPlayerDist) continue;

      let blocked = false;
      for (const box of this.colliders) {
        if (Math.abs(x - box.x) < box.w / 2 + 1.05 && Math.abs(z - box.z) < box.d / 2 + 1.05) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Stay off raised plowed khet beds so Sheru naps cleanly on flat farm paths
      for (const bed of lv.beds || []) {
        if (Math.abs(x - bed.x) < bed.w / 2 + 0.8 && Math.abs(z - bed.z) < bed.d / 2 + 0.8) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Avoid hiding bushes and trip stones
      for (const bush of lv.bushes || []) {
        if (Math.hypot(x - bush.x, z - bush.z) < bush.r + 0.9) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (const st of this.tripStones || []) {
        if (Math.hypot(x - st.x, z - st.z) < st.r + 0.85) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      return { x, z, yaw: Math.random() * Math.PI * 2 };
    }

    return { x: dDef.x, z: dDef.z, yaw: Math.random() * Math.PI * 2 };
  }

  triggerDash() {
    const p = this.player;
    if (this.mode !== 'playing' || p.tripTimer > 0 || p.dashCooldown > 0 || p.stamina < 0.4) return;
    const mv = this._getMoveVector();
    if (mv.len > 0.05) {
      p.dashDir = { x: mv.x, z: mv.z };
      p.yaw = Math.atan2(mv.x, mv.z);
    } else {
      p.dashDir = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
    }
    p.dashTimer = 0.22;
    p.dashCooldown = 0.65;
    p.stamina = Math.max(0, p.stamina - 0.55);
    this.sound.playDash();
    this._spawnDust(p.x, 0.2, p.z, 0xf3e5ab, 8);
    this._emitSoundRing(p.x, p.z, 7.2, 0xfef08a, 'player');
  }

  throwPebble() {
    const p = this.player;
    if (this.mode !== 'playing' || p.pebbles <= 0) {
      if (p.pebbles <= 0) this.callbacks.onToast?.('No pebbles! Grab more at stone piles.');
      return;
    }
    p.pebbles--;
    const dx = Math.sin(p.yaw);
    const dz = Math.cos(p.yaw);
    const mesh = new THREE.Mesh(
      this.pebbleGeo,
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 })
    );
    mesh.castShadow = true;
    mesh.position.set(p.x + dx * 0.5, 1.15, p.z + dz * 0.5);
    this.fxGroup.add(mesh);

    this.projectiles.push({
      mesh,
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      vx: dx * 12.5,
      vy: 5.4,
      vz: dz * 12.5,
      life: 2.0,
    });
    this.sound.playPebbleThrow();
    this._emitHud();
  }

  tryManualPluck() {
    const p = this.player;
    if (p.tripTimer > 0) return;
    for (const k of this.kheeras) {
      if (k.collected || k.pickupLock > 0 || k.scattering) continue;
      const dist = Math.hypot(p.x - k.x, p.z - k.z);
      const reach = k.elevated > 0.1 ? 2.75 : 1.75;
      if (dist <= reach) {
        this._collectKheera(k);
        return;
      }
    }
  }

  _collectKheera(k) {
    k.collected = true;
    k.model.root.visible = false;
    const p = this.player;
    const meta = k.meta || SABJI_TYPES.kheera;
    p.stolen++;
    if (k.golden) p.goldenStolen++;
    p.stolenTypes.push(k.type);
    p.stolenCounts[k.type] = (p.stolenCounts[k.type] || 0) + 1;
    p.score += meta.points;
    p.model.updateBag(p.stolen, p.stolenTypes);

    if (meta.speedBoost) {
      p.speedBoostTimer = Math.max(p.speedBoostTimer, meta.speedBoost);
      p.stamina = 1;
    }

    this.sound.playPluck(k.type);
    this._spawnDust(k.x, k.elevated + 0.5, k.z, meta.dust, k.golden || k.type === 'mirchi' ? 16 : 10);
    this.camShake = Math.max(this.camShake, k.golden ? 0.16 : 0.08);
    // Sneaking while plucking keeps noise minimal!
    const noiseRadius = p.sneaking ? (k.golden ? 2.4 : 1.2) : k.golden ? 5.2 : 3.2;
    this._emitSoundRing(k.x, k.z, noiseRadius, k.golden ? 0xfbbf24 : meta.dust, 'player');

    if (k.golden) {
      this._sayBubble('JACKPOT! ✨', () => ({ x: p.x, y: 2.05, z: p.z }), 'chor', 1.4);
      this.callbacks.onToast?.(`+${meta.points} ${meta.toast}`);
    } else if (k.type === 'mirchi') {
      this._sayBubble('AAH! TIKHI!', () => ({ x: p.x, y: 2.05, z: p.z }), 'mirchi', 1.4);
      this.callbacks.onToast?.(`+${meta.points} ${meta.toast}`);
    } else {
      this._sayBubble(`+${meta.points} ${meta.name}!`, () => ({ x: p.x, y: 1.95, z: p.z }), 'chor', 1.0);
      this.callbacks.onToast?.(`+${meta.points} ${meta.name}`);
    }

    if (!this.gateUnlocked && p.stolen >= this.level.targetSabjis) {
      this._unlockGate();
    }
    this._emitHud();
  }

  _unlockGate() {
    this.gateUnlocked = true;
    this.sound.playGateOpen();
    this.exitGate.padMat.color.setHex(0x4ade80);
    this.exitGate.padMat.opacity = 0.42;
    this.exitGate.gateLight.color.setHex(0x4ade80);
    this.exitGate.gateLight.intensity = 3.2;
    this.exitArrow.visible = true;
    this.callbacks.onToast?.('GATE OPEN! Escape with your sabji!');
  }

  _lockGate() {
    this.gateUnlocked = false;
    this.exitGate.padMat.color.setHex(0xfbbf24);
    this.exitGate.padMat.opacity = 0.22;
    this.exitGate.gateLight.color.setHex(0xfbbf24);
    this.exitGate.gateLight.intensity = 1.6;
    this.exitArrow.visible = false;
  }

  _tripOnStone(stone) {
    const p = this.player;
    if (this.mode !== 'playing' || p.tripTimer > 0 || p.tripCooldown > 0) return;

    p.tripTimer = p.tripDuration;
    p.tripCooldown = 2.1;
    stone.cooldown = 2.8;
    p.dashTimer = 0;
    p.pluckTimer = 0;
    this.camShake = Math.max(this.camShake, 0.34);

    // Scatter every collected sabji right out of the hand-held jhola!
    const collectedItems = this.kheeras.filter((k) => k.collected);
    const scatteredCount = collectedItems.length;
    if (scatteredCount > 0) {
      const lv = this.level;
      collectedItems.forEach((k, idx) => {
        const meta = k.meta || SABJI_TYPES.kheera;
        k.collected = false;
        k.scattered = true;
        k.elevated = 0;
        k.pickupLock = 0.65;
        k.scattering = true;

        // Fan scattered sabjis forward & around the spilled jhola
        const baseAngle = p.yaw + (idx - (scatteredCount - 1) / 2) * 0.72 + (Math.random() - 0.5) * 0.35;
        const speed = 3.4 + (idx % 3) * 1.15 + Math.random() * 1.4;
        k.x = clamp(p.x + Math.sin(p.yaw) * 0.55, -lv.width / 2 + 1.0, lv.width / 2 - 1.0);
        k.z = clamp(p.z + Math.cos(p.yaw) * 0.55, -lv.depth / 2 + 1.0, lv.depth / 2 - 1.0);
        k.scatterY = 0.9;
        k.scatterVx = Math.sin(baseAngle) * speed;
        k.scatterVy = 4.2 + Math.random() * 2.2;
        k.scatterVz = Math.cos(baseAngle) * speed;

        k.model.baseY = 0.45;
        k.model.root.position.set(k.x, 0, k.z);
        k.model.itemGroup.position.y = k.scatterY;
        k.model.root.visible = true;

        // Update tallies & score so re-picking restores cleanly without double-scoring
        p.score = Math.max(0, p.score - meta.points);
        if (k.golden) p.goldenStolen = Math.max(0, p.goldenStolen - 1);
        p.stolenCounts[k.type] = Math.max(0, (p.stolenCounts[k.type] || 0) - 1);
      });

      p.stolen = 0;
      p.stolenTypes = [];
      p.model.updateBag(0, []);

      if (this.gateUnlocked) {
        this._lockGate();
      }
    }

    this.sound.playTrip(scatteredCount > 0);
    this._spawnDust(p.x, 0.25, p.z, 0xd6b892, 14);
    this._emitSoundRing(p.x, p.z, 6.2, 0xfbbf24, 'trip');
    this._sayBubble(
      scatteredCount > 0 ? 'DHAPP! Sabji gir gayi!' : 'DHAPP! Patthar!',
      () => ({ x: p.x, y: 1.85, z: p.z }),
      'chor',
      1.65
    );
    this.callbacks.onToast?.(
      scatteredCount > 0
        ? `DHAPP! Tripped on a stone! ${scatteredCount} sabji scattered — pick them up!`
        : 'DHAPP! Watch out for stones!'
    );
    this._emitHud();
  }

  _spawnDust(x, y, z, colorHex, count = 7) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.particleGeo,
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
      );
      m.position.set(x, y, z);
      this.fxGroup.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.6 + Math.random() * 2.8,
        vz: Math.sin(ang) * spd,
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7,
      });
    }
  }

  _emitSoundRing(x, z, radius, colorHex, source = 'player') {
    const ring = new THREE.Mesh(
      this.soundRingGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    this.fxGroup.add(ring);
    this.soundRings.push({ mesh: ring, maxR: radius, life: 0.55, maxLife: 0.55 });

    // Alert nearby guards & dogs!
    let guardSpoke = false;
    this.guards.forEach((g) => {
      const d = Math.hypot(g.x - x, g.z - z);
      if (d <= radius + 1.2 && g.state !== 'chase') {
        g.state = 'investigate';
        g.targetX = x;
        g.targetZ = z;
        g.stateTimer = 4.2;
        g.suspicion = Math.max(g.suspicion, 0.45);
        if (!guardSpoke) {
          guardSpoke = true;
          this.sound.playSuspicious(g.name);
        }
      }
    });

    this.dogs.forEach((dog) => {
      const d = Math.hypot(dog.x - x, dog.z - z);
      if (d <= Math.max(radius + 1.5, source === 'pebble' ? dog.hearDist + 2 : dog.hearDist * 0.85)) {
        if (dog.state === 'sleep' || dog.state === 'return') {
          this.sound.playBark('curious');
          this._sayBubble('Woof?', () => ({ x: dog.x, y: 1.45, z: dog.z }), 'sheru-warn', 1.2);
        }
        dog.state = 'investigate';
        dog.targetX = x;
        dog.targetZ = z;
        dog.stateTimer = 4.8;
        dog.suspicion = Math.max(dog.suspicion, source === 'pebble' ? 0.5 : 0.65);
      }
    });
  }

  _getMoveVector() {
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    if (Math.abs(this.touchMove.x) > 0.05 || Math.abs(this.touchMove.y) > 0.05) {
      ix += this.touchMove.x;
      iz += this.touchMove.y;
    }

    const len = Math.hypot(ix, iz);
    if (len < 0.02) return { x: 0, z: 0, len: 0 };
    const nx = ix / Math.max(1, len);
    const nz = iz / Math.max(1, len);

    // Rotate by camera yaw so movement is camera-relative!
    const c = Math.cos(this.camYaw);
    const s = Math.sin(this.camYaw);
    return {
      x: nx * c + nz * s,
      z: -nx * s + nz * c,
      len: Math.min(1, len),
    };
  }

  _canSee(ox, oz, yaw, viewDist, viewAngle, tx, tz, targetHidden) {
    const dx = tx - ox;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dz);
    const effectiveDist = targetHidden ? 2.1 : viewDist;
    if (dist > effectiveDist) return false;

    const toAngle = Math.atan2(dx, dz);
    const diff = Math.abs(angleDiff(yaw, toAngle));
    if (dist > 1.8 && diff > viewAngle) return false;

    for (const box of this.sightBlockers) {
      if (segmentHitsRect(ox, oz, tx, tz, box)) return false;
    }
    return true;
  }

  _hitPlayer(sourceName, sx, sz) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.mode !== 'playing') return;

    p.hearts--;
    p.timesBonked++;
    p.wasDetected = true;
    p.invulnTimer = 1.9;
    this.hitStop = 0.09;
    this.camShake = 0.42;

    const dx = p.x - sx;
    const dz = p.z - sz;
    const d = Math.hypot(dx, dz) || 1;
    p.knockVx = (dx / d) * 11.5;
    p.knockVz = (dz / d) * 11.5;

    this.sound.playBonk(sourceName);
    this._spawnDust(p.x, 0.9, p.z, 0xef4444, 14);
    this.callbacks.onScreenFlash?.('hit');
    if (sourceName === 'Sheru') {
      this._sayBubble('CHOMP! GRR!', () => ({ x: sx, y: 1.5, z: sz }), 'sheru', 1.4);
    } else {
      this._sayBubble('Le chappal!', () => ({ x: sx, y: 2.55, z: sz }), 'chacha', 1.4);
    }
    this._sayBubble('Aiyoo!', () => ({ x: p.x, y: 2.0, z: p.z }), 'chor', 1.1);
    this.callbacks.onToast?.(
      sourceName === 'Sheru' ? 'CHOMP! Sheru got your kurta!' : `BONK! ${sourceName}'s chappal struck!`
    );

    if (p.hearts <= 0) {
      this.mode = 'lose';
      this.sound.playLose();
      this.callbacks.onLose?.({
        levelIndex: this.levelIndex,
        sourceName,
        stolen: p.stolen,
        target: this.level.targetSabjis,
        score: p.score,
        time: this.elapsed,
      });
      this.callbacks.onModeChange?.('lose');
    } else {
      // Give brief breathing room: reset chasers slightly
      this.guards.forEach((g) => {
        if (Math.hypot(g.x - p.x, g.z - p.z) < 4) {
          g.waitTimer = 0.9;
        }
      });
    }
    this._emitHud();
  }

  _completeLevel() {
    this.mode = 'win';
    const p = this.player;
    const stealthBonus = p.wasDetected ? 0 : 300;
    const timeBonus = Math.max(0, Math.round((this.level.parTime - this.elapsed) * 6));
    const heartBonus = p.hearts * 120;
    const totalScore = p.score + stealthBonus + timeBonus + heartBonus;

    let stars = 1;
    if (p.goldenStolen >= 1 || !p.wasDetected || this.elapsed <= this.level.parTime) stars = 2;
    if (p.goldenStolen >= 1 && (!p.wasDetected || this.elapsed <= this.level.parTime) && p.hearts >= 2) {
      stars = 3;
    }

    this.sound.playWin();
    this._spawnDust(p.x, 1.0, p.z, 0xfbbf24, 24);
    this.callbacks.onWin?.({
      levelIndex: this.levelIndex,
      isLastLevel: this.levelIndex === LEVELS.length - 1,
      stolen: p.stolen,
      totalSabjis: this.level.sabjis.length,
      stolenCounts: { ...p.stolenCounts },
      goldenStolen: p.goldenStolen,
      time: this.elapsed,
      wasDetected: p.wasDetected,
      stealthBonus,
      timeBonus,
      heartBonus,
      score: totalScore,
      stars,
    });
    this.callbacks.onModeChange?.('win');
  }

  _updatePlayer(dt) {
    const p = this.player;
    const lv = this.level;

    // Keyboard gentle camera orbit
    if (this.keys.has('KeyQ')) this.camYaw += dt * 1.9;
    if (this.keys.has('KeyC')) this.camYaw -= dt * 1.9;

    p.sneaking = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSneak;
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.leafCooldown = Math.max(0, p.leafCooldown - dt);
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    p.tripCooldown = Math.max(0, p.tripCooldown - dt);

    // Update trip stone cooldowns
    for (const st of this.tripStones) {
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
    }

    const isTripped = p.tripTimer > 0;
    if (isTripped) {
      p.tripTimer = Math.max(0, p.tripTimer - dt);
      p.stamina = Math.min(1, p.stamina + dt * 0.25);
    } else if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.x += p.dashDir.x * 12.2 * dt;
      p.z += p.dashDir.z * 12.2 * dt;
    } else {
      p.stamina = Math.min(1, p.stamina + dt * (p.speedBoostTimer > 0 ? 0.6 : 0.34));
      const mv = this._getMoveVector();
      const boostMul = p.speedBoostTimer > 0 ? 1.42 : 1;
      const speed = (p.sneaking ? 3.5 : 6.2) * boostMul;
      if (mv.len > 0.02) {
        p.x += mv.x * speed * mv.len * dt;
        p.z += mv.z * speed * mv.len * dt;
        const targetYaw = Math.atan2(mv.x, mv.z);
        p.yaw += angleDiff(p.yaw, targetYaw) * Math.min(1, dt * 14);
        p.animPhase += dt * (p.sneaking ? 7.5 : 13.5 * boostMul);
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = p.sneaking ? 0.42 : 0.25;
          this.sound.playStep(p.sneaking);
          if (p.speedBoostTimer > 0) {
            this._spawnDust(p.x, 0.16, p.z, 0xf97316, 3);
          } else if (!p.sneaking && Math.random() < 0.45) {
            this._spawnDust(p.x, 0.08, p.z, 0xd4b282, 2);
          }
        }
      } else {
        p.animPhase += dt * 1.8;
      }
    }

    // Apply knockback decay
    if (Math.hypot(p.knockVx, p.knockVz) > 0.1) {
      p.x += p.knockVx * dt;
      p.z += p.knockVz * dt;
      p.knockVx *= Math.pow(0.01, dt);
      p.knockVz *= Math.pow(0.01, dt);
    }

    // Collide with walls & obstacles
    for (const box of this.colliders) {
      resolveCircleAABB(p, p.radius, box);
    }
    const maxZ = lv.depth / 2 + (this.gateUnlocked ? 1.5 : -0.35);
    p.x = clamp(p.x, -lv.width / 2 + 0.55, lv.width / 2 - 0.55);
    p.z = clamp(p.z, -lv.depth / 2 + 0.55, maxZ);

    // Check hiding bushes (must be sneaking or standing still inside — running through reveals you!)
    const mvNow = this._getMoveVector();
    const isMoving = mvNow.len > 0.02 || p.dashTimer > 0;
    let inBush = false;
    for (const b of lv.bushes) {
      if (Math.hypot(p.x - b.x, p.z - b.z) < b.r * 0.92) {
        inBush = true;
        break;
      }
    }
    p.hidden = inBush && (p.sneaking || !isMoving);
    if (p.hidden !== p.lastHidden) {
      p.lastHidden = p.hidden;
      p.model.setStealthTint(p.hidden);
    }

    // Crunchy dry leaf patches!
    if (!p.sneaking && p.leafCooldown <= 0) {
      for (const lf of lv.leaves) {
        if (Math.hypot(p.x - lf.x, p.z - lf.z) < lf.r * 0.88) {
          this.sound.playLeafCrunch();
          this._spawnDust(p.x, 0.18, p.z, 0xd97706, 6);
          this._emitSoundRing(p.x, p.z, 7.6, 0xfb923c, 'leaf');
          p.leafCooldown = 1.4;
          this.callbacks.onToast?.('CRUNCH! Dry leaves!');
          break;
        }
      }
    }

    // Refill pebbles at stone piles
    for (const pp of this.pebblePiles) {
      pp.cooldown = Math.max(0, pp.cooldown - dt);
      if (pp.cooldown <= 0 && p.pebbles < 5 && Math.hypot(p.x - pp.x, p.z - pp.z) < 1.25) {
        p.pebbles = Math.min(5, p.pebbles + 2);
        pp.cooldown = 6.0;
        this.sound.playPebbleLand();
        this.callbacks.onToast?.('+2 Decoy Pebbles');
        this._emitHud();
      }
    }

    // Trip stone hazard check!
    if (!isTripped && p.tripCooldown <= 0 && mvNow.len > 0.05) {
      for (const st of this.tripStones) {
        if (st.cooldown > 0) continue;
        const hitR = p.sneaking ? st.r * 0.58 : st.r * 0.92;
        if (Math.hypot(p.x - st.x, p.z - st.z) < hitR) {
          this._tripOnStone(st);
          break;
        }
      }
    }

    // Quick proximity auto-pluck (effortless!) + E button instant pluck
    let nearKheera = null;
    if (p.tripTimer <= 0) {
      for (const k of this.kheeras) {
        if (k.collected || k.pickupLock > 0 || k.scattering) continue;
        const dist = Math.hypot(p.x - k.x, p.z - k.z);
        const reach = k.elevated > 0.1 ? 2.45 : 1.45;
        if (dist <= reach) {
          nearKheera = k;
          break;
        }
      }
    }
    if (nearKheera) {
      p.pluckTimer += dt;
      if (p.pluckTimer >= 0.28) {
        p.pluckTimer = 0;
        this._collectKheera(nearKheera);
      }
    } else {
      p.pluckTimer = 0;
    }

    // Exit gate escape check!
    if (this.gateUnlocked) {
      const distGate = Math.hypot(p.x - lv.exit.x, p.z - lv.depth / 2);
      if (distGate < 2.25 && p.z >= lv.depth / 2 - 1.55) {
        this._completeLevel();
      }
    }

    // Animate player model (squash & stretch, sneaky crouch, bandana flutter)
    const m = p.model;
    m.root.position.set(p.x, 0, p.z);
    m.root.rotation.y = p.yaw;
    m.root.visible = p.invulnTimer <= 0 || Math.floor(p.invulnTimer * 18) % 2 === 0;

    const mvLen = this._getMoveVector().len;
    const trippedNow = p.tripTimer > 0;
    const moving = !trippedNow && (mvLen > 0.02 || p.dashTimer > 0);
    const bob = moving ? Math.abs(Math.sin(p.animPhase)) * (p.sneaking ? 0.05 : 0.11) : Math.sin(p.animPhase) * 0.02;
    const crouchY = p.sneaking ? -0.18 : 0;

    if (trippedNow) {
      // Hilarious face-plant tumble & wobble while getting back up!
      const prog = 1 - p.tripTimer / p.tripDuration; // 0 -> 1
      let fallPitch = 1.42;
      let fallY = 0.24;
      if (prog < 0.18) {
        const t = prog / 0.18;
        fallPitch = lerp(0.15, 1.48, t * t);
        fallY = lerp(0.15, 0.22, t);
      } else if (prog < 0.3) {
        const b = Math.sin(((prog - 0.18) / 0.12) * Math.PI) * 0.14;
        fallPitch = 1.42 - b;
        fallY = 0.24 + b * 0.6;
      } else if (prog > 0.72) {
        const t = (prog - 0.72) / 0.28;
        const ease = t * t * (3 - 2 * t);
        fallPitch = lerp(1.42, 0, ease);
        fallY = lerp(0.24, 0, ease);
      }
      m.bodyPivot.position.y = fallY;
      m.bodyPivot.rotation.x = fallPitch;
      m.bodyPivot.scale.set(1.06, 0.94, 1.04);
      m.leftLeg.rotation.x = Math.sin(this.totalTime * 18) * 0.35 - 0.2;
      m.rightLeg.rotation.x = -Math.sin(this.totalTime * 18) * 0.35 - 0.2;
      m.leftArm.rotation.x = -1.15;
      m.rightArm.rotation.x = -1.35;
      m.rightArm.rotation.z = -0.35;
      m.sackGroup.rotation.x = 0.95; // keep jhola spilling forward!
      m.sackGroup.rotation.z = 0.22;
      m.dizzyGroup.visible = true;
      m.dizzyGroup.rotation.y = this.totalTime * 6.5;
      m.dizzyGroup.position.set(0, 1.68, 0.1);
    } else {
      m.bodyPivot.position.y = bob + crouchY;
      m.bodyPivot.rotation.x = p.dashTimer > 0 ? 0.52 : p.sneaking ? 0.28 : moving ? 0.12 : 0;
      m.bodyPivot.scale.set(
        p.dashTimer > 0 ? 0.92 : p.sneaking ? 1.06 : 1,
        p.dashTimer > 0 ? 0.88 : p.sneaking ? 0.82 : 1,
        p.dashTimer > 0 ? 1.18 : 1
      );

      const swing = moving ? Math.sin(p.animPhase) * (p.sneaking ? 0.45 : 0.78) : 0;
      m.leftLeg.rotation.x = swing;
      m.rightLeg.rotation.x = -swing;
      m.leftArm.rotation.x = -swing * 0.9;
      // Right hand carries the jhola — gentle forward hold & out-tilt so bag never clips leg!
      const carryTilt = p.stolen > 0 ? -0.22 : -0.14;
      m.rightArm.rotation.x = -0.28 + swing * 0.38;
      m.rightArm.rotation.z = carryTilt;
      // Counter-rotate the hanging jhola so it swings naturally with gravity
      m.sackGroup.rotation.x = 0.28 - swing * 0.22;
      m.sackGroup.rotation.z = -carryTilt + (moving ? Math.sin(p.animPhase * 0.8) * 0.14 : Math.sin(this.totalTime * 2.2) * 0.04);
      m.dizzyGroup.visible = false;
    }
    m.tailGroup.rotation.x = Math.sin(this.totalTime * 10) * 0.16 + (moving ? 0.3 : 0);
  }

  _updateGuards(dt) {
    const p = this.player;
    let anyChase = false;

    for (const g of this.guards) {
      const seesPlayer =
        this.mode === 'playing' &&
        this._canSee(g.x, g.z, g.yaw, g.viewDist, g.viewAngle, p.x, p.z, p.hidden);

      if (seesPlayer) {
        g.targetX = p.x;
        g.targetZ = p.z;
        const dist = Math.hypot(p.x - g.x, p.z - g.z);
        const fillRate = p.hidden ? 0.9 : dist < 4.5 ? 2.6 : 1.5;
        g.suspicion = Math.min(1, g.suspicion + fillRate * dt);
        g.stateTimer = 3.2;

        if (g.suspicion >= 0.98) {
          if (g.state !== 'chase') {
            g.state = 'chase';
            p.wasDetected = true;
            this.sound.playAlert(g.name);
            this.camShake = Math.max(this.camShake, 0.18);
            const lines = ['Oye! Sabji chor!', 'Arre ruk ja!', 'Meri sabji chhod!'];
            const line = lines[Math.floor(Math.random() * lines.length)];
            this._sayBubble(line, () => ({ x: g.x, y: 2.55, z: g.z }), 'chacha', 1.8);
            this.callbacks.onToast?.(`OYE! ${g.name} spotted you!`);
          }
        } else if (g.state === 'patrol' && g.suspicion > 0.3) {
          g.state = 'investigate';
          this.sound.playSuspicious(g.name);
          this._sayBubble('Kaun hai?', () => ({ x: g.x, y: 2.55, z: g.z }), 'chacha-warn', 1.35);
        }
      } else {
        g.suspicion = Math.max(0, g.suspicion - dt * (g.state === 'chase' ? 0.25 : 0.35));
        if (g.state === 'chase') {
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'investigate';
            g.stateTimer = 2.6;
          }
        } else if (g.state === 'investigate') {
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'patrol';
            this.sound.sayChacha('giveUp', g.name === 'Tauji');
            this._sayBubble('Bhaag gaya...', () => ({ x: g.x, y: 2.55, z: g.z }), 'chacha-warn', 1.3);
          }
        }
      }

      if (g.state === 'chase') anyChase = true;

      let destX = g.targetX;
      let destZ = g.targetZ;
      let moveSpeed = g.speed;

      if (g.state === 'patrol') {
        const wp = g.waypoints[g.wpIndex];
        destX = wp.x;
        destZ = wp.z;
        if (Math.hypot(destX - g.x, destZ - g.z) < 0.45) {
          g.waitTimer += dt;
          moveSpeed = 0;
          // gentle curious head sweep while waiting
          g.yaw += Math.sin(this.totalTime * 1.4 + g.wpIndex) * dt * 0.7;
          if (g.waitTimer >= (wp.wait || 0.8)) {
            g.waitTimer = 0;
            g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
          }
        }
      } else if (g.state === 'investigate') {
        moveSpeed = g.speed * 1.1;
        if (Math.hypot(destX - g.x, destZ - g.z) < 0.65) {
          moveSpeed = 0;
          g.yaw += Math.sin(this.totalTime * 3.0) * dt * 1.9;
        }
      } else if (g.state === 'chase') {
        moveSpeed = g.chaseSpeed;
        if (this.mode === 'playing' && Math.hypot(p.x - g.x, p.z - g.z) < 1.12) {
          this._hitPlayer(g.name, g.x, g.z);
        }
      }

      if (moveSpeed > 0.01) {
        const dx = destX - g.x;
        const dz = destZ - g.z;
        const dist = Math.hypot(dx, dz) || 1;
        const tx = dx / dist;
        const tz = dz / dist;
        const prevX = g.x;
        const prevZ = g.z;
        g.x += tx * moveSpeed * dt;
        g.z += tz * moveSpeed * dt;
        for (const box of this.colliders) {
          resolveCircleAABB(g, g.radius, box);
        }
        // Persistent side-slide steering so guards smoothly round corners without jittering
        g.slideTimer = Math.max(0, g.slideTimer - dt);
        const moved = Math.hypot(g.x - prevX, g.z - prevZ);
        if (g.state !== 'patrol' && moved < moveSpeed * dt * 0.45) {
          if (g.slideTimer <= 0) {
            // Try sliding perpendicular toward whichever side is farther from blockage
            g.slideTimer = 0.55;
            const probeX = g.x + -tz * 0.9;
            const probeZ = g.z + tx * 0.9;
            let hitPos = false;
            for (const box of this.colliders) {
              if (
                Math.abs(probeX - box.x) < box.w / 2 + g.radius &&
                Math.abs(probeZ - box.z) < box.d / 2 + g.radius
              ) {
                hitPos = true;
                break;
              }
            }
            g.slideSign = hitPos ? -1 : 1;
          }
          g.x += -tz * g.slideSign * moveSpeed * dt * 0.95;
          g.z += tx * g.slideSign * moveSpeed * dt * 0.95;
          for (const box of this.colliders) {
            resolveCircleAABB(g, g.radius, box);
          }
        }
        const targetYaw = Math.atan2(tx, tz);
        g.yaw += angleDiff(g.yaw, targetYaw) * Math.min(1, dt * (g.state === 'chase' ? 9.5 : 5.2));
        g.animPhase += dt * (g.state === 'chase' ? 13 : 7.5);
      } else {
        for (const box of this.colliders) {
          resolveCircleAABB(g, g.radius, box);
        }
      }

      // Animate Chacha
      const m = g.model;
      m.root.position.set(g.x, 0, g.z);
      m.root.rotation.y = g.yaw;
      const waddle = moveSpeed > 0 ? Math.sin(g.animPhase) : 0;
      m.bodyPivot.position.y = Math.abs(waddle) * 0.08;
      m.bodyPivot.rotation.z = waddle * 0.05;
      m.leftLeg.rotation.x = waddle * 0.58;
      m.rightLeg.rotation.x = -waddle * 0.58;
      m.rightArm.rotation.x = -0.35 + waddle * 0.14;
      m.lanternGroup.rotation.x = 0.25 + waddle * 0.2;
      m.chappal.visible = g.state === 'chase';
      m.leftArm.rotation.x = g.state === 'chase' ? -2.2 + Math.sin(this.totalTime * 14) * 0.5 : -waddle * 0.4;

      // Update vision cone tint
      if (g.state === 'chase') {
        g.cone.material.color.setHex(0xef4444);
        g.cone.material.opacity = 0.34;
        m.lanternLight.color.setHex(0xff5a36);
      } else if (g.state === 'investigate' || g.suspicion > 0.25) {
        g.cone.material.color.setHex(0xfbbf24);
        g.cone.material.opacity = 0.28;
        m.lanternLight.color.setHex(0xffd166);
      } else {
        g.cone.material.color.setHex(0xffd166);
        g.cone.material.opacity = 0.2;
        m.lanternLight.color.setHex(0xffb74d);
      }

      // Floating ? / ! label
      const lbl = this._ensureLabel(g.id, 'world-indicator', '');
      if (this.mode === 'playing' && g.state === 'chase') {
        lbl.textContent = '!';
        lbl.className = 'world-indicator alert';
        this._projectLabel(lbl, g.x, 2.55, g.z, true);
      } else if (this.mode === 'playing' && (g.state === 'investigate' || g.suspicion > 0.22)) {
        lbl.textContent = '?';
        lbl.className = 'world-indicator warn';
        this._projectLabel(lbl, g.x, 2.55, g.z, true);
      } else {
        this._projectLabel(lbl, g.x, 2.55, g.z, false);
      }
    }

    return anyChase;
  }

  _updateDogs(dt) {
    const p = this.player;
    let anyChase = false;
    let anySleeping = false;

    for (const dog of this.dogs) {
      dog.barkTimer = Math.max(0, dog.barkTimer - dt);
      const distToPlayer = Math.hypot(p.x - dog.x, p.z - dog.z);
      const playerLoud =
        this.mode === 'playing' &&
        !p.sneaking &&
        (this._getMoveVector().len > 0.1 || p.dashTimer > 0) &&
        distToPlayer < dog.hearDist * (p.dashTimer > 0 ? 1.2 : 0.72);
      const seesPlayer =
        this.mode === 'playing' &&
        this._canSee(dog.x, dog.z, dog.yaw, dog.viewDist, 0.85, p.x, p.z, p.hidden);

      if (seesPlayer || (playerLoud && distToPlayer < 4.8)) {
        dog.targetX = p.x;
        dog.targetZ = p.z;
        dog.stateTimer = 3.8;
        if (dog.state !== 'chase') {
          dog.state = 'chase';
          p.wasDetected = true;
          this.sound.playBark('wake');
          this._sayBubble('BHAU BHAU!', () => ({ x: dog.x, y: 1.55, z: dog.z }), 'sheru', 1.5);
          this.callbacks.onToast?.('BHAU BHAU! Sheru woke up!');
        }
      } else if (dog.state === 'chase') {
        dog.stateTimer -= dt;
        if (dog.stateTimer <= 0) {
          dog.state = 'return';
        }
      } else if (dog.state === 'investigate') {
        dog.stateTimer -= dt;
        if (dog.stateTimer <= 0) {
          dog.state = 'return';
        }
      }

      if (dog.state === 'chase') anyChase = true;

      const m = dog.model;
      let moving = false;
      if (dog.state === 'sleep') {
        anySleeping = true;
        m.bodyPivot.position.y = -0.14 + Math.sin(this.totalTime * 2.1) * 0.025;
        m.head.position.y = 0.4;
        m.ears.forEach((e, i) => (e.rotation.z = i === 0 ? 0.55 : -0.55));
        m.tail.rotation.y = Math.sin(this.totalTime * 1.5) * 0.12;
        dog.cone.visible = false;
      } else {
        dog.cone.visible = true;
        const tx = dog.state === 'return' ? dog.homeX : dog.targetX;
        const tz = dog.state === 'return' ? dog.homeZ : dog.targetZ;
        const dx = tx - dog.x;
        const dz = tz - dog.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.45) {
          moving = true;
          const spd = dog.state === 'chase' ? dog.chaseSpeed : dog.speed;
          const ux = dx / dist;
          const uz = dz / dist;
          const prevX = dog.x;
          const prevZ = dog.z;
          dog.x += ux * spd * dt;
          dog.z += uz * spd * dt;
          for (const box of this.colliders) {
            resolveCircleAABB(dog, dog.radius, box);
          }
          // Persistent side-slide steering so Sheru rounds wells, carts & walls cleanly
          dog.slideTimer = Math.max(0, dog.slideTimer - dt);
          const moved = Math.hypot(dog.x - prevX, dog.z - prevZ);
          if (moved < spd * dt * 0.45) {
            if (dog.slideTimer <= 0) {
              dog.slideTimer = 0.5;
              const probeX = dog.x + -uz * 0.85;
              const probeZ = dog.z + ux * 0.85;
              let hitPos = false;
              for (const box of this.colliders) {
                if (
                  Math.abs(probeX - box.x) < box.w / 2 + dog.radius &&
                  Math.abs(probeZ - box.z) < box.d / 2 + dog.radius
                ) {
                  hitPos = true;
                  break;
                }
              }
              dog.slideSign = hitPos ? -1 : 1;
            }
            dog.x += -uz * dog.slideSign * spd * dt * 0.95;
            dog.z += ux * dog.slideSign * spd * dt * 0.95;
            for (const box of this.colliders) {
              resolveCircleAABB(dog, dog.radius, box);
            }
          }
          dog.yaw += angleDiff(dog.yaw, Math.atan2(ux, uz)) * Math.min(1, dt * 11);
          dog.animPhase += dt * (dog.state === 'chase' ? 18 : 11);
        } else if (dog.state === 'return') {
          dog.state = 'sleep';
        }

        if (dog.state === 'chase') {
          if (this.mode === 'playing' && distToPlayer < 0.96) {
            this._hitPlayer('Sheru', dog.x, dog.z);
          }
          if (dog.barkTimer <= 0) {
            dog.barkTimer = 1.8;
            this.sound.playBark('chase');
          }
        }

        m.bodyPivot.position.y = moving ? Math.abs(Math.sin(dog.animPhase)) * 0.14 : 0;
        m.head.position.y = 0.56;
        m.ears.forEach((e, i) => (e.rotation.z = i === 0 ? 0.18 : -0.18));
        m.tail.rotation.y = Math.sin(this.totalTime * 16) * 0.42;
        m.legs.forEach((leg, i) => {
          leg.rotation.x = moving ? Math.sin(dog.animPhase + (i < 2 ? 0 : Math.PI)) * 0.65 : 0;
        });
      }

      for (const box of this.colliders) {
        resolveCircleAABB(dog, dog.radius, box);
      }

      m.root.position.set(dog.x, 0, dog.z);
      m.root.rotation.y = dog.yaw;
      dog.cone.material.color.setHex(dog.state === 'chase' ? 0xef4444 : 0xfbbf24);

      const lbl = this._ensureLabel(dog.id, 'world-indicator', '');
      if (this.mode === 'playing' && dog.state === 'sleep') {
        lbl.textContent = 'zZz';
        lbl.className = 'world-indicator zzz';
        this._projectLabel(lbl, dog.x, 1.15, dog.z, true);
      } else if (this.mode === 'playing' && dog.state === 'chase') {
        lbl.textContent = '!';
        lbl.className = 'world-indicator alert';
        this._projectLabel(lbl, dog.x, 1.45, dog.z, true);
      } else if (this.mode === 'playing' && dog.state === 'investigate') {
        lbl.textContent = '?';
        lbl.className = 'world-indicator warn';
        this._projectLabel(lbl, dog.x, 1.45, dog.z, true);
      } else {
        this._projectLabel(lbl, dog.x, 1.45, dog.z, false);
      }
    }

    return { anyChase, anySleeping };
  }

  _updateWorldFX(dt) {
    // Update comic speech bubbles
    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      const b = this.speechBubbles[i];
      b.life -= dt;
      if (b.life <= 0) {
        b.el.remove();
        this.speechBubbles.splice(i, 1);
        continue;
      }
      const pos = b.getPos();
      const lift = (1 - b.life / b.maxLife) * 0.45;
      this._projectLabel(b.el, pos.x, pos.y + lift, pos.z, true);
      b.el.style.opacity = b.life < 0.35 ? String(Math.max(0, b.life / 0.35)) : '1';
    }

    // Drift ambient fireflies / dusk motes
    if (this.fireflies && this.fireflySeeds) {
      const attr = this.fireflies.geometry.getAttribute('position');
      for (let i = 0; i < this.fireflySeeds.length; i++) {
        const s = this.fireflySeeds[i];
        const t = this.totalTime * 0.9 + s.phase;
        attr.setXYZ(
          i,
          s.x + Math.sin(t * 0.8) * 0.65,
          s.y + Math.sin(t * 1.4) * 0.35,
          s.z + Math.cos(t * 0.7) * 0.65
        );
      }
      attr.needsUpdate = true;
    }

    // Animate kheeras hovering, shimmering & bouncing when scattered out of the jhola!
    for (const k of this.kheeras) {
      if (k.collected) continue;
      if (k.pickupLock > 0) k.pickupLock = Math.max(0, k.pickupLock - dt);
      if (k.scattering) {
        k.scatterVy -= 15.5 * dt;
        k.x += k.scatterVx * dt;
        k.z += k.scatterVz * dt;
        k.scatterY += k.scatterVy * dt;

        // Keep scattered sabjis cleanly inside farm walls & outside solid props
        const tmp = { x: k.x, z: k.z };
        for (const box of this.colliders) {
          resolveCircleAABB(tmp, 0.55, box);
        }
        k.x = clamp(tmp.x, -this.level.width / 2 + 1.0, this.level.width / 2 - 1.0);
        k.z = clamp(tmp.z, -this.level.depth / 2 + 1.0, this.level.depth / 2 - 1.0);

        if (k.scatterY <= k.model.baseY) {
          k.scatterY = k.model.baseY;
          if (Math.abs(k.scatterVy) > 1.8) {
            k.scatterVy = -k.scatterVy * 0.42;
            k.scatterVx *= 0.55;
            k.scatterVz *= 0.55;
            this._spawnDust(k.x, 0.1, k.z, k.meta?.dust || 0xe2e8f0, 3);
          } else {
            k.scattering = false;
            k.scatterVx = 0;
            k.scatterVy = 0;
            k.scatterVz = 0;
          }
        }
        k.model.root.position.set(k.x, 0, k.z);
        k.model.itemGroup.position.y = k.scatterY;
        k.model.itemGroup.rotation.y += dt * 7.5;
        continue;
      }

      const t = this.totalTime * 2.8 + k.bobOffset;
      k.model.itemGroup.position.y = k.model.baseY + Math.sin(t) * 0.11;
      k.model.itemGroup.rotation.y += dt * (k.golden ? 1.8 : 0.9);
      const pulse = 1 + Math.sin(t * 1.4) * (k.scattered ? 0.24 : 0.12);
      k.model.halo.scale.set(pulse, pulse, 1);
      if (k.model.beacon) {
        k.model.beacon.rotation.y -= dt * 3;
        k.model.beacon.position.y = 0.6 + Math.sin(t * 2) * 0.08;
      }
    }

    // Swing exit gate doors open when unlocked
    const targetDoor = this.gateUnlocked ? 1.25 : 0;
    if (this.exitGate) {
      this.exitGate.leftDoorPivot.rotation.y = lerp(
        this.exitGate.leftDoorPivot.rotation.y,
        -targetDoor,
        dt * 5
      );
      this.exitGate.rightDoorPivot.rotation.y = lerp(
        this.exitGate.rightDoorPivot.rotation.y,
        targetDoor,
        dt * 5
      );
    }
    if (this.exitArrow && this.exitArrow.visible) {
      this.exitArrow.position.y = 4.2 + Math.sin(this.totalTime * 5) * 0.35;
      this.exitArrow.rotation.y += dt * 2.2;
    }

    // Update decoy pebble projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.vy -= 18 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);
      pr.mesh.rotation.x += dt * 9;
      pr.mesh.rotation.z += dt * 7;

      const hitWall =
        Math.abs(pr.x) > this.level.width / 2 - 0.3 ||
        Math.abs(pr.z) > this.level.depth / 2 - 0.3;
      let hitObstacle = false;
      if (pr.y < 1.85) {
        for (const box of this.sightBlockers) {
          if (
            Math.abs(pr.x - box.x) < box.w / 2 + 0.14 &&
            Math.abs(pr.z - box.z) < box.d / 2 + 0.14
          ) {
            hitObstacle = true;
            break;
          }
        }
      }
      if (pr.y <= 0.1 || hitWall || hitObstacle) {
        const lx = clamp(pr.x, -this.level.width / 2 + 0.8, this.level.width / 2 - 0.8);
        const lz = clamp(pr.z, -this.level.depth / 2 + 0.8, this.level.depth / 2 - 0.8);
        this.sound.playPebbleLand();
        this._spawnDust(lx, 0.15, lz, 0xe5e7eb, 7);
        this._emitSoundRing(lx, lz, 9.5, 0x93c5fd, 'pebble');
        this.fxGroup.remove(pr.mesh);
        pr.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Update expanding sound rings
    for (let i = this.soundRings.length - 1; i >= 0; i--) {
      const sr = this.soundRings[i];
      sr.life -= dt;
      const t = 1 - Math.max(0, sr.life / sr.maxLife);
      const scale = 1 + t * sr.maxR * 1.9;
      sr.mesh.scale.set(scale, scale, 1);
      sr.mesh.material.opacity = (1 - t) * 0.65;
      if (sr.life <= 0) {
        this.fxGroup.remove(sr.mesh);
        sr.mesh.material.dispose();
        this.soundRings.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 9.5 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(0.3 + alpha * 0.8);
      pt.mesh.material.opacity = alpha;
      if (pt.life <= 0) {
        this.fxGroup.remove(pt.mesh);
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  _updateCamera(dt, instant = false) {
    if (this.mode === 'title') {
      const ang = this.totalTime * 0.16;
      const rad = 20.5;
      this.camera.position.set(Math.sin(ang) * rad, 13.5, Math.cos(ang) * rad);
      this.camera.lookAt(0, 1.0, -1.2);
      return;
    }

    const p = this.player;
    const dist = 14.5;
    const height = 12.2;
    const targetPos = new THREE.Vector3(
      p.x + Math.sin(this.camYaw) * dist,
      height,
      p.z + Math.cos(this.camYaw) * dist
    );
    const lookAt = new THREE.Vector3(p.x, 0.85, p.z - 0.6);

    if (instant) {
      this.camera.position.copy(targetPos);
    } else {
      this.camera.position.lerp(targetPos, Math.min(1, dt * 6.5));
    }

    if (this.camShake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.6;
      this.camShake *= Math.pow(0.003, dt);
    }

    this.camera.lookAt(lookAt);
  }

  _emitHud() {
    const p = this.player;
    const status = p.tripTimer > 0
      ? 'TRIPPED!'
      : this.gateUnlocked
        ? 'GATE OPEN'
        : p.speedBoostTimer > 0
          ? 'MIRCHI BOOST'
          : p.hidden
            ? 'HIDDEN'
            : p.sneaking
              ? 'SNEAKING'
              : '';
    this.callbacks.onHudUpdate?.({
      hearts: p.hearts,
      maxHearts: p.maxHearts,
      stolen: p.stolen,
      target: this.level.targetSabjis,
      goldenStolen: p.goldenStolen,
      score: p.score,
      pebbles: p.pebbles,
      time: this.elapsed,
      stamina: p.stamina,
      speedBoost: p.speedBoostTimer > 0,
      speedBoostPct: clamp(p.speedBoostTimer / 4.0, 0, 1),
      status,
      gateUnlocked: this.gateUnlocked,
      hidden: p.hidden,
    });
  }

  _tick(now) {
    this.rafId = requestAnimationFrame(this._tick);
    const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.totalTime += rawDt;

    if (this.mode === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'playing') {
      this.elapsed += rawDt;
      this._updatePlayer(rawDt);
      const guardChase = this._updateGuards(rawDt);
      const dogStatus = this._updateDogs(rawDt);
      this.sound.updatePulse(rawDt, true, guardChase || dogStatus.anyChase, dogStatus.anySleeping);
      this._updateWorldFX(rawDt);
      this._updateCamera(rawDt);
      this._emitHud();
    } else if (this.mode === 'title') {
      this._updateGuards(rawDt * 0.8);
      this._updateDogs(rawDt * 0.8);
      this._updateWorldFX(rawDt);
      this._updateCamera(rawDt);
    } else {
      this._updateWorldFX(rawDt);
      this._updateCamera(rawDt);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
