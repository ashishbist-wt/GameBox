import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  BOARD_HALF,
  BOARD_TOP_Y,
  COLOR_ORDER,
  FINISH_STEP,
  MAIN_RING,
  PLAYERS,
  STAR_INDICES,
  START_INDEX_TO_COLOR,
  TILE_SIZE,
  getHopWaypoints,
  getTileStackKey,
  gridToWorld,
  tokenWorldPos,
  type ColorId,
} from './board';
import {
  applyMove,
  applyRoll,
  chooseAIMove,
  commitTurnAdvance,
  createInitialState,
  findToken,
  finishRemaining,
  getCurrentPlayer,
  type AIDifficulty,
  type GameMode,
  type GameState,
  type TokenState,
} from './engine';
import {
  isMuted,
  setMuted,
  sfxCapture,
  sfxClick,
  sfxDiceClack,
  sfxDiceRoll,
  sfxForfeit,
  sfxHome,
  sfxHop,
  sfxSix,
  sfxVictory,
  unlockAudio,
} from './audio';
import {
  createCenterHomeTexture,
  createDieFaceTexture,
  createEntryArrowTexture,
  createMarbleTexture,
  createRugTexture,
  createStarTexture,
  createWoodTexture,
} from './textures';
import {
  cleanName,
  hasSeat,
  hostRoom,
  isValidCode,
  joinRoom,
  normalizeCode,
  savedHostRoom,
  type Room,
  type RoomEvent,
  type RoomHandlers,
  type RoomInfo,
} from './room';

// ── Persistent Stats ─────────────────────────────────────────────
const STATS_KEY = 'ludo3d:stats';
interface SavedStats {
  played: number;
  wins: number;
}
function loadStats(): SavedStats {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
    return { played: Number(raw.played) || 0, wins: Number(raw.wins) || 0 };
  } catch {
    return { played: 0, wins: 0 };
  }
}
function saveStats(s: SavedStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

// ── DOM Refs ─────────────────────────────────────────────────────
const canvas = document.getElementById('game') as HTMLCanvasElement;
const hud = document.getElementById('hud')!;
const turnSwatch = document.getElementById('turn-swatch')!;
const turnName = document.getElementById('turn-name')!;
const turnHint = document.getElementById('turn-hint')!;
const scoreStrip = document.getElementById('score-strip')!;
const toastEl = document.getElementById('toast')!;
const rollBtn = document.getElementById('roll-btn') as HTMLButtonElement;
const rollLabel = document.getElementById('roll-label')!;
const dieBadge = document.getElementById('die-badge')!;
const sixStreakEl = document.getElementById('six-streak')!;
const autoBtn = document.getElementById('auto-btn') as HTMLButtonElement;
const camBtn = document.getElementById('cam-btn') as HTMLButtonElement;
const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
const menuBtn = document.getElementById('menu-btn') as HTMLButtonElement;

const overlay = document.getElementById('overlay')!;
const modeChips = document.getElementById('mode-chips')!;
const colorChips = document.getElementById('color-chips')!;
const diffChips = document.getElementById('diff-chips')!;
const colorGroup = document.getElementById('color-group')!;
const diffGroup = document.getElementById('diff-group')!;
const statsLine = document.getElementById('stats-line')!;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;

const victoryOverlay = document.getElementById('victory')!;
const victoryTitle = document.getElementById('victory-title')!;
const victorySub = document.getElementById('victory-sub')!;
const podiumList = document.getElementById('podium-list')!;
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement;
const rematchBtn = document.getElementById('rematch-btn') as HTMLButtonElement;
const backMenuBtn = document.getElementById('back-menu-btn') as HTMLButtonElement;

const onlineGroup = document.getElementById('online-group')!;
const nameInput = document.getElementById('name-input') as HTMLInputElement;
const codeInput = document.getElementById('code-input') as HTMLInputElement;
const onlineNote = document.getElementById('online-note')!;
const lobby = document.getElementById('lobby')!;
const lobbyCode = document.getElementById('lobby-code')!;
const lobbyNote = document.getElementById('lobby-note')!;
const inviteRow = document.getElementById('invite-row')!;
const inviteLink = document.getElementById('invite-link') as HTMLInputElement;
const inviteBtn = document.getElementById('invite-btn') as HTMLButtonElement;
const seatList = document.getElementById('seat-list')!;
const botsBtn = document.getElementById('bots-btn') as HTMLButtonElement;
const lobbyStartBtn = document.getElementById('lobby-start-btn') as HTMLButtonElement;
const lobbyLeaveBtn = document.getElementById('lobby-leave-btn') as HTMLButtonElement;

const DIE_UNICODE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

// ── Setup State ──────────────────────────────────────────────────
let selectedMode: GameMode = '1p-ai';
let selectedColor: ColorId = 'red';
let selectedDiff: AIDifficulty = 'smart';
let autoMoveSingle = true;
let gameActive = false;
let keepPlayingAfterWinner = false;
let gameState: GameState = createInitialState({
  mode: selectedMode,
  humanColor: selectedColor,
  difficulty: selectedDiff,
});
let stats = loadStats();

// ── Online State ─────────────────────────────────────────────────
// In a room the board only replays events from the host; `roomInfo` is set while in one.
interface QueuedEvent {
  event: RoomEvent;
  after: GameState;
  seq: number;
}
let room: Room | null = null;
let roomInfo: RoomInfo | null = null;
let roomStatus: string | null = null;
let eventQueue: QueuedEvent[] = [];
let boardSeq = 0;
let awaitingHost = false;
let replaying = false;
let replayRun = 0;

/** Whether the person at this screen may roll or pick a token right now. */
function canAct(phase: 'roll' | 'choose'): boolean {
  if (!gameActive || gameState.phase !== phase || !getCurrentPlayer(gameState).isHuman) return false;
  return !roomInfo || (!awaitingHost && !roomStatus && eventQueue.length === 0);
}

function requestRoll(): void {
  if (!canAct('roll')) return;
  if (!roomInfo) {
    triggerRoll();
    return;
  }
  awaitingHost = true;
  room?.roll(boardSeq);
  updateHUD();
}

function requestMove(tokenId: string): void {
  if (!canAct('choose') || !gameState.movableIds.includes(tokenId)) return;
  if (!roomInfo) {
    triggerMove(tokenId);
    return;
  }
  awaitingHost = true;
  room?.move(tokenId, boardSeq);
  updateHUD();
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

// ── Three.js Scene Setup ─────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x28130c);
scene.fog = new THREE.FogExp2(0x28130c, 0.016);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

// Warm golden-hour courtyard lighting
const hemiLight = new THREE.HemisphereLight(0xfff1d6, 0x5c2c18, 0.92);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffdfb0, 1.55);
sunLight.position.set(14, 24, 15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 6;
sunLight.shadow.camera.far = 52;
const d = 14;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0xffa45b, 0.55);
rimLight.position.set(-16, 10, -14);
scene.add(rimLight);

const boardGlowLight = new THREE.PointLight(0xffcf7a, 0.9, 28, 1.5);
boardGlowLight.position.set(0, 4.8, 0);
scene.add(boardGlowLight);

// ── Shared Textures & Materials ──────────────────────────────────
const woodFrameTex = createWoodTexture('#5c3318', '#331a0b', 2, 2);
const woodTableTex = createWoodTexture('#452512', '#261308', 3, 3);
const marbleTex = createMarbleTexture();
const rugTex = createRugTexture();
const starTex = createStarTexture();
const centerTex = createCenterHomeTexture();

const brassMat = new THREE.MeshStandardMaterial({
  color: 0xe6b450,
  metalness: 0.82,
  roughness: 0.28,
});
const darkWoodMat = new THREE.MeshStandardMaterial({
  map: woodFrameTex,
  roughness: 0.52,
  metalness: 0.08,
});
const tableWoodMat = new THREE.MeshStandardMaterial({
  map: woodTableTex,
  roughness: 0.68,
  metalness: 0.05,
});

// ── Build Courtyard Environment & Board ──────────────────────────
const envGroup = new THREE.Group();
scene.add(envGroup);

// Courtyard floor & woven royal rug
const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ color: 0x381e15, roughness: 0.92 }),
);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = -1.6;
floorMesh.receiveShadow = true;
envGroup.add(floorMesh);

const rugMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 34),
  new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94 }),
);
rugMesh.rotation.x = -Math.PI / 2;
rugMesh.position.y = -1.56;
rugMesh.receiveShadow = true;
envGroup.add(rugMesh);

// Large carved courtyard table under the Ludo board + dice tray
const tableMesh = new THREE.Mesh(new RoundedBoxGeometry(20.6, 1.3, 24.4, 4, 0.22), tableWoodMat);
tableMesh.position.set(0, -0.78, 1.3);
tableMesh.receiveShadow = true;
tableMesh.castShadow = true;
envGroup.add(tableMesh);

// Subtle inlaid brass table strip
const tableTrim = new THREE.Mesh(new RoundedBoxGeometry(19.6, 0.06, 23.4, 2, 0.02), brassMat);
tableTrim.position.set(0, -0.14, 1.3);
envGroup.add(tableTrim);

// Decorative corner diyas (oil lamps) with softly flickering warm flames
const diyaFlames: THREE.Mesh[] = [];
const diyaPositions: Array<[number, number]> = [
  [-9.1, -9.6],
  [9.1, -9.6],
  [-9.1, 11.4],
  [9.1, 11.4],
];
const diyaClayMat = new THREE.MeshStandardMaterial({ color: 0xa44a24, roughness: 0.65 });
const flameGeo = new THREE.ConeGeometry(0.14, 0.42, 10);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
const flameCoreGeo = new THREE.SphereGeometry(0.08, 8, 8);
const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

for (const [dx, dz] of diyaPositions) {
  const diya = new THREE.Group();
  diya.position.set(dx, -0.11, dz);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.28, 0.24, 16), diyaClayMat);
  bowl.position.y = 0.12;
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  diya.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 8, 20), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  diya.add(rim);

  const oil = new THREE.Mesh(
    new THREE.CircleGeometry(0.37, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b1d06, roughness: 0.12, metalness: 0.2 }),
  );
  oil.rotation.x = -Math.PI / 2;
  oil.position.y = 0.21;
  diya.add(oil);

  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.y = 0.44;
  diya.add(flame);
  const core = new THREE.Mesh(flameCoreGeo, flameCoreMat);
  core.position.y = 0.34;
  diya.add(core);
  diyaFlames.push(flame);

  envGroup.add(diya);
}

// Floating warm golden dust motes
const moteCount = 70;
const motePositions = new Float32Array(moteCount * 3);
for (let i = 0; i < moteCount; i++) {
  motePositions[i * 3] = (Math.random() - 0.5) * 26;
  motePositions[i * 3 + 1] = 0.6 + Math.random() * 9.5;
  motePositions[i * 3 + 2] = (Math.random() - 0.5) * 26;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const moteMat = new THREE.PointsMaterial({
  color: 0xffe4a1,
  size: 0.11,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
const motes = new THREE.Points(moteGeo, moteMat);
scene.add(motes);

// ── Build Carved Ludo Board ──────────────────────────────────────
const boardGroup = new THREE.Group();
scene.add(boardGroup);

// Main board wooden body (16.4 x 16.4 outer frame surrounding 15x15 playable area)
const boardBase = new THREE.Mesh(new RoundedBoxGeometry(16.4, 0.42, 16.4, 3, 0.12), darkWoodMat);
boardBase.position.y = BOARD_TOP_Y - 0.21;
boardBase.receiveShadow = true;
boardBase.castShadow = true;
boardGroup.add(boardBase);

// Brass corner brackets
const cornerOffsets: Array<[number, number]> = [
  [-8.05, -8.05],
  [8.05, -8.05],
  [-8.05, 8.05],
  [8.05, 8.05],
];
for (const [cx, cz] of cornerOffsets) {
  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.46, 0.95, 2, 0.06), brassMat);
  cap.position.set(cx, BOARD_TOP_Y - 0.2, cz);
  cap.castShadow = true;
  boardGroup.add(cap);
}

// Recessed ivory playing slab base
const boardInset = new THREE.Mesh(
  new THREE.BoxGeometry(BOARD_HALF * 2 + 0.08, 0.04, BOARD_HALF * 2 + 0.08),
  new THREE.MeshStandardMaterial({ color: 0xc9ab79, roughness: 0.6 }),
);
boardInset.position.y = BOARD_TOP_Y - 0.02;
boardInset.receiveShadow = true;
boardGroup.add(boardInset);

const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.045, 0.06, TILE_SIZE - 0.045);
const regularTileMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.42, metalness: 0.04 });
const starTileMat = new THREE.MeshStandardMaterial({ map: starTex, roughness: 0.36, metalness: 0.08 });

const colorTileMats: Record<ColorId, THREE.MeshStandardMaterial> = {
  red: new THREE.MeshStandardMaterial({ color: PLAYERS.red.hex, roughness: 0.36, metalness: 0.08 }),
  green: new THREE.MeshStandardMaterial({ color: PLAYERS.green.hex, roughness: 0.36, metalness: 0.08 }),
  yellow: new THREE.MeshStandardMaterial({ color: PLAYERS.yellow.hex, roughness: 0.36, metalness: 0.08 }),
  blue: new THREE.MeshStandardMaterial({ color: PLAYERS.blue.hex, roughness: 0.36, metalness: 0.08 }),
};

const colorStartStarMats: Record<ColorId, THREE.MeshStandardMaterial> = {
  red: new THREE.MeshStandardMaterial({
    map: createStarTexture('#ef4444', '#7f1d1d', '#fde68a'),
    roughness: 0.34,
    metalness: 0.08,
  }),
  green: new THREE.MeshStandardMaterial({
    map: createStarTexture('#22c55e', '#14532d', '#fef9c3'),
    roughness: 0.34,
    metalness: 0.08,
  }),
  yellow: new THREE.MeshStandardMaterial({
    map: createStarTexture('#eab308', '#78350f', '#fffbeb'),
    roughness: 0.34,
    metalness: 0.08,
  }),
  blue: new THREE.MeshStandardMaterial({
    map: createStarTexture('#3b82f6', '#1e3a8a', '#fef08a'),
    roughness: 0.34,
    metalness: 0.08,
  }),
};

// Map entry indices to color for directional arrow decals
const entryColorByIndex = new Map<number, ColorId>();
for (const c of COLOR_ORDER) entryColorByIndex.set(PLAYERS[c].homeEntryIndex, c);

// Place the 52 main-ring tiles
MAIN_RING.forEach((cell, idx) => {
  const { x, z } = gridToWorld(cell.x, cell.z);
  const startColor = START_INDEX_TO_COLOR[idx];
  const entryColor = entryColorByIndex.get(idx);

  let mat = regularTileMat;
  let rotY = 0;
  if (startColor) {
    mat = colorStartStarMats[startColor];
  } else if (STAR_INDICES.has(idx)) {
    mat = starTileMat;
  } else if (entryColor) {
    mat = new THREE.MeshStandardMaterial({
      map: createEntryArrowTexture(PLAYERS[entryColor].css),
      roughness: 0.38,
      metalness: 0.05,
    });
    rotY = PLAYERS[entryColor].entryAngle;
  }

  const tile = new THREE.Mesh(tileGeo, mat);
  tile.position.set(x, BOARD_TOP_Y + 0.01, z);
  tile.rotation.y = rotY;
  tile.receiveShadow = true;
  boardGroup.add(tile);
});

// Place the 4 colored home lanes + 4 yards
for (const color of COLOR_ORDER) {
  const p = PLAYERS[color];

  // Home lane (5 tiles)
  for (const cell of p.homeLane) {
    const { x, z } = gridToWorld(cell.x, cell.z);
    const tile = new THREE.Mesh(tileGeo, colorTileMats[color]);
    tile.position.set(x, BOARD_TOP_Y + 0.012, z);
    tile.receiveShadow = true;
    boardGroup.add(tile);
  }

  // Yard outer colored frame (6x6 cells)
  const yc = gridToWorld(p.yardOrigin.x + 2.5, p.yardOrigin.z + 2.5);
  const yardOuter = new THREE.Mesh(
    new RoundedBoxGeometry(5.92, 0.14, 5.92, 2, 0.08),
    colorTileMats[color],
  );
  yardOuter.position.set(yc.x, BOARD_TOP_Y + 0.03, yc.z);
  yardOuter.receiveShadow = true;
  yardOuter.castShadow = true;
  boardGroup.add(yardOuter);

  // Yard inner cream marble court
  const yardInner = new THREE.Mesh(
    new RoundedBoxGeometry(4.35, 0.08, 4.35, 2, 0.08),
    new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.38 }),
  );
  yardInner.position.set(yc.x, BOARD_TOP_Y + 0.09, yc.z);
  yardInner.receiveShadow = true;
  boardGroup.add(yardInner);

  // Thin brass bezel inside the yard
  const yardRim = new THREE.Mesh(new RoundedBoxGeometry(4.5, 0.05, 4.5, 2, 0.05), brassMat);
  yardRim.position.set(yc.x, BOARD_TOP_Y + 0.075, yc.z);
  boardGroup.add(yardRim);

  // 4 circular recessed brass pedestals for yard tokens
  for (const slot of p.yardSlots) {
    const sp = gridToWorld(slot.x + 0.5, slot.z + 0.5);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 10, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(sp.x, BOARD_TOP_Y + 0.14, sp.z);
    boardGroup.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.41, 0.03, 24),
      new THREE.MeshStandardMaterial({ color: p.hex, roughness: 0.32, metalness: 0.1 }),
    );
    disc.position.set(sp.x, BOARD_TOP_Y + 0.132, sp.z);
    disc.receiveShadow = true;
    boardGroup.add(disc);
  }
}

// Center 3x3 royal home medallion
const centerMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2.96, 0.09, 2.96),
  new THREE.MeshStandardMaterial({ map: centerTex, roughness: 0.34, metalness: 0.12 }),
);
centerMesh.position.set(0, BOARD_TOP_Y + 0.025, 0);
centerMesh.receiveShadow = true;
boardGroup.add(centerMesh);

// Gold trim border around center home
const centerBorder = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.06, 3.08), brassMat);
centerBorder.position.set(0, BOARD_TOP_Y + 0.015, 0);
boardGroup.add(centerBorder);

// ── Build Dedicated Brass & Velvet Dice Tray (Front Center) ─────
const TRAY_POS = new THREE.Vector3(0, 0.0, 10.35);
const diceTrayGroup = new THREE.Group();
diceTrayGroup.position.copy(TRAY_POS);
scene.add(diceTrayGroup);

const trayOuter = new THREE.Mesh(new RoundedBoxGeometry(5.6, 0.34, 3.0, 3, 0.12), brassMat);
trayOuter.position.y = -0.02;
trayOuter.castShadow = true;
trayOuter.receiveShadow = true;
diceTrayGroup.add(trayOuter);

const trayVelvet = new THREE.Mesh(
  new RoundedBoxGeometry(5.1, 0.24, 2.52, 2, 0.08),
  new THREE.MeshStandardMaterial({ color: 0x3f0f1c, roughness: 0.94 }),
);
trayVelvet.position.y = 0.06;
trayVelvet.receiveShadow = true;
diceTrayGroup.add(trayVelvet);

// Glowing active-roll beacon ring on the dice tray
const dieBeaconMat = new THREE.MeshBasicMaterial({
  color: 0xfde047,
  transparent: true,
  opacity: 0.0,
  side: THREE.DoubleSide,
});
const dieBeacon = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 36), dieBeaconMat);
dieBeacon.rotation.x = -Math.PI / 2;
dieBeacon.position.y = 0.195;
diceTrayGroup.add(dieBeacon);

// ── Build Luxury Bevelled 3D Ivory Die ───────────────────────────
const DIE_SIZE = 1.12;
const DIE_REST_Y = 0.18 + DIE_SIZE / 2;
const dieGroup = new THREE.Group();
dieGroup.position.set(TRAY_POS.x, DIE_REST_Y, TRAY_POS.z);
scene.add(dieGroup);

const dieCore = new THREE.Mesh(
  new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 5, 0.16),
  new THREE.MeshStandardMaterial({ color: 0xf7eed8, roughness: 0.22, metalness: 0.05 }),
);
dieCore.castShadow = true;
dieCore.receiveShadow = true;
dieGroup.add(dieCore);

// Invisible slightly bigger hitbox for effortless clicking/tapping
const dieHitMesh = new THREE.Mesh(
  new THREE.BoxGeometry(DIE_SIZE * 1.6, DIE_SIZE * 1.6, DIE_SIZE * 1.6),
  new THREE.MeshBasicMaterial({ visible: false }),
);
dieHitMesh.userData = { type: 'die' };
dieGroup.add(dieHitMesh);

// 6 face planes mounted flush on the rounded ivory core (opposite faces sum to 7)
const faceGeo = new THREE.PlaneGeometry(DIE_SIZE * 0.84, DIE_SIZE * 0.84);
const faceSpecs: Array<{ value: number; pos: [number, number, number]; rot: [number, number, number] }> = [
  { value: 1, pos: [0, DIE_SIZE / 2 + 0.004, 0], rot: [-Math.PI / 2, 0, 0] }, // +Y
  { value: 6, pos: [0, -DIE_SIZE / 2 - 0.004, 0], rot: [Math.PI / 2, 0, 0] }, // -Y
  { value: 2, pos: [0, 0, DIE_SIZE / 2 + 0.004], rot: [0, 0, 0] },            // +Z
  { value: 5, pos: [0, 0, -DIE_SIZE / 2 - 0.004], rot: [0, Math.PI, 0] },     // -Z
  { value: 3, pos: [DIE_SIZE / 2 + 0.004, 0, 0], rot: [0, Math.PI / 2, 0] },  // +X
  { value: 4, pos: [-DIE_SIZE / 2 - 0.004, 0, 0], rot: [0, -Math.PI / 2, 0] },// -X
];
for (const spec of faceSpecs) {
  const mat = new THREE.MeshStandardMaterial({
    map: createDieFaceTexture(spec.value),
    roughness: 0.24,
    metalness: 0.05,
  });
  const plane = new THREE.Mesh(faceGeo, mat);
  plane.position.set(...spec.pos);
  plane.rotation.set(...spec.rot);
  dieGroup.add(plane);
}

/** Exact Euler rotation putting the rolled face straight up (+Y world). */
const DIE_FACE_QUAT: Record<number, THREE.Quaternion> = {
  1: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)),
  6: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)),
  2: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
  5: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
  3: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
  4: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)),
};

// ── Turned-Wood 3D Ludo Tokens (Goti) ────────────────────────────
const pawnProfile: THREE.Vector2[] = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.31, 0.0),
  new THREE.Vector2(0.31, 0.08),
  new THREE.Vector2(0.24, 0.14),
  new THREE.Vector2(0.14, 0.30),
  new THREE.Vector2(0.11, 0.48),
  new THREE.Vector2(0.17, 0.54),
  new THREE.Vector2(0.12, 0.60),
  new THREE.Vector2(0.19, 0.72),
  new THREE.Vector2(0.18, 0.82),
  new THREE.Vector2(0.10, 0.90),
  new THREE.Vector2(0.0, 0.92),
];
const pawnGeo = new THREE.LatheGeometry(pawnProfile, 24);
const trimRingGeo = new THREE.TorusGeometry(0.255, 0.028, 8, 20);
const collarRingGeo = new THREE.TorusGeometry(0.14, 0.022, 8, 18);
const selectRingGeo = new THREE.RingGeometry(0.34, 0.48, 28);
const hitCylGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.25, 12);

interface TokenVisual {
  id: string;
  color: ColorId;
  index: number;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  selectRing: THREE.Mesh;
  selectMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetScale: number;
  movable: boolean;
  isAnimating: boolean;
}

const tokenVisuals = new Map<string, TokenVisual>();
const tokensRoot = new THREE.Group();
scene.add(tokensRoot);

function clearTokenVisuals(): void {
  while (tokensRoot.children.length > 0) {
    tokensRoot.remove(tokensRoot.children[0]);
  }
  tokenVisuals.clear();
}

function getBaseYForStep(step: number): number {
  if (step < 0) return BOARD_TOP_Y + 0.145;
  if (step === FINISH_STEP) return BOARD_TOP_Y + 0.07;
  return BOARD_TOP_Y + 0.042;
}

function createTokenVisualsForState(state: GameState): void {
  clearTokenVisuals();

  for (const player of state.players) {
    const pal = PLAYERS[player.color];
    for (const token of player.tokens) {
      const group = new THREE.Group();

      const bodyMat = new THREE.MeshStandardMaterial({
        color: pal.hex,
        roughness: 0.24,
        metalness: 0.18,
        emissive: pal.hex,
        emissiveIntensity: 0.04,
      });

      const body = new THREE.Mesh(pawnGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const baseTrim = new THREE.Mesh(trimRingGeo, brassMat);
      baseTrim.rotation.x = Math.PI / 2;
      baseTrim.position.y = 0.08;
      group.add(baseTrim);

      const collar = new THREE.Mesh(collarRingGeo, brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.54;
      group.add(collar);

      const selectMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      });
      const selectRing = new THREE.Mesh(selectRingGeo, selectMat);
      selectRing.rotation.x = -Math.PI / 2;
      selectRing.position.y = 0.025;
      group.add(selectRing);

      const hitMesh = new THREE.Mesh(hitCylGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitMesh.position.y = 0.58;
      hitMesh.userData = { type: 'token', id: token.id };
      group.add(hitMesh);

      const wp = tokenWorldPos(token.color, token.index, token.step);
      const y = getBaseYForStep(token.step);
      group.position.set(wp.x, y, wp.z);
      tokensRoot.add(group);

      tokenVisuals.set(token.id, {
        id: token.id,
        color: token.color,
        index: token.index,
        group,
        bodyMat,
        selectRing,
        selectMat,
        hitMesh,
        currentPos: new THREE.Vector3(wp.x, y, wp.z),
        targetPos: new THREE.Vector3(wp.x, y, wp.z),
        targetScale: 1,
        movable: false,
        isAnimating: false,
      });
    }
  }
}

/** Smoothly arranges overlapping tokens on shared tiles so all remain visible & clickable. */
function layoutTokenTargets(snap = false): void {
  const buckets = new Map<string, TokenState[]>();
  for (const p of gameState.players) {
    for (const t of p.tokens) {
      const key = getTileStackKey(t.color, t.step);
      if (!key) continue;
      let arr = buckets.get(key);
      if (!arr) {
        arr = [];
        buckets.set(key, arr);
      }
      arr.push(t);
    }
  }

  for (const p of gameState.players) {
    for (const t of p.tokens) {
      const vis = tokenVisuals.get(t.id);
      if (!vis) continue;

      const base = tokenWorldPos(t.color, t.index, t.step);
      let ox = 0;
      let oz = 0;
      let sc = t.step === FINISH_STEP ? 0.78 : 1.0;

      const key = getTileStackKey(t.color, t.step);
      if (key) {
        const list = buckets.get(key) || [];
        const n = list.length;
        const i = list.indexOf(t);
        if (n === 2) {
          ox = i === 0 ? -0.22 : 0.22;
          oz = i === 0 ? -0.10 : 0.10;
          sc = 0.84;
        } else if (n === 3) {
          const ang = (i * Math.PI * 2) / 3 - Math.PI / 2;
          ox = Math.cos(ang) * 0.24;
          oz = Math.sin(ang) * 0.24;
          sc = 0.76;
        } else if (n >= 4) {
          const cols = Math.ceil(Math.sqrt(n));
          const row = Math.floor(i / cols);
          const col = i % cols;
          ox = (col - (cols - 1) / 2) * 0.34;
          oz = (row - (Math.ceil(n / cols) - 1) / 2) * 0.34;
          sc = 0.70;
        }
      }

      const y = getBaseYForStep(t.step);
      vis.targetPos.set(base.x + ox, y, base.z + oz);
      vis.targetScale = sc;
      if (snap && !vis.isAnimating) {
        vis.currentPos.copy(vis.targetPos);
        vis.group.position.copy(vis.targetPos);
        vis.group.scale.setScalar(sc);
      }
    }
  }
}

// ── Effects: Confetti & Shockwave Rings ──────────────────────────
interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}
const particles: Particle[] = [];
const confettiGeo = new THREE.BoxGeometry(0.14, 0.04, 0.18);

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}
const shockRings: ShockRing[] = [];
const shockGeo = new THREE.RingGeometry(0.28, 0.44, 32);

function spawnConfetti(origin: THREE.Vector3, count: number, paletteHex?: number): void {
  const colors = paletteHex
    ? [paletteHex, 0xfde047, 0xffffff, 0xf59e0b]
    : [0xef4444, 0x22c55e, 0xeab308, 0x3b82f6, 0xfde047, 0xffffff];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
    const mesh = new THREE.Mesh(confettiGeo, mat);
    mesh.position.copy(origin).add(new THREE.Vector3(0, 0.7, 0));
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.6 + Math.random() * 4.2;
    particles.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + Math.random() * 4.2, Math.sin(angle) * speed),
      rotVel: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
      life: 0,
      maxLife: 1.0 + Math.random() * 0.7,
    });
    scene.add(mesh);
  }
}

function spawnShockRing(x: number, y: number, z: number, colorHex: number): void {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(shockGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y + 0.06, z);
  scene.add(mesh);
  shockRings.push({ mesh, mat, life: 0, maxLife: 0.55 });
}

// ── Active Animations ────────────────────────────────────────────
interface ActiveAnim {
  update: (dt: number) => boolean; // returns true when finished
}
const activeAnims: ActiveAnim[] = [];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    let elapsed = 0;
    activeAnims.push({
      update(dt) {
        elapsed += dt * 1000;
        if (elapsed >= ms) {
          resolve();
          return true;
        }
        return false;
      },
    });
  });
}

function animateDiceTumble(targetValue: number): Promise<void> {
  return new Promise((resolve) => {
    const startX = TRAY_POS.x + (Math.random() - 0.5) * 1.4;
    const endX = TRAY_POS.x + (Math.random() - 0.5) * 0.9;
    const endZ = TRAY_POS.z + (Math.random() - 0.5) * 0.45;
    const startZ = TRAY_POS.z + (Math.random() - 0.5) * 0.4;

    const startQuat = dieGroup.quaternion.clone();
    const targetQuat = DIE_FACE_QUAT[targetValue].clone();
    // Add slight random yaw around vertical Y so the die looks naturally tossed
    const yawQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      (Math.random() - 0.5) * 0.45,
    );
    const finalQuat = yawQuat.multiply(targetQuat);

    const spinAxis = new THREE.Vector3(
      0.6 + Math.random() * 0.8,
      0.4 + Math.random() * 0.8,
      0.6 + Math.random() * 0.8,
    ).normalize();
    const totalSpin = Math.PI * 2 * (3 + Math.floor(Math.random() * 2));

    let t = 0;
    const duration = 0.86;
    let bounce1 = false;
    let bounce2 = false;

    sfxDiceRoll();

    activeAnims.push({
      update(dt) {
        t += dt;
        const u = Math.min(1, t / duration);

        // Smooth horizontal glide inside the velvet tray
        const easeOut = 1 - Math.pow(1 - u, 3);
        dieGroup.position.x = THREE.MathUtils.lerp(startX, endX, easeOut);
        dieGroup.position.z = THREE.MathUtils.lerp(startZ, endZ, easeOut);

        // Realistic parabolic toss + 2 damped bounces
        let h = 0;
        if (u < 0.56) {
          const v = u / 0.56;
          h = Math.sin(v * Math.PI) * 3.3;
        } else if (u < 0.82) {
          if (!bounce1) {
            bounce1 = true;
            sfxDiceClack(0.95);
          }
          const v = (u - 0.56) / 0.26;
          h = Math.sin(v * Math.PI) * 0.95;
        } else {
          if (!bounce2) {
            bounce2 = true;
            sfxDiceClack(0.45);
          }
          const v = (u - 0.82) / 0.18;
          h = Math.sin(v * Math.PI) * 0.28;
        }
        dieGroup.position.y = DIE_REST_Y + h;

        // Spin quickly early, settle smoothly onto the exact rolled face
        if (u < 0.72) {
          const spinProg = 1 - Math.pow(1 - u / 0.72, 2);
          const qSpin = new THREE.Quaternion().setFromAxisAngle(spinAxis, spinProg * totalSpin);
          dieGroup.quaternion.copy(startQuat).premultiply(qSpin);
        } else {
          const settleU = (u - 0.72) / 0.28;
          const sEase = 1 - Math.pow(1 - settleU, 3);
          dieGroup.quaternion.slerp(finalQuat, Math.max(0.18, sEase));
        }

        if (u >= 1) {
          dieGroup.position.set(endX, DIE_REST_Y, endZ);
          dieGroup.quaternion.copy(finalQuat);
          spawnShockRing(endX, 0.19, endZ, targetValue === 6 ? 0xfde047 : 0xffffff);
          resolve();
          return true;
        }
        return false;
      },
    });
  });
}

function animateTokenHops(
  vis: TokenVisual,
  waypoints: Array<{ x: number; z: number }>,
  endY: number,
  isYardExit: boolean,
): Promise<void> {
  return new Promise((resolve) => {
    vis.isAnimating = true;
    let wpIdx = 0;
    let hopT = 0;
    const hopDur = isYardExit ? 0.34 : 0.19;
    let fromX = vis.group.position.x;
    let fromY = vis.group.position.y;
    let fromZ = vis.group.position.z;

    activeAnims.push({
      update(dt) {
        hopT += dt;
        const u = Math.min(1, hopT / hopDur);
        const target = waypoints[wpIdx];
        const toY = wpIdx === waypoints.length - 1 ? endY : BOARD_TOP_Y + 0.042;
        const arcHeight = isYardExit ? 1.65 : 0.85;

        const x = THREE.MathUtils.lerp(fromX, target.x, u);
        const z = THREE.MathUtils.lerp(fromZ, target.z, u);
        const y = THREE.MathUtils.lerp(fromY, toY, u) + Math.sin(u * Math.PI) * arcHeight;
        vis.group.position.set(x, y, z);

        // Playful squash-and-stretch
        const stretch = 1 + Math.sin(u * Math.PI) * 0.16;
        vis.group.scale.set(
          vis.targetScale * (1 / Math.sqrt(stretch)),
          vis.targetScale * stretch,
          vis.targetScale * (1 / Math.sqrt(stretch)),
        );

        if (u >= 1) {
          sfxHop(wpIdx);
          fromX = target.x;
          fromY = toY;
          fromZ = target.z;
          wpIdx += 1;
          hopT = 0;
          if (wpIdx >= waypoints.length) {
            vis.isAnimating = false;
            vis.currentPos.set(fromX, fromY, fromZ);
            vis.group.scale.setScalar(vis.targetScale);
            resolve();
            return true;
          }
        }
        return false;
      },
    });
  });
}

function animateCapturedFlyback(vis: TokenVisual, dest: { x: number; z: number }): Promise<void> {
  return new Promise((resolve) => {
    vis.isAnimating = true;
    const startX = vis.group.position.x;
    const startY = vis.group.position.y;
    const startZ = vis.group.position.z;
    const endY = BOARD_TOP_Y + 0.145;
    let t = 0;
    const dur = 0.52;

    activeAnims.push({
      update(dt) {
        t += dt;
        const u = Math.min(1, t / dur);
        const x = THREE.MathUtils.lerp(startX, dest.x, u);
        const z = THREE.MathUtils.lerp(startZ, dest.z, u);
        const y = THREE.MathUtils.lerp(startY, endY, u) + Math.sin(u * Math.PI) * 4.2;
        vis.group.position.set(x, y, z);
        vis.group.rotation.x = u * Math.PI * 4;
        vis.group.rotation.z = u * Math.PI * 2;
        if (u >= 1) {
          vis.group.rotation.set(0, 0, 0);
          vis.currentPos.set(dest.x, endY, dest.z);
          vis.isAnimating = false;
          resolve();
          return true;
        }
        return false;
      },
    });
  });
}

// ── Camera Orbit & Presets ───────────────────────────────────────
type CamPreset = 'iso' | 'top' | 'low';
let camPreset: CamPreset = 'iso';
let targetAzimuth = 0.0;
let targetPolar = 0.68;
let targetRadius = 26.8;
let camAzimuth = 0.0;
let camPolar = 0.68;
let camRadius = 26.8;
const camTarget = new THREE.Vector3(0, 0.2, 1.35);

function applyCamPreset(preset: CamPreset): void {
  camPreset = preset;
  if (preset === 'iso') {
    targetAzimuth = 0.0;
    targetPolar = 0.68;
    targetRadius = 26.8;
    camBtn.textContent = '3D';
  } else if (preset === 'top') {
    targetAzimuth = 0.0;
    targetPolar = 0.09;
    targetRadius = 28.5;
    camBtn.textContent = 'TOP';
  } else {
    targetAzimuth = 0.34;
    targetPolar = 0.96;
    targetRadius = 25.0;
    camBtn.textContent = 'LOW';
  }
}

function updateCamera(dt: number, elapsed: number): void {
  // Subtle cinematic sway on title screen
  const menuSway = !gameActive ? Math.sin(elapsed * 0.22) * 0.24 : 0;
  const lerpK = 1 - Math.exp(-dt * 6.5);
  camAzimuth = THREE.MathUtils.lerp(camAzimuth, targetAzimuth + menuSway, lerpK);
  camPolar = THREE.MathUtils.lerp(camPolar, targetPolar, lerpK);
  camRadius = THREE.MathUtils.lerp(camRadius, targetRadius, lerpK);

  // Pull slightly farther back on narrow portrait screens so full board + dice stay visible
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const portraitBoost = aspect < 1.0 ? (1.0 - aspect) * 16.5 : 0;
  const r = camRadius + portraitBoost;

  const sinP = Math.sin(camPolar);
  camera.position.set(
    camTarget.x + Math.sin(camAzimuth) * sinP * r,
    camTarget.y + Math.cos(camPolar) * r,
    camTarget.z + Math.cos(camAzimuth) * sinP * r,
  );
  camera.lookAt(camTarget);
}

// ── UI Helpers ───────────────────────────────────────────────────
let toastTimer: number | null = null;
function showToast(msg: string, duration = 1800): void {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.add('hidden');
  }, duration);
}

function refreshStatsLine(): void {
  if (stats.played === 0) {
    statsLine.textContent = '';
    return;
  }
  statsLine.textContent = `Device record: ${stats.wins} win${stats.wins === 1 ? '' : 's'} / ${stats.played} match${
    stats.played === 1 ? '' : 'es'
  }`;
}

function updateHUD(): void {
  const player = getCurrentPlayer(gameState);
  const pal = PLAYERS[player.color];
  turnSwatch.style.background = pal.css;
  turnSwatch.style.color = pal.css;
  turnName.textContent = roomInfo && player.isHuman ? 'Your Turn' : `${player.label}'s Turn`;
  const waitingText = roomInfo ? 'Waiting for them to play' : 'Thinking...';

  if (gameState.phase === 'roll') {
    turnHint.textContent = player.isHuman ? 'Tap the die or press Space to roll' : waitingText;
  } else if (gameState.phase === 'rolling') {
    turnHint.textContent = `Rolling...`;
  } else if (gameState.phase === 'choose') {
    turnHint.textContent = player.isHuman
      ? `Rolled ${gameState.diceValue} — tap a glowing token`
      : `Rolled ${gameState.diceValue} — choosing move...`;
  } else if (gameState.phase === 'moving') {
    turnHint.textContent = `Moving ${gameState.diceValue}...`;
  } else {
    turnHint.textContent = 'Match finished';
  }

  if (roomStatus) turnHint.textContent = roomStatus;

  dieBadge.textContent = DIE_UNICODE[gameState.diceValue] || '⚅';

  const canHumanRoll = canAct('roll');
  rollBtn.disabled = !canHumanRoll;
  rollBtn.classList.toggle('pulse', canHumanRoll);
  rollLabel.textContent = canHumanRoll
    ? 'ROLL DICE'
    : gameState.phase === 'choose' && player.isHuman
      ? 'PICK TOKEN'
      : player.isHuman
        ? 'ROLLING...'
        : roomInfo
          ? 'WAITING'
          : 'AI TURN';

  if (gameState.consecutiveSixes > 0 && gameState.phase !== 'gameover') {
    sixStreakEl.classList.remove('hidden');
    sixStreakEl.textContent = `${'6'.repeat(gameState.consecutiveSixes)} 🔥`;
  } else {
    sixStreakEl.classList.add('hidden');
  }

  // Score strip (shows home progress & rank badges)
  scoreStrip.innerHTML = gameState.players
    .map((p, idx) => {
      const pp = PLAYERS[p.color];
      const active = idx === gameState.currentIndex && gameState.phase !== 'gameover';
      const done = p.rank !== null;
      const badge = done ? `#${p.rank}` : `${p.finishedCount}/4`;
      return `<div class="score-chip${active ? ' active' : ''}${done ? ' done' : ''}">
        <i style="background:${pp.css}"></i>
        <span>${escapeHtml(roomInfo ? p.label : pp.name)}</span>
        <small>${badge}</small>
      </div>`;
    })
    .join('');

  // Highlight movable tokens for human turn
  const movableSet = new Set(canAct('choose') ? gameState.movableIds : []);
  for (const vis of tokenVisuals.values()) {
    vis.movable = movableSet.has(vis.id);
  }
}

// ── Victory / Podium Overlay ─────────────────────────────────────
function showVictoryModal(winnerColor: ColorId, allowContinue: boolean): void {
  const winner = gameState.players.find((p) => p.color === winnerColor)!;
  const wp = PLAYERS[winnerColor];
  victoryTitle.innerHTML = `<span style="color:${wp.css}">${escapeHtml(winner.label)}</span> Wins!`;
  victorySub.textContent = allowContinue
    ? `${wp.name} got all 4 tokens home first! Keep playing for 2nd & 3rd or start a rematch.`
    : 'All players have finished the royal race.';

  const ordered = [...gameState.players].sort((a, b) => {
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return b.finishedCount - a.finishedCount;
  });

  const medals = ['🥇', '🥈', '🥉', '4️⃣'];
  podiumList.innerHTML = ordered
    .map((p, idx) => {
      const pp = PLAYERS[p.color];
      const isWinner = p.color === winnerColor;
      return `<li class="podium-item${isWinner ? ' winner' : ''}">
        <span class="podium-left">
          <span class="podium-medal">${medals[idx] || idx + 1}</span>
          <span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${pp.css}"></span>
          <span>${escapeHtml(p.label)}</span>
        </span>
        <span class="podium-stats">${p.finishedCount}/4 home · ${p.captures} cut${p.captures === 1 ? '' : 's'}</span>
      </li>`;
    })
    .join('');

  continueBtn.classList.toggle('hidden', !allowContinue);
  rematchBtn.classList.toggle('hidden', roomInfo !== null && !roomInfo.isHost);
  backMenuBtn.textContent = roomInfo ? 'Room' : 'Setup';
  if (roomInfo && !roomInfo.isHost) victorySub.textContent = 'Waiting for the host to start the next match.';
  victoryOverlay.classList.remove('hidden');
  sfxVictory();
  spawnConfetti(new THREE.Vector3(0, 0.8, 0), 90);
}

// ── Turn Flow Controller ─────────────────────────────────────────
let turnToken = 0; // incremented on restart/menu to cancel pending async steps

async function startMatch(): Promise<void> {
  unlockAudio();
  sfxClick();
  turnToken += 1;
  keepPlayingAfterWinner = false;
  gameActive = true;

  gameState = createInitialState({
    mode: selectedMode,
    humanColor: selectedColor,
    difficulty: selectedDiff,
  });
  countMatchPlayed();
  showBoard();

  const first = getCurrentPlayer(gameState);
  showToast(`${first.label} goes first!`, 1500);
  if (!first.isHuman) {
    scheduleAITurn();
  }
}

function countMatchPlayed(): void {
  stats.played += 1;
  saveStats(stats);
  refreshStatsLine();
}

/** Puts `gameState` on the table, replacing whatever was there. */
function showBoard(): void {
  overlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  hud.classList.remove('hidden');

  createTokenVisualsForState(gameState);
  layoutTokenTargets(true);
  dieGroup.position.set(TRAY_POS.x, DIE_REST_Y, TRAY_POS.z);
  dieGroup.quaternion.copy(DIE_FACE_QUAT[gameState.diceValue]);
  updateHUD();
}

async function scheduleAITurn(): Promise<void> {
  if (roomInfo) return; // the host plays the bots
  const token = turnToken;
  await waitMs(650);
  if (token !== turnToken || !gameActive || gameState.phase === 'gameover') return;
  const current = getCurrentPlayer(gameState);
  if (current.isHuman) return;

  if (gameState.phase === 'roll') {
    await triggerRoll();
  }
}

async function triggerRoll(forcedValue?: number): Promise<void> {
  if (!gameActive || gameState.phase !== 'roll') return;
  const token = turnToken;
  const player = getCurrentPlayer(gameState);

  gameState.phase = 'rolling';
  updateHUD();

  const outcome = applyRoll(gameState, forcedValue);
  await animateDiceTumble(outcome.value);
  if (token !== turnToken) return;

  if (outcome.forfeitedTripleSix) {
    sfxForfeit();
    showToast(`${player.label} rolled three 6s — turn forfeited!`, 2100);
    await waitMs(1250);
    if (token !== turnToken) return;
    commitTurnAdvance(gameState, outcome.nextPlayerIndex);
    updateHUD();
    const next = getCurrentPlayer(gameState);
    if (!next.isHuman) scheduleAITurn();
    return;
  }

  if (outcome.value === 6) {
    sfxSix();
    showToast(`${player.label} rolled a 6! Bonus roll!`, 1400);
  }

  if (outcome.skippedNoMove) {
    showToast(`${player.label} rolled ${outcome.value} — no legal moves`, 1500);
    await waitMs(1050);
    if (token !== turnToken) return;
    commitTurnAdvance(gameState, outcome.nextPlayerIndex);
    updateHUD();
    const next = getCurrentPlayer(gameState);
    if (!next.isHuman) scheduleAITurn();
    return;
  }

  gameState.phase = 'choose';
  updateHUD();

  if (roomInfo) return; // the move arrives as its own event

  if (!player.isHuman) {
    await waitMs(520);
    if (token !== turnToken) return;
    const pick = chooseAIMove(gameState);
    if (pick) await triggerMove(pick);
    return;
  }

  await autoPickToken();
}

/** Human convenience: with auto-move ON, plays a move that involves no real choice. */
async function autoPickToken(): Promise<void> {
  const token = turnToken;
  const seq = boardSeq;
  // Tokens still in the yard all exit to the same tile, so any of them will do.
  const movableTokens = gameState.movableIds
    .map((id) => findToken(gameState, id))
    .filter((t): t is TokenState => t !== null);
  const allInYard = movableTokens.length > 0 && movableTokens.every((t) => t.step < 0);

  if (autoMoveSingle && (movableTokens.length === 1 || allInYard)) {
    await waitMs(380);
    if (token !== turnToken || seq !== boardSeq || gameState.phase !== 'choose') return;
    if (roomInfo) requestMove(movableTokens[0].id);
    else await triggerMove(movableTokens[0].id);
  }
}

async function triggerMove(tokenId: string, endMatch = false): Promise<void> {
  if (!gameActive || gameState.phase !== 'choose') return;
  if (!gameState.movableIds.includes(tokenId)) return;

  const tokenGuard = turnToken;
  const mover = getCurrentPlayer(gameState);
  const tk = mover.tokens.find((t) => t.id === tokenId);
  const vis = tokenVisuals.get(tokenId);
  if (!tk || !vis) return;

  const fromStep = tk.step;
  const result = applyMove(gameState, tokenId);
  if (!result) return;

  gameState.phase = 'moving';
  gameState.movableIds = [];
  updateHUD();

  // Hop step-by-step along the board
  const waypoints = getHopWaypoints(tk.color, tk.index, fromStep, result.toStep);
  const endY = getBaseYForStep(result.toStep);
  await animateTokenHops(vis, waypoints, endY, fromStep < 0);
  if (tokenGuard !== turnToken) return;

  // Handle captures!
  if (result.captured.length > 0) {
    sfxCapture();
    const wp = tokenWorldPos(tk.color, tk.index, result.toStep);
    spawnShockRing(wp.x, BOARD_TOP_Y + 0.04, wp.z, PLAYERS[tk.color].hex);
    spawnConfetti(new THREE.Vector3(wp.x, BOARD_TOP_Y + 0.1, wp.z), 26, PLAYERS[result.captured[0].color].hex);
    const names = result.captured.map((c) => PLAYERS[c.color].name).join(' & ');
    showToast(`${mover.label} cut ${names}! Bonus turn!`, 1900);

    await Promise.all(
      result.captured.map((opp) => {
        const oppVis = tokenVisuals.get(opp.id);
        const dest = tokenWorldPos(opp.color, opp.index, -1);
        return oppVis ? animateCapturedFlyback(oppVis, dest) : Promise.resolve();
      }),
    );
    if (tokenGuard !== turnToken) return;
  }

  // Handle home arrival celebration!
  if (result.reachedHome) {
    sfxHome();
    const wp = tokenWorldPos(tk.color, tk.index, FINISH_STEP);
    spawnConfetti(new THREE.Vector3(wp.x, BOARD_TOP_Y + 0.25, wp.z), 48, PLAYERS[tk.color].hex);
    spawnShockRing(wp.x, BOARD_TOP_Y + 0.08, wp.z, 0xfde047);
    if (!result.playerFinished) {
      showToast(`${mover.label} got a token home! (${mover.finishedCount}/4)`, 1800);
    }
  }

  // Re-layout any shared stacks smoothly
  layoutTokenTargets(false);

  // Player finished all 4 tokens
  if (result.playerFinished) {
    if (mover.isHuman && result.rankAssigned === 1) {
      stats.wins += 1;
      saveStats(stats);
      refreshStatsLine();
    }

    if (endMatch) finishRemaining(gameState);
    const showFirstWinModal = !roomInfo && result.rankAssigned === 1 && !keepPlayingAfterWinner && !result.matchEnded;
    if (result.matchEnded || endMatch) {
      gameState.phase = 'gameover';
      updateHUD();
      await waitMs(450);
      if (tokenGuard !== turnToken) return;
      showVictoryModal(gameState.rankings[0], false);
      return;
    }
    if (showFirstWinModal) {
      commitTurnAdvance(gameState, result.nextPlayerIndex);
      updateHUD();
      await waitMs(450);
      if (tokenGuard !== turnToken) return;
      showVictoryModal(mover.color, true);
      return;
    }
    showToast(`${mover.label} finished #${result.rankAssigned}!`, 2100);
  } else if (result.bonusReason === 'six' && !result.captured.length && !result.reachedHome) {
    // brief natural pause on extra roll
    await waitMs(180);
  }

  commitTurnAdvance(gameState, result.nextPlayerIndex);
  updateHUD();

  const nextPlayer = getCurrentPlayer(gameState);
  if (!nextPlayer.isHuman) {
    scheduleAITurn();
  }
}

// ── Raycasting & Pointer Orbit Controls ──────────────────────────
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let isDragging = false;
let dragMoved = false;
let dragStartX = 0;
let dragStartY = 0;
let lastPointerX = 0;
let lastPointerY = 0;

function pickInteractive(clientX: number, clientY: number): THREE.Object3D | null {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  const targets: THREE.Object3D[] = [];
  if (canAct('roll')) {
    targets.push(dieHitMesh);
  }
  if (canAct('choose')) {
    for (const id of gameState.movableIds) {
      const vis = tokenVisuals.get(id);
      if (vis) targets.push(vis.hitMesh);
    }
  }
  if (targets.length === 0) return null;
  const hits = raycaster.intersectObjects(targets, false);
  return hits.length > 0 ? hits[0].object : null;
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  isDragging = true;
  dragMoved = false;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDragging) {
    if (gameActive) {
      const hit = pickInteractive(e.clientX, e.clientY);
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    }
    return;
  }
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;

  if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 6) {
    dragMoved = true;
  }
  if (dragMoved && gameActive) {
    targetAzimuth -= dx * 0.0065;
    targetPolar = THREE.MathUtils.clamp(targetPolar - dy * 0.0055, 0.09, 1.18);
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (!dragMoved && gameActive) {
    const hit = pickInteractive(e.clientX, e.clientY);
    if (hit) {
      if (hit.userData.type === 'die') {
        requestRoll();
      } else if (hit.userData.type === 'token' && typeof hit.userData.id === 'string') {
        sfxClick();
        requestMove(hit.userData.id);
      }
    }
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    targetRadius = THREE.MathUtils.clamp(targetRadius + e.deltaY * 0.015, 16, 38);
  },
  { passive: false },
);

// ── Keyboard Shortcuts ───────────────────────────────────────────
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || !lobby.classList.contains('hidden')) return;
  if (!gameActive) {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (!overlay.classList.contains('hidden') && selectedMode !== 'online') startMatch();
    }
    return;
  }
  const player = getCurrentPlayer(gameState);
  if (!player.isHuman) return;

  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (gameState.phase === 'roll') {
      requestRoll();
    } else if (gameState.phase === 'choose' && gameState.movableIds.length === 1) {
      requestMove(gameState.movableIds[0]);
    }
  } else if (e.key >= '1' && e.key <= '4' && gameState.phase === 'choose') {
    const idx = Number(e.key) - 1;
    const candidate = player.tokens[idx];
    if (candidate && gameState.movableIds.includes(candidate.id)) {
      sfxClick();
      requestMove(candidate.id);
    }
  } else if (e.key.toLowerCase() === 'c') {
    cycleCamera();
  }
});

function cycleCamera(): void {
  sfxClick();
  const next: CamPreset = camPreset === 'iso' ? 'top' : camPreset === 'top' ? 'low' : 'iso';
  applyCamPreset(next);
}

// ── UI Event Wiring ──────────────────────────────────────────────
function updateSetupVisibility(): void {
  const online = selectedMode === 'online';
  diffGroup.classList.toggle('hidden', online || selectedMode === '2p-pass' || selectedMode === '4p-pass');
  colorGroup.classList.toggle('hidden', online || selectedMode === '4p-pass');
  onlineGroup.classList.toggle('hidden', !online);
  startBtn.textContent = !online ? 'Start Match' : codeInput.value ? 'Join Room' : 'Create Room';
}

function selectMode(mode: GameMode): void {
  selectedMode = mode;
  modeChips
    .querySelectorAll<HTMLElement>('.chip')
    .forEach((el) => el.classList.toggle('active', el.dataset.mode === mode));
  updateSetupVisibility();
}

modeChips.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-mode]') as HTMLButtonElement | null;
  if (!btn) return;
  sfxClick();
  selectMode(btn.dataset.mode as GameMode);
});

colorChips.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-color]') as HTMLButtonElement | null;
  if (!btn) return;
  sfxClick();
  selectedColor = btn.dataset.color as ColorId;
  colorChips.querySelectorAll('.color-chip').forEach((el) => el.classList.toggle('active', el === btn));
});

diffChips.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-diff]') as HTMLButtonElement | null;
  if (!btn) return;
  sfxClick();
  selectedDiff = btn.dataset.diff as AIDifficulty;
  diffChips.querySelectorAll('.chip').forEach((el) => el.classList.toggle('active', el === btn));
});

startBtn.addEventListener('click', () => {
  if (selectedMode === 'online') enterRoom();
  else startMatch();
});
rollBtn.addEventListener('click', () => {
  unlockAudio();
  requestRoll();
});
autoBtn.addEventListener('click', () => {
  sfxClick();
  autoMoveSingle = !autoMoveSingle;
  autoBtn.classList.toggle('active', autoMoveSingle);
  showToast(autoMoveSingle ? 'Auto-move single token: ON' : 'Auto-move: OFF', 1200);
});
camBtn.addEventListener('click', cycleCamera);
muteBtn.textContent = isMuted() ? '🔇' : '🔊';
muteBtn.addEventListener('click', () => {
  const next = !isMuted();
  setMuted(next);
  muteBtn.textContent = next ? '🔇' : '🔊';
  if (!next) sfxClick();
});
function showSetup(): void {
  turnToken += 1;
  gameActive = false;
  hud.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  lobby.classList.add('hidden');
  overlay.classList.remove('hidden');
  refreshStatsLine();
}
menuBtn.addEventListener('click', () => {
  sfxClick();
  if (roomInfo) showLobby();
  else showSetup();
});
continueBtn.addEventListener('click', () => {
  sfxClick();
  keepPlayingAfterWinner = true;
  victoryOverlay.classList.add('hidden');
  updateHUD();
  const next = getCurrentPlayer(gameState);
  if (!next.isHuman) scheduleAITurn();
});
rematchBtn.addEventListener('click', () => {
  if (!roomInfo) startMatch();
  else if (canStartRoom()) room?.start();
  else showLobby();
});
backMenuBtn.addEventListener('click', () => {
  sfxClick();
  if (roomInfo) showLobby();
  else showSetup();
});

// ── Online Rooms ─────────────────────────────────────────────────
const NAME_KEY = 'ludo3d:name';
const PAGE_TITLE = document.title;

function canStartRoom(): boolean {
  return roomInfo !== null && roomInfo.isHost && !roomInfo.playing && (roomInfo.fillBots || roomInfo.seats.length > 1);
}

function setRoomInUrl(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(null, '', url);
}

function showLobby(): void {
  victoryOverlay.classList.add('hidden');
  overlay.classList.add('hidden');
  lobby.classList.remove('hidden');
  renderLobby();
}

function renderLobby(): void {
  const info = roomInfo;
  if (!info) return;
  lobbyCode.textContent = info.code;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', info.code);
  inviteLink.value = url.href;
  inviteRow.classList.toggle('hidden', info.playing);

  if (roomStatus) lobbyNote.textContent = roomStatus;
  else if (info.playing) lobbyNote.textContent = 'Match in progress.';
  else if (!info.isHost) lobbyNote.textContent = 'You are in! Waiting for the host to start.';
  else if (canStartRoom()) lobbyNote.textContent = 'Ready when you are. Keep this page open: it runs the match.';
  else lobbyNote.textContent = 'Send the link to up to 3 friends. Keep this page open: it runs the match.';

  seatList.replaceChildren(
    ...COLOR_ORDER.map((color) => {
      const seat = info.seats.find((s) => s.color === color);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `seat${seat ? ' taken' : ''}`;
      row.disabled = seat !== undefined || info.playing;
      row.addEventListener('click', () => {
        sfxClick();
        room?.chooseSeat(color);
      });
      const dot = document.createElement('i');
      dot.style.background = PLAYERS[color].css;
      const label = document.createElement('span');
      label.textContent = seat ? seat.name : info.fillBots ? `${PLAYERS[color].name} Bot` : 'Empty seat';
      const tag = document.createElement('small');
      if (!seat) tag.textContent = info.playing ? '' : 'Sit here';
      else if (!seat.connected) tag.textContent = 'Reconnecting';
      else tag.textContent = [seat.color === info.myColor && 'You', seat.host && 'Host'].filter(Boolean).join(' · ');
      row.append(dot, label, tag);
      return row;
    }),
  );

  botsBtn.classList.toggle('hidden', !info.isHost || info.playing);
  botsBtn.classList.toggle('active', info.fillBots);
  botsBtn.setAttribute('aria-pressed', String(info.fillBots));
  lobbyStartBtn.classList.toggle('hidden', !info.isHost && !info.playing);
  lobbyStartBtn.textContent = info.playing ? 'Back to Game' : 'Start Match';
  lobbyStartBtn.disabled = !info.playing && !canStartRoom();
}

/** Jumps the board straight to `state`, dropping any animation still running. */
function snapTo(state: GameState, seq: number): void {
  replayRun += 1;
  replaying = false;
  eventQueue = [];
  awaitingHost = false;
  turnToken += 1;
  activeAnims.length = 0;
  gameState = state;
  boardSeq = seq;
  gameActive = true;
  showBoard();
  if (state.phase === 'gameover' && state.rankings.length > 0) showVictoryModal(state.rankings[0], false);
}

async function replayEvents(): Promise<void> {
  if (replaying) return;
  replaying = true;
  const run = replayRun;
  while (eventQueue.length > 0) {
    const { event, after, seq } = eventQueue.shift()!;
    if (gameState.phase !== (event.k === 'roll' ? 'roll' : 'choose')) {
      snapTo(after, seq);
      return;
    }
    awaitingHost = false;
    boardSeq = seq;
    if (event.auto) showToast(`Playing for ${getCurrentPlayer(gameState).label} while they are away`, 1600);
    if (event.k === 'roll') await triggerRoll(event.value);
    else await triggerMove(event.id, event.end);
    if (run !== replayRun) return;
  }
  replaying = false;
  updateHUD();
  if (canAct('choose')) void autoPickToken();
}

const roomHandlers: RoomHandlers = {
  onInfo(info) {
    const before = roomInfo;
    roomInfo = info;
    if (before) {
      for (const s of info.seats) {
        if (!before.seats.some((b) => b.name === s.name)) showToast(`${s.name} joined`);
      }
      for (const s of before.seats) {
        if (!info.seats.some((b) => b.name === s.name)) showToast(`${s.name} left`);
      }
    }
    if (!gameActive && !info.playing) showLobby();
    else renderLobby();
  },
  onState(state, seq, fresh) {
    const latest = eventQueue.length > 0 ? eventQueue[eventQueue.length - 1].seq : boardSeq;
    if (!fresh && gameActive && seq === latest) {
      // Nothing was missed while reconnecting. A request may have been lost, so allow another.
      awaitingHost = false;
      updateHUD();
      return;
    }
    lobby.classList.add('hidden');
    snapTo(state, seq);
    if (fresh) {
      countMatchPlayed();
      const first = getCurrentPlayer(state);
      showToast(first.isHuman ? 'You go first!' : `${first.label} goes first!`, 1500);
    }
    updateTitle(state);
  },
  onEvent(event, after, seq) {
    eventQueue.push({ event, after, seq });
    updateTitle(after);
    // Animations do not run in a hidden tab, so do not let a long backlog build up.
    if (eventQueue.length > 6) snapTo(after, seq);
    else void replayEvents();
  },
  onStatus(message) {
    roomStatus = message;
    awaitingHost = false;
    if (gameActive) updateHUD();
    renderLobby();
  },
  onClosed(reason) {
    exitRoom();
    onlineNote.textContent = reason;
  },
};

function updateTitle(state: GameState): void {
  const mine = state.phase !== 'gameover' && getCurrentPlayer(state).isHuman;
  document.title = mine ? `🎲 Your turn! · ${PAGE_TITLE}` : PAGE_TITLE;
}

document.addEventListener('visibilitychange', () => {
  const last = eventQueue[eventQueue.length - 1];
  if (!document.hidden && eventQueue.length > 2) snapTo(last.after, last.seq);
});

async function enterRoom(auto = false): Promise<void> {
  if (startBtn.disabled) return;
  const code = codeInput.value;
  if (code && !isValidCode(code)) {
    onlineNote.textContent = 'Room codes have 6 letters or numbers.';
    return;
  }
  const name = cleanName(nameInput.value);
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // ignore storage errors
  }
  if (!auto) {
    unlockAudio();
    sfxClick();
  }
  const saved = auto && code ? savedHostRoom(code) : null;
  startBtn.disabled = true;
  modeChips.classList.add('busy');
  onlineNote.textContent = code ? 'Joining room…' : 'Creating room…';
  try {
    room = code && !saved ? await joinRoom(code, name, roomHandlers) : await hostRoom(name, roomHandlers, saved ?? undefined);
    setRoomInUrl(room.code);
    onlineNote.textContent = '';
  } catch (err) {
    onlineNote.textContent = err instanceof Error ? err.message : 'Could not connect. Please try again.';
  } finally {
    startBtn.disabled = false;
    modeChips.classList.remove('busy');
  }
}

function exitRoom(): void {
  room?.leave();
  room = null;
  roomInfo = null;
  roomStatus = null;
  replayRun += 1;
  replaying = false;
  eventQueue = [];
  awaitingHost = false;
  activeAnims.length = 0;
  document.title = PAGE_TITLE;
  codeInput.value = '';
  setRoomInUrl(null);
  updateSetupVisibility();
  showSetup();
}

codeInput.addEventListener('input', () => {
  codeInput.value = normalizeCode(codeInput.value);
  onlineNote.textContent = '';
  updateSetupVisibility();
});
for (const input of [nameInput, codeInput]) {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') enterRoom();
  });
}
inviteLink.addEventListener('focus', () => inviteLink.select());
if (typeof navigator.share === 'function') inviteBtn.textContent = 'Share Link';
inviteBtn.addEventListener('click', async () => {
  sfxClick();
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: 'Ludo 3D', text: 'Join my Ludo room!', url: inviteLink.value });
      return;
    }
    await navigator.clipboard.writeText(inviteLink.value);
    inviteBtn.textContent = 'Copied!';
    window.setTimeout(() => (inviteBtn.textContent = 'Copy Link'), 1600);
  } catch {
    inviteLink.focus(); // selects the link so it can be copied by hand
  }
});
botsBtn.addEventListener('click', () => {
  sfxClick();
  room?.setFillBots(!roomInfo?.fillBots);
});
lobbyStartBtn.addEventListener('click', () => {
  sfxClick();
  unlockAudio();
  if (roomInfo?.playing) lobby.classList.add('hidden');
  else room?.start();
});
lobbyLeaveBtn.addEventListener('click', () => {
  sfxClick();
  exitRoom();
});

// ── Resize Handler ───────────────────────────────────────────────
function handleResize(): void {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', handleResize);
handleResize();

// ── Populate Initial Demo Board Behind Setup Card ────────────────
createTokenVisualsForState(gameState);
layoutTokenTargets(true);
updateSetupVisibility();
refreshStatsLine();

// ── Open an Invite Link, or Return to a Room After a Reload ──────
try {
  nameInput.value = localStorage.getItem(NAME_KEY) ?? '';
} catch {
  // ignore storage errors
}
const invitedTo = normalizeCode(new URLSearchParams(window.location.search).get('room') ?? '');
if (isValidCode(invitedTo)) {
  codeInput.value = invitedTo;
  selectMode('online');
  if (savedHostRoom(invitedTo) || hasSeat(invitedTo)) {
    enterRoom(true);
  } else {
    onlineNote.textContent = 'You have been invited! Enter your name and join.';
    nameInput.focus();
  }
}

// ── Main Render Loop ─────────────────────────────────────────────
const clock = new THREE.Clock();
let elapsed = 0;

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Step active async animations (dice, hops, captures, waits)
  for (let i = activeAnims.length - 1; i >= 0; i--) {
    if (activeAnims[i].update(dt)) {
      activeAnims.splice(i, 1);
    }
  }

  // Smoothly settle non-animating tokens onto their fanned tile slots + bob movable tokens
  const smooth = 1 - Math.exp(-dt * 12);
  for (const vis of tokenVisuals.values()) {
    if (!vis.isAnimating) {
      vis.currentPos.lerp(vis.targetPos, smooth);
      const bob = vis.movable ? Math.abs(Math.sin(elapsed * 5.2)) * 0.24 : 0;
      vis.group.position.set(vis.currentPos.x, vis.currentPos.y + bob, vis.currentPos.z);
      const s = THREE.MathUtils.lerp(vis.group.scale.x, vis.movable ? vis.targetScale * 1.12 : vis.targetScale, smooth);
      vis.group.scale.setScalar(s);
    }

    if (vis.movable) {
      const pulse = 0.55 + Math.sin(elapsed * 7.2) * 0.35;
      vis.selectMat.opacity = pulse;
      vis.selectRing.scale.setScalar(1.0 + Math.sin(elapsed * 6.0) * 0.14);
      vis.bodyMat.emissiveIntensity = 0.28 + Math.sin(elapsed * 6.0) * 0.18;
    } else {
      vis.selectMat.opacity = 0;
      vis.bodyMat.emissiveIntensity = 0.04;
    }
  }

  // Pulse dice tray beacon when human can roll
  const humanCanRoll = canAct('roll');
  if (humanCanRoll) {
    dieBeaconMat.opacity = 0.35 + Math.sin(elapsed * 5.2) * 0.3;
    const s = 1 + Math.sin(elapsed * 4.5) * 0.09;
    dieBeacon.scale.setScalar(s);
  } else {
    dieBeaconMat.opacity = Math.max(0, dieBeaconMat.opacity - dt * 3);
  }

  // Subtle diya flame flicker
  diyaFlames.forEach((f, i) => {
    const fl = 0.9 + Math.sin(elapsed * 12 + i * 2.1) * 0.1 + Math.sin(elapsed * 23 + i) * 0.05;
    f.scale.set(0.95 + (1 - fl) * 0.2, fl, 0.95 + (1 - fl) * 0.2);
  });

  // Drift golden dust motes gently upward
  const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < moteCount; i++) {
    let y = posAttr.getY(i) + dt * 0.18;
    if (y > 10.5) y = 0.5;
    posAttr.setY(i, y);
  }
  posAttr.needsUpdate = true;

  // Update confetti particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.vel.y -= 9.8 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += p.rotVel.x * dt;
    p.mesh.rotation.y += p.rotVel.y * dt;
    p.mesh.rotation.z += p.rotVel.z * dt;
    const k = Math.max(0, 1 - p.life / p.maxLife);
    p.mesh.scale.setScalar(k);
    if (p.life >= p.maxLife) {
      scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
      particles.splice(i, 1);
    }
  }

  // Update shockwave rings
  for (let i = shockRings.length - 1; i >= 0; i--) {
    const r = shockRings[i];
    r.life += dt;
    const u = Math.min(1, r.life / r.maxLife);
    r.mesh.scale.setScalar(1 + u * 2.4);
    r.mat.opacity = (1 - u) * 0.85;
    if (u >= 1) {
      scene.remove(r.mesh);
      r.mat.dispose();
      shockRings.splice(i, 1);
    }
  }

  updateCamera(dt, elapsed);
  renderer.render(scene, camera);
}

animate();
