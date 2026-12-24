import * as THREE from 'three';
import {
  createBuildingMesh,
  createClotheslineMesh,
  createCrateStackMesh,
  createPigeonFlock,
  createRampMesh,
  createTokenMesh,
  createWaterTankMesh,
} from './models';
import type { BuildingData, ClotheslineData, TokenData, ZoneTheme } from './types';
import { WORLD } from './types';

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
    }
  });
}

export class WorldGenerator {
  buildings: BuildingData[] = [];
  clotheslines: ClotheslineData[] = [];
  tokens: TokenData[] = [];
  private nextId = 1;
  private lastXEnd = 0;
  private lastY: number = WORLD.BASE_ROOF_Y;
  private paletteCursor = 0;
  private root: THREE.Group;

  constructor(private scene: THREE.Scene) {
    this.root = new THREE.Group();
    this.scene.add(this.root);
  }

  reset(zone: ZoneTheme): void {
    for (const b of this.buildings) {
      this.root.remove(b.mesh);
      disposeObject(b.mesh);
    }
    for (const c of this.clotheslines) {
      this.root.remove(c.mesh);
      disposeObject(c.mesh);
    }
    for (const t of this.tokens) {
      this.root.remove(t.mesh);
      disposeObject(t.mesh);
    }
    this.buildings = [];
    this.clotheslines = [];
    this.tokens = [];
    this.paletteCursor = 0;
    this.lastXEnd = 0;
    this.lastY = WORLD.BASE_ROOF_Y;

    // Starting runway terrace with an inviting ramp, clothesline, and chai trail.
    const startB = this.spawnBuilding(-12, 34, 0, true);
    const rampW = 5.4;
    const rampH = 1.95;
    const rampMesh = createRampMesh(rampW, rampH, false);
    rampMesh.position.set(startB.xEnd - rampW - 0.1, startB.y, 0);
    startB.mesh.add(rampMesh);
    startB.ramps.push({
      id: this.nextId++,
      xStart: startB.xEnd - rampW - 0.1,
      xEnd: startB.xEnd - 0.1,
      yStart: startB.y,
      yEnd: startB.y + rampH,
      boost: false,
      mesh: rampMesh,
    });

    // Welcoming clothesline + coins right on the first roof
    this.spawnClothesline(14, 0.2);
    this.spawnArcTokens(4, 24, 2.2, 2.2, 1.4, 'meter', 5);

    this.ensureAhead(0, zone);
  }

  private spawnBuilding(xStart: number, xEnd: number, y: number, isStart = false): BuildingData {
    const mesh = createBuildingMesh(xStart, xEnd, y, this.paletteCursor++);
    this.root.add(mesh);
    const data: BuildingData = {
      id: this.nextId++,
      xStart,
      xEnd,
      y,
      mesh,
      ramps: [],
      tanks: [],
      crates: [],
      pigeons: [],
    };
    this.buildings.push(data);
    this.lastXEnd = xEnd;
    this.lastY = y;

    if (!isStart && xEnd - xStart > 14 && Math.random() < 0.72) {
      const px = xEnd - 3.6;
      const flock = createPigeonFlock();
      flock.position.set(px, y, 0.9);
      mesh.add(flock);
      data.pigeons.push({ x: px, y, triggered: false, group: flock });
    }
    return data;
  }

  private spawnClothesline(x: number, y: number): void {
    const { group, clothMeshes, colors } = createClotheslineMesh();
    group.position.set(x, y, 0);
    this.root.add(group);
    this.clotheslines.push({
      id: this.nextId++,
      x,
      y: y + 1.5,
      broken: false,
      colors,
      clothMeshes,
      mesh: group,
    });
  }

  private spawnArcTokens(
    xStart: number,
    xEnd: number,
    yStart: number,
    yEnd: number,
    arcPeak: number,
    kind: 'chai' | 'meter',
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = xStart + (xEnd - xStart) * t;
      const linearY = yStart + (yEnd - yStart) * t;
      const y = linearY + Math.sin(t * Math.PI) * arcPeak;
      const mesh = createTokenMesh(kind);
      mesh.position.set(x, y, 0);
      this.root.add(mesh);
      this.tokens.push({
        id: this.nextId++,
        x,
        y,
        baseY: y,
        collected: false,
        phase: i * 0.65,
        kind,
        mesh,
      });
    }
  }

  ensureAhead(playerX: number, zone: ZoneTheme): void {
    while (this.lastXEnd < playerX + 125) {
      const prevEnd = this.lastXEnd;
      const prevY = this.lastY;
      const prevBuilding = this.buildings[this.buildings.length - 1];
      const prevHasRamp = prevBuilding && prevBuilding.ramps.length > 0;
      const prevRamp = prevHasRamp ? prevBuilding.ramps[prevBuilding.ramps.length - 1] : null;
      const launchY = prevRamp ? prevRamp.yEnd : prevY;

      // Pick gap scaled safely to zone speed + whether there was a ramp.
      let gap = zone.gapMin + Math.random() * (zone.gapMax - zone.gapMin);
      if (!prevHasRamp) gap = Math.min(gap, 11.4);
      if (prevRamp?.boost) gap += 4.2;

      // Next building height stays within fun, always-reachable vertical bounds.
      let deltaY = (Math.random() - 0.44) * (prevHasRamp ? 5.2 : 3.2);
      if (deltaY > 2.4 && !prevHasRamp) deltaY = 2.0;
      const nextY = Math.max(WORLD.MIN_ROOF_Y, Math.min(WORLD.MAX_ROOF_Y, prevY + deltaY));
      const width = 17 + Math.random() * 19;
      const xStart = prevEnd + gap;
      const xEnd = xStart + width;

      // Guiding arc of chai cups / meter coins across every gap!
      const arcPeak = Math.max(2.6, gap * 0.24) + (prevRamp?.boost ? 2.4 : 0);
      const tokenKind: 'chai' | 'meter' = Math.random() < 0.4 ? 'chai' : 'meter';
      const tokenCount = gap > 13 ? 5 : 4;
      this.spawnArcTokens(
        prevEnd + 1.0,
        xStart - 1.0,
        launchY + 1.7,
        nextY + 2.0,
        arcPeak,
        tokenKind,
        tokenCount
      );

      // Occasionally hang a dramatic clothesline right across the skyline gap!
      if (gap >= 9.5 && Math.random() < 0.42) {
        this.spawnClothesline(prevEnd + gap * 0.5, Math.max(prevY, nextY) + 1.2);
      }

      const b = this.spawnBuilding(xStart, xEnd, nextY, false);

      // Populate rooftop features with comfortable landing/takeoff runways.
      const usableStart = xStart + 4.8;
      const usableEnd = xEnd - 7.8;

      if (usableEnd > usableStart + 3.5) {
        const cursorMid = usableStart + (usableEnd - usableStart) * (0.28 + Math.random() * 0.22);

        // Syntex Water Tank (often bouncy blue turbo tank!)
        if (Math.random() < 0.72) {
          const bouncy = Math.random() < 0.58;
          const { group, lid } = createWaterTankMesh(bouncy);
          group.position.set(cursorMid, nextY, 0);
          b.mesh.add(group);
          b.tanks.push({
            id: this.nextId++,
            x: cursorMid,
            y: nextY,
            topY: nextY + 2.26,
            halfW: 1.48,
            bouncy,
            bouncedAt: -10,
            lidMesh: lid,
            mesh: group,
          });
          if (bouncy) {
            this.spawnArcTokens(cursorMid + 2, cursorMid + 9, nextY + 4.8, nextY + 3.8, 3.2, 'chai', 3);
          }
        } else {
          // Smashable chai crate stack!
          const crateMesh = createCrateStackMesh();
          crateMesh.position.set(cursorMid, nextY, 0);
          b.mesh.add(crateMesh);
          b.crates.push({
            id: this.nextId++,
            x: cursorMid,
            y: nextY,
            halfW: 0.95,
            height: 1.75,
            broken: false,
            mesh: crateMesh,
          });
        }

        // Rooftop clothesline near the middle/back of longer roofs.
        if (width >= 21 && Math.random() < 0.65) {
          const clX = xEnd - 8.2;
          if (Math.abs(clX - cursorMid) > 4.2) {
            this.spawnClothesline(clX, nextY + 0.15);
          }
        }
      }

      // Edge launch ramp (boosted cyan mega-ramp sometimes in later zones!)
      if (Math.random() < 0.78) {
        const boost = zone.id !== 'bazaar' ? Math.random() < 0.34 : Math.random() < 0.14;
        const rampW = boost ? 6.2 : 4.8 + Math.random() * 1.4;
        const rampH = boost ? 2.65 : 1.7 + Math.random() * 0.75;
        const rampMesh = createRampMesh(rampW, rampH, boost);
        rampMesh.position.set(xEnd - rampW - 0.1, nextY, 0);
        b.mesh.add(rampMesh);
        b.ramps.push({
          id: this.nextId++,
          xStart: xEnd - rampW - 0.1,
          xEnd: xEnd - 0.1,
          yStart: nextY,
          yEnd: nextY + rampH,
          boost,
          mesh: rampMesh,
        });
      }
    }

    // Prune far-behind geometry to stay silky at 60fps indefinitely.
    const pruneX = playerX - 48;
    while (this.buildings.length > 0 && this.buildings[0].xEnd < pruneX) {
      const old = this.buildings.shift()!;
      this.root.remove(old.mesh);
      disposeObject(old.mesh);
    }
    this.clotheslines = this.clotheslines.filter((c) => {
      if (c.x < pruneX) {
        this.root.remove(c.mesh);
        disposeObject(c.mesh);
        return false;
      }
      return true;
    });
    this.tokens = this.tokens.filter((t) => {
      if (t.x < pruneX || t.collected) {
        this.root.remove(t.mesh);
        disposeObject(t.mesh);
        return false;
      }
      return true;
    });
  }

  sampleSurface(x: number, y: number, prevY: number): { y: number; slopeAngle: number; kind: 'roof' | 'ramp' | 'tank'; boost?: boolean; tankIdx?: { b: BuildingData; tankIndex: number } } | null {
    let best: { y: number; slopeAngle: number; kind: 'roof' | 'ramp' | 'tank'; boost?: boolean; tankIdx?: { b: BuildingData; tankIndex: number } } | null = null;
    const stepUpTol = 1.15;

    for (const b of this.buildings) {
      if (x < b.xStart - 1.1 || x > b.xEnd + 1.0) continue;

      // Check water tanks first (elevated platforms / bounce pads)
      for (let ti = 0; ti < b.tanks.length; ti++) {
        const tank = b.tanks[ti];
        if (x >= tank.x - tank.halfW && x <= tank.x + tank.halfW) {
          if (prevY >= tank.topY - 0.95 && y <= tank.topY + 0.55) {
            if (!best || tank.topY > best.y) {
              best = { y: tank.topY, slopeAngle: 0, kind: 'tank', tankIdx: { b, tankIndex: ti } };
            }
          }
        }
      }

      // Check ramps
      for (const r of b.ramps) {
        if (x >= r.xStart - 0.3 && x <= r.xEnd + 0.35) {
          const t = Math.max(0, Math.min(1, (x - r.xStart) / (r.xEnd - r.xStart)));
          const ry = r.yStart + (r.yEnd - r.yStart) * t;
          const angle = Math.atan2(r.yEnd - r.yStart, r.xEnd - r.xStart);
          if (prevY >= ry - stepUpTol && y <= ry + 0.65) {
            if (!best || ry > best.y) {
              best = { y: ry, slopeAngle: angle, kind: 'ramp', boost: r.boost };
            }
          }
        }
      }

      // Base roof surface
      if (x >= b.xStart - 0.85 && x <= b.xEnd + 0.72) {
        if (prevY >= b.y - stepUpTol && y <= b.y + 0.55) {
          if (!best || b.y > best.y) {
            best = { y: b.y, slopeAngle: 0, kind: 'roof' };
          }
        }
      }
    }

    return best;
  }

  surfaceBelow(x: number, y: number): number | null {
    let best: number | null = null;
    for (const b of this.buildings) {
      if (x < b.xStart - 0.8 || x > b.xEnd + 0.8) continue;
      if (b.y <= y + 0.2 && (best === null || b.y > best)) best = b.y;
      for (const t of b.tanks) {
        if (x >= t.x - t.halfW && x <= t.x + t.halfW && t.topY <= y + 0.2) {
          if (best === null || t.topY > best) best = t.topY;
        }
      }
      for (const r of b.ramps) {
        if (x >= r.xStart && x <= r.xEnd) {
          const frac = (x - r.xStart) / (r.xEnd - r.xStart);
          const ry = r.yStart + (r.yEnd - r.yStart) * frac;
          if (ry <= y + 0.2 && (best === null || ry > best)) best = ry;
        }
      }
    }
    return best;
  }
}
