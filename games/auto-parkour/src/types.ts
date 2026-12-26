import type * as THREE from 'three';

export type GamePhase = 'title' | 'playing' | 'gameover';

export type ZoneId = 'bazaar' | 'monsoon' | 'flyover';

export interface ZoneTheme {
  id: ZoneId;
  label: string;
  startDist: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunOpacity: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  keyIntensity: number;
  ambientIntensity: number;
  accent: string;
  baseSpeed: number;
  maxSpeed: number;
  gapMin: number;
  gapMax: number;
}

export interface RampData {
  id: number;
  xStart: number;
  xEnd: number;
  yStart: number;
  yEnd: number;
  boost?: boolean;
  mesh: THREE.Group;
}

export interface TankData {
  id: number;
  x: number;
  y: number; // base y (sits on roof)
  topY: number;
  halfW: number;
  bouncy: boolean;
  bouncedAt: number;
  lidMesh: THREE.Mesh;
  mesh: THREE.Group;
}

export interface ClotheslineData {
  id: number;
  x: number;
  y: number;
  broken: boolean;
  colors: number[];
  clothMeshes: THREE.Mesh[];
  mesh: THREE.Group;
}

export interface CrateData {
  id: number;
  x: number;
  y: number;
  halfW: number;
  height: number;
  broken: boolean;
  mesh: THREE.Group;
}

export interface TokenData {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  baseY: number;
  phase: number;
  kind: 'chai' | 'meter';
  mesh: THREE.Group;
}

export interface PigeonSpot {
  x: number;
  y: number;
  triggered: boolean;
  group: THREE.Group;
}

export interface BuildingData {
  id: number;
  xStart: number;
  xEnd: number;
  y: number;
  mesh: THREE.Group;
  ramps: RampData[];
  tanks: TankData[];
  crates: CrateData[];
  pigeons: PigeonSpot[];
}

export interface HudSnapshot {
  phase: GamePhase;
  distance: number;
  score: number;
  best: number;
  speedKmh: number;
  boost: number; // 0..100
  combo: number;
  zoneLabel: string;
  zoneAccent: string;
  flips: number;
  clotheslines: number;
  chai: number;
  tanks: number;
  isNewBest: boolean;
  deathReason: string;
  paused: boolean;
  muted: boolean;
  boosting: boolean;
  airborne: boolean;
}

export interface StuntEvent {
  title: string;
  detail: string;
  accent: 'gold' | 'green' | 'cyan' | 'rose';
}

export const WORLD = {
  GRAVITY: 32,
  GROUND_FLOOR_Y: -22, // street canyon floor
  AUTO_RADIUS: 0.72, // wheel radius approx contact offset
  AUTO_HALF_LEN: 1.55,
  AUTO_CENTER_Y: 0.96, // body center height above wheel contact
  BASE_ROOF_Y: 0,
  MIN_ROOF_Y: -4.2,
  MAX_ROOF_Y: 6.2,
  JUMP_SPEED: 14.9,
  JUMP_HOLD_BOOST: 14.5, // gentle upward sustain while holding jump
  BOUNCE_SPEED: 19.6,
  COYOTE_TIME: 0.13,
  JUMP_BUFFER: 0.14,
  FLIP_TORQUE: 7.4,
  AIR_DRAG: 0.996,
  CLEAN_ANGLE: 0.88, // ~50 deg upright tolerance for clean landing
  CRASH_ANGLE: 1.65, // ~95 deg crash if roof slams ground
  SPEED_START: 15.5,
  BOOST_SPEED_BONUS: 12.5,
  BOOST_DRAIN_PER_SEC: 36,
  BOOST_REGEN_PER_SEC: 6.5,
  AUTO_DEPTH_Z: 0,
  BEST_KEY: 'khelbox:auto-parkour:best',
} as const;

export const ZONES: ZoneTheme[] = [
  {
    id: 'bazaar',
    label: 'Old Bazaar Dusk',
    startDist: 0,
    skyTop: 0x1d3f5e,
    skyMid: 0xc2654e,
    skyHorizon: 0xf7b96b,
    fog: 0xe6a168,
    fogNear: 56,
    fogFar: 175,
    sunColor: 0xffe49c,
    sunOpacity: 0.92,
    hemiSky: 0xffd2a6,
    hemiGround: 0x4b2e26,
    keyColor: 0xffdda1,
    keyIntensity: 2.3,
    ambientIntensity: 0.68,
    accent: '#fbbf24',
    baseSpeed: 16.5,
    maxSpeed: 24.5,
    gapMin: 6.8,
    gapMax: 12.2,
  },
  {
    id: 'monsoon',
    label: 'Monsoon High-Rise',
    startDist: 420,
    skyTop: 0x181c45,
    skyMid: 0x6f2f66,
    skyHorizon: 0xf08f71,
    fog: 0x874568,
    fogNear: 52,
    fogFar: 168,
    sunColor: 0xffb38a,
    sunOpacity: 0.72,
    hemiSky: 0xdca5df,
    hemiGround: 0x261d39,
    keyColor: 0xffc6a8,
    keyIntensity: 2.0,
    ambientIntensity: 0.62,
    accent: '#38bdf8',
    baseSpeed: 20.5,
    maxSpeed: 29.0,
    gapMin: 8.6,
    gapMax: 15.0,
  },
  {
    id: 'flyover',
    label: 'Neon Flyover Rush',
    startDist: 900,
    skyTop: 0x0b102c,
    skyMid: 0x2b1e5a,
    skyHorizon: 0xd9468f,
    fog: 0x3b235d,
    fogNear: 48,
    fogFar: 165,
    sunColor: 0xfde047,
    sunOpacity: 0.56,
    hemiSky: 0x9ec5ff,
    hemiGround: 0x19122e,
    keyColor: 0xfef08a,
    keyIntensity: 1.9,
    ambientIntensity: 0.58,
    accent: '#4ade80',
    baseSpeed: 23.5,
    maxSpeed: 33.5,
    gapMin: 10.2,
    gapMax: 17.5,
  },
];
