import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rvx: number;
  rvy: number;
  life: number;
  maxLife: number;
  gravity: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

export class ParticlePool {
  private particles: Particle[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene, count = 140) {
    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rvx: 0,
        rvy: 0,
        life: 0,
        maxLife: 1,
        gravity: 12,
        startScale: 1,
        endScale: 0,
        active: false,
      });
    }
  }

  spawn(opts: {
    x: number;
    y: number;
    z?: number;
    vx: number;
    vy: number;
    vz?: number;
    color: number;
    life: number;
    gravity?: number;
    startScale?: number;
    endScale?: number;
  }): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.active = true;
    p.life = opts.life;
    p.maxLife = opts.life;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz ?? 0;
    p.rvx = (Math.random() - 0.5) * 9;
    p.rvy = (Math.random() - 0.5) * 9;
    p.gravity = opts.gravity ?? 12;
    p.startScale = opts.startScale ?? 1;
    p.endScale = opts.endScale ?? 0.05;
    p.mesh.position.set(opts.x, opts.y, opts.z ?? 0);
    p.mesh.scale.setScalar(p.startScale);
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(opts.color);
    mat.opacity = 1;
    p.mesh.visible = true;
  }

  burstDust(x: number, y: number, count = 8, color = 0xf5deb3): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 1.4,
        y: y + 0.1,
        z: (Math.random() - 0.5) * 1.1,
        vx: (Math.random() - 0.65) * 7,
        vy: 1.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 4,
        color,
        life: 0.38 + Math.random() * 0.25,
        gravity: 9,
        startScale: 0.9 + Math.random() * 0.6,
        endScale: 0.1,
      });
    }
  }

  burstSparks(x: number, y: number, count = 14, color = 0xfde047): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.8,
        y: y + 0.15,
        z: (Math.random() - 0.5) * 0.8,
        vx: (Math.random() - 0.5) * 13,
        vy: 3.5 + Math.random() * 8.5,
        vz: (Math.random() - 0.5) * 6,
        color,
        life: 0.32 + Math.random() * 0.28,
        gravity: 22,
        startScale: 0.65,
        endScale: 0.05,
      });
    }
  }

  burstLaundry(x: number, y: number, colors: number[]): void {
    for (let i = 0; i < 16; i++) {
      const col = colors[i % colors.length] ?? 0xf43f5e;
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + Math.random() * 0.9,
        z: (Math.random() - 0.5) * 2.2,
        vx: 4 + Math.random() * 10,
        vy: 3 + Math.random() * 8,
        vz: (Math.random() - 0.5) * 7,
        color: col,
        life: 0.75 + Math.random() * 0.45,
        gravity: 6.5,
        startScale: 1.55,
        endScale: 0.55,
      });
    }
  }

  burstWood(x: number, y: number): void {
    const colors = [0xa16207, 0xd97706, 0x713f12];
    for (let i = 0; i < 14; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.9,
        y: y + 0.3 + Math.random() * 1.1,
        z: (Math.random() - 0.5) * 1.2,
        vx: 3 + Math.random() * 11,
        vy: 3 + Math.random() * 9,
        vz: (Math.random() - 0.5) * 7,
        color: colors[i % colors.length],
        life: 0.55 + Math.random() * 0.35,
        gravity: 24,
        startScale: 1.05,
        endScale: 0.2,
      });
    }
  }

  update(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rvx * dt;
      p.mesh.rotation.y += p.rvy * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.startScale + (p.endScale - p.startScale) * t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * t);
    }
  }

  clear(): void {
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }
}
