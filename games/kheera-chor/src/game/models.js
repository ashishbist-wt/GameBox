import * as THREE from 'three';

function mat(params) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.82,
    metalness: 0.04,
    ...params,
  });
}

function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return obj;
}

// Procedural classic Indian khadi/cotton striped sabji jhola fabric texture
let cachedJholaTex = null;
function getJholaTexture() {
  if (cachedJholaTex) return cachedJholaTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Warm cream cotton/jute base
  ctx.fillStyle = '#efe2c6';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle woven linen cross-hatch
  ctx.fillStyle = 'rgba(139, 108, 66, 0.08)';
  for (let i = 0; i < 128; i += 4) {
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillRect(0, i, 128, 1);
  }

  // Classic thin vertical mandi jhola stripes (red + terracotta + teal)
  const stripes = [
    { x: 14, w: 6, c: '#c1121f' },
    { x: 24, w: 3, c: '#e07a5f' },
    { x: 46, w: 4, c: '#2a9d8f' },
    { x: 78, w: 4, c: '#2a9d8f' },
    { x: 101, w: 3, c: '#e07a5f' },
    { x: 108, w: 6, c: '#c1121f' },
  ];
  stripes.forEach((s) => {
    ctx.fillStyle = s.c;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(s.x, 0, s.w, 128);
  });
  ctx.globalAlpha = 1;

  // Stitched top hem & bottom reinforced fold
  ctx.fillStyle = 'rgba(92, 62, 34, 0.22)';
  ctx.fillRect(0, 0, 128, 10);
  ctx.fillRect(0, 118, 128, 10);
  ctx.strokeStyle = 'rgba(70, 42, 20, 0.45)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.lineTo(128, 13);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedJholaTex = tex;
  return tex;
}

function buildClothJholaGeometry() {
  // Flattened cloth tote bag: narrow along X (side-to-side), wide along Z (front-to-back)
  const geo = new THREE.BoxGeometry(0.18, 0.38, 0.44, 4, 8, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = (y + 0.19) / 0.38; // 0 = bottom, 1 = top mouth
    const nz = z / 0.22; // -1 .. 1 along bag width
    const nx = x / 0.09; // -1 .. 1 across bag thickness

    // Soft puffy belly bulge around lower-mid height, pinched gently at top mouth & bottom seam
    const bellyProfile = Math.sin(ny * Math.PI * 0.92 + 0.08);
    const widthTaper = 0.88 + (1 - ny) * 0.18; // slightly wider trapezoid tote bottom
    const centerBulge = Math.max(0, 1 - nz * nz * 0.85);

    x *= 0.62 + bellyProfile * 0.65 * (0.45 + 0.55 * centerBulge);
    if (ny > 0.78) {
      const topPinch = (ny - 0.78) / 0.22;
      x *= 1 - topPinch * 0.22;
    }
    z *= widthTaper;
    if (ny < 0.28) {
      const lift = (0.28 - ny) * nz * nz * 0.18;
      y += lift;
    }
    if (Math.abs(nx) > 0.5 && ny < 0.85 && ny > 0.1) {
      x += Math.sign(x) * 0.008 * Math.sin(ny * Math.PI * 3);
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- PLAYER: KHEERA CHOR ----------
export function createPlayerModel(textures) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Feet / Legs
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.24, 6, 10);
  const pantsMat = mat({ color: 0x263238 });
  const sandalMat = mat({ color: 0x8d5524 });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.34, 0);
  const lMesh = new THREE.Mesh(legGeo, pantsMat);
  lMesh.position.y = -0.1;
  leftLeg.add(lMesh);
  const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), sandalMat);
  lFoot.position.set(0, -0.28, 0.05);
  leftLeg.add(lFoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.34, 0);
  const rMesh = new THREE.Mesh(legGeo, pantsMat);
  rMesh.position.y = -0.1;
  rightLeg.add(rMesh);
  const rFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), sandalMat);
  rFoot.position.set(0, -0.28, 0.05);
  rightLeg.add(rFoot);

  bodyPivot.add(leftLeg, rightLeg);

  // Torso (sneaky dark teal/indigo kurta vest)
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.36, 8, 14),
    mat({ color: 0x1d3557, roughness: 0.75 })
  );
  torso.position.y = 0.72;
  bodyPivot.add(torso);

  // Saffron waist sash
  const sash = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.055, 8, 18),
    mat({ color: 0xf4a261, roughness: 0.65 })
  );
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.56;
  bodyPivot.add(sash);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.26, 6, 10);
  const skinMat = mat({ color: 0xc68642, roughness: 0.68 });
  const sleeveMat = mat({ color: 0x1d3557 });

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 0.88, 0);
  const laUpper = new THREE.Mesh(armGeo, sleeveMat);
  laUpper.position.y = -0.16;
  const laHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
  laHand.position.y = -0.34;
  leftArm.add(laUpper, laHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 0.88, 0);
  const raUpper = new THREE.Mesh(armGeo, sleeveMat);
  raUpper.position.y = -0.16;
  const raHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
  raHand.position.y = -0.34;
  rightArm.add(raUpper, raHand);

  bodyPivot.add(leftArm, rightArm);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.24, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), skinMat);
  head.add(skull);

  // Expressive mischievous eyes (big whites + tiny dark pupils)
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  [-0.095, 0.095].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), eyeWhiteMat);
    ew.scale.set(1, 1.12, 0.72);
    ew.position.set(ex, 0.02, 0.225);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pupilMat);
    p.position.set(ex, 0.015, 0.265);
    head.add(ew, p);
  });

  // Bandit red bandana cap + tied tails!
  const bandanaMat = mat({ color: 0xe63946, roughness: 0.65 });
  const bandCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bandanaMat
  );
  bandCap.position.y = 0.03;
  bandCap.rotation.x = -0.15;
  head.add(bandCap);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.042, 8, 20), bandanaMat);
  headband.rotation.x = Math.PI / 2 - 0.12;
  headband.position.y = 0.11;
  head.add(headband);

  // Fluttering bandana tails behind head
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.1, -0.26);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.3), bandanaMat);
  tail1.position.set(-0.04, -0.02, -0.12);
  tail1.rotation.set(0.25, 0.28, 0);
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.24), bandanaMat);
  tail2.position.set(0.05, -0.06, -0.1);
  tail2.rotation.set(0.42, -0.25, 0);
  tailGroup.add(tail1, tail2);
  head.add(tailGroup);

  // Sneaky little grin
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.013, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x3b1f14 })
  );
  smile.position.set(0, -0.09, 0.245);
  smile.rotation.z = Math.PI;
  head.add(smile);

  bodyPivot.add(head);

  // Classic Cloth Indian Sabji Jhola (flat striped tote bag!) held in the chor's RIGHT HAND!
  const sackGroup = new THREE.Group();
  sackGroup.position.set(0.03, -0.3, 0.02);

  const handleMat = mat({ color: 0xb91c1c, roughness: 0.78 });
  const jholaMat = mat({
    map: getJholaTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });

  // Two arched cloth strap handles rising from left & right rims cleanly into the chor's hand
  [-0.068, 0.068].forEach((hx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx * 0.9, -0.1, -0.12),
      new THREE.Vector3(hx * 0.72, 0.01, -0.06),
      new THREE.Vector3(hx * 0.35, 0.05, 0),
      new THREE.Vector3(hx * 0.72, 0.01, 0.06),
      new THREE.Vector3(hx * 0.9, -0.1, 0.12),
    ]);
    const handle = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.018, 6, false),
      handleMat
    );
    sackGroup.add(handle);
  });

  // Main hanging flattened cloth tote pouch (clears ground even when crouching!)
  const bagPivot = new THREE.Group();
  bagPivot.position.set(0, -0.27, 0);
  sackGroup.add(bagPivot);

  const sackMesh = new THREE.Mesh(buildClothJholaGeometry(), jholaMat);
  sackMesh.castShadow = true;
  sackMesh.receiveShadow = true;
  bagPivot.add(sackMesh);

  // Dark shadowed open bag interior visible inside the narrow rectangular mouth
  const bagOpening = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.028, 0.36),
    new THREE.MeshBasicMaterial({ color: 0x2c1d13 })
  );
  bagOpening.position.y = 0.185;
  bagPivot.add(bagOpening);

  // Stitched flat red fabric trim along left/right seams of the tote mouth
  const cuffMat = mat({ color: 0x9b2226, roughness: 0.82 });
  [-0.068, 0.068].forEach((cx) => {
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.4), cuffMat);
    cuff.position.set(cx, 0.183, 0);
    bagPivot.add(cuff);
  });

  // Stolen sabji tips tucked right inside the open rectangular mouth of the jhola!
  const sackKheeras = [];
  const kheeraMat = mat({ map: textures.kheera, roughness: 0.42 });
  const goldKheeraMat = mat({
    map: textures.kheeraGold,
    roughness: 0.24,
    metalness: 0.32,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
  });
  const jholaLeafMat = mat({ color: 0x22c55e, roughness: 0.65 });
  for (let i = 0; i < 11; i++) {
    const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 5, 8), kheeraMat);
    const tier = i < 6 ? 0 : 1;
    const idxInTier = tier === 0 ? i : i - 6;
    const countInTier = tier === 0 ? 6 : 5;
    const spreadZ = (idxInTier - (countInTier - 1) / 2) * (tier === 0 ? 0.058 : 0.064);
    k.position.set(
      (i % 2 === 0 ? 1 : -1) * (tier === 0 ? 0.015 : 0.026),
      0.23 + tier * 0.06 + (i % 2) * 0.025,
      spreadZ
    );
    k.rotation.set(spreadZ * 1.45, 0, (i % 2 === 0 ? -0.14 : 0.14));
    k.visible = false;

    // Small leafy top shown only for carrot (gajar) & radish (muli) sticking out of the jhola!
    const topGroup = new THREE.Group();
    topGroup.position.set(0, 0.14, 0);
    for (let li = 0; li < 3; li++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 5), jholaLeafMat);
      const a = (li / 3) * Math.PI * 2;
      frond.position.set(Math.cos(a) * 0.028, 0.05, Math.sin(a) * 0.028);
      frond.rotation.z = -Math.cos(a) * 0.42;
      frond.rotation.x = Math.sin(a) * 0.42;
      topGroup.add(frond);
    }
    topGroup.visible = false;
    k.add(topGroup);
    k.userData.leafTop = topGroup;

    bagPivot.add(k);
    sackKheeras.push(k);
  }
  rightArm.add(sackGroup);

  // Dizzy spinning stars shown above the chor's head when he trips on a stone!
  const dizzyGroup = new THREE.Group();
  dizzyGroup.position.set(0, 1.82, 0);
  dizzyGroup.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.1, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const st = new THREE.Mesh(starGeo, starMat);
    st.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
    dizzyGroup.add(st);
  }
  bodyPivot.add(dizzyGroup);

  enableShadows(root);

  // Ground blob shadow ring for crisp grounding
  const shadowRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.softCircle,
      color: 0x1a0f08,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  shadowRing.rotation.x = -Math.PI / 2;
  shadowRing.position.y = 0.02;
  root.add(shadowRing);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    tailGroup,
    sackGroup,
    bagPivot,
    sackMesh,
    sackKheeras,
    dizzyGroup,
    kheeraMat,
    goldKheeraMat,
    updateBag(count, typeList = []) {
      // Real cloth jhola puffs gently side-to-side (X) and slightly down (Y) as it fills up!
      const fill = Math.min(count, 11);
      const bulgeX = 0.86 + fill * 0.09;
      const sagY = 0.94 + fill * 0.025;
      const stretchZ = 0.96 + fill * 0.022;
      sackMesh.scale.set(bulgeX, sagY, stretchZ);
      bagOpening.scale.set(0.85 + fill * 0.06, 1, stretchZ);
      const colorMap = {
        kheera: 0x4b9e3e,
        tamatar: 0xe63946,
        gajar: 0xf97316,
        muli: 0xf8fafc,
        baingan: 0x6b21a8,
        mirchi: 0xe11d48,
      };
      sackKheeras.forEach((mesh, idx) => {
        mesh.visible = idx < count;
        if (idx >= count) return;
        const kind = typeList[idx] || 'kheera';
        if (mesh.userData.leafTop) {
          mesh.userData.leafTop.visible = kind === 'gajar' || kind === 'muli';
        }
        if (kind === 'golden') {
          mesh.material = goldKheeraMat;
        } else if (kind === 'kheera') {
          mesh.material = kheeraMat;
        } else {
          if (!mesh.userData.customMat) {
            mesh.userData.customMat = mat({ color: 0xffffff, roughness: 0.4 });
          }
          mesh.userData.customMat.color.setHex(colorMap[kind] || 0x4b9e3e);
          mesh.material = mesh.userData.customMat;
        }
      });
    },
    setStealthTint(hidden) {
      root.traverse((ch) => {
        if (ch.isMesh && ch !== shadowRing && ch.material && ch.material.isMeshStandardMaterial) {
          ch.material.transparent = hidden;
          ch.material.depthWrite = !hidden;
          ch.material.opacity = hidden ? 0.56 : 1;
          ch.material.needsUpdate = true;
        }
      });
    },
  };
}

// ---------- GUARD: CHACHA WITH LANTERN & MUSTACHE ----------
export function createGuardModel(textures, variant = 0) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = mat({ color: 0xb97a45, roughness: 0.7 });
  const kurtaColor = variant === 0 ? 0xf8f3e6 : 0xfde2c4;
  const turbanColor = variant === 0 ? 0xf77f00 : 0xc1121f;

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.36, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.36, 0);
  [leftLeg, rightLeg].forEach((leg) => {
    const chappal = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.3),
      mat({ color: 0x5c3419 })
    );
    chappal.position.set(0, -0.3, 0.06);
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.24, 8), skinMat);
    ankle.position.y = -0.14;
    leg.add(chappal, ankle);
  });
  bodyPivot.add(leftLeg, rightLeg);

  // Checked Lungi wrap
  const lungi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.44, 0.52, 16),
    mat({ map: textures.lungi, roughness: 0.88 })
  );
  lungi.position.y = 0.54;
  bodyPivot.add(lungi);

  // Generous kurta belly!
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 14),
    mat({ color: kurtaColor, roughness: 0.78 })
  );
  belly.scale.set(1.04, 1.06, 0.98);
  belly.position.y = 0.94;
  bodyPivot.add(belly);

  // Gamcha scarf over shoulder
  const gamcha = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.62, 0.74),
    mat({ color: turbanColor, roughness: 0.8 })
  );
  gamcha.position.set(-0.26, 1.08, 0.04);
  gamcha.rotation.z = -0.18;
  bodyPivot.add(gamcha);

  // Left arm (swings angrily / raises chappal!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.15, 0);
  const laMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.1, 0.34, 6, 10),
    mat({ color: kurtaColor })
  );
  laMesh.position.y = -0.18;
  const laHand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), skinMat);
  laHand.position.y = -0.38;
  leftArm.add(laMesh, laHand);

  // Iconic raised chappal (visible when chasing!)
  const chappal = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.05, 0.28),
    mat({ color: 0x3b82f6, roughness: 0.6 })
  );
  chappal.position.set(0, -0.44, 0.14);
  chappal.rotation.x = Math.PI / 2;
  chappal.visible = false;
  leftArm.add(chappal);

  // Right arm holding glowing Brass Lantern!
  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.15, 0);
  const raMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.1, 0.34, 6, 10),
    mat({ color: kurtaColor })
  );
  raMesh.position.y = -0.18;
  const raHand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), skinMat);
  raHand.position.y = -0.38;
  rightArm.add(raMesh, raHand);

  // Swinging Brass Lantern
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, -0.42, 0.12);
  const brassMat = mat({ color: 0xd99b26, metalness: 0.68, roughness: 0.32 });
  const lTop = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 8), brassMat);
  lTop.position.y = 0.08;
  const lGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.09, 0.2, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  lGlass.position.y = -0.05;
  const lBot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.07, 8), brassMat);
  lBot.position.y = -0.18;
  lanternGroup.add(lTop, lGlass, lBot);

  const lanternLight = new THREE.PointLight(0xffb74d, 4.2, 12, 1.5);
  lanternLight.position.set(0, -0.05, 0);
  lanternGroup.add(lanternLight);

  rightArm.add(lanternGroup);
  bodyPivot.add(leftArm, rightArm);

  // Head + Glorious Curled Mustache + Turban
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
  head.add(skull);

  // Angry bushy eyebrows
  const browMat = mat({ color: 0xf1f5f9, roughness: 0.9 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  [-0.095, 0.095].forEach((ex, i) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    e.position.set(ex, 0.03, 0.255);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.04), browMat);
    brow.position.set(ex, 0.1, 0.25);
    brow.rotation.z = i === 0 ? -0.22 : 0.22;
    head.add(e, brow);
  });

  // Epic white handlebar mustache!
  [-1, 1].forEach((dir) => {
    const stache = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.038, 0.14, 5, 8),
      browMat
    );
    stache.position.set(dir * 0.11, -0.075, 0.26);
    stache.rotation.z = dir * 1.15;
    head.add(stache);
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), browMat);
    curl.position.set(dir * 0.2, -0.04, 0.24);
    head.add(curl);
  });

  // Classic Pagri / Turban
  const turbanMat = mat({ color: turbanColor, roughness: 0.76 });
  const turbanBase = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.11, 10, 20),
    turbanMat
  );
  turbanBase.rotation.x = Math.PI / 2;
  turbanBase.position.y = 0.15;
  const turbanTop = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), turbanMat);
  turbanTop.scale.set(1, 0.65, 1);
  turbanTop.position.y = 0.24;
  head.add(turbanBase, turbanTop);

  bodyPivot.add(head);
  enableShadows(root);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    lanternGroup,
    lanternLight,
    chappal,
  };
}

// ---------- DOG: SHERU ----------
export function createDogModel() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const furMat = mat({ color: 0xc68b4d, roughness: 0.9 });
  const bellyMat = mat({ color: 0xf2d3a7, roughness: 0.9 });
  const darkMat = mat({ color: 0x3e2723, roughness: 0.65 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.5, 8, 12), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.42;
  bodyPivot.add(torso);

  // Legs
  const legs = [];
  const legPos = [
    [-0.14, 0.34, 0.22],
    [0.14, 0.34, 0.22],
    [-0.14, 0.34, -0.22],
    [0.14, 0.34, -0.22],
  ];
  legPos.forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.34, 8), furMat);
    leg.position.set(lx, ly - 0.14, lz);
    bodyPivot.add(leg);
    legs.push(leg);
  });

  // Head + snout + floppy ears
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.38);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), furMat);
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.22), bellyMat);
  snout.position.set(0, -0.04, 0.18);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), darkMat);
  nose.position.set(0, 0.0, 0.29);
  head.add(snout, nose);

  const ears = [];
  [-0.17, 0.17].forEach((ex, i) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.12), darkMat);
    ear.position.set(ex, 0.08, -0.02);
    ear.rotation.z = i === 0 ? 0.32 : -0.32;
    head.add(ear);
    ears.push(ear);
  });

  [-0.08, 0.08].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    eye.position.set(ex, 0.06, 0.165);
    head.add(eye);
  });

  // Red collar
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.035, 8, 16),
    mat({ color: 0xe63946 })
  );
  collar.position.set(0, -0.08, -0.08);
  collar.rotation.x = Math.PI / 2 - 0.35;
  head.add(collar);

  bodyPivot.add(head);

  // Curled tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.52, -0.38);
  const tailMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.038, 6, 12, Math.PI * 1.25),
    furMat
  );
  tailMesh.rotation.y = Math.PI / 2;
  tailMesh.position.set(0, 0.08, -0.06);
  tail.add(tailMesh);
  bodyPivot.add(tail);

  enableShadows(root);
  return { root, bodyPivot, head, tail, legs, ears };
}

// Procedural organic root textures for realistic gajar (carrot) & muli (radish)
const rootTexCache = {};
function getRootTexture(kind) {
  if (rootTexCache[kind]) return rootTexCache[kind];
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (kind === 'gajar') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#c2410c');
    grad.addColorStop(0.18, '#ea580c');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(1, '#fb923c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    // Horizontal organic carrot rings / lenticel grooves
    for (let y = 10; y < 120; y += 9) {
      ctx.fillStyle = 'rgba(124, 45, 18, 0.34)';
      ctx.fillRect(Math.random() * 24, y, 36 + Math.random() * 64, 2.5);
      ctx.fillStyle = 'rgba(255, 237, 213, 0.16)';
      ctx.fillRect(Math.random() * 18, y + 2, 28 + Math.random() * 52, 1.5);
    }
  } else {
    // Classic desi white muli with subtle creamy sheen & faint lime-green shoulder
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#d9f99d');
    grad.addColorStop(0.14, '#f7fee7');
    grad.addColorStop(0.32, '#ffffff');
    grad.addColorStop(0.85, '#f1f5f9');
    grad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    // Delicate pale ridges & root hairs marks
    for (let y = 18; y < 118; y += 11) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(Math.random() * 30, y, 28 + Math.random() * 56, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  rootTexCache[kind] = tex;
  return tex;
}

function buildOrganicRootGeometry(isRadish) {
  // Smooth lathe profile from narrow tail tip (y = 0) up to rounded fleshy shoulder (y = 1)
  const pts = isRadish
    ? [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.025, 0.06),
        new THREE.Vector2(0.06, 0.18),
        new THREE.Vector2(0.115, 0.38),
        new THREE.Vector2(0.155, 0.58),
        new THREE.Vector2(0.175, 0.78),
        new THREE.Vector2(0.162, 0.9),
        new THREE.Vector2(0.11, 0.97),
        new THREE.Vector2(0.035, 1.0),
        new THREE.Vector2(0.0, 1.0),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.022, 0.05),
        new THREE.Vector2(0.055, 0.16),
        new THREE.Vector2(0.095, 0.34),
        new THREE.Vector2(0.135, 0.54),
        new THREE.Vector2(0.165, 0.74),
        new THREE.Vector2(0.175, 0.88),
        new THREE.Vector2(0.135, 0.96),
        new THREE.Vector2(0.05, 1.0),
        new THREE.Vector2(0.0, 1.0),
      ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.center();
  return geo;
}

// ---------- SABJI PICKUP (KHEERA, GAJAR, MULI, TAMATAR, BAINGAN, MIRCHI, SHAHI KHEERA) ----------
export function createSabjiPickup(textures, type = 'kheera', elevated = 0) {
  const root = new THREE.Group();
  const isGolden = type === 'golden';

  // Vine leaves bed underneath if on ground
  if (elevated <= 0.1) {
    const leafMat = mat({ color: 0x3b8c3e, roughness: 0.78 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), leafMat);
      leaf.scale.set(1.1, 0.25, 0.85);
      leaf.position.set(Math.cos(a) * 0.28, 0.07, Math.sin(a) * 0.28);
      leaf.rotation.y = a;
      leaf.receiveShadow = true;
      root.add(leaf);
    }
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      mat({
        color: type === 'mirchi' ? 0xfb7185 : type === 'baingan' ? 0xc084fc : 0xffd166,
        emissive: 0x78350f,
        emissiveIntensity: 0.2,
      })
    );
    flower.scale.set(1, 0.45, 1);
    flower.position.set(0.32, 0.14, 0.12);
    root.add(flower);
  }

  // Hovering stylized 3D veggie!
  const itemGroup = new THREE.Group();
  itemGroup.position.y = elevated + 0.52;

  let haloColor = 0xa7f3d0;
  const stemMat = mat({ color: 0x2d6a4f, roughness: 0.7 });

  if (type === 'kheera' || isGolden) {
    haloColor = isGolden ? 0xffd166 : 0xa7f3d0;
    const kMat = isGolden
      ? mat({
          map: textures.kheeraGold,
          roughness: 0.2,
          metalness: 0.45,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.45,
        })
      : mat({
          map: textures.kheera,
          roughness: 0.34,
          metalness: 0.06,
          emissive: 0x1b5e20,
          emissiveIntensity: 0.18,
        });
    const cuke = new THREE.Mesh(
      new THREE.CapsuleGeometry(isGolden ? 0.16 : 0.14, isGolden ? 0.56 : 0.44, 8, 14),
      kMat
    );
    cuke.rotation.z = Math.PI * 0.36;
    cuke.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.12, 6), stemMat);
    stem.position.set(-0.32, 0.14, 0);
    stem.rotation.z = 1.1;
    itemGroup.add(cuke, stem);
  } else if (type === 'gajar') {
    haloColor = 0xfdba74;
    const carrotGroup = new THREE.Group();
    carrotGroup.rotation.z = -Math.PI * 0.24;

    const rootGeo = buildOrganicRootGeometry(false);
    rootGeo.scale(1.06, 0.84, 1.06);
    const carrot = new THREE.Mesh(
      rootGeo,
      mat({
        map: getRootTexture('gajar'),
        roughness: 0.44,
        metalness: 0.04,
        emissive: 0x9a3412,
        emissiveIntensity: 0.12,
      })
    );
    carrot.castShadow = true;
    carrotGroup.add(carrot);

    // Subtle tiny dark crown ring where stems emerge
    const crownCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.095, 0.06, 10),
      mat({ color: 0x3f6212, roughness: 0.8 })
    );
    crownCollar.position.y = 0.41;
    carrotGroup.add(crownCollar);

    // Lush feathery multi-stalk carrot greens fanning cleanly out of the shoulder
    const stemGreen = mat({ color: 0x16a34a, roughness: 0.68 });
    const leafGreen = mat({ color: 0x22c55e, roughness: 0.64 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stalk = new THREE.Group();
      stalk.position.set(Math.cos(a) * 0.032, 0.42, Math.sin(a) * 0.032);
      stalk.rotation.z = -Math.cos(a) * (0.34 + (i % 2) * 0.16);
      stalk.rotation.x = Math.sin(a) * (0.34 + (i % 2) * 0.16);

      const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.24, 5), stemGreen);
      petiole.position.y = 0.11;
      stalk.add(petiole);

      // Feathery leaflets along upper half of each stalk
      for (let j = 0; j < 3; j++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.045 - j * 0.008, 0.14, 5), leafGreen);
        frond.scale.set(1.2, 1, 0.45);
        frond.position.set((j % 2 === 0 ? 1 : -1) * 0.028, 0.16 + j * 0.075, 0);
        frond.rotation.z = (j % 2 === 0 ? -0.45 : 0.45);
        stalk.add(frond);
      }
      carrotGroup.add(stalk);
    }

    // Center upright shoot
    const centerShoot = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), leafGreen);
    centerShoot.position.y = 0.56;
    carrotGroup.add(centerShoot);

    itemGroup.add(carrotGroup);
  } else if (type === 'muli') {
    haloColor = 0xe2e8f0;
    const radishGroup = new THREE.Group();
    radishGroup.rotation.z = -Math.PI * 0.22;

    const rootGeo = buildOrganicRootGeometry(true);
    rootGeo.scale(1.08, 0.9, 1.08);
    const radish = new THREE.Mesh(
      rootGeo,
      mat({
        map: getRootTexture('muli'),
        roughness: 0.36,
        metalness: 0.04,
        emissive: 0x334155,
        emissiveIntensity: 0.08,
      })
    );
    radish.castShadow = true;
    radishGroup.add(radish);

    // Delicate tapering root-tail whisker at bottom tip
    const rootTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.005, 0.16, 6),
      mat({ color: 0xe2e8f0, roughness: 0.7 })
    );
    rootTip.position.set(0.01, -0.49, 0);
    rootTip.rotation.z = 0.16;
    radishGroup.add(rootTip);

    // Pale lime-green neck collar uniting root & leaves
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.11, 0.07, 12),
      mat({ color: 0x84cc16, roughness: 0.68 })
    );
    neck.position.y = 0.44;
    radishGroup.add(neck);

    // Tall curved broadleaf muli rosette (iconic long spoon-shaped leaves with pale midribs!)
    const stemLight = mat({ color: 0x65a30d, roughness: 0.7 });
    const leafDark = mat({ color: 0x15803d, roughness: 0.68 });
    const leafMid = mat({ color: 0x16a34a, roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.15;
      const leafWrap = new THREE.Group();
      leafWrap.position.set(Math.cos(a) * 0.036, 0.45, Math.sin(a) * 0.036);
      leafWrap.rotation.y = -a;
      leafWrap.rotation.z = -(0.32 + (i % 2) * 0.18);

      // Curved pale-green petiole stalk
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.28, 6), stemLight);
      stalk.position.y = 0.12;
      leafWrap.add(stalk);

      // Broad flat rounded blade (authentic desi muli patta!)
      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.115, 9, 7), i % 2 === 0 ? leafDark : leafMid);
      blade.scale.set(0.32, 1.85, 0.92);
      blade.position.set(0.03, 0.31, 0);
      blade.rotation.z = -0.2;
      leafWrap.add(blade);

      // Tiny pale midrib stripe down center of leaf
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.28, 0.018), stemLight);
      rib.position.set(0.035, 0.28, 0);
      rib.rotation.z = -0.18;
      leafWrap.add(rib);

      radishGroup.add(leafWrap);
    }

    itemGroup.add(radishGroup);
  } else if (type === 'tamatar') {
    haloColor = 0xfca5a5;
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 14),
      mat({ color: 0xe63946, roughness: 0.26, metalness: 0.06, emissive: 0x7f1d1d, emissiveIntensity: 0.18 })
    );
    body.scale.set(1.06, 0.86, 1.06);
    body.castShadow = true;
    itemGroup.add(body);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.16, 6), stemMat);
    stem.position.y = 0.27;
    itemGroup.add(stem);
    for (let i = 0; i < 5; i++) {
      const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), stemMat);
      const a = (i / 5) * Math.PI * 2;
      sepal.position.set(Math.cos(a) * 0.1, 0.23, Math.sin(a) * 0.1);
      sepal.rotation.z = -Math.cos(a) * 1.1;
      sepal.rotation.x = Math.sin(a) * 1.1;
      itemGroup.add(sepal);
    }
  } else if (type === 'baingan') {
    haloColor = 0xd8b4fe;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 14),
      mat({ color: 0x581c87, roughness: 0.22, metalness: 0.12, emissive: 0x3b0764, emissiveIntensity: 0.28 })
    );
    bulb.scale.set(0.95, 1.32, 0.95);
    bulb.position.y = -0.04;
    bulb.rotation.z = 0.24;
    bulb.castShadow = true;
    itemGroup.add(bulb);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.18, 7), stemMat);
    cap.position.set(-0.08, 0.27, 0);
    cap.rotation.z = 0.24;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 6), stemMat);
    stalk.position.set(-0.12, 0.38, 0);
    stalk.rotation.z = 0.35;
    itemGroup.add(cap, stalk);
  } else if (type === 'mirchi') {
    haloColor = 0xfb7185;
    const mirchiGroup = new THREE.Group();
    mirchiGroup.rotation.z = -0.32;

    // Authentic curved, glossy, sharply-tapering red chilli pod (Guntur / Kashmiri mirchi!)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.34, 0),
      new THREE.Vector3(0.05, 0.16, 0.015),
      new THREE.Vector3(0.06, -0.06, -0.01),
      new THREE.Vector3(-0.02, -0.26, 0.01),
      new THREE.Vector3(-0.12, -0.4, 0.02),
    ]);
    const segs = 20;
    const radialSegs = 12;
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 = calyx shoulder, 1 = sharp pointed tip
      const p = curve.getPointAt(t);
      // Plump rounded shoulder near t=0.14 tapering smoothly to a crisp point at t=1
      let r;
      if (t < 0.12) {
        r = 0.085 + Math.sin((t / 0.12) * Math.PI * 0.5) * 0.048;
      } else {
        const u = (t - 0.12) / 0.88;
        r = 0.133 * Math.pow(1 - u, 1.08);
      }
      // Subtle organic crease indentation along body
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const lobe = 1 + Math.sin(theta * 3) * 0.055 * (1 - t);
        const rad = r * lobe;
        const sin = Math.sin(theta);
        const cos = -Math.cos(theta);
        positions.push(
          p.x + rad * (cos * N.x + sin * B.x),
          p.y + rad * (cos * N.y + sin * B.y),
          p.z + rad * (cos * N.z + sin * B.z)
        );
      }
    }

    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j;
        const b = (i + 1) * (radialSegs + 1) + j;
        const c = (i + 1) * (radialSegs + 1) + (j + 1);
        const d = i * (radialSegs + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const podGeo = new THREE.BufferGeometry();
    podGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    podGeo.setIndex(indices);
    podGeo.computeVertexNormals();

    const chili = new THREE.Mesh(
      podGeo,
      mat({
        color: 0xdc2626,
        roughness: 0.16,
        metalness: 0.08,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.28,
      })
    );
    chili.castShadow = true;
    mirchiGroup.add(chili);

    // Cupped green calyx cap hugging the top shoulder of the chilli
    const calyxCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.115, 0.085, 7),
      mat({ color: 0x15803d, roughness: 0.65 })
    );
    calyxCap.position.set(-0.01, 0.36, 0);
    calyxCap.rotation.z = -0.22;
    mirchiGroup.add(calyxCap);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 5), stemMat);
      sepal.position.set(-0.01 + Math.cos(a) * 0.08, 0.32, Math.sin(a) * 0.08);
      sepal.rotation.z = -Math.cos(a) * 0.95;
      sepal.rotation.x = Math.sin(a) * 0.95;
      mirchiGroup.add(sepal);
    }

    // Slender gracefully curved green stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 0.39, 0),
      new THREE.Vector3(-0.04, 0.5, 0.01),
      new THREE.Vector3(-0.1, 0.58, 0.02),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 8, 0.018, 6, false),
      mat({ color: 0x166534, roughness: 0.72 })
    );
    mirchiGroup.add(stem);

    itemGroup.add(mirchiGroup);
    const glow = new THREE.PointLight(0xf43f5e, 1.5, 4.5);
    glow.position.y = 0.18;
    itemGroup.add(glow);
  }

  // Glowing halo ring on ground (helps instant visual clarity)
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(isGolden ? 0.5 : 0.4, isGolden ? 0.68 : 0.54, 24),
    new THREE.MeshBasicMaterial({
      color: haloColor,
      transparent: true,
      opacity: isGolden ? 0.85 : 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = elevated > 0.1 ? elevated + 0.05 : 0.04;
  root.add(halo);

  // Extra sparkle beacon for golden Shahi Kheera
  let beacon = null;
  if (isGolden) {
    beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    beacon.position.y = 0.62;
    itemGroup.add(beacon);
    const glight = new THREE.PointLight(0xffd166, 2.2, 6);
    glight.position.y = 0.4;
    itemGroup.add(glight);
  }

  root.add(itemGroup);
  return { root, itemGroup, halo, beacon, baseY: elevated + 0.52 };
}

// ---------- VISION CONE ON GROUND ----------
export function createVisionCone(radius, halfAngle, color = 0xffca63) {
  const geo = new THREE.CircleGeometry(radius, 28, -halfAngle, halfAngle * 2);
  // Rotate so forward is +Z (CircleGeometry starts at +X)
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  mesh.position.y = 0.05;
  return mesh;
}

// ---------- HIDING BUSH (SARSON / LEAFY MUSTARD PATCH) ----------
export function createBushMesh(radius, theme = 'dusk') {
  const group = new THREE.Group();
  const baseColor = theme === 'moon' ? 0x265947 : 0x3b7a35;
  const topColor = theme === 'moon' ? 0x3e825f : 0x56a33e;
  const flowerColor = theme === 'moon' ? 0xe9c46a : 0xffd60a;

  const baseMat = mat({ color: baseColor, roughness: 0.92 });
  const topMat = mat({ color: topColor, roughness: 0.85 });
  const flowerMat = mat({ color: flowerColor, roughness: 0.6 });

  const clumps = 7;
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2;
    const dist = i === 0 ? 0 : radius * (0.38 + (i % 2) * 0.14);
    const h = i === 0 ? 1.55 : 1.05 + (i % 3) * 0.22;
    const clump = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius * (i === 0 ? 0.56 : 0.44), 1),
      i % 2 === 0 ? baseMat : topMat
    );
    clump.scale.set(1, h / (radius * 0.85), 1);
    clump.position.set(Math.cos(a) * dist, h * 0.42, Math.sin(a) * dist);
    group.add(clump);

    // Mustard yellow blooms on top!
    if (i % 2 === 0) {
      for (let f = 0; f < 3; f++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), flowerMat);
        fl.position.set(
          clump.position.x + (f - 1) * 0.26,
          h * 0.78 + (f % 2) * 0.14,
          clump.position.z + (f === 1 ? 0.2 : -0.15)
        );
        group.add(fl);
      }
    }
  }
  enableShadows(group);
  return group;
}

// ---------- PROPS ----------
export function createObstacleMesh(obs, textures) {
  const group = new THREE.Group();
  const { w, d, type } = obs;

  if (type === 'charpai') {
    const legMat = mat({ color: 0x6f3e17 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), legMat);
    frame.position.y = 0.52;
    const weave = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.18, 0.08, d - 0.18),
      mat({ map: textures.charpai })
    );
    weave.position.y = 0.58;
    group.add(frame, weave);
    [
      [-w / 2 + 0.14, -d / 2 + 0.14],
      [w / 2 - 0.14, -d / 2 + 0.14],
      [-w / 2 + 0.14, d / 2 - 0.14],
      [w / 2 - 0.14, d / 2 - 0.14],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.56, 8), legMat);
      leg.position.set(lx, 0.28, lz);
      group.add(leg);
    });
    // Rolled blanket pillow
    const pillow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, d * 0.68, 10),
      mat({ color: 0xe76f51 })
    );
    pillow.rotation.x = Math.PI / 2;
    pillow.position.set(-w * 0.32, 0.74, 0);
    group.add(pillow);
  } else if (type === 'haystack') {
    const hayMat = mat({ map: textures.hay, roughness: 0.96 });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.48, Math.min(w, d) * 0.56, 1.5, 12),
      hayMat
    );
    base.position.y = 0.75;
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(w, d) * 0.52, 1.35, 12),
      hayMat
    );
    top.position.y = 2.15;
    group.add(base, top);
  } else if (type === 'mud_divider') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(w, 1.9, d),
      mat({ map: textures.mudWall, roughness: 0.92 })
    );
    wall.position.y = 0.95;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.18, 0.18, d + 0.18),
      mat({ color: 0x9c4221, roughness: 0.85 })
    );
    cap.position.y = 1.96;
    group.add(wall, cap);
  } else if (type === 'drum_cluster') {
    const blueDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 1.45, 16),
      mat({ color: 0x1d70b8, roughness: 0.45, metalness: 0.18 })
    );
    blueDrum.position.set(-0.4, 0.725, -0.2);
    const clayMatka = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 12),
      mat({ color: 0xb4532a, roughness: 0.88 })
    );
    clayMatka.scale.set(1, 0.92, 1);
    clayMatka.position.set(0.56, 0.48, 0.45);
    const matkaNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.28, 12),
      mat({ color: 0xb4532a })
    );
    matkaNeck.position.set(0.56, 0.96, 0.45);
    group.add(blueDrum, clayMatka, matkaNeck);
  } else if (type === 'crates') {
    const wMat = mat({ map: textures.wood, roughness: 0.84 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 1.15, d * 0.56), wMat);
    c1.position.set(-w * 0.18, 0.575, -d * 0.16);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.95, d * 0.5), wMat);
    c2.position.set(w * 0.24, 0.475, d * 0.2);
    c2.rotation.y = 0.2;
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 10, 10),
      mat({ map: textures.burlap })
    );
    sack.scale.set(1.05, 0.88, 0.95);
    sack.position.set(-w * 0.18, 1.48, -d * 0.16);
    group.add(c1, c2, sack);
  } else if (type === 'well') {
    const stoneMat = mat({ color: 0x8f8a82, roughness: 0.94 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.75, 1.15, 20), stoneMat);
    rim.position.y = 0.575;
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 20),
      new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.18, metalness: 0.4 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.02;
    const woodMat = mat({ map: textures.wood });
    [-1.4, 1.4].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 0.22), woodMat);
      post.position.set(px, 1.9, 0);
      group.add(post);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.22, 0.22), woodMat);
    beam.position.set(0, 3.25, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 0.9, 4), mat({ color: 0xa44a3f }));
    roof.position.y = 3.72;
    roof.rotation.y = Math.PI / 4;
    group.add(rim, water, beam, roof);
  } else if (type === 'thela') {
    // Classic wooden Indian vegetable handcart!
    const wMat = mat({ map: textures.wood });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), wMat);
    bed.position.y = 1.05;
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.12), wMat);
    rimF.position.set(0, 1.24, d / 2 - 0.06);
    const rimB = rimF.clone();
    rimB.position.z = -d / 2 + 0.06;
    const wheelMat = mat({ color: 0x3e2723, roughness: 0.85 });
    [-w * 0.34, w * 0.34].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.55, d * 0.52);
      const wheel2 = wheel.clone();
      wheel2.position.z = -d * 0.52;
      group.add(wheel, wheel2);
    });
    // Colorful cloth canopy
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.08, d + 0.4),
      mat({ color: 0xd94848, roughness: 0.8 })
    );
    canopy.position.y = 2.65;
    canopy.rotation.z = 0.06;
    [
      [-w / 2 + 0.12, -d / 2 + 0.12],
      [w / 2 - 0.12, -d / 2 + 0.12],
      [-w / 2 + 0.12, d / 2 - 0.12],
      [w / 2 - 0.12, d / 2 - 0.12],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 6), wMat);
      pole.position.set(px, 1.88, pz);
      group.add(pole);
    });
    // Piles of tomatoes/brinjal/carrots for market charm
    const tomatoMat = mat({ color: 0xd62828 });
    const eggplantMat = mat({ color: 0x5a189a });
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), tomatoMat);
      t.position.set(-w * 0.32 + (i % 3) * 0.24, 1.32, (i < 3 ? -0.35 : -0.1));
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 5, 8), eggplantMat);
      b.position.set(w * 0.22 + (i % 3) * 0.22, 1.32, (i < 3 ? 0.28 : 0.0));
      b.rotation.z = 1.1;
      group.add(t, b);
    }
    group.add(bed, rimF, rimB, canopy);
  }

  enableShadows(group);
  return group;
}

// ---------- MARIGOLD TORAN EXIT GATE ----------
export function createExitGate(textures) {
  const group = new THREE.Group();
  const woodMat = mat({ map: textures.wood });

  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), woodMat);
  leftPost.position.set(-2.1, 1.6, 0);
  const rightPost = leftPost.clone();
  rightPost.position.x = 2.1;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.42, 0.55), woodMat);
  lintel.position.set(0, 3.25, 0);
  group.add(leftPost, rightPost, lintel);

  // Festive marigold garland!
  const marigoldA = mat({ color: 0xff9f1c, roughness: 0.7 });
  const marigoldB = mat({ color: 0xffbf00, roughness: 0.7 });
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = -1.9 + t * 3.8;
    const sag = Math.sin(t * Math.PI) * 0.42;
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      i % 2 === 0 ? marigoldA : marigoldB
    );
    flower.position.set(x, 2.95 - sag, 0.26);
    group.add(flower);
  }

  // Gate double doors (swing open when unlocked!)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-1.85, 0, 0);
  const lDoor = new THREE.Mesh(new THREE.BoxGeometry(1.82, 2.5, 0.16), woodMat);
  lDoor.position.set(0.91, 1.25, 0);
  leftDoorPivot.add(lDoor);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(1.85, 0, 0);
  const rDoor = new THREE.Mesh(new THREE.BoxGeometry(1.82, 2.5, 0.16), woodMat);
  rDoor.position.set(-0.91, 1.25, 0);
  rightDoorPivot.add(rDoor);

  group.add(leftDoorPivot, rightDoorPivot);

  // Glowing exit pad (green/gold once unlocked)
  const padMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.04, -1.1);
  group.add(pad);

  const gateLight = new THREE.PointLight(0xef4444, 1.2, 9);
  gateLight.position.set(0, 2.6, -1.0);
  group.add(gateLight);

  enableShadows(group);
  return {
    root: group,
    leftDoorPivot,
    rightDoorPivot,
    padMat,
    gateLight,
  };
}

// ---------- FESTIVE STRING LIGHTS ----------
export function createStringLightLine(a, b, count = 9) {
  const group = new THREE.Group();
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const pts = [];
  const colors = [0xffd166, 0xff9f1c, 0xffe5b4];

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * 0.9;
    pts.push(p);
    if (i > 0 && i < count) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
      );
      bulb.position.copy(p);
      group.add(bulb);
    }
  }
  const wireGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const wire = new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: 0x2b201a }));
  group.add(wire);
  return group;
}

// ---------- EXTERIOR SCENERY TREES ----------
export function createTree(theme = 'dusk') {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8),
    mat({ color: 0x5c3a21 })
  );
  trunk.position.y = 1.6;
  const foliageColor = theme === 'moon' ? 0x1e4d3b : theme === 'mandi' ? 0x2d5a34 : 0x3f7d32;
  const f1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), mat({ color: foliageColor }));
  f1.position.y = 3.8;
  const f2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.45, 1),
    mat({ color: theme === 'moon' ? 0x28644c : 0x529b3b })
  );
  f2.position.set(1.0, 4.4, 0.5);
  g.add(trunk, f1, f2);
  enableShadows(g, true, false);
  return g;
}

// ---------- HAZARD: TRIP STONES (PATH COBBLES) ----------
export function createTripStoneMesh(radius = 0.78, seed = 0) {
  const g = new THREE.Group();

  // Dusty gravel base disc so players spot trip hazards clearly from the camera
  const baseDisc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 18),
    new THREE.MeshStandardMaterial({
      color: 0x6b5d52,
      roughness: 0.96,
      transparent: true,
      opacity: 0.65,
    })
  );
  baseDisc.rotation.x = -Math.PI / 2;
  baseDisc.position.y = 0.025;
  baseDisc.receiveShadow = true;
  g.add(baseDisc);

  // Subtle amber-grey hazard outline ring
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.07, radius + 0.04, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.032;
  g.add(rim);

  const rockMatA = mat({ color: 0x7b7d82, roughness: 0.88, metalness: 0.06 });
  const rockMatB = mat({ color: 0x5c5e63, roughness: 0.92, metalness: 0.05 });

  // Chunky jagged central trip stone
  const mainStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), rockMatA);
  mainStone.scale.set(1.18, 0.72, 0.94);
  mainStone.position.set(0, 0.14, 0);
  mainStone.rotation.set(0.3 + seed * 0.4, seed * 1.1, 0.15);
  mainStone.castShadow = true;
  mainStone.receiveShadow = true;
  g.add(mainStone);

  // Surrounding smaller tripping cobbles
  const subOffsets = [
    [0.34, 0.18, 0.18],
    [-0.3, -0.22, 0.15],
    [0.14, -0.34, 0.13],
    [-0.26, 0.28, 0.12],
  ];
  subOffsets.forEach(([ox, oz, sz], idx) => {
    const s = new THREE.Mesh(
      new THREE.DodecahedronGeometry(sz, 0),
      idx % 2 === 0 ? rockMatB : rockMatA
    );
    s.scale.set(1.1, 0.68, 0.9);
    s.position.set(ox, sz * 0.5, oz);
    s.rotation.set(idx * 0.7, seed + idx * 1.3, 0.2);
    s.castShadow = true;
    s.receiveShadow = true;
    g.add(s);
  });

  return g;
}

// ---------- KHET: RAISED PLOWED INDIAN FARMSTEAD SOIL BED ----------
export function createKhetBed(bed, textures) {
  const g = new THREE.Group();
  const w = bed.w;
  const d = bed.d;

  // Damp recessed irrigation trough base
  const baseMat = mat({
    map: textures.soil,
    color: 0x4f3520,
    roughness: 0.78,
    metalness: 0.05,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), baseMat);
  base.position.y = 0.05;
  base.receiveShadow = true;
  g.add(base);

  // Raised mud-bund (medh) walls wrapping all 4 sides cleanly
  const bundMat = mat({ color: 0x7c5333, roughness: 0.94 });
  const bundH = 0.24;
  const bundThick = 0.28;
  const north = new THREE.Mesh(new THREE.BoxGeometry(w + bundThick, bundH, bundThick), bundMat);
  north.position.set(0, bundH * 0.5, -d / 2);
  north.castShadow = true;
  north.receiveShadow = true;
  const south = north.clone();
  south.position.z = d / 2;
  const west = new THREE.Mesh(new THREE.BoxGeometry(bundThick, bundH, d - bundThick * 0.2), bundMat);
  west.position.set(-w / 2, bundH * 0.5, 0);
  west.castShadow = true;
  west.receiveShadow = true;
  const east = west.clone();
  east.position.x = w / 2;
  g.add(north, south, west, east);

  // Rounded plowed soil furrow ridges running lengthwise down the khet
  const ridgeCount = Math.max(3, Math.round(d / 0.85));
  const usableD = d - 0.52;
  const ridgeMat = mat({
    map: textures.soil,
    color: 0x8a5a36,
    roughness: 0.96,
  });
  const ridgeSpacing = usableD / ridgeCount;
  const ridgeGeo = new THREE.CylinderGeometry(ridgeSpacing * 0.34, ridgeSpacing * 0.44, w - 0.36, 8);
  ridgeGeo.rotateZ(Math.PI / 2);
  ridgeGeo.scale(1, 0.46, 1);

  for (let i = 0; i < ridgeCount; i++) {
    const rz = -usableD / 2 + ridgeSpacing * (i + 0.5);
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.set(0, 0.14, rz);
    ridge.castShadow = true;
    ridge.receiveShadow = true;
    g.add(ridge);
  }

  // Bamboo border rails & corner stakes holding the khet together
  const bambooMat = mat({ color: 0xb08952, roughness: 0.82 });
  const ropeMat = mat({ color: 0x5c3d22, roughness: 0.9 });
  [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ].forEach(([cx, cz]) => {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.52, 7), bambooMat);
    stake.position.set(cx, 0.26, cz);
    stake.castShadow = true;
    g.add(stake);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 5, 10), ropeMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(cx, 0.34, cz);
    g.add(tie);
  });

  // Low horizontal bamboo rail along front & back edges (kept low so vision stays super clear)
  const railGeo = new THREE.CylinderGeometry(0.032, 0.032, w + 0.1, 6);
  railGeo.rotateZ(Math.PI / 2);
  [-d / 2, d / 2].forEach((rz) => {
    const rail = new THREE.Mesh(railGeo, bambooMat);
    rail.position.set(0, 0.34, rz);
    g.add(rail);
  });

  // Cute leafy crop sprouts along the ridges (tiny & low so sabjis pop on top!)
  const sproutMatA = mat({ color: 0x3b8c3e, roughness: 0.78 });
  const sproutMatB = mat({ color: 0x52a341, roughness: 0.75 });
  const cols = Math.max(4, Math.floor(w / 1.05));
  for (let i = 0; i < ridgeCount; i++) {
    const rz = -usableD / 2 + ridgeSpacing * (i + 0.5);
    for (let c = 0; c < cols; c++) {
      if ((i + c) % 3 === 0) continue; // organic sparse spacing
      const sx = -w * 0.42 + (w * 0.84 * c) / Math.max(1, cols - 1) + ((i % 2) - 0.5) * 0.12;
      const tuft = new THREE.Group();
      tuft.position.set(sx, 0.23, rz);
      for (let li = 0; li < 2; li++) {
        const lf = new THREE.Mesh(
          new THREE.ConeGeometry(0.055, 0.17, 5),
          li === 0 ? sproutMatA : sproutMatB
        );
        lf.scale.set(1.2, 1, 0.42);
        lf.position.set((li === 0 ? -1 : 1) * 0.038, 0.05, 0);
        lf.rotation.z = (li === 0 ? 0.58 : -0.58);
        lf.rotation.y = (i * 1.1 + c * 0.7);
        tuft.add(lf);
      }
      g.add(tuft);
    }
  }

  g.position.set(bed.x, 0, bed.z);
  return g;
}

// ---------- HAZARD: CRUNCHY DRY LEAF PATCH ----------
let cachedLeafGeoA = null;
let cachedLeafGeoB = null;
function getCurledDryLeafGeometries() {
  if (cachedLeafGeoA && cachedLeafGeoB) return [cachedLeafGeoA, cachedLeafGeoB];

  // Pointed mango / neem style dry leaf
  const makeLeaf = (len, wid, curl) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -len * 0.45);
    shape.bezierCurveTo(wid * 0.85, -len * 0.25, wid * 0.88, len * 0.28, 0, len * 0.58);
    shape.bezierCurveTo(-wid * 0.88, len * 0.28, -wid * 0.85, -len * 0.25, 0, -len * 0.45);
    const geo = new THREE.ShapeGeometry(shape, 5);
    // Lay flat on XZ and curl edges + tip slightly upward like sun-dried foliage
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const edgeCurl = (x * x) / (wid * wid + 0.001) * curl;
      const tipCurl = Math.pow(Math.max(0, -z / (len * 0.55)), 2) * curl * 0.9;
      pos.setY(i, edgeCurl + tipCurl);
    }
    geo.computeVertexNormals();
    return geo;
  };

  cachedLeafGeoA = makeLeaf(0.46, 0.22, 0.06);
  cachedLeafGeoB = makeLeaf(0.36, 0.24, 0.05);
  return [cachedLeafGeoA, cachedLeafGeoB];
}

export function createDryLeafPatch(radius = 1.7, textures) {
  const g = new THREE.Group();

  // Soft feathered dark humus / leaf-litter shadow blended into the soil (no harsh hard-edge disc!)
  const litterBase = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2.25, radius * 2.25),
    new THREE.MeshBasicMaterial({
      map: textures.softCircle,
      color: 0x5c361a,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  litterBase.rotation.x = -Math.PI / 2;
  litterBase.position.y = 0.022;
  g.add(litterBase);

  const [geoLong, geoBroad] = getCurledDryLeafGeometries();
  const palette = [0x8b4513, 0xa0522d, 0xb86528, 0xc97b32, 0x9c6644, 0x7f4f24, 0xd4a359, 0x6f4e2e];
  const leafMats = palette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, side: THREE.DoubleSide })
  );

  // Scatter 22 overlapping curled fallen leaves at varied angles & sizes
  const count = 22;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const ang = t * Math.PI * 2 * 3.17 + (i % 5) * 0.25;
    // Slight bias toward center so patch looks like a natural swept pile
    const r = radius * Math.pow(((i * 37) % 100) / 100, 0.62) * 0.92;
    const leaf = new THREE.Mesh(
      i % 2 === 0 ? geoLong : geoBroad,
      leafMats[i % leafMats.length]
    );
    const sc = 0.72 + ((i * 29) % 10) * 0.058;
    leaf.scale.set(sc, sc, sc);
    leaf.position.set(
      Math.cos(ang) * r,
      0.036 + (i % 4) * 0.011,
      Math.sin(ang) * r
    );
    leaf.rotation.set(
      ((i % 3) - 1) * 0.14,
      (i * 1.9) % (Math.PI * 2),
      ((i % 5) - 2) * 0.09
    );
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    g.add(leaf);
  }

  // Tiny snapped dry twigs tucked among the leaves
  const twigMat = mat({ color: 0x4a321e, roughness: 0.95 });
  for (let i = 0; i < 3; i++) {
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.56, 5), twigMat);
    twig.rotation.z = Math.PI / 2;
    twig.rotation.y = i * 1.2 + 0.3;
    const tr = radius * (0.28 + i * 0.16);
    twig.position.set(Math.cos(i * 2.1) * tr, 0.045, Math.sin(i * 2.1) * tr);
    g.add(twig);
  }

  return g;
}
