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

  // Woven Burlap Jhola (sack on back!) that visibly swells and sprouts stolen kheeras!
  const sackGroup = new THREE.Group();
  sackGroup.position.set(0, 0.78, -0.32);
  const sackMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    mat({ map: textures.burlap, color: 0xd9b382 })
  );
  sackMesh.scale.set(1, 1.15, 0.85);
  sackGroup.add(sackMesh);

  // Stolen kheera tips sticking out of the jhola
  const sackKheeras = [];
  const kheeraMat = mat({ map: textures.kheera, roughness: 0.42 });
  const goldKheeraMat = mat({
    map: textures.kheeraGold,
    roughness: 0.24,
    metalness: 0.32,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
  });
  for (let i = 0; i < 11; i++) {
    const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 5, 8), kheeraMat);
    const tier = i < 6 ? 0 : 1;
    const idxInTier = tier === 0 ? i : i - 6;
    const countInTier = tier === 0 ? 6 : 5;
    const angle = (idxInTier - (countInTier - 1) / 2) * (tier === 0 ? 0.26 : 0.3);
    k.position.set(
      Math.sin(angle) * (tier === 0 ? 0.15 : 0.19),
      0.24 + tier * 0.11 + (i % 2) * 0.04,
      -0.02 - tier * 0.08 + (i % 3) * 0.03
    );
    k.rotation.set(-0.22 - tier * 0.25 + (i % 2) * 0.14, 0, -angle * 1.15);
    k.visible = false;
    sackGroup.add(k);
    sackKheeras.push(k);
  }
  bodyPivot.add(sackGroup);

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
    sackMesh,
    sackKheeras,
    kheeraMat,
    goldKheeraMat,
    updateBag(count, typeList = []) {
      const grow = 1 + Math.min(count, 11) * 0.075;
      sackMesh.scale.set(grow, grow * 1.14, grow * 0.85);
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
    const carrot = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.72, 12),
      mat({ color: 0xf97316, roughness: 0.52, emissive: 0x9a3412, emissiveIntensity: 0.16 })
    );
    carrot.rotation.z = Math.PI * 0.64;
    carrot.castShadow = true;
    itemGroup.add(carrot);
    // Lush green carrot tops
    for (let i = 0; i < 3; i++) {
      const tuft = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.28, 6),
        mat({ color: 0x22c55e, roughness: 0.7 })
      );
      tuft.position.set(-0.36, 0.17 + (i - 1) * 0.04, (i - 1) * 0.07);
      tuft.rotation.z = Math.PI * 0.22;
      tuft.rotation.x = (i - 1) * 0.35;
      itemGroup.add(tuft);
    }
  } else if (type === 'muli') {
    haloColor = 0xe2e8f0;
    const radish = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.74, 12),
      mat({ color: 0xf8fafc, roughness: 0.42, emissive: 0x475569, emissiveIntensity: 0.1 })
    );
    radish.rotation.z = Math.PI * 0.68;
    radish.castShadow = true;
    itemGroup.add(radish);
    // Tall leafy green crown
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 7, 6),
        mat({ color: 0x16a34a, roughness: 0.72 })
      );
      leaf.scale.set(0.5, 1.5, 0.85);
      leaf.position.set(-0.34, 0.22, (i - 1.5) * 0.06);
      leaf.rotation.z = 0.55 + (i % 2) * 0.2;
      itemGroup.add(leaf);
    }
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
    const chili = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.075, 10, 18, Math.PI * 0.92),
      mat({ color: 0xe11d48, roughness: 0.22, emissive: 0x9f1239, emissiveIntensity: 0.42 })
    );
    chili.rotation.z = Math.PI * 0.72;
    chili.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.18, 6), stemMat);
    stem.position.set(-0.17, 0.24, 0);
    stem.rotation.z = 0.5;
    itemGroup.add(chili, stem);
    const glow = new THREE.PointLight(0xf43f5e, 1.6, 4.5);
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
