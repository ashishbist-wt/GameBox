import { TERRACE_HALF_W } from './items';
import type { Block } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ContactEvent {
  aId: number;
  bId: number; // -1 for terrace floor
  x: number;
  y: number;
  speed: number;
}

interface RigidBody {
  id: number;
  x: number;
  y: number;
  hw: number;
  hh: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  invM: number;
  invI: number;
  friction: number;
  restitution: number;
  footScale: number;
  sleeping: boolean;
  isStatic?: boolean;
}

interface ContactPoint {
  x: number;
  y: number;
  penetration: number;
  rAx: number;
  rAy: number;
  rBx: number;
  rBy: number;
  massN: number;
  massT: number;
  jn: number;
  jt: number;
  restBias: number;
}

interface Manifold {
  a: RigidBody;
  b: RigidBody;
  nx: number; // normal pointing A -> B
  ny: number;
  contacts: ContactPoint[];
}

const GRAVITY = -980;
const SUBSTEPS = 4;
const SOLVER_ITERS = 12;
const POS_CORRECTION_SLOP = 0.55;
const POS_CORRECTION_PERCENT = 0.34;
const SLEEP_LINEAR_SQ = 10 * 10;
const SLEEP_ANGULAR = 0.07;
const SLEEP_TIME_REQ = 0.42;

const TERRACE_BODY: RigidBody = {
  id: -1,
  x: 0,
  y: -250,
  hw: TERRACE_HALF_W,
  hh: 250,
  a: 0,
  vx: 0,
  vy: 0,
  va: 0,
  invM: 0,
  invI: 0,
  friction: 0.88,
  restitution: 0.05,
  footScale: 1,
  sleeping: true,
  isStatic: true,
};

function dot(ax: number, ay: number, bx: number, by: number): number {
  return ax * bx + ay * by;
}

function cross2(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function getAxes(a: number): { ux: number; uy: number; vx: number; vy: number } {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { ux: c, uy: s, vx: -s, vy: c };
}

function clipSegmentToLine(vIn: Vec2[], nx: number, ny: number, offset: number): Vec2[] {
  const vOut: Vec2[] = [];
  if (vIn.length < 2) return vIn;

  const d0 = nx * vIn[0].x + ny * vIn[0].y - offset;
  const d1 = nx * vIn[1].x + ny * vIn[1].y - offset;

  if (d0 <= 0) vOut.push(vIn[0]);
  if (d1 <= 0) vOut.push(vIn[1]);

  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    vOut.push({
      x: vIn[0].x + (vIn[1].x - vIn[0].x) * t,
      y: vIn[0].y + (vIn[1].y - vIn[0].y) * t,
    });
  }
  return vOut;
}

/** Computes the 2-endpoint segment of a face given its outward normal direction index.
 * faceIdx: 0 = +u (right), 1 = -u (left), 2 = +v (top), 3 = -v (bottom).
 */
function getFaceEdge(
  b: RigidBody,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  faceIdx: number,
  applyFootScale: boolean
): [Vec2, Vec2] {
  const hw = applyFootScale && faceIdx === 3 ? b.hw * b.footScale : b.hw;
  if (faceIdx === 0) {
    const cx = b.x + ux * b.hw;
    const cy = b.y + uy * b.hw;
    return [
      { x: cx - vx * b.hh, y: cy - vy * b.hh },
      { x: cx + vx * b.hh, y: cy + vy * b.hh },
    ];
  }
  if (faceIdx === 1) {
    const cx = b.x - ux * b.hw;
    const cy = b.y - uy * b.hw;
    return [
      { x: cx + vx * b.hh, y: cy + vy * b.hh },
      { x: cx - vx * b.hh, y: cy - vy * b.hh },
    ];
  }
  if (faceIdx === 2) {
    const cx = b.x + vx * b.hh;
    const cy = b.y + vy * b.hh;
    return [
      { x: cx + ux * b.hw, y: cy + uy * b.hw },
      { x: cx - ux * b.hw, y: cy - uy * b.hw },
    ];
  }
  // bottom face (-v)
  const cx = b.x - vx * b.hh;
  const cy = b.y - vy * b.hh;
  return [
    { x: cx - ux * hw, y: cy - uy * hw },
    { x: cx + ux * hw, y: cy + uy * hw },
  ];
}

function findIncidentFace(
  inc: RigidBody,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  refNx: number,
  refNy: number
): [Vec2, Vec2] {
  const dots = [
    dot(ux, uy, refNx, refNy),
    dot(-ux, -uy, refNx, refNy),
    dot(vx, vy, refNx, refNy),
    dot(-vx, -vy, refNx, refNy),
  ];
  let bestIdx = 0;
  let minDot = dots[0];
  for (let i = 1; i < 4; i++) {
    if (dots[i] < minDot) {
      minDot = dots[i];
      bestIdx = i;
    }
  }
  return getFaceEdge(inc, ux, uy, vx, vy, bestIdx, true);
}

function buildManifold(a: RigidBody, b: RigidBody): Manifold | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  // Quick broadphase circle reject
  const radA = a.hw + a.hh;
  const radB = b.hw + b.hh;
  if (Math.abs(dx) > radA + radB || Math.abs(dy) > radA + radB) return null;

  const aAxes = getAxes(a.a);
  const bAxes = getAxes(b.a);

  const absR00 = Math.abs(dot(aAxes.ux, aAxes.uy, bAxes.ux, bAxes.uy));
  const absR01 = Math.abs(dot(aAxes.ux, aAxes.uy, bAxes.vx, bAxes.vy));
  const absR10 = Math.abs(dot(aAxes.vx, aAxes.vy, bAxes.ux, bAxes.uy));
  const absR11 = Math.abs(dot(aAxes.vx, aAxes.vy, bAxes.vx, bAxes.vy));

  const tAx = dot(dx, dy, aAxes.ux, aAxes.uy);
  const tAy = dot(dx, dy, aAxes.vx, aAxes.vy);

  // 1. A.u
  const sep0 = a.hw + b.hw * absR00 + b.hh * absR01 - Math.abs(tAx);
  if (sep0 <= 0) return null;
  // 2. A.v
  const sep1 = a.hh + b.hw * absR10 + b.hh * absR11 - Math.abs(tAy);
  if (sep1 <= 0) return null;

  const tBx = dot(dx, dy, bAxes.ux, bAxes.uy);
  const tBy = dot(dx, dy, bAxes.vx, bAxes.vy);

  // 3. B.u
  const sep2 = b.hw + a.hw * absR00 + a.hh * absR10 - Math.abs(tBx);
  if (sep2 <= 0) return null;
  // 4. B.v
  const sep3 = b.hh + a.hw * absR01 + a.hh * absR11 - Math.abs(tBy);
  if (sep3 <= 0) return null;

  // Choose minimum penetration axis with slight preference to first box to prevent axis flipping jitter
  let minPen = sep0;
  let axisIdx = 0;
  if (sep1 < minPen * 0.999) {
    minPen = sep1;
    axisIdx = 1;
  }
  if (sep2 < minPen * 0.96) {
    minPen = sep2;
    axisIdx = 2;
  }
  if (sep3 < minPen * 0.96) {
    minPen = sep3;
    axisIdx = 3;
  }

  // Normal pointing from A -> B
  let nx = 0;
  let ny = 0;
  let refIsA = true;
  let refSideNx = 0;
  let refSideNy = 0;
  let refSideExt = 0;
  let refFaceExt = 0;
  let refCenterX = 0;
  let refCenterY = 0;
  let incBody: RigidBody;
  let incAxes: { ux: number; uy: number; vx: number; vy: number };
  let refFaceIdx = 0;

  if (axisIdx === 0) {
    refIsA = true;
    const sign = tAx >= 0 ? 1 : -1;
    nx = aAxes.ux * sign;
    ny = aAxes.uy * sign;
    refFaceIdx = sign > 0 ? 0 : 1;
    refSideNx = aAxes.vx;
    refSideNy = aAxes.vy;
    refSideExt = a.hh;
    refFaceExt = a.hw;
    refCenterX = a.x;
    refCenterY = a.y;
    incBody = b;
    incAxes = bAxes;
  } else if (axisIdx === 1) {
    refIsA = true;
    const sign = tAy >= 0 ? 1 : -1;
    nx = aAxes.vx * sign;
    ny = aAxes.vy * sign;
    refFaceIdx = sign > 0 ? 2 : 3;
    refSideNx = aAxes.ux;
    refSideNy = aAxes.uy;
    refSideExt = a.hw;
    refFaceExt = a.hh;
    refCenterX = a.x;
    refCenterY = a.y;
    incBody = b;
    incAxes = bAxes;
  } else if (axisIdx === 2) {
    refIsA = false;
    const sign = tBx >= 0 ? 1 : -1;
    nx = bAxes.ux * sign; // currently A -> B direction; outward normal of B toward A is -nx, -ny
    ny = bAxes.uy * sign;
    refFaceIdx = sign > 0 ? 1 : 0;
    refSideNx = bAxes.vx;
    refSideNy = bAxes.vy;
    refSideExt = b.hh;
    refFaceExt = b.hw;
    refCenterX = b.x;
    refCenterY = b.y;
    incBody = a;
    incAxes = aAxes;
  } else {
    refIsA = false;
    const sign = tBy >= 0 ? 1 : -1;
    nx = bAxes.vx * sign;
    ny = bAxes.vy * sign;
    refFaceIdx = sign > 0 ? 3 : 2;
    refSideNx = bAxes.ux;
    refSideNy = bAxes.uy;
    refSideExt = b.hw;
    refFaceExt = b.hh;
    refCenterX = b.x;
    refCenterY = b.y;
    incBody = a;
    incAxes = aAxes;
  }

  // Outward normal of reference face
  const refNx = refIsA ? nx : -nx;
  const refNy = refIsA ? ny : -ny;

  // Apply subtle foot scaling when the bottom face of a quirky item is the reference face
  const refFootScale = refFaceIdx === 3 ? (refIsA ? a.footScale : b.footScale) : 1;
  const effectiveSideExt = refFaceIdx === 3 ? refSideExt * refFootScale : refSideExt;

  let incident: Vec2[] = findIncidentFace(
    incBody,
    incAxes.ux,
    incAxes.uy,
    incAxes.vx,
    incAxes.vy,
    refNx,
    refNy
  );

  const sideOffsetCenter = dot(refCenterX, refCenterY, refSideNx, refSideNy);
  incident = clipSegmentToLine(incident, -refSideNx, -refSideNy, -sideOffsetCenter + effectiveSideExt);
  if (incident.length < 2) return null;
  incident = clipSegmentToLine(incident, refSideNx, refSideNy, sideOffsetCenter + effectiveSideExt);
  if (incident.length < 2) return null;

  const refPlaneOffset = dot(refCenterX, refCenterY, refNx, refNy) + refFaceExt;
  const contacts: ContactPoint[] = [];

  for (let i = 0; i < incident.length; i++) {
    const pt = incident[i];
    const separation = dot(pt.x, pt.y, refNx, refNy) - refPlaneOffset;
    if (separation <= 0.35) {
      contacts.push({
        x: pt.x,
        y: pt.y,
        penetration: Math.max(0, -separation),
        rAx: pt.x - a.x,
        rAy: pt.y - a.y,
        rBx: pt.x - b.x,
        rBy: pt.y - b.y,
        massN: 0,
        massT: 0,
        jn: 0,
        jt: 0,
        restBias: 0,
      });
    }
  }

  if (contacts.length === 0) return null;

  return { a, b, nx, ny, contacts };
}

export function stepPhysics(
  blocks: Block[],
  dt: number,
  windStrength: number,
  onContacts: (events: ContactEvent[]) => void
): void {
  const subDt = dt / SUBSTEPS;
  const eventMap = new Map<string, ContactEvent>();
  const touchedIds = new Set<number>();
  const blockMap = new Map<number, Block>();
  for (const bl of blocks) blockMap.set(bl.id, bl);

  for (let s = 0; s < SUBSTEPS; s++) {
    // 1. Forces & integrate velocities
    for (const b of blocks) {
      if (b.ductTapeTimer > 0) {
        b.ductTapeTimer = Math.max(0, b.ductTapeTimer - subDt);
      }
      if (b.sleeping) {
        // Gentle wake check from significant wind on upper blocks
        const heightFactor = clamp(b.y / 520, 0, 1.35);
        if (Math.abs(windStrength) > 0.32 && heightFactor > 0.25 && b.windFactor > 0.7) {
          b.sleeping = false;
          b.sleepTimer = 0;
        } else {
          continue;
        }
      }

      // Gravity force applied at center-of-mass offset gives authentic quirky tipping torque!
      const c = Math.cos(b.a);
      const sn = Math.sin(b.a);
      const comWorldRx = b.comOffsetX * c - b.comOffsetY * sn;
      const gravityTorque = comWorldRx * (b.mass * GRAVITY);

      // Wind horizontal force scales with height above terrace
      const heightFactor = clamp((b.y + 40) / 560, 0, 1.6);
      const windForce = windStrength * 260 * heightFactor * b.windFactor;

      b.vy += GRAVITY * subDt;
      b.vx += windForce * b.invM * subDt;
      b.va += gravityTorque * b.invI * subDt;

      // Gentle air + contact rotational damping so stacks feel grounded
      const linDamp = Math.pow(0.92, subDt * 60 * 0.12);
      const angDamp = Math.pow(0.86, subDt * 60 * 0.18);
      b.vx *= linDamp;
      b.vy *= linDamp;
      b.va *= angDamp;

      // Clamp extreme velocities against tunneling
      b.vx = clamp(b.vx, -1200, 1200);
      b.vy = clamp(b.vy, -1250, 950);
      b.va = clamp(b.va, -10, 10);
    }

    // 1b. Soft duct-tape stabilization between perfectly dropped item and its parent
    for (const b of blocks) {
      if (b.gluedToId === null || b.ductTapeTimer <= 0) continue;
      const parent = blockMap.get(b.gluedToId);
      if (!parent) {
        b.gluedToId = null;
        continue;
      }
      const distSq = (b.x - parent.x) * (b.x - parent.x) + (b.y - parent.y) * (b.y - parent.y);
      const maxDist = (b.hh + parent.hh) * 1.38;
      if (distSq > maxDist * maxDist || Math.abs(b.a - parent.a) > 0.55) {
        b.gluedToId = null;
        b.ductTapeTimer = 0;
        continue;
      }
      // Subtle restoring spring aligning relative angle & horizontal drift
      if (!b.sleeping || !parent.sleeping) {
        const tapeStrength = clamp(b.ductTapeTimer / 6, 0.25, 1);
        const relA = b.a - parent.a;
        const torque = -relA * 180000 * tapeStrength - (b.va - parent.va) * 18000 * tapeStrength;
        b.va += torque * b.invI * subDt;
        parent.va -= torque * parent.invI * subDt * 0.35;

        const relVx = b.vx - parent.vx;
        const fx = -relVx * 22 * tapeStrength;
        b.vx += fx * subDt;
        parent.vx -= fx * subDt * 0.25;
      }
    }

    // 2. Build contact manifolds
    const manifolds: Manifold[] = [];
    for (let i = 0; i < blocks.length; i++) {
      const a = blocks[i];
      // Block vs Terrace floor
      if (a.y - (a.hw + a.hh) <= 4) {
        const m = buildManifold(TERRACE_BODY, a);
        if (m) {
          if (a.sleeping && !m.contacts.length) continue;
          manifolds.push(m);
        }
      }
      // Block vs Block
      for (let j = i + 1; j < blocks.length; j++) {
        const b = blocks[j];
        if (a.sleeping && b.sleeping) continue;
        const m = buildManifold(a, b);
        if (m) manifolds.push(m);
      }
    }

    // Wake sleeping bodies touched by moving bodies
    for (const m of manifolds) {
      const a = m.a;
      const b = m.b;
      if (!a.isStatic && a.sleeping && !b.sleeping) {
        const speedSq = b.vx * b.vx + b.vy * b.vy + b.va * b.va * 900;
        if (speedSq > 45) {
          const blk = blockMap.get(a.id);
          if (blk) {
            blk.sleeping = false;
            blk.sleepTimer = 0;
          }
        }
      }
      if (!b.isStatic && b.sleeping && !a.sleeping) {
        const speedSq = a.vx * a.vx + a.vy * a.vy + a.va * a.va * 900;
        if (speedSq > 45) {
          const blk = blockMap.get(b.id);
          if (blk) {
            blk.sleeping = false;
            blk.sleepTimer = 0;
          }
        }
      }
    }

    // Mark every dynamic body participating in a contact manifold as touched
    for (const m of manifolds) {
      if (!m.a.isStatic) touchedIds.add(m.a.id);
      if (!m.b.isStatic) touchedIds.add(m.b.id);
    }

    // 3. Prestep contact masses & restitution bias
    for (const m of manifolds) {
      const { a, b, nx, ny } = m;
      const tx = -ny;
      const ty = nx;
      const restitution = Math.min(a.restitution, b.restitution) + Math.max(a.restitution, b.restitution) * 0.25;

      for (const c of m.contacts) {
        const rACrossN = cross2(c.rAx, c.rAy, nx, ny);
        const rBCrossN = cross2(c.rBx, c.rBy, nx, ny);
        const kn = a.invM + b.invM + rACrossN * rACrossN * a.invI + rBCrossN * rBCrossN * b.invI;
        c.massN = kn > 0 ? 1 / kn : 0;

        const rACrossT = cross2(c.rAx, c.rAy, tx, ty);
        const rBCrossT = cross2(c.rBx, c.rBy, tx, ty);
        const kt = a.invM + b.invM + rACrossT * rACrossT * a.invI + rBCrossT * rBCrossT * b.invI;
        c.massT = kt > 0 ? 1 / kt : 0;

        const rvx = b.vx - b.va * c.rBy - (a.vx - a.va * c.rAy);
        const rvy = b.vy + b.va * c.rBx - (a.vy + a.va * c.rAx);
        const vn = rvx * nx + rvy * ny;

        // Only apply restitution bounce on real impacts so resting stacks never jitter
        if (vn < -75) {
          c.restBias = -restitution * vn;
        } else {
          c.restBias = 0;
        }

        // Record contact impacts across ALL substeps (not just s === 0) so drops never miss landing events
        if (vn < -10) {
          const speed = -vn;
          const key = `${b.id}:${a.id}`;
          const prev = eventMap.get(key);
          if (!prev || speed > prev.speed) {
            eventMap.set(key, {
              aId: b.id,
              bId: a.id,
              x: c.x,
              y: c.y,
              speed,
            });
          }
        }
      }
    }

    // 4. Sequential impulse velocity solver
    for (let iter = 0; iter < SOLVER_ITERS; iter++) {
      for (const m of manifolds) {
        const { a, b, nx, ny } = m;
        const tx = -ny;
        const ty = nx;
        const glued =
          !a.isStatic &&
          !b.isStatic &&
          ((blockMap.get(a.id)?.gluedToId === b.id && (blockMap.get(a.id)?.ductTapeTimer ?? 0) > 0) ||
            (blockMap.get(b.id)?.gluedToId === a.id && (blockMap.get(b.id)?.ductTapeTimer ?? 0) > 0));
        const mu = glued ? 1.45 : Math.sqrt(a.friction * b.friction);

        for (const c of m.contacts) {
          // Normal impulse
          const rvx = b.vx - b.va * c.rBy - (a.vx - a.va * c.rAy);
          const rvy = b.vy + b.va * c.rBx - (a.vy + a.va * c.rAx);
          const vn = rvx * nx + rvy * ny;

          let djn = (-vn + c.restBias) * c.massN;
          const oldJn = c.jn;
          c.jn = Math.max(oldJn + djn, 0);
          djn = c.jn - oldJn;

          const pnx = djn * nx;
          const pny = djn * ny;
          a.vx -= pnx * a.invM;
          a.vy -= pny * a.invM;
          a.va -= cross2(c.rAx, c.rAy, pnx, pny) * a.invI;
          b.vx += pnx * b.invM;
          b.vy += pny * b.invM;
          b.va += cross2(c.rBx, c.rBy, pnx, pny) * b.invI;

          // Tangent (Coulomb friction) impulse
          const rvx2 = b.vx - b.va * c.rBy - (a.vx - a.va * c.rAy);
          const rvy2 = b.vy + b.va * c.rBx - (a.vy + a.va * c.rAx);
          const vt = rvx2 * tx + rvy2 * ty;

          let djt = -vt * c.massT;
          const maxJt = mu * c.jn;
          const oldJt = c.jt;
          c.jt = clamp(oldJt + djt, -maxJt, maxJt);
          djt = c.jt - oldJt;

          const ptx = djt * tx;
          const pty = djt * ty;
          a.vx -= ptx * a.invM;
          a.vy -= pty * a.invM;
          a.va -= cross2(c.rAx, c.rAy, ptx, pty) * a.invI;
          b.vx += ptx * b.invM;
          b.vy += pty * b.invM;
          b.va += cross2(c.rBx, c.rBy, ptx, pty) * b.invI;
        }
      }
    }

    // 5. Integrate positions
    for (const b of blocks) {
      if (b.sleeping) continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.a += b.va * subDt;
    }

    // 6. Positional correction (Baumgarte-style separate pass to prevent jitter & sinking)
    for (const m of manifolds) {
      const { a, b, nx, ny } = m;
      const invMassSum = a.invM + b.invM;
      if (invMassSum === 0) continue;

      let maxPen = 0;
      for (const c of m.contacts) {
        if (c.penetration > maxPen) maxPen = c.penetration;
      }
      const corrMag = (Math.max(maxPen - POS_CORRECTION_SLOP, 0) / invMassSum) * POS_CORRECTION_PERCENT;
      const cx = nx * corrMag;
      const cy = ny * corrMag;

      a.x -= cx * a.invM;
      a.y -= cy * a.invM;
      b.x += cx * b.invM;
      b.y += cy * b.invM;
    }

    // 7. Sleep timer update
    for (const b of blocks) {
      if (b.sleeping) continue;
      const speedSq = b.vx * b.vx + b.vy * b.vy;
      if (speedSq < SLEEP_LINEAR_SQ && Math.abs(b.va) < SLEEP_ANGULAR && b.landed) {
        b.sleepTimer += subDt;
        if (b.sleepTimer >= SLEEP_TIME_REQ) {
          b.vx = 0;
          b.vy = 0;
          b.va = 0;
          b.sleeping = true;
        }
      } else {
        b.sleepTimer = 0;
      }
    }
  }

  // Mark every block that touched a surface or another block on any substep
  for (const id of touchedIds) {
    const blk = blockMap.get(id);
    if (blk) blk.landed = true;
  }
  const events = Array.from(eventMap.values());
  if (events.length > 0) {
    onContacts(events);
  }
}

/** Projects the highest Y world coordinate of a rotated block (including optional antenna boost). */
export function getBlockTopY(b: Block, includeBoost = false): number {
  const c = Math.abs(Math.cos(b.a));
  const s = Math.abs(Math.sin(b.a));
  const extentY = b.hw * s + b.hh * c;
  return b.y + extentY + (includeBoost ? b.signalBoostPx : 0);
}

/** Projects the lowest Y world coordinate of a rotated block. */
export function getBlockBottomY(b: Block): number {
  const c = Math.abs(Math.cos(b.a));
  const s = Math.abs(Math.sin(b.a));
  const extentY = b.hw * s + b.hh * c;
  return b.y - extentY;
}
