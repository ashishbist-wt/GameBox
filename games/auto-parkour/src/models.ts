import * as THREE from 'three';

export interface AutoRig {
  root: THREE.Group;
  body: THREE.Group; // suspends/squashes relative to wheels
  wheels: THREE.Object3D[];
  scarf: THREE.Mesh[];
  flame: THREE.Mesh;
  flameOuter: THREE.Mesh;
  tailGlow: THREE.Mesh;
  shadow: THREE.Mesh;
  windshieldCloth: THREE.Mesh;
  headlightCone: THREE.Mesh;
}

const BUILDING_PALETTES = [
  { wall: 0xd9966f, trim: 0x8f4931, roof: 0xb8b2a6 }, // terracotta
  { wall: 0xd9b36c, trim: 0x946a29, roof: 0xbdb7a7 }, // sandstone ochre
  { wall: 0x8eb8a8, trim: 0x4b7467, roof: 0xb0b8b5 }, // dusty mint
  { wall: 0xdf988c, trim: 0x8f4641, roof: 0xbcb0ad }, // coral pink
  { wall: 0x8ea7c7, trim: 0x485f7f, roof: 0xb2b8bf }, // powder blue
  { wall: 0xcfb89a, trim: 0x7c6348, roof: 0xbbb4a8 }, // warm limestone
];

const LAUNDRY_COLORS = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0x4ade80, 0xf97316, 0xe879f9, 0xf8fafc];

function makeWindowTexture(warmChance = 0.45): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cols = 4;
  const rows = 4;
  const cellW = 256 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() < warmChance;
      const x = c * cellW + 14;
      const y = r * cellH + 14;
      const w = cellW - 28;
      const h = cellH - 26;
      ctx.fillStyle = lit ? (Math.random() < 0.72 ? '#ffdd8e' : '#a8e6ff') : 'rgba(22, 26, 40, 0.72)';
      ctx.fillRect(x, y, w, h);
      // Simple window grille bar
      ctx.fillStyle = 'rgba(25, 22, 30, 0.45)';
      ctx.fillRect(x, y + h * 0.48, w, 3);
      ctx.fillRect(x + w * 0.48, y, 3, h);
      // Balcony ledge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(x - 4, y + h, w + 8, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SHARED_WINDOW_TEX = makeWindowTexture(0.5);

function makeRampStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#b91c1c';
  for (let x = -64; x < 320; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x - 2, 64);
    ctx.lineTo(x - 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const RAMP_TEX = makeRampStripeTexture();

export function createAutoRig(): AutoRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const greenMat = new THREE.MeshStandardMaterial({ color: 0x0f7a3a, roughness: 0.36, metalness: 0.18 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.14 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.65, metalness: 0.08 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.85, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    roughness: 0.12,
    metalness: 0.4,
    transparent: true,
    opacity: 0.56,
  });

  // Lower yellow chassis floor
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.34, 1.48), yellowMat);
  chassis.position.set(0, 0.48, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  body.add(chassis);

  // Rear passenger tub (classic green)
  const rearTub = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.9, 1.46), greenMat);
  rearTub.position.set(-0.62, 0.98, 0);
  rearTub.castShadow = true;
  body.add(rearTub);

  // Bright yellow racing stripe along rear tub
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.2, 1.5), yellowMat);
  stripe.position.set(-0.62, 0.96, 0);
  body.add(stripe);

  // Back wall full height
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 1.46), greenMat);
  backPanel.position.set(-1.35, 1.38, 0);
  backPanel.castShadow = true;
  body.add(backPanel);

  // Yellow rear panel accent + license plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.62), yellowMat);
  plate.position.set(-1.48, 0.72, 0);
  body.add(plate);

  // Rounded front yellow cowl/nose
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.88, 1.24), yellowMat);
  frontNose.position.set(1.02, 0.84, 0);
  frontNose.rotation.z = -0.18;
  frontNose.castShadow = true;
  body.add(frontNose);

  // Curved green front apron
  const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 1.28), greenMat);
  frontApron.position.set(1.38, 0.74, 0);
  frontApron.rotation.z = -0.22;
  frontApron.castShadow = true;
  body.add(frontApron);

  // Front mudguard over single front wheel
  const mudguard = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.42), yellowMat);
  mudguard.position.set(1.18, 0.54, 0);
  mudguard.rotation.z = -0.15;
  body.add(mudguard);

  // Windshield frame & angled glass
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 1.28), greenMat);
  wsFrame.position.set(0.95, 1.56, 0);
  wsFrame.rotation.z = 0.22;
  body.add(wsFrame);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.74, 1.08), glassMat);
  windshield.position.set(0.97, 1.6, 0);
  windshield.rotation.z = 0.22;
  body.add(windshield);

  // Tiny "OK TATA / HORN PLEASE" roof visor sign
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.18, 1.28),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
  );
  visor.position.set(0.86, 2.08, 0);
  visor.rotation.z = 0.12;
  body.add(visor);

  // Classic arched black canopy roof
  const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.28, 1.48), canopyMat);
  canopyTop.position.set(-0.24, 2.18, 0);
  canopyTop.castShadow = true;
  body.add(canopyTop);

  const canopyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 2.32, 12, 1, false, 0, Math.PI), canopyMat);
  canopyCap.rotation.z = Math.PI / 2;
  canopyCap.rotation.y = Math.PI / 2;
  canopyCap.scale.set(1, 1, 0.24);
  canopyCap.position.set(-0.24, 2.28, 0);
  body.add(canopyCap);

  // Canopy pillars
  const pillarGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.92, 6);
  for (const [px, pz] of [
    [-0.08, 0.66],
    [-0.08, -0.66],
  ]) {
    const p = new THREE.Mesh(pillarGeo, metalMat);
    p.position.set(px, 1.72, pz);
    body.add(p);
  }

  // Cheerful auto driver + flapping saffron gamchha scarf
  const driverShirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.56, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 })
  );
  driverShirt.position.set(0.32, 1.24, 0);
  body.add(driverShirt);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xb97a45, roughness: 0.65 })
  );
  driverHead.position.set(0.36, 1.66, 0);
  body.add(driverHead);

  const driverCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
  );
  driverCap.position.set(0.34, 1.7, 0);
  body.add(driverCap);

  const scarf: THREE.Mesh[] = [];
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.22), scarfMat);
    seg.position.set(0.08 - i * 0.34, 1.48 - i * 0.04, 0.14);
    body.add(seg);
    scarf.push(seg);
  }

  // Front brass headlight + glowing warm lens
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.22, 12), metalMat);
  lampHousing.rotation.z = Math.PI / 2;
  lampHousing.position.set(1.48, 0.9, 0);
  body.add(lampHousing);

  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff5be })
  );
  lampLens.rotation.y = Math.PI / 2;
  lampLens.position.set(1.6, 0.9, 0);
  body.add(lampLens);

  // Subtle volumetric headlight cone
  const headlightCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.45, 5.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  headlightCone.rotation.z = Math.PI / 2;
  headlightCone.position.set(4.1, 0.85, 0);
  body.add(headlightCone);

  // Rear tail lights
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  for (const tz of [-0.5, 0.5]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.24), tailMat);
    tail.position.set(-1.49, 0.92, tz);
    body.add(tail);
  }
  const tailGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a55, transparent: true, opacity: 0.24, depthWrite: false })
  );
  tailGlow.position.set(-1.62, 0.92, 0);
  body.add(tailGlow);

  // Exhaust pipe + CNG nitro flame cones
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.65, 8), metalMat);
  exhaust.rotation.z = Math.PI / 2 + 0.12;
  exhaust.position.set(-1.45, 0.34, 0.35);
  body.add(exhaust);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 1.55, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92, depthWrite: false })
  );
  flame.rotation.z = Math.PI / 2;
  flame.position.set(-2.35, 0.36, 0);
  flame.visible = false;
  body.add(flame);

  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 2.2, 10),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.58, depthWrite: false })
  );
  flameOuter.rotation.z = Math.PI / 2;
  flameOuter.position.set(-2.65, 0.36, 0);
  flameOuter.visible = false;
  body.add(flameOuter);

  // Fluttering cloth caught on windshield after smashing a clothesline
  const windshieldCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.44, 3, 1),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, roughness: 0.8 })
  );
  windshieldCloth.position.set(1.06, 1.98, 0.32);
  windshieldCloth.rotation.y = 0.28;
  windshieldCloth.visible = false;
  body.add(windshieldCloth);

  // 3 spinning wheels (1 front + 2 rear)
  const wheels: THREE.Object3D[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.29, 10);
  const spokeGeo = new THREE.BoxGeometry(0.56, 0.08, 0.31);
  const wheelCoords: Array<[number, number, number]> = [
    [1.14, 0.36, 0], // front single wheel
    [-0.96, 0.36, 0.68], // rear right
    [-0.96, 0.36, -0.68], // rear left
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(tireGeo, darkMat);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, yellowMat);
    hub.rotation.x = Math.PI / 2;
    const spoke = new THREE.Mesh(spokeGeo, metalMat);
    wheelGroup.add(tire, hub, spoke);
    root.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  // Contact shadow disc placed directly on the surface below the auto
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 20),
    new THREE.MeshBasicMaterial({
      color: 0x05060b,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.22, 0.56, 1);

  return {
    root,
    body,
    wheels,
    scarf,
    flame,
    flameOuter,
    tailGlow,
    shadow,
    windshieldCloth,
    headlightCone,
  };
}

export function createBuildingMesh(
  xStart: number,
  xEnd: number,
  roofY: number,
  paletteIdx: number
): THREE.Group {
  const group = new THREE.Group();
  const width = xEnd - xStart;
  const cx = (xStart + xEnd) * 0.5;
  const depth = 6.2;
  const height = 28;
  const pal = BUILDING_PALETTES[paletteIdx % BUILDING_PALETTES.length];

  const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.88, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.92, metalness: 0.02 });

  // Main tower block
  const block = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  block.position.set(cx, roofY - height * 0.5 - 0.16, 0);
  block.receiveShadow = true;
  group.add(block);

  // Rooftop slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, 0.34, depth + 0.36), roofMat);
  slab.position.set(cx, roofY - 0.17, 0);
  slab.receiveShadow = true;
  group.add(slab);

  // Window facade overlay on front face
  const winMat = new THREE.MeshBasicMaterial({
    map: SHARED_WINDOW_TEX,
    transparent: true,
    opacity: 0.9,
  });
  const frontTex = SHARED_WINDOW_TEX.clone();
  frontTex.needsUpdate = true;
  frontTex.repeat.set(Math.max(1, Math.round(width / 5.5)), 4);
  const frontWin = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.8, 22),
    new THREE.MeshBasicMaterial({ map: frontTex, transparent: true, opacity: 0.92 })
  );
  frontWin.position.set(cx, roofY - 12.2, depth * 0.5 + 0.04);
  group.add(frontWin);
  winMat.dispose();

  // Back parapet wall (keeps foreground completely unobstructed for side view!)
  const backParapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.92, 0.34), trimMat);
  backParapet.position.set(cx, roofY + 0.46, -depth * 0.5 + 0.16);
  group.add(backParapet);

  // Low front lip curb so the landing edge pops crisply against the sunset
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, 0.24, 0.26), trimMat);
  frontCurb.position.set(cx, roofY + 0.12, depth * 0.5 + 0.05);
  group.add(frontCurb);

  // Bright yellow/cream safety edge stripe at launch lip
  const lipStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.22, depth + 0.4),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  lipStrip.position.set(xEnd - 0.21, roofY - 0.08, 0);
  group.add(lipStrip);

  // Decorative staircase mumty shack in the rear lane (never blocks player!)
  if (width >= 15 && Math.random() < 0.78) {
    const shackW = 3.2 + Math.random() * 1.6;
    const shackH = 2.6 + Math.random() * 1.2;
    const shackX = xStart + 3.5 + Math.random() * Math.max(1, width - 9);
    const shack = new THREE.Mesh(new THREE.BoxGeometry(shackW, shackH, 2.2), wallMat);
    shack.position.set(shackX, roofY + shackH * 0.5, -2.0);
    shack.castShadow = true;
    group.add(shack);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.7, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.9 })
    );
    door.position.set(shackX, roofY + 0.85, -0.88);
    group.add(door);
  }

  // Dish antenna on rear corner
  if (Math.random() < 0.65) {
    const dishX = xEnd - 2.6 - Math.random() * 3.5;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 })
    );
    pole.position.set(dishX, roofY + 1.1, -2.55);
    group.add(pole);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide, roughness: 0.4 })
    );
    dish.position.set(dishX + 0.1, roofY + 2.15, -2.4);
    dish.rotation.x = Math.PI * 0.35;
    dish.rotation.z = -0.35;
    group.add(dish);
  }

  // Marigold string lights along back parapet
  if (Math.random() < 0.55) {
    const count = Math.min(12, Math.max(4, Math.floor(width / 2.2)));
    const marigoldA = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const marigoldB = new THREE.MeshBasicMaterial({ color: 0xfb8500 });
    const bulbGeo = new THREE.SphereGeometry(0.14, 6, 6);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const gx = xStart + width * t;
      const sag = Math.sin(t * Math.PI) * 0.55;
      const bulb = new THREE.Mesh(bulbGeo, i % 2 === 0 ? marigoldA : marigoldB);
      bulb.position.set(gx, roofY + 1.45 - sag, -2.7);
      group.add(bulb);
    }
  }

  return group;
}

export function createRampMesh(width: number, height: number, boost = false): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(width, 0);
  shape.lineTo(width, height);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: 3.1, bevelEnabled: false });
  extrudeGeo.translate(0, 0, -1.55);
  const sideMat = new THREE.MeshStandardMaterial({ color: boost ? 0x0f766e : 0x92400e, roughness: 0.8 });
  const rampBody = new THREE.Mesh(extrudeGeo, sideMat);
  rampBody.castShadow = true;
  rampBody.receiveShadow = true;
  group.add(rampBody);

  // Bright striped top plank
  const slopeLen = Math.hypot(width, height);
  const angle = Math.atan2(height, width);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(slopeLen, 0.16, 3.22),
    boost
      ? new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      : new THREE.MeshStandardMaterial({ map: RAMP_TEX, roughness: 0.45 })
  );
  deck.position.set(width * 0.5, height * 0.5 + 0.05, 0);
  deck.rotation.z = angle;
  group.add(deck);

  return group;
}

export function createWaterTankMesh(bouncy: boolean): { group: THREE.Group; lid: THREE.Mesh } {
  const group = new THREE.Group();
  const bodyColor = bouncy ? 0x0284c7 : 0x272f3b;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.12 });
  const ringMat = new THREE.MeshStandardMaterial({
    color: bouncy ? 0x38bdf8 : 0x475569,
    roughness: 0.35,
    metalness: 0.2,
  });

  // Elevated concrete stand
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.55, 2.3),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 })
  );
  stand.position.y = 0.275;
  group.add(stand);

  // Ribbed Syntex tank drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.55, 16), bodyMat);
  drum.position.y = 1.32;
  drum.castShadow = true;
  drum.receiveShadow = true;
  group.add(drum);

  for (const ry of [0.85, 1.3, 1.75]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.07, 6, 18), ringMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    group.add(rib);
  }

  // Top lid (glowing bounce ring if bouncy!)
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.22, 0.22, 18),
    new THREE.MeshStandardMaterial({
      color: bouncy ? 0xfbbf24 : 0x64748b,
      emissive: bouncy ? 0xb45309 : 0x000000,
      emissiveIntensity: bouncy ? 0.45 : 0,
      roughness: 0.3,
    })
  );
  lid.position.y = 2.16;
  group.add(lid);

  return { group, lid };
}

export function createClotheslineMesh(): { group: THREE.Group; clothMeshes: THREE.Mesh[]; colors: number[] } {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.5, roughness: 0.6 });

  // Bamboo/steel poles sitting on back & front edges spanning across the roof
  const backPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.4, 6), poleMat);
  backPole.position.set(0, 0.2, -2.5);
  group.add(backPole);

  const frontPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.2, 6), poleMat);
  frontPole.position.set(0, 0.1, 2.5);
  group.add(frontPole);

  // Horizontal wire spanning across the auto lane
  const wire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 5.1, 4),
    new THREE.MeshBasicMaterial({ color: 0x1e293b })
  );
  wire.rotation.x = Math.PI / 2;
  wire.position.set(0, 1.65, 0);
  group.add(wire);

  const clothMeshes: THREE.Mesh[] = [];
  const colors: number[] = [];
  for (let i = 0; i < 4; i++) {
    const col = LAUNDRY_COLORS[Math.floor(Math.random() * LAUNDRY_COLORS.length)];
    colors.push(col);
    const w = 0.62 + Math.random() * 0.28;
    const h = 0.92 + Math.random() * 0.35;
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, h, w),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, side: THREE.DoubleSide })
    );
    cloth.position.set(0, 1.62 - h * 0.5, -1.65 + i * 1.08);
    cloth.castShadow = true;
    group.add(cloth);
    clothMeshes.push(cloth);
  }

  return { group, clothMeshes, colors };
}

export function createCrateStackMesh(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 });

  const positions: Array<[number, number, number]> = [
    [0, 0.45, -0.52],
    [0, 0.45, 0.48],
    [0, 1.28, -0.02],
  ];
  for (const [x, y, z] of positions) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.92), woodMat);
    box.position.set(x, y, z);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.96), rimMat);
    band.position.set(x, y, z);
    group.add(band);
  }
  return group;
}

export function createTokenMesh(kind: 'chai' | 'meter'): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'chai') {
    // Glowing cutting chai glass!
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.23, 0.62, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.9,
      })
    );
    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.21, 0.44, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x92400e, emissiveIntensity: 0.4 })
    );
    tea.position.y = -0.06;
    group.add(glass, tea);
  } else {
    // Spinning golden meter coin
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xca8a04,
        emissiveIntensity: 0.52,
        metalness: 0.65,
        roughness: 0.22,
      })
    );
    coin.rotation.x = Math.PI / 2;
    group.add(coin);
  }
  return group;
}

export function createPigeonFlock(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.7 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });

  for (let i = 0; i < 4; i++) {
    const bird = new THREE.Group();
    bird.position.set((Math.random() - 0.5) * 1.8, 0.18, (Math.random() - 0.5) * 1.6);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), bodyMat);
    body.scale.set(1.2, 0.85, 0.85);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.28), wingMat);
    lw.position.set(0, 0.06, 0.16);
    const rw = lw.clone();
    rw.position.z = -0.16;
    bird.add(body, lw, rw);
    group.add(bird);
  }
  return group;
}

export function createTrafficCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.0, 1.5),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
  );
  body.position.y = 0.5;
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.72, 1.32),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  cab.position.set(-0.2, 1.26, 0);
  const h1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  h1.position.set(1.65, 0.55, 0.48);
  const h2 = h1.clone();
  h2.position.z = -0.48;
  g.add(body, cab, h1, h2);
  return g;
}

export function createSkyDome(): { mesh: THREE.Mesh; uniforms: { top: { value: THREE.Color }; mid: { value: THREE.Color }; bottom: { value: THREE.Color } } } {
  const uniforms = {
    top: { value: new THREE.Color(0x1d3f5e) },
    mid: { value: new THREE.Color(0xc2654e) },
    bottom: { value: new THREE.Color(0xf7b96b) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 bottom;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h > 0.14
          ? mix(mid, top, smoothstep(0.14, 0.72, h))
          : mix(bottom, mid, smoothstep(-0.18, 0.14, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), mat);
  return { mesh, uniforms };
}
