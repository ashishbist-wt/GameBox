import * as THREE from 'three';

function mat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.08, ...params });
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((ch) => {
    if ((ch as THREE.Mesh).isMesh) {
      ch.castShadow = true;
      ch.receiveShadow = true;
    }
  });
}

// Procedural wet monsoon asphalt texture with reflective puddle sheen & painted lane dashes
export function createWetRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b2033';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wet aggregate speckles
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const b = Math.floor(20 + Math.random() * 34);
    ctx.fillStyle = `rgba(${b + 12}, ${b + 18}, ${b + 38}, 0.25)`;
    ctx.fillRect(x, y, 2, 3);
  }

  // Glossy rain puddle patches
  for (let i = 0; i < 12; i++) {
    const px = 40 + Math.random() * 432;
    const py = Math.random() * 512;
    const rx = 26 + Math.random() * 48;
    const ry = 36 + Math.random() * 68;
    const g = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(96, 165, 250, 0.22)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold yellow/black Indian curb stripes along edges
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? '#facc15' : '#0f172a';
    ctx.fillRect(0, y, 16, 64);
    ctx.fillRect(496, y, 16, 64);
  }

  // Dashed lane dividers for 3 lanes
  ctx.fillStyle = 'rgba(248, 250, 252, 0.58)';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(172, y, 8, 66);
    ctx.fillRect(332, y, 8, 66);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface ScooterRig {
  root: THREE.Group;
  leanPivot: THREE.Group;
  frontWheel: THREE.Mesh;
  rearWheel: THREE.Mesh;
  scarf: THREE.Group;
  turboFlame: THREE.Mesh;
  shieldDome: THREE.Mesh;
  headlight: THREE.SpotLight;
  brakeMat: THREE.MeshBasicMaterial;
}

export function createScooterModel(): ScooterRig {
  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const bodyMat = mat({ color: 0xf97316, roughness: 0.28, metalness: 0.32 });
  const creamMat = mat({ color: 0xfef3c7, roughness: 0.35 });
  const chromeMat = mat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
  const tireMat = mat({ color: 0x111827, roughness: 0.9 });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.32, -0.78);
  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(0, 0.32, 0.66);
  leanPivot.add(frontWheel, rearWheel);

  // Classic scooter floorboard + bulbous rear cowl!
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.2), bodyMat);
  floor.position.set(0, 0.42, -0.05);
  const rearCowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), bodyMat);
  rearCowl.scale.set(0.95, 0.78, 1.38);
  rearCowl.position.set(0, 0.66, 0.56);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.82, 0.24), creamMat);
  apron.position.set(0, 0.82, -0.58);
  apron.rotation.x = 0.22;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.72), mat({ color: 0x451a03, roughness: 0.85 }));
  seat.position.set(0, 0.94, 0.44);
  leanPivot.add(floor, rearCowl, apron, seat);

  // Handlebars + glowing headlamp
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.45, 8), chromeMat);
  stem.position.set(0, 1.18, -0.46);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 8), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.32, -0.42);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lamp.position.set(0, 1.24, -0.58);
  leanPivot.add(stem, bar, lamp);

  // Real forward headlamp beam!
  const headlight = new THREE.SpotLight(0xffe69c, 16, 26, 0.55, 0.48, 1.2);
  headlight.position.set(0, 1.24, -0.62);
  headlight.target.position.set(0, 0.1, -12);
  leanPivot.add(headlight, headlight.target);

  // Glowing brake / tail light
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), brakeMat);
  tailLight.position.set(0, 0.74, 1.12);
  leanPivot.add(tailLight);

  // Turbo exhaust flame cone
  const turboFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.95, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 })
  );
  turboFlame.rotation.x = Math.PI / 2;
  turboFlame.position.set(0.26, 0.4, 1.36);
  turboFlame.visible = false;
  leanPivot.add(turboFlame);

  // Cheeky Rider + Raincoat + Fluttering Scarf
  const jacketMat = mat({ color: 0x0ea5e9, roughness: 0.35 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.38, 8, 12), jacketMat);
  torso.position.set(0, 1.28, 0.18);
  torso.rotation.x = -0.32;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), mat({ color: 0xfacc15, roughness: 0.25 }));
  head.position.set(0, 1.72, 0.04);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.16),
    mat({ color: 0x0f172a, roughness: 0.1, metalness: 0.7 })
  );
  visor.position.set(0, 1.72, -0.14);
  leanPivot.add(torso, head, visor);

  const scarf = new THREE.Group();
  scarf.position.set(0, 1.5, 0.28);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.65), mat({ color: 0xe11d48, roughness: 0.6 }));
  s1.position.set(0, 0.04, 0.3);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.48), mat({ color: 0xf43f5e, roughness: 0.6 }));
  s2.position.set(0.08, -0.02, 0.68);
  scarf.add(s1, s2);
  leanPivot.add(scarf);

  // Umbrella shield dome (visible when protected)
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
    })
  );
  shieldDome.position.set(0, 1.0, 0.05);
  shieldDome.visible = false;
  leanPivot.add(shieldDome);

  enableShadows(root);
  return { root, leanPivot, frontWheel, rearWheel, scarf, turboFlame, shieldDome, headlight, brakeMat };
}

export function createHazardMesh(kind: 'pothole' | 'barricade' | 'chai_stall' | 'auto'): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'pothole') {
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.78, 0.08, 18),
      new THREE.MeshBasicMaterial({ color: 0x070a14 })
    );
    hole.position.y = 0.04;
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.98, 20),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.05;
    // Tiny orange cone warning edge
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 8), mat({ color: 0xf97316 }));
    cone.position.set(0.88, 0.24, -0.15);
    g.add(hole, ripple, cone);
  } else if (kind === 'barricade') {
    const yellowMat = mat({ color: 0xfacc15, roughness: 0.45 });
    const darkMat = mat({ color: 0x111827, roughness: 0.65 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.22), yellowMat);
    bar.position.y = 0.88;
    const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), darkMat);
    stripe1.position.set(-0.55, 0.88, 0);
    const stripe2 = stripe1.clone();
    stripe2.position.x = 0.55;
    [-0.85, 0.85].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.65), darkMat);
      leg.position.set(lx, 0.5, 0);
      g.add(leg);
    });
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfb923c })
    );
    beacon.position.set(0, 1.24, 0);
    g.add(bar, stripe1, stripe2, beacon);
  } else if (kind === 'chai_stall') {
    const wood = mat({ color: 0x8d5b34 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.96, 1.4), wood);
    table.position.y = 0.48;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.85), mat({ color: 0x0284c7 }));
    canopy.position.y = 2.25;
    canopy.rotation.x = 0.12;
    [
      [-1.05, -0.6],
      [1.05, -0.6],
      [-1.05, 0.6],
      [1.05, 0.6],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6), wood);
      pole.position.set(px, 1.62, pz);
      g.add(pole);
    });
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    bulb.position.set(0, 1.98, 0.45);
    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.34, 10),
      mat({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 })
    );
    kettle.position.set(-0.35, 1.13, 0);
    g.add(table, canopy, bulb, kettle);
  } else if (kind === 'auto') {
    const green = mat({ color: 0x16a34a, roughness: 0.4 });
    const yellow = mat({ color: 0xfacc15, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.9, 2.55), green);
    base.position.y = 0.72;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.75, 2.35), yellow);
    roof.position.y = 1.54;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.46, 0.12),
      mat({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 })
    );
    glass.position.set(0, 1.5, 1.18);
    [-0.78, 0.78].forEach((wx) => {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.16, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      tl.position.set(wx, 0.78, 1.3);
      g.add(tl);
      const w = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12),
        mat({ color: 0x111827 })
      );
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, 0.78);
      g.add(w);
    });
    g.add(base, roof, glass);
  }

  enableShadows(g);
  return g;
}

// Angry balcony silhouette waving from a bazaar building window when tossing a chappal!
export function createBalconyThrower(side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
  );
  glow.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  g.add(glow);

  // Dark expressive silhouette inside the lit window
  const silMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 6, 10), silMat);
  torso.position.set(side * -0.18, -0.25, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), silMat);
  head.position.set(side * -0.18, 0.42, 0);
  // Raised angry throwing arm!
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 5, 8), silMat);
  arm.position.set(side * -0.36, 0.36, -0.18);
  arm.rotation.z = side * -0.7;
  g.add(torso, head, arm);

  // Bright exclamation beacon right above window so players spot which building immediately
  const alertDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );
  alertDot.position.set(side * -0.3, 1.35, 0);
  g.add(alertDot);
  return g;
}

// Right-foot sole outline, toe toward +Y: broad ball, pinched arch, rounded heel.
function soleShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.78);
  s.bezierCurveTo(0.2, -0.78, 0.3, -0.64, 0.29, -0.46);
  s.bezierCurveTo(0.28, -0.24, 0.24, -0.12, 0.28, 0.08);
  s.bezierCurveTo(0.33, 0.28, 0.39, 0.36, 0.36, 0.52);
  s.bezierCurveTo(0.33, 0.68, 0.14, 0.73, -0.04, 0.78);
  s.bezierCurveTo(-0.24, 0.83, -0.37, 0.7, -0.37, 0.5);
  s.bezierCurveTo(-0.37, 0.3, -0.23, 0.14, -0.22, -0.06);
  s.bezierCurveTo(-0.21, -0.26, -0.3, -0.3, -0.29, -0.48);
  s.bezierCurveTo(-0.28, -0.66, -0.19, -0.78, 0, -0.78);
  return s;
}

// One flat slab of the sole, lying on the XZ plane with the toe toward -Z.
function soleLayer(height: number, y: number): THREE.ExtrudeGeometry {
  const bevel = 0.018;
  const geo = new THREE.ExtrudeGeometry(soleShape(), {
    depth: height - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y + bevel, 0);
  return geo;
}

// White rubber footbed with the stippled grip pattern and a worn-in heel and toe print.
function createFootbedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = 'rgba(100, 116, 139, 0.3)';
  for (let y = 6; y < 512; y += 14) {
    for (let x = (y % 28 === 6 ? 6 : 13); x < 256; x += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const wear = (x: number, y: number, rx: number, ry: number) => {
    ctx.fillStyle = 'rgba(120, 113, 108, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  wear(128, 418, 58, 66); // heel
  wear(122, 164, 78, 52); // ball of the foot
  wear(96, 66, 30, 38); // big toe

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildChappal(): THREE.Group {
  const g = new THREE.Group();
  // A little self-light so the slipper still reads against the night sky.
  const rubber = (color: number) => mat({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.6 });
  const blue = rubber(0x1d4ed8);
  const white = rubber(0xf1f5f9);

  // Blue outsole, white cushion, blue pinstripe, then the footbed on top
  g.add(
    new THREE.Mesh(soleLayer(0.08, -0.1), blue),
    new THREE.Mesh(soleLayer(0.07, -0.02), white),
    new THREE.Mesh(soleLayer(0.04, 0.05), blue),
  );

  const footbedGeo = new THREE.ShapeGeometry(soleShape(), 16);
  const uv = footbedGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) + 0.4) / 0.8, (uv.getY(i) + 0.8) / 1.6);
  }
  footbedGeo.scale(0.91, 0.955, 1);
  footbedGeo.rotateX(-Math.PI / 2);
  const tex = createFootbedTexture();
  const footbed = new THREE.Mesh(
    footbedGeo,
    mat({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18, roughness: 0.75 })
  );
  footbed.position.y = 0.092;
  g.add(footbed);

  // Y-strap: from the toe post, up over the foot, down into both sides of the sole
  const post = new THREE.Vector3(-0.07, 0.17, -0.46);
  const strap = (points: THREE.Vector3[]) => {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.045, 10), blue);
    g.add(tube);
    const plug = points[points.length - 1];
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.035, 14), blue);
    cap.position.set(plug.x, 0.1, plug.z);
    g.add(cap);
  };
  strap([post, new THREE.Vector3(-0.16, 0.29, -0.27), new THREE.Vector3(-0.2, 0.25, -0.05), new THREE.Vector3(-0.17, 0.09, 0.14)]);
  strap([post, new THREE.Vector3(0.09, 0.3, -0.27), new THREE.Vector3(0.22, 0.25, -0.04), new THREE.Vector3(0.22, 0.09, 0.14)]);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 12), blue);
  stem.position.set(post.x, 0.13, post.z);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), blue);
  knob.position.copy(post);
  g.add(stem, knob);

  enableShadows(g);
  return g;
}

// Giant spinning blue Hawai Chappal! Built once; clones share geometry and materials.
let chappalProto: THREE.Group | null = null;

export function createFlyingChappal(): THREE.Group {
  chappalProto ??= buildChappal();
  const chappal = chappalProto.clone();
  chappal.scale.setScalar(1.15);
  return chappal;
}

export function createPickupMesh(kind: 'chai' | 'samosa' | 'umbrella'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'chai') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.16, 0.52, 12),
      mat({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.55, roughness: 0.25 })
    );
    cup.position.y = 0.65;
    const foam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    foam.position.y = 0.92;
    g.add(cup, foam);
  } else if (kind === 'samosa') {
    const samosa = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.58, 3),
      mat({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.38 })
    );
    samosa.position.y = 0.78;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.58, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(samosa, ring);
  } else {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      mat({ color: 0xec4899, emissive: 0x9d174d, emissiveIntensity: 0.5, roughness: 0.35 })
    );
    dome.position.y = 0.85;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6),
      mat({ color: 0xfef08a })
    );
    handle.position.y = 0.62;
    g.add(dome, handle);
  }
  return g;
}

// Flanking neon Indian bazaar shopfront row segment
export function createBazaarBuilding(side: -1 | 1, paletteIdx: number): THREE.Group {
  const g = new THREE.Group();
  const wallColors = [0x3b2c4e, 0x2a3655, 0x4a2f3d, 0x243b4a];
  const awningColors = [0xf97316, 0x10b981, 0xec4899, 0x06b6d4, 0xfacc15];
  const wColor = wallColors[paletteIdx % wallColors.length];
  const aColor = awningColors[paletteIdx % awningColors.length];
  const h = 6.5 + (paletteIdx % 3) * 2.4;

  const block = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 8.6), mat({ color: wColor, roughness: 0.9 }));
  block.position.y = h / 2;
  g.add(block);

  // Shopfront glow window
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.2),
    new THREE.MeshBasicMaterial({ color: aColor, transparent: true, opacity: 0.72 })
  );
  win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  win.position.set(side * -2.78, 1.5, 0);
  g.add(win);

  // Slanted rain awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 7.6), mat({ color: aColor, roughness: 0.6 }));
  awning.position.set(side * -3.55, 3.05, 0);
  awning.rotation.z = side * 0.28;
  g.add(awning);

  // Upper balcony windows
  const litMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (let i = -1; i <= 1; i++) {
    if ((i + paletteIdx) % 2 === 0) continue;
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), litMat);
    bw.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    bw.position.set(side * -2.78, 5.2, i * 2.4);
    g.add(bw);
  }

  // Streetlamp pole facing the road
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), mat({ color: 0x1e293b }));
  pole.position.set(side * -4.2, 2.6, 3.8);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshBasicMaterial({ color: paletteIdx % 2 === 0 ? 0xffd166 : 0x38bdf8 })
  );
  bulb.position.set(side * -3.7, 5.1, 3.8);
  g.add(pole, bulb);

  return g;
}
