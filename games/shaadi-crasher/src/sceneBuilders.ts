import * as THREE from 'three';

export interface ThemePalette {
  name: string;
  sky: number;
  fog: number;
  floorA: string;
  floorB: string;
  floorAccent: string;
  wall: number;
  drapeA: number;
  drapeB: number;
  tableSkirt: number;
  tableTrim: number;
  bulbA: number;
  bulbB: number;
  ambientColor: number;
  ambientInt: number;
  sunColor: number;
  sunInt: number;
  uncleCoat: number;
  pagdi: number;
}

export const THEMES: ThemePalette[] = [
  {
    name: 'Haldi',
    sky: 0x3b2410,
    fog: 0x452811,
    floorA: '#7a3f10',
    floorB: '#944f14',
    floorAccent: '#facc15',
    wall: 0xfde68a,
    drapeA: 0xfacc15,
    drapeB: 0xf97316,
    tableSkirt: 0xea580c,
    tableTrim: 0xfde047,
    bulbA: 0xfef08a,
    bulbB: 0xfb923c,
    ambientColor: 0xfff3c4,
    ambientInt: 1.0,
    sunColor: 0xffe4a1,
    sunInt: 1.7,
    uncleCoat: 0x0f766e,
    pagdi: 0xf97316,
  },
  {
    name: 'Sangeet',
    sky: 0x160d2e,
    fog: 0x1b1038,
    floorA: '#2c1350',
    floorB: '#3b1966',
    floorAccent: '#e879f9',
    wall: 0x4c1d95,
    drapeA: 0xec4899,
    drapeB: 0x06b6d4,
    tableSkirt: 0x6d28d9,
    tableTrim: 0xf472b6,
    bulbA: 0xf472b6,
    bulbB: 0x38bdf8,
    ambientColor: 0xc4b5fd,
    ambientInt: 0.85,
    sunColor: 0xf5d0fe,
    sunInt: 1.35,
    uncleCoat: 0x1d4ed8,
    pagdi: 0xfacc15,
  },
  {
    name: 'Reception',
    sky: 0x1f0a17,
    fog: 0x240c1a,
    floorA: '#541230',
    floorB: '#6a173c',
    floorAccent: '#fbbf24',
    wall: 0xfef3c7,
    drapeA: 0xbe123c,
    drapeB: 0xfbbf24,
    tableSkirt: 0x9f1239,
    tableTrim: 0xfbbf24,
    bulbA: 0xfde68a,
    bulbB: 0xf59e0b,
    ambientColor: 0xffe4e6,
    ambientInt: 0.88,
    sunColor: 0xfde68a,
    sunInt: 1.5,
    uncleCoat: 0x1e3a8a,
    pagdi: 0xe11d48,
  },
];

export const ARENA_W = 24;
export const ARENA_D = 15;
export const TABLE_RADIUS = 1.05;

export function makeFloorTexture(theme: ThemePalette): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cells = 4;
  const step = size / cells;

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(x * step, y * step, step, step);
      // Subtle diamond carpet motif
      ctx.strokeStyle = `${theme.floorAccent}33`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x * step + step / 2, y * step + 18);
      ctx.lineTo(x * step + step - 18, y * step + step / 2);
      ctx.lineTo(x * step + step / 2, y * step + step - 18);
      ctx.lineTo(x * step + 18, y * step + step / 2);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = `${theme.floorAccent}28`;
      ctx.beginPath();
      ctx.arc(x * step + step / 2, y * step + step / 2, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildVenue(
  theme: ThemePalette,
): { group: THREE.Group; bulbs: THREE.Mesh[]; floorMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const bulbs: THREE.Mesh[] = [];

  // Outer ground lawn
  const outerGeo = new THREE.PlaneGeometry(80, 60);
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x162417, roughness: 0.95 });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.14;
  outer.receiveShadow = true;
  group.add(outer);

  // Main raised courtyard carpet floor
  const floorTex = makeFloorTexture(theme);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(ARENA_W + 0.8, 0.28, ARENA_D + 0.8), floorMat);
  floor.position.y = -0.14;
  floor.receiveShadow = true;
  group.add(floor);

  // Gold border trim around courtyard
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.65 });
  const borderN = new THREE.Mesh(new THREE.BoxGeometry(ARENA_W + 1.1, 0.16, 0.32), trimMat);
  borderN.position.set(0, 0.02, -ARENA_D / 2 - 0.32);
  const borderS = borderN.clone();
  borderS.position.z = ARENA_D / 2 + 0.32;
  const borderW = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, ARENA_D + 0.9), trimMat);
  borderW.position.set(-ARENA_W / 2 - 0.32, 0.02, 0);
  const borderE = borderW.clone();
  borderE.position.x = ARENA_W / 2 + 0.32;
  group.add(borderN, borderS, borderW, borderE);

  // Decorative Mandap Stage at the North Edge
  const mandapMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.6 });
  const drapeMatA = new THREE.MeshStandardMaterial({ color: theme.drapeA, roughness: 0.7 });
  const drapeMatB = new THREE.MeshStandardMaterial({ color: theme.drapeB, roughness: 0.7 });

  const stage = new THREE.Mesh(new THREE.BoxGeometry(11, 0.55, 2.2), drapeMatA);
  stage.position.set(0, 0.27, -ARENA_D / 2 - 1.5);
  stage.receiveShadow = true;
  group.add(stage);

  // Mandap backdrop wall & golden arch
  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.2, 0.35), drapeMatB);
  backdrop.position.set(0, 2.3, -ARENA_D / 2 - 2.3);
  backdrop.castShadow = true;
  group.add(backdrop);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.22, 10, 28, Math.PI), trimMat);
  arch.position.set(0, 2.0, -ARENA_D / 2 - 2.02);
  group.add(arch);

  const archGlow = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.08, 8, 28, Math.PI),
    new THREE.MeshBasicMaterial({ color: theme.bulbA }),
  );
  archGlow.position.set(0, 2.0, -ARENA_D / 2 - 1.98);
  group.add(archGlow);

  // Pillars around perimeter
  const pillarCoords = [
    [-ARENA_W / 2 - 0.5, -ARENA_D / 2 - 0.5],
    [0 - 5.2, -ARENA_D / 2 - 0.5],
    [5.2, -ARENA_D / 2 - 0.5],
    [ARENA_W / 2 + 0.5, -ARENA_D / 2 - 0.5],
    [-ARENA_W / 2 - 0.5, 0],
    [ARENA_W / 2 + 0.5, 0],
    [-ARENA_W / 2 - 0.5, ARENA_D / 2 + 0.5],
    [ARENA_W / 2 + 0.5, ARENA_D / 2 + 0.5],
  ];

  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, 4.8, 12);
  const capGeo = new THREE.BoxGeometry(0.95, 0.3, 0.95);
  pillarCoords.forEach(([px, pz], idx) => {
    const p = new THREE.Mesh(pillarGeo, mandapMat);
    p.position.set(px, 2.4, pz);
    p.castShadow = true;
    group.add(p);

    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.set(px, 4.85, pz);
    group.add(cap);

    const base = new THREE.Mesh(capGeo, trimMat);
    base.position.set(px, 0.15, pz);
    group.add(base);

    // Colorful draped sash ring halfway up pillar
    const sash = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.11, 8, 14),
      idx % 2 === 0 ? drapeMatA : drapeMatB,
    );
    sash.rotation.x = Math.PI / 2;
    sash.position.set(px, 3.3, pz);
    group.add(sash);
  });

  // Low decorative corner walls along north, west, east
  const sideWallGeo = new THREE.BoxGeometry(0.28, 0.85, ARENA_D + 0.8);
  const wallW = new THREE.Mesh(sideWallGeo, mandapMat);
  wallW.position.set(-ARENA_W / 2 - 0.5, 0.42, 0);
  wallW.receiveShadow = true;
  const wallE = wallW.clone();
  wallE.position.x = ARENA_W / 2 + 0.5;
  group.add(wallW, wallE);

  // Overhead fairy-light / marigold garlands spanning the venue
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x291815 });
  const bulbGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const spans: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(-ARENA_W / 2 - 0.4, 4.7, -ARENA_D / 2 - 0.4), new THREE.Vector3(ARENA_W / 2 + 0.4, 4.7, -ARENA_D / 2 - 0.4)],
    [new THREE.Vector3(-ARENA_W / 2 - 0.4, 4.7, 0), new THREE.Vector3(ARENA_W / 2 + 0.4, 4.7, 0)],
    [new THREE.Vector3(-ARENA_W / 2 - 0.4, 4.7, ARENA_D / 2 + 0.4), new THREE.Vector3(ARENA_W / 2 + 0.4, 4.7, ARENA_D / 2 + 0.4)],
    [new THREE.Vector3(-ARENA_W / 2 - 0.4, 4.7, -ARENA_D / 2 - 0.4), new THREE.Vector3(ARENA_W / 2 + 0.4, 4.7, ARENA_D / 2 + 0.4)],
    [new THREE.Vector3(ARENA_W / 2 + 0.4, 4.7, -ARENA_D / 2 - 0.4), new THREE.Vector3(-ARENA_W / 2 - 0.4, 4.7, ARENA_D / 2 + 0.4)],
  ];

  spans.forEach(([a, b], sIdx) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= 1.05;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.025, 4, false), wireMat);
    group.add(wire);

    const count = 13;
    for (let i = 1; i < count; i++) {
      const pt = curve.getPoint(i / count);
      const col = (i + sIdx) % 2 === 0 ? theme.bulbA : theme.bulbB;
      const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: col }));
      bulb.position.copy(pt);
      bulbs.push(bulb);
      group.add(bulb);
    }
  });

  // Warm corner glowing diyas / floor lanterns
  const diyaGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.35, 10);
  const diyaMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const diyaSpots = [
    [-6.5, -ARENA_D / 2 - 0.3],
    [6.5, -ARENA_D / 2 - 0.3],
    [-ARENA_W / 2 + 0.5, -ARENA_D / 2 + 0.5],
    [ARENA_W / 2 - 0.5, -ARENA_D / 2 + 0.5],
  ];
  diyaSpots.forEach(([dx, dz]) => {
    const base = new THREE.Mesh(diyaGeo, diyaMat);
    base.position.set(dx, 0.18, dz);
    group.add(base);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), flameMat);
    flame.position.set(dx, 0.45, dz);
    group.add(flame);
  });

  return { group, bulbs, floorMat };
}

export function buildTable(theme: ThemePalette, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Draped skirt
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS * 1.12, 0.92, 18),
    new THREE.MeshStandardMaterial({ color: theme.tableSkirt, roughness: 0.8 }),
  );
  skirt.position.y = 0.46;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  g.add(skirt);

  // Gold ribbon band
  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(TABLE_RADIUS * 1.01, 0.055, 8, 22),
    new THREE.MeshStandardMaterial({ color: theme.tableTrim, roughness: 0.35, metalness: 0.5 }),
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.88;
  g.add(trim);

  // Cream tablecloth top
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_RADIUS * 1.04, TABLE_RADIUS * 1.04, 0.08, 20),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.65 }),
  );
  top.position.y = 0.94;
  top.receiveShadow = true;
  g.add(top);

  // Small decorative centerpiece brass vase + marigold
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.17, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.7 }),
  );
  vase.position.y = 1.08;
  g.add(vase);

  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshStandardMaterial({ color: theme.drapeA, roughness: 0.7 }),
  );
  flower.position.y = 1.24;
  g.add(flower);

  return g;
}

export function buildJamunPickup(): {
  group: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  balls: THREE.Mesh[];
  thali: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Pulsing ground beacon ring around the target table
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(TABLE_RADIUS + 0.18, TABLE_RADIUS + 0.45, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Soft vertical spotlight beam so target reads from anywhere
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.15, 5.2, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 2.9;
  group.add(beam);

  // Silver platter floating slightly above table
  const thali = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.46, 0.08, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
  );
  thali.position.y = 1.56;
  group.add(thali);

  const jamunMat = new THREE.MeshStandardMaterial({ color: 0x6b220d, roughness: 0.22, metalness: 0.15, emissive: 0x3b1003, emissiveIntensity: 0.5 });
  const balls: THREE.Mesh[] = [];
  const offsets: Array<[number, number, number]> = [
    [-0.19, 1.72, 0.12],
    [0.19, 1.72, 0.12],
    [0, 1.72, -0.2],
    [0, 1.92, 0.02],
  ];
  offsets.forEach(([ox, oy, oz]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), jamunMat.clone());
    b.position.set(ox, oy, oz);
    balls.push(b);
    group.add(b);
  });

  return { group, ring, beam, balls, thali };
}

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  aura?: THREE.Mesh;
}

export function buildPlayerRig(): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Shadow blob
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Dash golden aura ring
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 22),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0 }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;
  root.add(aura);

  const kurtaMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99a5b, roughness: 0.65 });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.48, 8);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.15, 0.24, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.15, 0.24, 0);
  body.add(leftLeg, rightLeg);

  // Kurta torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.78, 12), kurtaMat);
  torso.position.y = 0.76;
  torso.castShadow = true;
  body.add(torso);

  // Gold dupatta / Nehru sash
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.64), trimMat);
  sash.position.set(0.08, 0.76, 0);
  sash.rotation.z = 0.16;
  body.add(sash);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.52, 8);
  const leftArm = new THREE.Mesh(armGeo, kurtaMat);
  leftArm.position.set(-0.37, 0.82, 0);
  const rightArm = new THREE.Mesh(armGeo, kurtaMat);
  rightArm.position.set(0.37, 0.82, 0);
  body.add(leftArm, rightArm);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), skinMat);
  head.position.y = 1.38;
  head.castShadow = true;
  body.add(head);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.8 }),
  );
  hair.position.set(0, 1.4, -0.02);
  body.add(hair);

  // Eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeL.position.set(-0.09, 1.4, 0.22);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  body.add(eyeL, eyeR);

  // Red tilak on forehead
  const tilak = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), new THREE.MeshBasicMaterial({ color: 0xe11d48 }));
  tilak.position.set(0, 1.46, 0.245);
  body.add(tilak);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg, aura };
}

export interface UncleRig {
  root: THREE.Group;
  body: THREE.Group;
  cone: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  alertSprite: THREE.Sprite;
  alertMat: THREE.SpriteMaterial;
}

function makeAlertTexture(symbol: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const ALERT_TEX_EXCL = makeAlertTexture('!', '#e11d48');

export function buildUncleRig(theme: ThemePalette, sight: number, halfCone: number): UncleRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Vision cone projected just above floor, pointing along +Z
  const coneGeo = new THREE.CircleGeometry(sight, 24, Math.PI / 2 - halfCone, halfCone * 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.y = 0.05;
  root.add(cone);

  const coatMat = new THREE.MeshStandardMaterial({ color: theme.uncleCoat, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97a45, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });

  // Stout sherwani torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), coatMat);
  torso.scale.set(1, 1.35, 0.92);
  torso.position.y = 0.85;
  torso.castShadow = true;
  body.add(torso);

  // Dhoti / pajama base
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.42, 12), whiteMat);
  legs.position.y = 0.21;
  body.add(legs);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  body.add(head);

  // Royal turban (pagdi)
  const pagdi = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.12, 10, 18),
    new THREE.MeshStandardMaterial({ color: theme.pagdi, roughness: 0.65 }),
  );
  pagdi.rotation.x = Math.PI / 2;
  pagdi.position.y = 1.76;
  body.add(pagdi);
  const pagdiTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 10),
    new THREE.MeshStandardMaterial({ color: theme.pagdi, roughness: 0.65 }),
  );
  pagdiTop.scale.set(1, 0.65, 1);
  pagdiTop.position.y = 1.84;
  body.add(pagdiTop);

  // Classic white mustache facing +Z
  const stache = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.065, 0.08), whiteMat);
  stache.position.set(0, 1.49, 0.25);
  body.add(stache);

  // Glinting spectacles
  const specMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 });
  const specL = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12), specMat);
  specL.position.set(-0.09, 1.58, 0.26);
  const specR = specL.clone();
  specR.position.x = 0.09;
  body.add(specL, specR);

  // Floating alert sprite above head
  const alertMat = new THREE.SpriteMaterial({ map: ALERT_TEX_EXCL, transparent: true, opacity: 0 });
  const alertSprite = new THREE.Sprite(alertMat);
  alertSprite.position.set(0, 2.55, 0);
  alertSprite.scale.set(0.85, 0.85, 1);
  root.add(alertSprite);

  return { root, body, cone, coneMat, alertSprite, alertMat };
}

export interface WaiterRig {
  root: THREE.Group;
  body: THREE.Group;
  tray: THREE.Mesh;
  stars: THREE.Group;
}

export function buildWaiterRig(): WaiterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 });

  // Legs
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.55, 10), blackMat);
  legs.position.y = 0.28;
  legs.castShadow = true;
  body.add(legs);

  // Crisp white coat torso + black vest front
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.72, 12), whiteMat);
  torso.position.y = 0.84;
  torso.castShadow = true;
  body.add(torso);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.08), redMat);
  tie.position.set(0, 1.12, 0.25);
  body.add(tie);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 12), skinMat);
  head.position.y = 1.42;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    blackMat,
  );
  hair.position.set(0, 1.45, -0.02);
  body.add(hair);

  // Raised silver serving tray with glasses
  const tray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.42, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.18 }),
  );
  tray.position.set(0.32, 1.65, 0.22);
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35, metalness: 0.3 });
  [-0.14, 0.14].forEach((ox) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.16, 8), cupMat);
    cup.position.set(ox, 0.11, 0);
    tray.add(cup);
  });
  body.add(tray);

  // Dizzy stars orbiting when knocked down
  const stars = new THREE.Group();
  stars.position.set(0, 1.0, 0);
  stars.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.11, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    const a = (i / 3) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
    stars.add(s);
  }
  root.add(stars);

  return { root, body, tray, stars };
}
