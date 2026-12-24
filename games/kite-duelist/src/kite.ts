import * as THREE from 'three';
import { KITE_PALETTES, getGlowTexture, getPatangTexture, getRingTexture } from './textures';
import type { ActionMode, KitePaletteId } from './types';

const STRING_SEGMENTS = 18;
const TAIL_SEGMENTS = 10;

export class KiteEntity {
  public readonly group = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();
  public readonly stringLine: THREE.Line;
  public readonly anchor: THREE.Vector3;

  public readonly paletteId: KitePaletteId;
  public readonly isBoss: boolean;
  public readonly isGoldenPickup: boolean;
  public readonly scaleFactor: number;

  public readonly pos = new THREE.Vector3();
  public readonly vel = new THREE.Vector3();

  public mode: ActionMode = 'neutral';
  public severed = false;
  public severedAge = 0;
  public spinVel = new THREE.Vector3();
  public clashHeat = 0; // 0..1 visual heat during duel
  public invulnTimer = 0;
  public turboActive = false;
  public counterGlow = false;
  public shieldActive = false;

  // For smooth string catenary
  private readonly stringPositions = new Float32Array((STRING_SEGMENTS + 1) * 3);
  private readonly stringGeo: THREE.BufferGeometry;
  private readonly stringMat: THREE.LineBasicMaterial;

  // Dynamic fluttering tail segments
  private readonly tailNodes: THREE.Mesh[] = [];
  private readonly sideTassels: THREE.Mesh[] = [];
  private readonly tailPhase: number;
  private readonly paperMat: THREE.MeshStandardMaterial;
  private readonly shieldRing: THREE.Sprite | null = null;
  private readonly bossCrown: THREE.Mesh | null = null;
  private readonly auraSprite: THREE.Sprite;

  // Reusable world-space vectors for string updates
  private readonly knotWorld = new THREE.Vector3();
  private readonly endWorld = new THREE.Vector3();

  constructor(
    paletteId: KitePaletteId,
    anchor: THREE.Vector3,
    options?: { isBoss?: boolean; isGoldenPickup?: boolean; isPlayer?: boolean },
  ) {
    this.paletteId = paletteId;
    this.isBoss = Boolean(options?.isBoss);
    this.isGoldenPickup = Boolean(options?.isGoldenPickup);
    const isPlayer = Boolean(options?.isPlayer);
    this.scaleFactor = this.isBoss ? 1.42 : this.isGoldenPickup ? 0.92 : isPlayer ? 1.1 : 1.0;
    this.anchor = anchor.clone();
    this.tailPhase = Math.random() * Math.PI * 2;

    const palette = KITE_PALETTES[paletteId];
    const tex = getPatangTexture(paletteId);

    this.group.add(this.bodyGroup);
    this.bodyGroup.scale.setScalar(this.scaleFactor);

    // 1. Curved bowed diamond patang paper mesh
    const paperGeo = createBowedPatangGeometry(1.0, 1.08, 0.12);
    this.paperMat = new THREE.MeshStandardMaterial({
      map: tex,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: this.isGoldenPickup ? 0.55 : 0.08,
      emissive: new THREE.Color(palette.glow),
      emissiveIntensity: this.isGoldenPickup ? 0.55 : isPlayer ? 0.24 : this.isBoss ? 0.22 : 0.16,
      transparent: true,
      opacity: 1,
    });
    const paperMesh = new THREE.Mesh(paperGeo, this.paperMat);
    this.bodyGroup.add(paperMesh);

    // 2. Curved Bamboo Spine (vertical) & Bamboo Bow (horizontal arc)
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0xd9a05b,
      roughness: 0.72,
      metalness: 0.05,
    });
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.08, 0.02),
      new THREE.Vector3(0, 0.25, 0.09),
      new THREE.Vector3(0, -1.06, 0.02),
    ]);
    const spineGeo = new THREE.TubeGeometry(spineCurve, 12, 0.022, 6, false);
    const spineMesh = new THREE.Mesh(spineGeo, bambooMat);
    this.bodyGroup.add(spineMesh);

    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.0, 0.06, -0.05),
      new THREE.Vector3(-0.5, 0.24, 0.085),
      new THREE.Vector3(0, 0.31, 0.12),
      new THREE.Vector3(0.5, 0.24, 0.085),
      new THREE.Vector3(1.0, 0.06, -0.05),
    ]);
    const bowGeo = new THREE.TubeGeometry(bowCurve, 18, 0.02, 6, false);
    const bowMesh = new THREE.Mesh(bowGeo, bambooMat);
    this.bodyGroup.add(bowMesh);

    // 3. Subtle wooden/paper corner bridle (kanni)
    const bridleMat = new THREE.LineBasicMaterial({
      color: 0xfff3d4,
      transparent: true,
      opacity: 0.72,
    });
    const bridleGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.56, 0.06),
      new THREE.Vector3(0, 0.1, 0.44),
      new THREE.Vector3(0, -0.52, 0.05),
    ]);
    this.bodyGroup.add(new THREE.Line(bridleGeo, bridleMat));

    // 4. Decorative triangular tail base ("patta")
    const tailBaseGeo = new THREE.ConeGeometry(0.18, 0.34, 4);
    tailBaseGeo.rotateZ(Math.PI);
    const tailBaseMat = new THREE.MeshStandardMaterial({
      color: palette.tailB,
      roughness: 0.45,
      emissive: new THREE.Color(palette.glow),
      emissiveIntensity: 0.2,
      side: THREE.DoubleSide,
    });
    const tailBase = new THREE.Mesh(tailBaseGeo, tailBaseMat);
    tailBase.position.set(0, -1.16, 0.01);
    tailBase.scale.set(1, 1, 0.25);
    this.bodyGroup.add(tailBase);

    // 5. Segmented fluttering 3D tail ribbon
    const tailSegGeo = new THREE.PlaneGeometry(0.18, 0.3);
    const tailMatA = new THREE.MeshStandardMaterial({
      color: palette.tailA,
      emissive: new THREE.Color(palette.tailA),
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.45,
    });
    const tailMatB = new THREE.MeshStandardMaterial({
      color: palette.tailB,
      emissive: new THREE.Color(palette.tailB),
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.4,
    });
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const seg = new THREE.Mesh(tailSegGeo, i % 2 === 0 ? tailMatA : tailMatB);
      const taper = 1 - (i / TAIL_SEGMENTS) * 0.52;
      seg.scale.set(taper * (this.isBoss ? 1.45 : 1), 1.05, 1);
      seg.position.set(0, -1.32 - i * 0.26, -0.02);
      this.bodyGroup.add(seg);
      this.tailNodes.push(seg);
    }

    // 6. Dual mini side corner tassels (jhalar)
    const tasselGeo = new THREE.PlaneGeometry(0.11, 0.46);
    for (const side of [-1, 1]) {
      const tassel = new THREE.Mesh(tasselGeo, side < 0 ? tailMatA : tailMatB);
      tassel.position.set(side * 1.0, -0.16, -0.06);
      this.bodyGroup.add(tassel);
      this.sideTassels.push(tassel);
    }

    // 7. Subtle backlight aura glow sprite (amplified for player, boss, golden)
    const auraMat = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: new THREE.Color(palette.glow),
      transparent: true,
      opacity: this.isGoldenPickup ? 0.85 : this.isBoss ? 0.48 : isPlayer ? 0.34 : 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraSprite = new THREE.Sprite(auraMat);
    const auraSize = this.isGoldenPickup ? 3.8 : this.isBoss ? 4.2 : isPlayer ? 3.1 : 2.3;
    this.auraSprite.scale.set(auraSize, auraSize, 1);
    this.auraSprite.position.set(0, 0, -0.18);
    this.bodyGroup.add(this.auraSprite);

    // Player shield ring halo
    if (isPlayer) {
      const sMat = new THREE.SpriteMaterial({
        map: getRingTexture(),
        color: 0x56f6da,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.shieldRing = new THREE.Sprite(sMat);
      this.shieldRing.scale.set(2.9, 2.9, 1);
      this.shieldRing.position.set(0, 0, 0.1);
      this.bodyGroup.add(this.shieldRing);
    }

    // Boss Ustaad ornate rotating golden chakra halo
    if (this.isBoss) {
      const crownGeo = new THREE.TorusGeometry(1.42, 0.045, 8, 32);
      const crownMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.72,
      });
      this.bossCrown = new THREE.Mesh(crownGeo, crownMat);
      this.bossCrown.position.set(0, 0.04, -0.16);
      this.bodyGroup.add(this.bossCrown);
    }

    // 8. Shimmering Manjha String line down to terrace anchor
    this.stringGeo = new THREE.BufferGeometry();
    this.stringGeo.setAttribute('position', new THREE.BufferAttribute(this.stringPositions, 3));
    this.stringMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(palette.stringBase),
      transparent: true,
      opacity: this.isGoldenPickup ? 0.5 : 0.88,
    });
    this.stringLine = new THREE.Line(this.stringGeo, this.stringMat);
    this.stringLine.frustumCulled = false;

    this.updateString(0);
  }

  public getKnotWorld(target: THREE.Vector3): THREE.Vector3 {
    target.copy(this.pos);
    target.y -= 0.05 * this.scaleFactor;
    target.z += 0.25 * this.scaleFactor;
    return target;
  }

  public getEffectiveAnchor(target: THREE.Vector3): THREE.Vector3 {
    if (this.severed) {
      // Short trailing whip that curls behind the severed kite
      target.set(
        this.pos.x - this.vel.x * 0.28 + Math.sin(this.severedAge * 8) * 0.9,
        this.pos.y - 2.6,
        this.pos.z + 0.4,
      );
      return target;
    }
    return target.copy(this.anchor);
  }

  public updateVisuals(time: number, dt: number, windX: number, windY: number): void {
    this.group.position.copy(this.pos);

    if (this.severed) {
      this.severedAge += dt;
      this.bodyGroup.rotation.x += this.spinVel.x * dt;
      this.bodyGroup.rotation.y += this.spinVel.y * dt;
      this.bodyGroup.rotation.z += this.spinVel.z * dt;
      this.paperMat.opacity = Math.max(0, 1 - Math.max(0, this.severedAge - 2.0) / 1.8);
      if (this.shieldRing) (this.shieldRing.material as THREE.SpriteMaterial).opacity = 0;
    } else {
      // Dynamic flight tilt: bank smoothly into velocity & nose into kheench pull
      const targetBankZ = THREE.MathUtils.clamp(-this.vel.x * 0.068 + windX * 0.02, -0.58, 0.58);
      const targetPitchX = THREE.MathUtils.clamp(
        this.vel.y * 0.032 + (this.mode === 'kheench' ? -0.22 : this.mode === 'dheel' ? 0.16 : 0),
        -0.42,
        0.38,
      );
      const targetYawY = THREE.MathUtils.clamp(this.vel.x * 0.045, -0.45, 0.45);
      const flutter = Math.sin(time * (this.mode === 'kheench' ? 18 : 6.5) + this.tailPhase) * (this.mode === 'kheench' ? 0.055 : 0.03);

      const lerpRate = Math.min(1, dt * 8.5);
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, targetBankZ + flutter, lerpRate);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, targetPitchX + flutter * 0.5, lerpRate);
      this.bodyGroup.rotation.y = THREE.MathUtils.lerp(this.bodyGroup.rotation.y, targetYawY, lerpRate);

      // Invulnerability blink after respawn
      if (this.invulnTimer > 0) {
        this.paperMat.opacity = 0.45 + 0.55 * Math.abs(Math.sin(time * 20));
      } else {
        this.paperMat.opacity = 1;
      }

      // Shield ring visual
      if (this.shieldRing) {
        const sMat = this.shieldRing.material as THREE.SpriteMaterial;
        const targetOp = this.shieldActive ? 0.68 + Math.sin(time * 6) * 0.18 : 0;
        sMat.opacity = THREE.MathUtils.lerp(sMat.opacity, targetOp, Math.min(1, dt * 10));
        const sc = 2.85 + Math.sin(time * 5) * 0.16;
        this.shieldRing.scale.set(sc, sc, 1);
      }

      // Aura flare for Turbo, Counter, Clash, Golden pickup
      const auraMat = this.auraSprite.material as THREE.SpriteMaterial;
      if (this.isGoldenPickup) {
        const pulse = 3.8 + Math.sin(time * 5.5) * 0.55;
        this.auraSprite.scale.set(pulse, pulse, 1);
        auraMat.opacity = 0.72 + Math.sin(time * 6) * 0.2;
      } else if (this.turboActive) {
        auraMat.color.setHex(0xffe066);
        auraMat.opacity = 0.66 + Math.sin(time * 18) * 0.16;
        this.auraSprite.scale.set(3.8, 3.8, 1);
      } else if (this.counterGlow) {
        auraMat.color.setHex(0x52f7db);
        auraMat.opacity = 0.58 + Math.sin(time * 14) * 0.15;
        this.auraSprite.scale.set(3.5, 3.5, 1);
      } else if (this.mode === 'kheench') {
        auraMat.color.set(this.isBoss ? 0xff4b3a : 0xffd166);
        auraMat.opacity = 0.48;
        this.auraSprite.scale.set(3.2, 3.2, 1);
      } else {
        auraMat.color.set(KITE_PALETTES[this.paletteId].glow);
        auraMat.opacity = this.isBoss ? 0.42 : this.paletteId === 'player' ? 0.28 : 0.14;
        const base = this.isBoss ? 4.0 : this.paletteId === 'player' ? 3.0 : 2.3;
        this.auraSprite.scale.set(base, base, 1);
      }
    }

    // Rotate boss chakra crown
    if (this.bossCrown) {
      this.bossCrown.rotation.z = time * (this.mode === 'kheench' ? 2.8 : 0.9);
    }

    // Animate fluttering segmented 3D tail
    const speed = this.vel.length();
    const waveSpeed = 7.5 + speed * 1.4 + (this.mode === 'kheench' ? 7 : 0);
    const windBias = THREE.MathUtils.clamp((windX - this.vel.x * 0.55) * 0.12, -0.55, 0.55);
    const windLift = THREE.MathUtils.clamp(windY * 0.04, -0.15, 0.15);

    for (let i = 0; i < this.tailNodes.length; i++) {
      const node = this.tailNodes[i];
      const frac = (i + 1) / this.tailNodes.length;
      const sway = Math.sin(time * waveSpeed - i * 0.65 + this.tailPhase) * (0.09 + frac * 0.34);
      node.position.x = windBias * frac * 1.35 + sway;
      node.position.y = -1.3 - i * (0.25 - windLift * 0.08);
      node.position.z = -0.05 - frac * 0.18 + Math.cos(time * waveSpeed * 0.7 - i * 0.5) * frac * 0.14;
      node.rotation.z = windBias * 0.5 + sway * 1.4;
      node.rotation.x = 0.2 * frac + Math.sin(time * 9 - i * 0.8) * 0.12;
    }

    // Animate side tassels
    for (let i = 0; i < this.sideTassels.length; i++) {
      const tassel = this.sideTassels[i];
      const side = i === 0 ? -1 : 1;
      const sway = Math.sin(time * (waveSpeed * 0.95) + i * 1.4 + this.tailPhase) * 0.22;
      tassel.rotation.z = windBias * 0.6 + sway + side * 0.08;
      tassel.rotation.x = 0.22 + Math.cos(time * 7 + i) * 0.12;
    }

    this.updateString(time);
  }

  public updateString(time: number): void {
    const start = this.getKnotWorld(this.knotWorld);
    const end = this.getEffectiveAnchor(this.endWorld);

    // String sag depends on mode: taut when pulling, loose bowing belly when letting loose!
    const sag = this.severed
      ? 0.9
      : this.mode === 'kheench'
        ? 0.12
        : this.mode === 'dheel'
          ? 2.2
          : 0.78;
    const flutterAmp = this.severed
      ? 0.55
      : this.clashHeat > 0.1
        ? 0.16 * this.clashHeat
        : this.mode === 'kheench'
          ? 0.04
          : 0.09;

    const arr = this.stringPositions;
    for (let i = 0; i <= STRING_SEGMENTS; i++) {
      const t = i / STRING_SEGMENTS;
      const bell = Math.sin(t * Math.PI);
      const x =
        THREE.MathUtils.lerp(start.x, end.x, t) +
        Math.sin(time * (this.clashHeat > 0.1 ? 36 : 9) + t * 10 + this.tailPhase) * flutterAmp * bell;
      const y = THREE.MathUtils.lerp(start.y, end.y, t) - sag * bell;
      const z = THREE.MathUtils.lerp(start.z, end.z, t) + sag * 0.35 * bell;
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    this.stringGeo.attributes.position.needsUpdate = true;

    // Dynamic shimmering string color
    if (this.severed) {
      this.stringMat.opacity = Math.max(0, 0.7 - this.severedAge * 0.45);
    } else if (this.turboActive) {
      this.stringMat.color.setHex(0xffe066);
      this.stringMat.opacity = 1;
    } else if (this.clashHeat > 0.12) {
      const hotColor = this.paletteId === 'player' ? 0xffe47a : 0xff6b52;
      this.stringMat.color.setHex(hotColor);
      this.stringMat.opacity = 1;
    } else if (this.mode === 'kheench') {
      this.stringMat.color.setHex(this.isBoss ? 0xff4b3a : 0xffd166);
      this.stringMat.opacity = 1;
    } else if (this.mode === 'dheel') {
      this.stringMat.color.setHex(0x69f2de);
      this.stringMat.opacity = 0.75;
    } else {
      this.stringMat.color.set(KITE_PALETTES[this.paletteId].stringBase);
      this.stringMat.opacity = this.isGoldenPickup ? 0.42 : 0.88;
    }
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    scene.remove(this.stringLine);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
    this.stringGeo.dispose();
    this.stringMat.dispose();
  }
}

/**
 * Builds a slightly curved diamond patang geometry so sunset light rolls naturally across its bowed paper.
 */
function createBowedPatangGeometry(halfWidth: number, halfHeight: number, bowDepth: number): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segs; iy++) {
    const v = iy / segs; // 0 bottom .. 1 top
    for (let ix = 0; ix <= segs; ix++) {
      const u = ix / segs; // 0 left .. 1 right
      // Map square UV grid smoothly onto a diamond with slightly fuller upper shoulders (authentic patang shape!)
      const sx = u * 2 - 1;
      const sy = v * 2 - 1;
      const diamondX = sx * (1 - Math.abs(sy) * 0.999);
      const y = sy * halfHeight;
      // Subtle classic patang shoulder bulge near y > 0
      const shoulderBoost = sy > -0.1 ? 1 + (1 - Math.abs(sy - 0.18)) * 0.16 : 0.98;
      const x = diamondX * halfWidth * shoulderBoost;
      // Bow outward into the wind along Z
      const z = (1 - Math.min(1, sx * sx + sy * sy * 0.72)) * bowDepth;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segs; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * (segs + 1) + ix;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
