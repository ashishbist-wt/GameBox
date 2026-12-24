import * as THREE from 'three';
import { getGlowTexture } from './textures';

interface DriftingMote {
  x: number;
  y: number;
  z: number;
  speedScale: number;
  phase: number;
}

interface AmbientKite {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  z: number;
  phase: number;
  ampX: number;
  ampY: number;
}

interface CrowdDot {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
  speed: number;
}

interface WindStreak {
  line: THREE.Line;
  pos: THREE.Vector3;
  length: number;
  speedMult: number;
}

export class SunsetEnvironment {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;

  private readonly motePoints: THREE.Points;
  private readonly motePositions: Float32Array;
  private readonly motes: DriftingMote[] = [];
  private readonly windStreaks: WindStreak[] = [];
  private readonly ambientKites: AmbientKite[] = [];
  private readonly crowdDots: CrowdDot[] = [];
  private readonly lanterns: THREE.Sprite[] = [];
  private readonly buntingLines: THREE.Mesh[] = [];
  private readonly skyUniforms: { uTime: { value: number } };
  private readonly charkhiDrum: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    // Soft warm twilight horizon fog for atmospheric depth
    scene.fog = new THREE.FogExp2(0x7c3354, 0.0115);

    // 1. Custom Gradient Sunset Sky Dome Shader
    this.skyUniforms = { uTime: { value: 0 } };
    const skyGeo = new THREE.SphereGeometry(120, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);

          // Lush Makar Sankranti sunset palette: golden horizon -> fiery saffron -> magenta -> deep indigo zenith
          vec3 colHorizon = vec3(1.00, 0.78, 0.34);
          vec3 colSaffron = vec3(0.98, 0.45, 0.19);
          vec3 colMagenta = vec3(0.68, 0.19, 0.44);
          vec3 colIndigo  = vec3(0.11, 0.08, 0.28);

          vec3 col = mix(colHorizon, colSaffron, smoothstep(0.0, 0.24, h));
          col = mix(col, colMagenta, smoothstep(0.20, 0.56, h));
          col = mix(col, colIndigo, smoothstep(0.50, 0.94, h));

          // Golden sun glow centered low behind the skyline
          vec3 sunDir = normalize(vec3(0.08, 0.14, -1.0));
          float sunDot = max(dot(dir, sunDir), 0.0);
          float sunHalo = pow(sunDot, 7.0) * 0.65;
          float sunCore = pow(sunDot, 140.0) * 1.5;
          col += vec3(1.0, 0.72, 0.32) * sunHalo;
          col += vec3(1.0, 0.96, 0.78) * sunCore;

          // Subtle soft wispy sunset cloud bands drifting slowly
          float cloudBand = sin(dir.x * 7.0 + uTime * 0.035 + dir.y * 4.0) * 0.5 + 0.5;
          float cloudBand2 = cos(dir.x * 13.0 - uTime * 0.022 + dir.z * 5.0) * 0.5 + 0.5;
          float cloudMask = smoothstep(0.08, 0.36, h) * (1.0 - smoothstep(0.45, 0.78, h));
          float wisps = smoothstep(0.58, 0.92, cloudBand * 0.6 + cloudBand2 * 0.4) * cloudMask;
          col = mix(col, vec3(1.0, 0.66, 0.44), wisps * 0.28);

          // Tiny subtle twilight stars high in the zenith
          float starGrid = fract(sin(dot(floor(dir.xz * 95.0 + dir.y * 40.0), vec2(12.9898, 78.233))) * 43758.5453);
          float starMask = smoothstep(0.994, 1.0, starGrid) * smoothstep(0.52, 0.85, h);
          col += vec3(1.0, 0.95, 0.85) * starMask * 0.75;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.group.add(skyDome);

    // 2. Layered Glowing Sun Disc Sprite on horizon
    const glowTex = getGlowTexture();
    const sunHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sunHaloSprite.position.set(4.5, 9.0, -58);
    sunHaloSprite.scale.set(44, 44, 1);
    this.group.add(sunHaloSprite);

    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff2c2, fog: false }),
    );
    sunDisc.position.set(4.5, 8.8, -59);
    this.group.add(sunDisc);

    // 3. Atmospheric Golden Hour Lighting
    const hemi = new THREE.HemisphereLight(0xffb5a7, 0x2b1742, 1.15);
    this.group.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffca7a, 2.0);
    this.sunLight.position.set(8, 16, -24);
    this.group.add(this.sunLight);

    const frontFill = new THREE.DirectionalLight(0xff94b8, 0.85);
    frontFill.position.set(-10, 14, 18);
    this.group.add(frontFill);

    // 4. Distant Hazy Old-City Haveli Rooftops (two parallax layers!)
    this.buildSkylineLayer(-42, 0x3b1b3e, 0.92, 14, true);
    this.buildSkylineLayer(-28, 0x281330, 1.0, 11, false);

    // 5. Tiny Decorative Distant Horizon Kites (makes the sky feel alive with Makar Sankranti!)
    this.buildAmbientHorizonKites();

    // 6. Player's Foreground Terrace Parapet & Wooden Charkhi Anchor
    this.charkhiDrum = this.buildForegroundTerrace();

    // 7. Floating Dust / Marigold Petal Motes
    const moteCount = 110;
    this.motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const m: DriftingMote = {
        x: (Math.random() - 0.5) * 42,
        y: Math.random() * 19 + 1,
        z: -24 + Math.random() * 24,
        speedScale: 0.65 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
      };
      this.motes.push(m);
      this.motePositions[i * 3] = m.x;
      this.motePositions[i * 3 + 1] = m.y;
      this.motePositions[i * 3 + 2] = m.z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      map: glowTex,
      color: 0xffe29a,
      size: 0.42,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.motePoints = new THREE.Points(moteGeo, moteMat);
    this.group.add(this.motePoints);

    // 8. Sweeping Air-Streak Wind Ribbons
    for (let i = 0; i < 22; i++) {
      const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: i % 3 === 0 ? 0xffe6a6 : 0xffffff,
        transparent: true,
        opacity: 0.14 + Math.random() * 0.14,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      const pos = new THREE.Vector3(
        (Math.random() - 0.5) * 34,
        3.2 + Math.random() * 13.5,
        -15 + Math.random() * 11,
      );
      line.position.copy(pos);
      this.group.add(line);
      this.windStreaks.push({
        line,
        pos,
        length: 1.4 + Math.random() * 2.2,
        speedMult: 0.8 + Math.random() * 0.7,
      });
    }

    scene.add(this.group);
  }

  private buildSkylineLayer(
    zPos: number,
    baseColor: number,
    opacity: number,
    count: number,
    isFar: boolean,
  ): void {
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.92,
      metalness: 0.05,
      transparent: opacity < 1,
      opacity,
    });
    const tankMat = new THREE.MeshStandardMaterial({
      color: isFar ? 0x4c2447 : 0x3b1c40,
      roughness: 0.8,
    });
    const glowTex = getGlowTexture();
    const buntingColors = [0xff2e88, 0xffd166, 0xff7b1c, 0x3be0c4, 0x9b5de5];
    const widthSpan = isFar ? 84 : 66;
    const roofHeights: { x: number; y: number }[] = [];

    for (let i = 0; i < count; i++) {
      const w = (isFar ? 4.8 : 4.2) + Math.random() * 4.4;
      const h = (isFar ? 6.5 : 4.6) + Math.random() * (isFar ? 7.5 : 4.8);
      const d = 5 + Math.random() * 4;
      const x = -widthSpan / 2 + (i / Math.max(1, count - 1)) * widthSpan + (Math.random() - 0.5) * 2.4;
      const y = h / 2 - 4.2;

      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      building.position.set(x, y, zPos + (Math.random() - 0.5) * 3.5);
      this.group.add(building);

      const roofY = y + h / 2;
      roofHeights.push({ x: building.position.x, y: roofY });

      // Stepped haveli parapet lip
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35), mat);
      parapet.position.set(building.position.x, roofY + 0.16, building.position.z);
      this.group.add(parapet);

      // Traditional haveli dome / chhatri silhouette on selected rooftops
      if (i % 3 === 1) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.95 + Math.random() * 0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          mat,
        );
        dome.position.set(building.position.x, roofY + 0.65, building.position.z);
        this.group.add(dome);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 6), mat);
        spire.position.set(building.position.x, roofY + 1.55, building.position.z);
        this.group.add(spire);
      }

      // Rooftop water tank silhouette
      if (Math.random() > 0.35) {
        const tx = building.position.x + (Math.random() - 0.5) * w * 0.5;
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.9, 10), tankMat);
        tank.position.set(tx, roofY + 0.85, building.position.z + 0.2);
        this.group.add(tank);
      }

      // Tiny warm twinkling window lanterns
      const winCount = 2 + Math.floor(Math.random() * 3);
      for (let wi = 0; wi < winCount; wi++) {
        const wx = building.position.x + (Math.random() - 0.5) * (w * 0.68);
        const wy = roofY - 1.2 - Math.random() * (h * 0.55);
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(0.36, 0.48),
          new THREE.MeshBasicMaterial({
            color: Math.random() > 0.3 ? 0xffcf6e : 0xff8a3d,
            transparent: true,
            opacity: 0.72 + Math.random() * 0.28,
          }),
        );
        win.position.set(wx, wy, building.position.z + d / 2 + 0.08);
        this.group.add(win);
      }

      // Tiny cheering crowd dots swaying on nearer terraces
      if (!isFar) {
        const people = 2 + Math.floor(Math.random() * 4);
        for (let pi = 0; pi < people; pi++) {
          const px = building.position.x + (Math.random() - 0.5) * (w * 0.68);
          const pMat = new THREE.MeshBasicMaterial({
            color: pi % 2 === 0 ? 0xff88b5 : 0xffd277,
          });
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), pMat);
          const baseY = roofY + 0.5;
          dot.position.set(px, baseY, building.position.z + d * 0.35);
          this.group.add(dot);
          this.crowdDots.push({
            mesh: dot,
            baseY,
            phase: Math.random() * Math.PI * 2,
            speed: 2.5 + Math.random() * 2.5,
          });
        }
      }
    }

    // String colorful festive bunting garlands between adjacent roofs
    if (!isFar) {
      const flagGeo = new THREE.ConeGeometry(0.22, 0.48, 3);
      flagGeo.rotateZ(Math.PI);
      for (let i = 0; i < roofHeights.length - 1; i += 1) {
        if (Math.random() > 0.72) continue;
        const a = roofHeights[i];
        const b = roofHeights[i + 1];
        const steps = 6;
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const x = THREE.MathUtils.lerp(a.x, b.x, t);
          const y = THREE.MathUtils.lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 0.8 + 1.05;
          const flag = new THREE.Mesh(
            flagGeo,
            new THREE.MeshBasicMaterial({
              color: buntingColors[(i + s) % buntingColors.length],
              side: THREE.DoubleSide,
            }),
          );
          flag.position.set(x, y, zPos + 2.1);
          this.group.add(flag);
          this.buntingLines.push(flag);
        }

        // Occasional warm lantern glow hanging near terrace edge
        const lantern = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: 0xffba52,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        lantern.position.set(a.x, a.y + 0.9, zPos + 2.2);
        lantern.scale.set(1.8, 1.8, 1);
        this.group.add(lantern);
        this.lanterns.push(lantern);
      }
    }
  }

  private buildAmbientHorizonKites(): void {
    const colors = [0xff5d8f, 0xffd166, 0x3be0c4, 0xff8a2b, 0x72a5ff, 0xc77dff];
    const geo = new THREE.PlaneGeometry(0.68, 0.72);
    geo.rotateZ(Math.PI / 4);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55 + Math.random() * 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const baseX = (Math.random() - 0.5) * 58;
      const baseY = 6.5 + Math.random() * 16;
      const z = -32 - Math.random() * 16;
      mesh.position.set(baseX, baseY, z);
      this.group.add(mesh);
      this.ambientKites.push({
        mesh,
        baseX,
        baseY,
        z,
        phase: Math.random() * Math.PI * 2,
        ampX: 0.6 + Math.random() * 1.4,
        ampY: 0.4 + Math.random() * 0.8,
      });
    }
  }

  private buildForegroundTerrace(): THREE.Mesh {
    const terraceGroup = new THREE.Group();

    // Terracotta rooftop parapet visible at very bottom edge of view
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x3e1a36,
      roughness: 0.88,
      metalness: 0.08,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x8f3f48,
      roughness: 0.72,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(36, 2.2, 2.4), wallMat);
    wall.position.set(0, -1.65, 2.2);
    terraceGroup.add(wall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.34, 2.8), capMat);
    cap.position.set(0, -0.45, 2.2);
    terraceGroup.add(cap);

    // Subtle brass diyas glowing along parapet
    const glowTex = getGlowTexture();
    for (let x = -11; x <= 11; x += 5.5) {
      const diya = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffb84d,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      diya.position.set(x, -0.1, 2.1);
      diya.scale.set(1.6, 1.6, 1);
      terraceGroup.add(diya);
      this.lanterns.push(diya);
    }

    // Wooden Charkhi (spool) anchor silhouette centered below player's view
    const drumGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 14);
    drumGeo.rotateZ(Math.PI / 2);
    const drumMat = new THREE.MeshStandardMaterial({
      color: 0xa45c34,
      roughness: 0.65,
    });
    const drum = new THREE.Mesh(drumGeo, drumMat);
    drum.position.set(0, 0.12, 1.35);
    terraceGroup.add(drum);

    const rimGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.1, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.45 });
    const leftRim = new THREE.Mesh(rimGeo, rimMat);
    leftRim.position.set(-0.46, 0, 0);
    const rightRim = new THREE.Mesh(rimGeo, rimMat);
    rightRim.position.set(0.46, 0, 0);
    drum.add(leftRim, rightRim);

    this.group.add(terraceGroup);
    return drum;
  }

  public update(
    time: number,
    dt: number,
    windX: number,
    windY: number,
    spinDir: number,
  ): void {
    this.skyUniforms.uTime.value = time;

    // Spin wooden charkhi spool when pulling or letting loose
    this.charkhiDrum.rotation.x += spinDir * dt * 8.0;

    // Update drifting dust / petal motes
    const arr = this.motePositions;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += windX * m.speedScale * dt * 1.45;
      m.y += (windY * 0.45 + Math.sin(time * 1.5 + m.phase) * 0.35) * dt;
      if (m.x > 22) m.x -= 44;
      if (m.x < -22) m.x += 44;
      if (m.y > 20) m.y = 1.5;
      if (m.y < 1) m.y = 19.5;
      arr[i * 3] = m.x;
      arr[i * 3 + 1] = m.y;
      arr[i * 3 + 2] = m.z;
    }
    this.motePoints.geometry.attributes.position.needsUpdate = true;

    // Update sweeping air-streak wind lines
    const windMag = Math.max(0.6, Math.hypot(windX, windY));
    const dirX = windX / windMag;
    const dirY = windY / windMag;
    for (const s of this.windStreaks) {
      const spd = windMag * 2.8 * s.speedMult;
      s.pos.x += dirX * spd * dt;
      s.pos.y += dirY * spd * dt;
      if (s.pos.x > 19) s.pos.x = -19;
      if (s.pos.x < -19) s.pos.x = 19;
      if (s.pos.y > 17.5) s.pos.y = 3.0;
      if (s.pos.y < 2.6) s.pos.y = 17.0;

      const attr = s.line.geometry.attributes.position as THREE.BufferAttribute;
      const len = s.length * (0.65 + windMag * 0.22);
      attr.setXYZ(0, s.pos.x, s.pos.y, s.pos.z);
      attr.setXYZ(1, s.pos.x + dirX * len, s.pos.y + dirY * len, s.pos.z);
      attr.needsUpdate = true;
    }

    // Sway distant horizon kites
    for (const ak of this.ambientKites) {
      ak.mesh.position.x = ak.baseX + Math.sin(time * 0.55 + ak.phase) * ak.ampX + windX * 0.35;
      ak.mesh.position.y = ak.baseY + Math.cos(time * 0.8 + ak.phase) * ak.ampY;
      ak.mesh.rotation.z = Math.PI / 4 + Math.sin(time * 1.4 + ak.phase) * 0.22;
    }

    // Bob cheering rooftop crowd dots
    for (const cd of this.crowdDots) {
      cd.mesh.position.y = cd.baseY + Math.abs(Math.sin(time * cd.speed + cd.phase)) * 0.16;
    }

    // Gently flutter bunting flags in wind
    for (let i = 0; i < this.buntingLines.length; i++) {
      this.buntingLines[i].rotation.z = Math.PI + Math.sin(time * 3.4 + i * 0.6) * (0.08 + windMag * 0.04);
    }

    // Softly flicker lanterns & diyas
    for (let i = 0; i < this.lanterns.length; i++) {
      const mat = this.lanterns[i].material as THREE.SpriteMaterial;
      mat.opacity = 0.62 + Math.sin(time * 4.5 + i * 1.9) * 0.16;
    }
  }
}
