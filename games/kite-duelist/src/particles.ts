import * as THREE from 'three';
import { getGlowTexture, getRingTexture } from './textures';

interface SparkParticle {
  mesh: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface Shockwave {
  mesh: THREE.Sprite;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private sparks: SparkParticle[] = [];
  private confetti: ConfettiPiece[] = [];
  private shockwaves: Shockwave[] = [];
  private confettiGeo = new THREE.PlaneGeometry(0.24, 0.24);
  private glowTex: THREE.CanvasTexture;
  private ringTex: THREE.CanvasTexture;

  private readonly confettiColors = [
    0xff2e88, 0xffd166, 0xff7b1c, 0x3be0c4, 0x1d78f2, 0xfff8dc, 0xb85eff,
  ];

  // Live clash indicator reticle
  public readonly clashHalo: THREE.Sprite;
  public readonly clashCore: THREE.Sprite;

  constructor() {
    this.glowTex = getGlowTexture();
    this.ringTex = getRingTexture();

    const haloMat = new THREE.SpriteMaterial({
      map: this.ringTex,
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.clashHalo = new THREE.Sprite(haloMat);
    this.clashHalo.scale.set(1.4, 1.4, 1);
    this.group.add(this.clashHalo);

    const coreMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.clashCore = new THREE.Sprite(coreMat);
    this.clashCore.scale.set(1.1, 1.1, 1);
    this.group.add(this.clashCore);
  }

  public updateClashIndicator(
    active: boolean,
    pos: THREE.Vector3,
    intensity: number,
    playerAdvantage: boolean,
    time: number,
  ): void {
    const haloMat = this.clashHalo.material as THREE.SpriteMaterial;
    const coreMat = this.clashCore.material as THREE.SpriteMaterial;
    if (!active) {
      haloMat.opacity = 0;
      coreMat.opacity = 0;
      return;
    }
    this.clashHalo.position.copy(pos);
    this.clashCore.position.copy(pos);
    const pulse = 1 + Math.sin(time * 28) * 0.14;
    const scale = (0.9 + intensity * 1.1) * pulse;
    this.clashHalo.scale.set(scale * 1.35, scale * 1.35, 1);
    this.clashCore.scale.set(scale * 1.1, scale * 1.1, 1);

    haloMat.color.setHex(playerAdvantage ? 0xffe066 : 0xff4066);
    coreMat.color.setHex(playerAdvantage ? 0xfff8cf : 0xff9eb2);
    haloMat.opacity = Math.min(0.95, 0.38 + intensity * 0.6);
    coreMat.opacity = Math.min(1, 0.55 + intensity * 0.5);
  }

  public spawnClashSparks(pos: THREE.Vector3, count: number, hot: boolean): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: hot ? (Math.random() > 0.35 ? 0xfff3a8 : 0xff8a2b) : 0xffb347,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      const speed = 3.2 + Math.random() * (hot ? 7.5 : 4.5);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.85;
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * speed,
        Math.sin(phi) * speed + 1.1,
        Math.sin(theta) * Math.cos(phi) * speed * 0.45,
      );
      const baseScale = hot ? 0.36 + Math.random() * 0.32 : 0.24 + Math.random() * 0.22;
      sprite.scale.set(baseScale, baseScale, 1);
      this.group.add(sprite);
      this.sparks.push({
        mesh: sprite,
        vel,
        life: 0,
        maxLife: 0.26 + Math.random() * 0.26,
        baseScale,
      });
    }
  }

  public spawnKaiPoCheBurst(pos: THREE.Vector3): void {
    this.spawnClashSparks(pos, 26, true);
    this.spawnShockwave(pos, 0xffe066, 0.8, 7.6, 0.55);
    this.spawnShockwave(pos, 0xff2e88, 0.5, 5.2, 0.45);

    // Colorful diamond confetti shower
    for (let i = 0; i < 42; i++) {
      const color = this.confettiColors[i % this.confettiColors.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(pos);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.PI / 4);
      const speed = 3.0 + Math.random() * 7.8;
      const ang = Math.random() * Math.PI * 2;
      const vel = new THREE.Vector3(
        Math.cos(ang) * speed,
        Math.sin(ang) * speed + 2.4,
        (Math.random() - 0.5) * 4.0,
      );
      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 12,
      );
      this.group.add(mesh);
      this.confetti.push({
        mesh,
        vel,
        rotVel,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.85,
      });
    }
  }

  public spawnThermalBurst(pos: THREE.Vector3): void {
    this.spawnShockwave(pos, 0xffd166, 1.4, 5.4, 0.48);
    this.spawnClashSparks(pos, 16, true);
  }

  public spawnPowerUpBurst(pos: THREE.Vector3, colorHex: number): void {
    this.spawnShockwave(pos, colorHex, 0.9, 6.2, 0.55);
    this.spawnClashSparks(pos, 20, true);
  }

  public spawnShockwave(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxLife: number,
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: this.ringTex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.set(startScale, startScale, 1);
    this.group.add(sprite);
    this.shockwaves.push({
      mesh: sprite,
      life: 0,
      maxLife,
      startScale,
      endScale,
    });
  }

  public update(dt: number, windX: number, windY: number): void {
    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.group.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      const t = s.life / s.maxLife;
      s.vel.y -= 6.5 * dt;
      s.vel.x += windX * 0.4 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const scale = s.baseScale * (1 - t * 0.65);
      s.mesh.scale.set(scale, scale, 1);
      (s.mesh.material as THREE.SpriteMaterial).opacity = 1 - t * t;
    }

    // Confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.group.remove(c.mesh);
        (c.mesh.material as THREE.Material).dispose();
        this.confetti.splice(i, 1);
        continue;
      }
      const t = c.life / c.maxLife;
      // Flutter drag + gravity + wind carry
      c.vel.multiplyScalar(Math.pow(0.28, dt));
      c.vel.y -= (2.8 - Math.sin(c.life * 9 + i) * 1.1) * dt;
      c.vel.x += windX * 1.2 * dt;
      c.vel.y += windY * 0.35 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      (c.mesh.material as THREE.MeshBasicMaterial).opacity = t > 0.7 ? (1 - t) / 0.3 : 1;
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.life += dt;
      if (w.life >= w.maxLife) {
        this.group.remove(w.mesh);
        (w.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = w.life / w.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      const scale = w.startScale + (w.endScale - w.startScale) * eased;
      w.mesh.scale.set(scale, scale, 1);
      (w.mesh.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.92;
    }
  }
}
