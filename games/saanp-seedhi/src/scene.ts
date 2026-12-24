// Everything drawn in 3D: the garden, board, snakes, ladders, tokens and die, and their animations.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from './audio';
import { CHARACTERS, GOAL, LADDERS, SNAKES, TIMING, type MatchState, type Outcome, type SeatId } from './engine';

const BOARD_Y = 0.5; // top surface of the board
const TOKEN_SCALE = 0.92;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function squarePos(square: number): THREE.Vector3 {
  if (square < 1) return new THREE.Vector3(-4.1, 0.24, 7.6);
  const row = Math.floor((square - 1) / 10);
  const step = (square - 1) % 10;
  const col = row % 2 === 0 ? step : 9 - step;
  return new THREE.Vector3(col - 4.5, BOARD_Y, 4.5 - row);
}

// Repeatable random numbers, so the garden looks the same on every visit.
function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const matte = (color: number, roughness = 0.75): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness });

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ── Textures ─────────────────────────────────────────────────────
function boardTexture(): THREE.CanvasTexture {
  const size = 2048;
  const cell = size / 10;
  const ladderFeet = new Set(LADDERS.map(([from]) => from));
  const snakeHeads = new Set(SNAKES.map(([from]) => from));
  const random = seeded(7);
  return canvasTexture(size, size, (g) => {
    for (let n = 1; n <= GOAL; n++) {
      const p = squarePos(n);
      const x = (p.x + 4.5) * cell;
      const y = (p.z + 4.5) * cell;
      const light = (Math.round(p.x + 4.5) + Math.round(p.z + 4.5)) % 2 === 0;
      g.fillStyle = light ? '#fbf1da' : '#f0d9ac';
      if (ladderFeet.has(n)) g.fillStyle = '#bfe3b4';
      if (snakeHeads.has(n)) g.fillStyle = '#f7bfae';
      if (n === GOAL) g.fillStyle = '#ffc93c';
      g.fillRect(x, y, cell, cell);
      // Faint stone grain
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(120, 82, 30, ${0.03 + random() * 0.05})`;
        g.fillRect(x + random() * cell, y + random() * cell, 2 + random() * 9, 2);
      }
      g.strokeStyle = 'rgba(122, 78, 28, 0.55)';
      g.lineWidth = 5;
      g.strokeRect(x, y, cell, cell);
      g.fillStyle = '#4a2c10';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.font = '800 62px "Trebuchet MS", "Avenir Next", sans-serif';
      g.fillText(String(n), x + 16, y + 16);
      if (n === GOAL) {
        g.textAlign = 'right';
        g.textBaseline = 'bottom';
        g.font = '92px serif';
        g.fillText('🪷', x + cell - 14, y + cell - 8);
      }
    }
  });
}

function waterTexture(): THREE.CanvasTexture {
  const random = seeded(21);
  const texture = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#1f8f8a';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      const y = random() * 512;
      const x = random() * 512;
      const w = 30 + random() * 90;
      g.strokeStyle = i % 3 ? 'rgba(150, 230, 214, 0.22)' : 'rgba(8, 70, 78, 0.25)';
      g.lineWidth = 2 + random() * 2;
      for (const dx of [0, -512]) {
        g.beginPath();
        g.moveTo(x + dx, y);
        g.quadraticCurveTo(x + dx + w / 2, y - 9, x + dx + w, y);
        g.stroke();
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  return texture;
}

function skyTexture(): THREE.CanvasTexture {
  return canvasTexture(8, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#6fc3cf');
    sky.addColorStop(0.55, '#c9e8d4');
    sky.addColorStop(1, '#ffe3b3');
    g.fillStyle = sky;
    g.fillRect(0, 0, 8, 512);
  });
}

function pipTexture(value: number): THREE.CanvasTexture {
  const spots: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 256, 256);
    for (const i of spots[value]) {
      g.beginPath();
      g.arc(66 + (i % 3) * 62, 66 + Math.floor(i / 3) * 62, value === 1 ? 36 : 25, 0, Math.PI * 2);
      g.fillStyle = value === 1 ? '#d6304f' : '#12463f';
      g.fill();
    }
  });
}

// ── Snakes ───────────────────────────────────────────────────────
interface SnakeModel {
  curve: THREE.CatmullRomCurve3;
  head: THREE.Group;
  tongue: THREE.Mesh;
  baseYaw: number;
  phase: number;
  lunge: number;
}

const SNAKE_SKINS: Array<[number, number, number]> = [
  [0x2f9e44, 0xffd43b, 0x14532d],
  [0xd6336c, 0xffdeeb, 0x7a1038],
  [0x1c7ed6, 0xffa94d, 0x0b3d75],
  [0x343a40, 0xffd43b, 0x111418],
  [0x9c36b5, 0x99e9f2, 0x4a1259],
  [0xe8590c, 0xfff3bf, 0x7f2d04],
  [0x0c8599, 0xffc9c9, 0x064450],
  [0x66a80f, 0xe03131, 0x35590a],
];

function buildSnake(parent: THREE.Object3D, from: number, to: number, index: number): SnakeModel {
  const a = squarePos(from);
  const b = squarePos(to);
  const across = b.clone().sub(a);
  const length = across.length();
  const side = new THREE.Vector3(across.z, 0, -across.x).normalize();
  const bends = Math.max(2, Math.round(length / 1.5));
  const sway = Math.min(0.46, 0.16 + length * 0.05) * (index % 2 ? 1 : -1);
  const points: THREE.Vector3[] = [];
  const count = bends * 6;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = a.clone().addScaledVector(across, t);
    p.addScaledVector(side, Math.sin(t * Math.PI * bends) * sway * Math.min(1, t * 5, (1 - t) * 4));
    p.x = THREE.MathUtils.clamp(p.x, -4.72, 4.72);
    // The neck rears up, the middle arches over ladders and the tail rests on the board.
    p.y = BOARD_Y + 0.13 + Math.sin(t * Math.PI) * Math.min(0.5, length * 0.07) + Math.max(0, 1 - t * 9) * 0.3;
    points.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(points);

  const rings = Math.round(length * 26);
  const around = 12;
  const [skin, band, dark] = SNAKE_SKINS[index % SNAKE_SKINS.length].map((c) => new THREE.Color(c));
  const position: number[] = [];
  const color: number[] = [];
  const faces: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const centre = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const top = new THREE.Vector3().crossVectors(right, tangent);
    const radius = t < 0.12 ? 0.115 + t * 0.6 : 0.187 * Math.pow(1 - (t - 0.12) / 0.88, 0.55) + 0.012;
    const along = t * length;
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * Math.PI * 2;
      const v = centre
        .clone()
        .addScaledVector(right, Math.cos(angle) * radius)
        .addScaledVector(top, Math.sin(angle) * radius);
      position.push(v.x, v.y, v.z);
      // Diamonds down the back, plain flanks
      const fromSpine = Math.abs(((angle - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / Math.PI;
      const cycle = Math.abs(((along / 0.62) % 1) - 0.5) * 2;
      const c = fromSpine < 0.42 * cycle ? band : fromSpine < 0.42 * cycle + 0.13 ? dark : skin;
      color.push(c.r, c.g, c.b);
      if (i < rings) {
        const n = (j + 1) % around;
        const p0 = i * around;
        const p1 = p0 + around;
        faces.push(p0 + j, p0 + n, p1 + j, p0 + n, p1 + n, p1 + j);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  mesh(parent, geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide }));

  const head = new THREE.Group();
  head.position.copy(points[0]);
  const facing = curve.getTangentAt(0.02).negate();
  const baseYaw = Math.atan2(facing.x, facing.z);
  head.rotation.y = baseYaw;
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.38 });
  const skull = mesh(head, new THREE.SphereGeometry(0.21, 20, 16), skinMat, 0, 0.03, 0.08);
  skull.scale.set(1, 0.72, 1.35);
  const white = matte(0xffffff, 0.2);
  const black = matte(0x101010, 0.2);
  for (const s of [-1, 1]) {
    mesh(head, new THREE.SphereGeometry(0.07, 12, 10), white, s * 0.11, 0.15, 0.14);
    mesh(head, new THREE.SphereGeometry(0.038, 10, 8), black, s * 0.12, 0.175, 0.19);
  }
  const tongueShape = [
    new THREE.BoxGeometry(0.035, 0.012, 0.2).translate(0, 0, 0.1),
    new THREE.BoxGeometry(0.025, 0.012, 0.09).rotateY(0.5).translate(0.02, 0, 0.23),
    new THREE.BoxGeometry(0.025, 0.012, 0.09).rotateY(-0.5).translate(-0.02, 0, 0.23),
  ];
  const tongue = mesh(head, mergeGeometries(tongueShape), matte(0xe03131), 0, -0.01, 0.33);
  parent.add(head);
  return { curve, head, tongue, baseYaw, phase: index * 1.7, lunge: 0 };
}

// ── Ladders ──────────────────────────────────────────────────────
function buildLadder(parent: THREE.Object3D, from: number, to: number): [THREE.Vector3, THREE.Vector3] {
  const a = squarePos(from).add(new THREE.Vector3(0, 0.1, 0));
  const b = squarePos(to).add(new THREE.Vector3(0, 0.3, 0));
  const span = b.clone().sub(a);
  const length = span.length();
  const group = new THREE.Group();
  group.position.copy(a).addScaledVector(span, 0.5);
  group.lookAt(b.clone().setY(b.y));
  const rail = matte(0xb8651b, 0.55);
  const rung = matte(0xffe2a0, 0.6);
  const cap = matte(0xd6304f, 0.5);
  for (const s of [-0.23, 0.23]) {
    mesh(group, new THREE.CylinderGeometry(0.055, 0.055, length + 0.36, 10).rotateX(Math.PI / 2), rail, s);
    for (const end of [-1, 1]) mesh(group, new THREE.SphereGeometry(0.085, 12, 10), cap, s, 0, end * (length / 2 + 0.18));
  }
  const rungs = Math.max(3, Math.round(length / 0.4));
  for (let i = 0; i < rungs; i++) {
    const z = ((i + 0.5) / rungs - 0.5) * length;
    mesh(group, new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8).rotateZ(Math.PI / 2), rung, 0, 0, z);
  }
  parent.add(group);
  return [a, b];
}

// ── Tokens ───────────────────────────────────────────────────────
function buildToken(id: SeatId): THREE.Group {
  const token = new THREE.Group();
  const robe = new THREE.MeshStandardMaterial({ color: CHARACTERS[id].hex, roughness: 0.35, metalness: 0.08 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf5c451, roughness: 0.3, metalness: 0.65 });
  const black = matte(0x1b1310, 0.25);
  const ball = (r: number): THREE.SphereGeometry => new THREE.SphereGeometry(r, 20, 16);

  mesh(token, new THREE.CylinderGeometry(0.3, 0.33, 0.1, 28), gold, 0, 0.05);
  mesh(token, new THREE.CylinderGeometry(0.15, 0.28, 0.42, 24), robe, 0, 0.3);
  mesh(token, new THREE.TorusGeometry(0.16, 0.035, 10, 24).rotateX(Math.PI / 2), gold, 0, 0.5);

  const head = new THREE.Group();
  head.position.y = 0.7;
  token.add(head);
  const eyes = (x: number, y: number, z: number, r = 0.034): void => {
    for (const s of [-1, 1]) mesh(head, ball(r), black, s * x, y, z);
  };
  if (id === 'tiger') {
    const fur = matte(0xf59f2e);
    const cream = matte(0xfff1d6);
    mesh(head, ball(0.23), fur);
    mesh(head, ball(0.1), cream, 0, -0.07, 0.17);
    mesh(head, ball(0.036), matte(0xd9486b), 0, -0.02, 0.255);
    for (const s of [-1, 1]) {
      mesh(head, ball(0.075), fur, s * 0.16, 0.18, 0);
      for (const y of [0.02, -0.07]) mesh(head, new THREE.BoxGeometry(0.04, 0.03, 0.14), black, s * 0.21, y, 0.05);
    }
    for (const x of [-0.06, 0, 0.06]) mesh(head, new THREE.BoxGeometry(0.025, 0.03, 0.12), black, x, 0.205, 0.08);
    eyes(0.09, 0.05, 0.2);
  } else if (id === 'elephant') {
    const skin = matte(0xa9b4c8);
    mesh(head, ball(0.23), skin);
    for (const s of [-1, 1]) {
      const ear = mesh(head, new THREE.CylinderGeometry(0.18, 0.18, 0.04, 20).rotateX(Math.PI / 2), skin, s * 0.29, 0.02, -0.03);
      ear.rotation.y = s * -0.35;
      mesh(head, new THREE.ConeGeometry(0.03, 0.16, 10).rotateX(Math.PI * 0.75), matte(0xfffbe8), s * 0.1, -0.13, 0.22);
    }
    const trunk = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.19),
      new THREE.Vector3(0, -0.14, 0.3),
      new THREE.Vector3(0, -0.28, 0.31),
      new THREE.Vector3(0, -0.33, 0.4),
    ]);
    mesh(head, new THREE.TubeGeometry(trunk, 14, 0.055, 10), skin);
    eyes(0.11, 0.05, 0.195);
  } else if (id === 'parrot') {
    const plume = matte(0xe0325c);
    const beak = matte(0xffc53d, 0.4);
    mesh(head, ball(0.22), plume);
    for (const s of [-1, 1]) {
      mesh(head, ball(0.085), matte(0xffffff), s * 0.1, 0.04, 0.145);
      const wing = mesh(token, ball(0.16), matte(0x2f9e44), s * 0.24, 0.33, -0.02);
      wing.scale.set(0.4, 1.2, 0.9);
    }
    mesh(head, new THREE.ConeGeometry(0.085, 0.2, 14).rotateX(Math.PI * 0.62), beak, 0, -0.05, 0.25);
    for (const [x, r] of [[-0.05, 0.3], [0, 0], [0.05, -0.3]]) {
      mesh(head, new THREE.ConeGeometry(0.035, 0.2, 8), matte(0xffd43b), x, 0.27, -0.03).rotation.z = r;
    }
    eyes(0.105, 0.045, 0.215);
  } else {
    const fur = matte(0x8a5a36);
    const face = matte(0xf0c79c);
    mesh(head, ball(0.23), fur);
    mesh(head, ball(0.15), face, 0, 0.03, 0.11);
    mesh(head, ball(0.12), face, 0, -0.08, 0.15);
    for (const s of [-1, 1]) {
      mesh(head, ball(0.085), fur, s * 0.24, 0.02, 0);
      mesh(head, ball(0.05), face, s * 0.25, 0.02, 0.05);
    }
    eyes(0.07, 0.06, 0.245);
  }
  token.scale.setScalar(TOKEN_SCALE);
  return token;
}

// ── Garden ───────────────────────────────────────────────────────
function buildGarden(scene: THREE.Scene): { water: THREE.Texture; floating: THREE.Object3D[] } {
  const random = seeded(99);
  const water = waterTexture();
  const pond = mesh(
    scene,
    new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: water, roughness: 0.32 }),
    0,
    -0.85,
  );
  pond.castShadow = false;

  // Stone island the board stands on
  const stone = matte(0xd9c39a);
  const trim = matte(0xb7925c);
  mesh(scene, new RoundedBoxGeometry(17, 0.5, 18.6, 4, 0.2), trim, 0, -0.62, 1.5);
  mesh(scene, new RoundedBoxGeometry(16, 0.6, 17.6, 4, 0.2), stone, 0, -0.3, 1.5);

  const floating: THREE.Object3D[] = [];
  const leaf = new THREE.CircleGeometry(1, 26, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
  const leafMats = [matte(0x3f9142), matte(0x5aa845), matte(0x2f7d4a)];
  const petal = new THREE.SphereGeometry(0.3, 10, 8).scale(0.45, 0.16, 1).translate(0, 0, 0.3);
  const lotus = (size: number, tint: number): THREE.Group => {
    const flower = new THREE.Group();
    const petals: THREE.BufferGeometry[] = [];
    for (const [ring, tilt] of [[8, 0.35], [7, 0.8], [5, 1.15]]) {
      for (let i = 0; i < ring; i++) petals.push(petal.clone().rotateX(-tilt).rotateY((i / ring) * Math.PI * 2 + tilt));
    }
    mesh(flower, mergeGeometries(petals), matte(tint, 0.55));
    mesh(flower, new THREE.SphereGeometry(0.12, 10, 8), matte(0xffd43b), 0, 0.12);
    flower.scale.setScalar(size);
    return flower;
  };
  const spots: Array<[number, number]> = [];
  for (let tries = 0; spots.length < 34 && tries < 900; tries++) {
    const x = (random() - 0.5) * 46;
    const z = -21 + random() * 38;
    if (Math.abs(x) < 10.3 && z > -9.6 && z < 12.6) continue;
    if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 2.7)) continue;
    const pad = new THREE.Group();
    pad.position.set(x, -0.8, z);
    const size = 0.8 + random() * 0.8;
    const disc = mesh(pad, leaf, leafMats[spots.length % 3]);
    disc.scale.setScalar(size);
    disc.rotation.y = random() * 6;
    if (spots.length % 2 === 0) {
      const flower = lotus(0.95 + random() * 0.6, spots.length % 4 ? 0xfff0f5 : 0xf783ac);
      flower.position.y = 0.12;
      pad.add(flower);
    }
    scene.add(pad);
    floating.push(pad);
    spots.push([x, z]);
  }

  // Potted palms in the back corners and marigold bowls along the sides
  const clay = matte(0xbf5a30);
  for (const [x, z] of [[-7.1, -6.3], [7.1, -6.3]]) {
    const plant = new THREE.Group();
    plant.position.set(x, 0, z);
    mesh(plant, new THREE.CylinderGeometry(0.62, 0.42, 0.85, 20), clay, 0, 0.42);
    const frond = new THREE.SphereGeometry(1, 12, 8).scale(0.2, 0.035, 1).translate(0, 0, 0.95);
    for (let i = 0; i < 13; i++) {
      const f = mesh(plant, frond, leafMats[i % 3], 0, 0.95);
      f.rotation.order = 'YXZ';
      f.rotation.y = (i / 13) * Math.PI * 2 * 3;
      f.rotation.x = -0.25 - (i / 13) * 0.95;
    }
    scene.add(plant);
  }
  const blossom = new THREE.IcosahedronGeometry(0.17, 1);
  for (const [x, z] of [[-7, -1.4], [7, -1.4], [-7, 3.4], [7, 3.4], [4.4, 7.8]]) {
    const bowl = new THREE.Group();
    bowl.position.set(x, 0, z);
    mesh(bowl, new THREE.CylinderGeometry(0.55, 0.34, 0.34, 20), clay, 0, 0.17);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const r = 0.12 * Math.sqrt(i);
      mesh(bowl, blossom, matte(i % 2 ? 0xff9f1c : 0xffc93c), Math.cos(angle) * r, 0.46 - r * 0.25, Math.sin(angle) * r);
    }
    scene.add(bowl);
  }
  return { water, floating };
}

// ── Stage ────────────────────────────────────────────────────────
export type View = 'angled' | 'top';

export interface Stage {
  setMatch(state: MatchState): void;
  playRoll(outcome: Outcome, state: MatchState): Promise<void>;
  /** Ends every running animation; their promises never settle. */
  cancel(): void;
  setRollable(on: boolean): void;
  highlight(id: SeatId | null): void;
  celebrate(id: SeatId): void;
  setView(view: View): void;
  setAttract(on: boolean): void;
  onDieClick: () => void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  const haze = new THREE.Fog(0xcfe9d6, 34, 72);
  scene.fog = haze;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);

  scene.add(new THREE.HemisphereLight(0xeafcff, 0x6d8f62, 1.35));
  const sun = new THREE.DirectionalLight(0xfff0cf, 2.5);
  sun.position.set(-9, 19, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 46 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const { water, floating } = buildGarden(scene);

  // Board
  const jade = new THREE.MeshStandardMaterial({ color: 0x0f6b5c, roughness: 0.4 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0bf4c, roughness: 0.3, metalness: 0.6 });
  mesh(scene, new RoundedBoxGeometry(11.3, BOARD_Y - 0.03, 11.3, 4, 0.14), jade, 0, (BOARD_Y - 0.03) / 2);
  mesh(scene, new RoundedBoxGeometry(10.36, 0.1, 10.36, 2, 0.04), gold, 0, BOARD_Y - 0.07);
  const top = mesh(
    scene,
    new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.62 }),
    0,
    BOARD_Y,
  );
  top.castShadow = false;
  for (const x of [-5.32, 5.32]) {
    for (const z of [-5.32, 5.32]) {
      mesh(scene, new THREE.CylinderGeometry(0.24, 0.3, 0.62, 16), gold, x, 0.31, z);
      const dome = mesh(scene, new THREE.SphereGeometry(0.29, 20, 14), matte(0xd6304f, 0.4), x, 0.72, z);
      dome.scale.y = 1.15;
      mesh(scene, new THREE.ConeGeometry(0.06, 0.24, 10), gold, x, 1.12, z);
    }
  }
  mesh(scene, new THREE.CylinderGeometry(0.98, 1.06, 0.24, 36), jade, -4.1, 0.12, 7.6);

  const ladderEnds = new Map(LADDERS.map(([from, to]) => [from, buildLadder(scene, from, to)]));
  const snakes = new Map(SNAKES.map(([from, to], i) => [from, buildSnake(scene, from, to, i)]));

  // Die and its tray
  const TRAY = new THREE.Vector3(0, 0, 8);
  mesh(scene, new THREE.CylinderGeometry(1.75, 1.6, 0.3, 48), gold, TRAY.x, 0.15, TRAY.z);
  mesh(scene, new THREE.CylinderGeometry(1.6, 1.6, 0.06, 48), jade, TRAY.x, 0.29, TRAY.z);
  const glow = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.4, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0 }),
  );
  glow.position.set(TRAY.x, 0.33, TRAY.z);
  scene.add(glow);
  const DIE = 1.05;
  const DIE_Y = 0.32 + DIE / 2;
  const die = new THREE.Group();
  die.position.set(TRAY.x, DIE_Y, TRAY.z);
  scene.add(die);
  mesh(die, new RoundedBoxGeometry(DIE, DIE, DIE, 5, 0.15), matte(0xfffaf0, 0.25));
  // Opposite faces add up to 7. `face` turns each value to the top.
  const face: Record<number, THREE.Quaternion> = {};
  const half = Math.PI / 2;
  for (const [value, x, z] of [[1, 0, 0], [6, Math.PI, 0], [2, half, 0], [5, -half, 0], [3, 0, half], [4, 0, -half]]) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z));
    face[value] = turn.clone().invert();
    const holder = new THREE.Group();
    holder.quaternion.copy(turn);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(DIE * 0.74, DIE * 0.74).rotateX(-half),
      new THREE.MeshStandardMaterial({ map: pipTexture(value), roughness: 0.3 }),
    );
    plate.position.y = DIE / 2 + 0.003;
    holder.add(plate);
    die.add(holder);
  }
  const dieTarget = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), new THREE.MeshBasicMaterial({ visible: false }));
  dieTarget.position.set(TRAY.x, DIE_Y, TRAY.z);
  scene.add(dieTarget);

  // ── Tokens ───────────────────────────────────────────────────
  interface Token {
    group: THREE.Group;
    square: number;
    rest: THREE.Vector3;
    scale: number;
    moving: boolean;
  }
  const tokens = new Map<SeatId, Token>();
  let active: SeatId | null = null;
  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.24, 4).rotateX(Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  marker.visible = false;
  scene.add(marker);

  /** Gives every token its own spot, side by side where they share a square. */
  function arrange(): void {
    const groups = new Map<number, Token[]>();
    for (const t of tokens.values()) groups.set(t.square, [...(groups.get(t.square) ?? []), t]);
    for (const [square, list] of groups) {
      const spread = square === 0 ? 0.42 : 0.24;
      list.forEach((t, i) => {
        t.rest.copy(squarePos(square));
        t.scale = TOKEN_SCALE;
        if (list.length === 1) return;
        if (square > 0) t.scale = TOKEN_SCALE * 0.76;
        t.rest.x += (i % 2 ? 1 : -1) * spread;
        if (list.length > 2) t.rest.z += (i < 2 ? -1 : 1) * spread;
      });
    }
  }

  // ── Animations ───────────────────────────────────────────────
  let animations: Array<(dt: number) => boolean> = [];
  /** Calls `step` with 0..1 over `ms`. */
  function tween(ms: number, step: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      let elapsed = 0;
      animations.push((dt) => {
        elapsed += dt * 1000;
        const t = Math.min(1, elapsed / ms);
        step(t);
        if (t < 1) return false;
        resolve();
        return true;
      });
    });
  }
  const wait = (ms: number): Promise<void> => tween(ms, () => {});
  const ease = (t: number): number => t * t * (3 - 2 * t);

  function throwDie(value: number): Promise<void> {
    sfx.throwDie();
    const start = die.quaternion.clone();
    const end = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.7)
      .multiply(face[value]);
    const axis = new THREE.Vector3(1, Math.random() - 0.5, Math.random() - 0.5).normalize();
    const spin = new THREE.Quaternion();
    const x0 = die.position.x;
    const x1 = TRAY.x + (Math.random() - 0.5) * 0.7;
    let bounces = 0;
    return tween(TIMING.dice, (t) => {
      const height = t < 0.55 ? Math.sin((t / 0.55) * Math.PI) * 2.7 : t < 0.83 ? Math.sin(((t - 0.55) / 0.28) * Math.PI) * 0.6 : 0;
      die.position.set(THREE.MathUtils.lerp(x0, x1, ease(t)), DIE_Y + height, TRAY.z);
      const u = Math.min(1, t / 0.83);
      die.quaternion.slerpQuaternions(start, end, ease(u));
      die.quaternion.premultiply(spin.setFromAxisAngle(axis, Math.PI * 6 * (1 - Math.pow(1 - u, 2))));
      if ((t >= 0.55 && bounces === 0) || (t >= 0.83 && bounces === 1)) sfx.clack(bounces++ ? 0.5 : 1);
    });
  }

  async function hopTo(token: Token, square: number, step: number): Promise<void> {
    const a = token.group.position.clone();
    const b = squarePos(square);
    await tween(TIMING.hop, (t) => {
      token.group.position.lerpVectors(a, b, t);
      token.group.position.y += Math.sin(t * Math.PI) * 0.62;
      const stretch = 1 + Math.sin(t * Math.PI) * 0.14;
      token.group.scale.set(TOKEN_SCALE / stretch, TOKEN_SCALE * stretch, TOKEN_SCALE / stretch);
    });
    token.group.scale.setScalar(TOKEN_SCALE);
    sfx.hop(step);
  }

  async function climb(token: Token, from: number, to: number): Promise<void> {
    const [a, b] = ladderEnds.get(from)!;
    const end = squarePos(to);
    const rungs = Math.max(3, Math.round(a.distanceTo(b) / 0.8));
    sfx.climb();
    await tween(TIMING.climb, (t) => {
      const p = token.group.position.lerpVectors(a, b, t);
      p.y += 0.05 + Math.abs(Math.sin(t * Math.PI * rungs)) * 0.24;
      if (t > 0.94) p.lerp(end, (t - 0.94) / 0.06);
      token.group.rotation.z = Math.sin(t * Math.PI * rungs) * 0.16;
    });
    token.group.rotation.set(0, 0, 0);
    burst(end, CHEER, 22);
  }

  async function slide(token: Token, from: number, to: number): Promise<void> {
    const snake = snakes.get(from)!;
    const start = token.group.position.clone();
    const end = squarePos(to);
    const p = new THREE.Vector3();
    sfx.bite();
    await tween(TIMING.slide, (t) => {
      snake.lunge = Math.max(0, 1 - t * 4);
      const u = Math.min(1, ease(t) * 1.02);
      snake.curve.getPointAt(Math.min(1, u), p);
      p.y += 0.16;
      if (t < 0.1) p.lerpVectors(start, p.clone(), t / 0.1);
      if (t > 0.92) p.lerp(end, (t - 0.92) / 0.08);
      token.group.position.copy(p);
      token.group.rotation.y = t * Math.PI * 6;
      token.group.rotation.x = Math.sin(t * Math.PI) * -0.45;
    });
    snake.lunge = 0;
    token.group.rotation.set(0, 0, 0);
  }

  // ── Confetti ─────────────────────────────────────────────────
  const CHEER = [0x37b24d, 0xffd43b, 0xffffff];
  const flakeGeometry = new THREE.PlaneGeometry(0.16, 0.1);
  const flakes: Array<{ mesh: THREE.Mesh; velocity: THREE.Vector3; life: number }> = [];
  function burst(at: THREE.Vector3, colors: number[], count: number): void {
    for (let i = 0; i < (calm ? count / 4 : count); i++) {
      const flake = new THREE.Mesh(
        flakeGeometry,
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }),
      );
      flake.position.copy(at).y += 0.5;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 2.6;
      scene.add(flake);
      flakes.push({
        mesh: flake,
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 3 + Math.random() * 3.5, Math.sin(angle) * speed),
        life: 1.1 + Math.random() * 0.8,
      });
    }
  }

  // ── Camera ───────────────────────────────────────────────────
  const views: Record<View, { polar: number; azimuth: number }> = {
    angled: { polar: 0.66, azimuth: 0 },
    top: { polar: 0.05, azimuth: 0 },
  };
  const goal = { ...views.angled, zoom: 1 };
  const eye = { ...goal };
  const look = new THREE.Vector3(0, 0, 1.5);
  let attract = true;
  function placeCamera(dt: number, time: number): void {
    const k = 1 - Math.exp(-dt * 6);
    const drift = attract && !calm ? Math.sin(time * 0.2) * 0.3 : 0;
    eye.polar += (goal.polar - eye.polar) * k;
    eye.azimuth += (goal.azimuth + drift - eye.azimuth) * k;
    eye.zoom += (goal.zoom - eye.zoom) * k;
    // Far enough back for the island's playing area to fit both ways on any screen shape.
    const tall = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(8.3 / tall, 5.9 / (tall * camera.aspect) + 4.5 * Math.sin(eye.polar)) * eye.zoom;
    haze.near = distance + 10;
    haze.far = distance + 48;
    // On wide screens the menu sits on the left, so slide the board out from under it.
    look.x += ((attract && window.innerWidth >= 900 ? -4 : 0) - look.x) * k;
    camera.position.set(
      look.x + Math.sin(eye.azimuth) * Math.sin(eye.polar) * distance,
      look.y + Math.cos(eye.polar) * distance,
      look.z + Math.cos(eye.azimuth) * Math.sin(eye.polar) * distance,
    );
    camera.lookAt(look);
  }

  // ── Pointer ──────────────────────────────────────────────────
  let rollable = false;
  const pointers = new Map<number, { x: number; y: number }>();
  let dragged = 0;
  let pinch = 0;
  const ray = new THREE.Raycaster();
  function overDie(e: PointerEvent): boolean {
    if (!rollable) return false;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
      camera,
    );
    return ray.intersectObject(dieTarget).length > 0;
  }
  const pinchWidth = (): number => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const zoomBy = (factor: number): void => {
    goal.zoom = THREE.MathUtils.clamp(goal.zoom * factor, 0.5, 1.35);
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) dragged = 0;
    else {
      dragged = 99;
      pinch = pinchWidth();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) {
      canvas.style.cursor = overDie(e) ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const width = pinchWidth();
      if (width > 0 && pinch > 0) zoomBy(pinch / width);
      pinch = width;
      return;
    }
    dragged += Math.hypot(dx, dy);
    if (dragged > 8 && !attract) {
      goal.azimuth = THREE.MathUtils.clamp(goal.azimuth - dx * 0.006, -1.4, 1.4);
      goal.polar = THREE.MathUtils.clamp(goal.polar - dy * 0.005, 0.05, 1.15);
    }
  });
  const release = (e: PointerEvent): void => {
    if (pointers.delete(e.pointerId) && e.type === 'pointerup' && dragged <= 8 && overDie(e)) stage.onDieClick();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(e.deltaY * 0.001));
    },
    { passive: false },
  );

  function resize(): void {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  window.addEventListener('resize', resize);
  resize();

  // ── Frame loop ───────────────────────────────────────────────
  const clock = new THREE.Clock();
  let time = 0;
  function frame(): void {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    const running = animations;
    animations = [];
    const unfinished = running.filter((step) => !step(dt));
    animations = [...unfinished, ...animations];

    const settle = 1 - Math.exp(-dt * 11);
    for (const t of tokens.values()) {
      if (t.moving) continue;
      t.group.position.lerp(t.rest, settle);
      t.group.scale.setScalar(THREE.MathUtils.lerp(t.group.scale.y, t.scale, settle));
    }
    const current = active && tokens.get(active);
    marker.visible = Boolean(current);
    if (current) {
      marker.position.copy(current.group.position);
      marker.position.y += 1.25 * current.group.scale.y + 0.22 + (calm ? 0 : Math.sin(time * 5) * 0.07);
      marker.rotation.y = time * 2;
    }

    const shine = glow.material as THREE.MeshBasicMaterial;
    shine.opacity += ((rollable ? 0.62 + Math.sin(time * 5) * 0.3 : 0) - shine.opacity) * settle;

    for (const s of snakes.values()) {
      const nod = calm ? 0 : Math.sin(time * 1.4 + s.phase);
      s.head.rotation.y = s.baseYaw + nod * 0.22;
      s.head.scale.setScalar(1 + s.lunge * 0.7);
      s.tongue.scale.z = Math.max(0.05, Math.sin(time * 2.3 + s.phase * 3) > 0.55 ? 0.7 + Math.sin(time * 34) * 0.35 : 0.05);
    }
    if (!calm) {
      water.offset.set(time * 0.006, Math.sin(time * 0.15) * 0.05);
      floating.forEach((f, i) => (f.position.y = -0.8 + Math.sin(time * 0.9 + i) * 0.035));
    }
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.life -= dt;
      f.velocity.y -= 7.5 * dt;
      f.mesh.position.addScaledVector(f.velocity, dt);
      f.mesh.rotation.x += dt * 7;
      f.mesh.rotation.y += dt * 5;
      if (f.life <= 0) {
        scene.remove(f.mesh);
        (f.mesh.material as THREE.Material).dispose();
        flakes.splice(i, 1);
      }
    }
    placeCamera(dt, time);
    renderer.render(scene, camera);
  }

  const stage: Stage = {
    onDieClick: () => {},
    setMatch(state) {
      for (const [id, t] of tokens) {
        if (state.players.some((p) => p.id === id)) continue;
        scene.remove(t.group);
        tokens.delete(id);
      }
      for (const p of state.players) {
        let t = tokens.get(p.id);
        if (!t) {
          t = { group: buildToken(p.id), square: 0, rest: new THREE.Vector3(), scale: TOKEN_SCALE, moving: false };
          tokens.set(p.id, t);
          scene.add(t.group);
        }
        t.square = p.square;
        t.moving = false;
        t.group.rotation.set(0, 0, 0);
      }
      arrange();
      for (const t of tokens.values()) {
        t.group.position.copy(t.rest);
        t.group.scale.setScalar(t.scale);
      }
      die.position.set(TRAY.x, DIE_Y, TRAY.z);
      die.quaternion.copy(face[state.dice]);
    },
    async playRoll(o, state) {
      const token = tokens.get(state.players[o.player].id)!;
      await throwDie(o.value);
      if (o.value === 6 && !o.forfeited) sfx.six();
      if (o.forfeited || o.blocked) {
        sfx.blocked();
        await wait(TIMING.notice);
      } else {
        token.moving = true;
        for (let n = o.from + 1; n <= o.landed; n++) await hopTo(token, n, n - o.from);
        if (o.via) {
          await wait(TIMING.pause);
          await (o.via === 'ladder' ? climb : slide)(token, o.landed, o.to);
        }
        token.square = o.to;
        token.moving = false;
        arrange();
      }
      await wait(TIMING.pause);
    },
    cancel() {
      animations = [];
      for (const s of snakes.values()) s.lunge = 0;
    },
    setRollable: (on) => (rollable = on),
    highlight: (id) => (active = id),
    celebrate(id) {
      const at = tokens.get(id)?.rest ?? squarePos(GOAL);
      burst(at, [CHARACTERS[id].hex, 0xffd43b, 0xffffff, 0xf783ac], 110);
      sfx.win();
    },
    setView(view) {
      Object.assign(goal, views[view], { zoom: 1 });
    },
    setAttract: (on) => (attract = on),
  };
  frame();
  return stage;
}
