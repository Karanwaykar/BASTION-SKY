import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WarAudioEngine } from './audio';
import { RadioVoiceEngine } from './radioVoice';
import {
  buildActiveFighterJet,
  buildBaseStructureModel,
  buildDefenseModel,
  buildHescoBerm,
  buildSupplyTruck,
  buildThreatModel,
  type DefenseModelRig,
  type FighterJetRig,
  type StructureModelRig,
  type ThreatModelRig,
} from './models';
import {
  buildUnlimitedWavePlan,
  calculateBallisticPos,
  calculateCruisePos,
  calculateExplosionDamage,
  calculateHypersonicPos,
  canAfford,
  clamp,
  clampCameraZoom,
  computeDamageMultiplier,
  computeInterceptScore,
  computeRadarCoverage,
  computeStreakMultiplier,
  computeSystemEffectiveStats,
  computeZoomPct,
  distance2D,
  distance3D,
  getBaseTierForWave,
  getRepairCost,
  getSellRefund,
  getUpgradeCost,
  mergeLeaderboard,
  normalizeAngleDeg,
  solveInterceptPoint,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  BASE_STRUCTURES,
  DEFAULT_CAM_ZOOM,
  DEFENSE_SPECS,
  EMP_COOLDOWN_SEC,
  HARDPOINTS,
  INITIAL_RADAR_PAD_ID,
  INITIAL_SAM_PAD_ID,
  MAX_CAM_ZOOM,
  MIN_CAM_ZOOM,
  PRE_WAVE_PREP_SEC,
  SHOP_ITEMS,
  SPAWN_OUTER_RADIUS,
  STARTING_CREDITS,
  THREAT_SPECS,
  WAVE_INTERMISSION_SEC,
  type AppState,
  type CameraMode,
  type DefenseSystemId,
  type HudSnapshot,
  type InstalledTurret,
  type LeaderboardEntry,
  type RadioMessage,
  type RadioTone,
  type ShopItemId,
  type TargetPriority,
  type ThreatTypeId,
  type Vec3,
  type WavePhase,
} from './types';

interface ActiveStructure {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  volatileFuel: boolean;
  unlockTier: 1 | 2 | 3;
  unlocked: boolean;
  hitFlash: number;
  rig: StructureModelRig;
  shadowMesh: THREE.Mesh;
  bermGroup: THREE.Group | null;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

interface PadVisual {
  id: number;
  label: string;
  x: number;
  z: number;
  unlockTier: 1 | 2 | 3;
  unlocked: boolean;
  padMesh: THREE.Mesh;
  bermGroup: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  hitBox: THREE.Mesh;
  turret: InstalledTurret | null;
  rig: DefenseModelRig | null;
  sweepGroup: THREE.Group | null;
  recoilAmount: number;
  laserBeam: THREE.Line | null;
  laserTimer: number;
  currentYaw: number;
  currentPitch: number;
}

interface ActiveThreat {
  id: number;
  type: ThreatTypeId;
  hp: number;
  maxHp: number;
  start: Vec3;
  target: Vec3;
  targetStructureId: string;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  elapsed: number;
  totalDuration: number;
  weavePhase: number;
  weaveAmp: number;
  hasSplit: boolean;
  detected: boolean;
  rig: ThreatModelRig;
  shadowDisc: THREE.Mesh;
  dropLine: THREE.Line;
  impactRing: THREE.Mesh;
  trailPositions: Float32Array;
  trailLine: THREE.Line;
  trailTimer: number;
  isSubmunition: boolean;
  apexHeight: number;
  slowTimer: number;
  orbitAngle: number;
  orbitRadius: number;
  orbitDir: 1 | -1;
  attackCooldown: number;
  bankAngle: number;
}

interface ActiveProjectile {
  id: number;
  fromTurretPad: number;
  defenseType: DefenseSystemId;
  isTracer: boolean;
  isAirToAir: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  speed: number;
  damage: number;
  blastRadius: number;
  turnRate: number;
  targetThreatId: number | null;
  age: number;
  maxAge: number;
  mesh: THREE.Mesh;
  glow: THREE.Sprite | null;
  trailPositions: Float32Array;
  trailLine: THREE.Line;
}

interface ActiveJet {
  id: number;
  lifeLeft: number;
  isDemoFlyby: boolean;
  state: 'takeoff' | 'patrol' | 'depart';
  orbitAngle: number;
  orbitRadius: number;
  cruiseAlt: number;
  speed: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  bank: number;
  fireCooldown: number;
  fireInterval: number;
  rig: FighterJetRig;
  trailLeftPositions: Float32Array;
  trailRightPositions: Float32Array;
  trailLeftLine: THREE.Line;
  trailRightLine: THREE.Line;
  trailTimer: number;
}

interface Particle {
  active: boolean;
  kind: 'fire' | 'smoke' | 'debris';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  gravity: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxRadius: number;
}

interface BlastLight {
  light: THREE.PointLight;
  age: number;
  duration: number;
  peakIntensity: number;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

const MAX_PARTICLES = 440;
const TRAIL_POINTS = 22;
const PROJ_TRAIL_POINTS = 10;
const JET_TRAIL_POINTS = 24;
const BEST_SCORE_STORAGE_KEY = 'bastion_sky_best_score_v2';
const LEADERBOARD_STORAGE_KEY = 'bastion_sky_leaderboard_v3';

export class BastionGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private audio = new WarAudioEngine();
  private voice = new RadioVoiceEngine();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private orthoCam!: THREE.OrthographicCamera;
  private perspCam!: THREE.PerspectiveCamera;
  private activeCam!: THREE.Camera;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private simTime = 0;
  private snapshotTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;

  // Unlimited wave + score-run state
  private appState: AppState = 'title';
  private cameraMode: CameraMode = '3d';
  private speedMultiplier: 1 | 2 = 1;
  private credits = STARTING_CREDITS;
  private score = 0;
  private bestScore = 0;
  private isNewBest = false;
  private combo = 0;
  private maxCombo = 0;
  private survivalSec = 0;
  private wave = 1;
  private baseTier: 1 | 2 | 3 = 1;
  private wavePhase: WavePhase = 'prep';
  private waveSpawnQueue: ThreatTypeId[] = [];
  private enemyFighterQueue = 0;
  private enemyFighterSpawnTimer = 3.2;
  private waveTotalEnemies = 0;
  private waveSpawnInterval = 2.0;
  private waveHpScale = 1;
  private waveSpeedScale = 1;
  private waveBonusCredits = 0;
  private waveBonusScore = 0;
  private waveTimerMaxSec = PRE_WAVE_PREP_SEC;
  private waveIntermissionTimer = PRE_WAVE_PREP_SEC;
  private nextSpawnTimer = 1.6;
  private totalIntercepted = 0;
  private totalImpacts = 0;

  // Radio comms & persistent top-scorers leaderboard
  private radioMessages: RadioMessage[] = [];
  private nextRadioId = 1;
  private leaderboard: LeaderboardEntry[] = [];
  private currentRunId: string | null = null;
  private lastImpactRadioAt = -10;
  private lastKillRadioAt = -10;

  private selectedBuildType: DefenseSystemId | null = 'talon_sam';
  private selectedPadId: number | null = null;
  private hoveredPadId: number | null = null;
  private designatedThreatId: number | null = null;

  private empCooldown = 0;
  private nextEntityId = 1;

  // Smooth 360° spherical third-person / 2D camera & zoom controls
  private camTarget = new THREE.Vector3(0, 0, 5);
  private camZoom = DEFAULT_CAM_ZOOM;
  private camZoomTarget = DEFAULT_CAM_ZOOM;
  private camOrbitYaw = 0;
  private camOrbitYawTarget = 0;
  private camOrbitPitch = 0.48; // ~27.5° elevation above horizon
  private camOrbitPitchTarget = 0.48;
  private camBlend = 1; // 1 = 3D third-person, 0 = 2D overhead
  private camPanVel = new THREE.Vector3();
  private keysPressed = new Set<string>();
  private isDragging = false;
  private dragButton = 0;
  private dragStart = { x: 0, y: 0 };
  private dragMoved = false;

  // Scene collections
  private structures: ActiveStructure[] = [];
  private pads: PadVisual[] = [];
  private expansionAprons: { tier: 2 | 3; mesh: THREE.Mesh }[] = [];
  private threats: ActiveThreat[] = [];
  private projectiles: ActiveProjectile[] = [];
  private jets: ActiveJet[] = [];
  private rangeCircle!: THREE.Mesh;
  private rangeRingBorder!: THREE.LineLoop;
  private ghostMarker!: THREE.Mesh;
  private targetReticle!: THREE.Group;
  private craterGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();

  // Pooled particle system
  private particles: Particle[] = [];
  private fireSprites: THREE.Sprite[] = [];
  private smokeSprites: THREE.Sprite[] = [];
  private debrisInstanced!: THREE.InstancedMesh;
  private shockwaves: ShockwaveRing[] = [];
  private blastLights: BlastLight[] = [];
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Shared geometries & materials
  private shadowGeo!: THREE.CircleGeometry;
  private craterGeo!: THREE.CircleGeometry;
  private craterMat!: THREE.MeshBasicMaterial;
  private projMissileGeo!: THREE.CylinderGeometry;
  private projTracerGeo!: THREE.BoxGeometry;
  private projMissileMat!: THREE.MeshStandardMaterial;
  private projTracerMat!: THREE.MeshBasicMaterial;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
      const lbRaw = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
      if (lbRaw) {
        const parsed = JSON.parse(lbRaw) as LeaderboardEntry[];
        if (Array.isArray(parsed)) {
          this.leaderboard = parsed.slice(0, 8);
          if (this.leaderboard[0]?.score > this.bestScore) {
            this.bestScore = this.leaderboard[0].score;
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    this.initRenderer();
    this.initScene();
    this.initSkyDome();
    this.initEnvironment();
    this.initAirbase();
    this.initParticlePools();
    this.initOverlayHelpers();
    this.bindEvents();

    this.resetRunState('title');

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false);
    } else {
      this.syncBodyState();
      this.emitSnapshot();
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRenderer(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8899a6);
    // Warm hazy valley horizon fog pushed well past the enlarged airbase perimeter
    this.scene.fog = new THREE.Fog(0x9aa4a8, 220, 560);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;

    // 2D Tactical Overhead Map Camera
    this.orthoCam = new THREE.OrthographicCamera(
      -this.camZoom * aspect,
      this.camZoom * aspect,
      this.camZoom,
      -this.camZoom,
      1,
      520,
    );
    this.orthoCam.position.set(0, 145, 8);
    this.orthoCam.lookAt(0, 0, 0);

    // Full 360° Third-Person Defilade RTS Command Camera (Default!)
    this.perspCam = new THREE.PerspectiveCamera(46, aspect, 1, 820);
    this.perspCam.position.set(0, 36, 72);
    this.perspCam.lookAt(0, 3, -4);
    this.activeCam = this.perspCam;

    // Golden-hour outdoor lighting with warm directional key + cool sky bounce
    const hemi = new THREE.HemisphereLight(0xbdd8f0, 0x52493b, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdca6, 2.35);
    sun.position.set(130, 88, 72);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 25;
      sun.shadow.camera.far = 360;
      const d = 110;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.03;
    }
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x8ec5e8, 0.6);
    rim.position.set(-70, 32, -80);
    this.scene.add(rim);

    // Pooled transient blast lights
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xff9c38, 0, 42, 1.5);
      light.position.set(0, -100, 0);
      this.scene.add(light);
      this.blastLights.push({ light, age: 1, duration: 0.4, peakIntensity: 20 });
    }

    this.shadowGeo = new THREE.CircleGeometry(1, 16);
    this.craterGeo = new THREE.CircleGeometry(1, 16);
    this.craterMat = new THREE.MeshBasicMaterial({
      color: 0x161718,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.projMissileGeo = new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6);
    this.projMissileGeo.rotateX(Math.PI / 2);
    this.projTracerGeo = new THREE.BoxGeometry(0.16, 0.16, 2.6);
    this.projMissileMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6,
    });
    this.projTracerMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    this.scene.add(this.craterGroup);
    this.scene.add(this.dynamicGroup);
  }

  private initSkyDome(): void {
    // Expansive atmospheric gradient sky dome (steel-blue zenith -> golden dusk horizon)
    const skyGeo = new THREE.SphereGeometry(580, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d4a66) },
        midColor: { value: new THREE.Color(0x7c97ad) },
        horizonColor: { value: new THREE.Color(0xdcc29e) },
        sunDir: { value: new THREE.Vector3(0.7, 0.32, 0.42).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.82, 0.56) * pow(sunDot, 12.0) * 0.28;
          col += vec3(1.0, 0.94, 0.82) * pow(sunDot, 180.0) * 0.7;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);
  }

  private sampleTerrainHeight(x: number, z: number): number {
    const dist = Math.hypot(x, z);
    if (dist <= 86) return 0;
    const edge = clamp((dist - 86) / 145, 0, 1);
    const ridge1 = Math.sin(x * 0.028) * Math.cos(z * 0.026);
    const ridge2 = Math.sin(x * 0.068 + z * 0.052) * 0.45;
    const ridge3 = Math.cos(x * 0.017 - z * 0.033) * 0.78;
    const approachFactor = Math.abs(z) < 22 && dist < 190 ? 0.28 : 1.0;
    const rawMountain = (22 + ridge1 * 18 + ridge2 * 9 + ridge3 * 16) * edge * edge;
    return Math.max(0, rawMountain * approachFactor);
  }

  private initEnvironment(): void {
    // Huge continuous valley basin terrain (620x620m, >3x larger world area!)
    const segs = 96;
    const size = 620;
    const tGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    tGeo.rotateX(-Math.PI / 2);

    const pos = tGeo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = this.sampleTerrainHeight(x, z);
      pos.setY(i, h);

      if (h < 1.8) {
        col.setRGB(0.82, 0.8, 0.72);
      } else if (h < 16) {
        const t = (h - 1.8) / 14.2;
        col.setRGB(0.82 - t * 0.22, 0.8 - t * 0.24, 0.72 - t * 0.26);
      } else {
        const t = clamp((h - 16) / 30, 0, 1);
        col.setRGB(0.6 - t * 0.2, 0.56 - t * 0.19, 0.46 - t * 0.08);
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    tGeo.computeVertexNormals();

    this.textures.terrainAlbedo.repeat.set(14, 14);
    this.textures.terrainBump.repeat.set(14, 14);

    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainAlbedo,
      bumpMap: this.textures.terrainBump,
      bumpScale: 0.55,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.16,
    });
    const terrain = new THREE.Mesh(tGeo, groundMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Outer asphalt ring road & 4 valley approach highways for authentic base scale
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x333940,
      roughness: 0.9,
      metalness: 0.04,
      envMapIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const ringRoad = new THREE.Mesh(new THREE.RingGeometry(62, 66.5, 96), roadMat);
    ringRoad.rotation.x = -Math.PI / 2;
    ringRoad.position.y = 0.06;
    ringRoad.receiveShadow = true;
    this.scene.add(ringRoad);

    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2b94e, side: THREE.DoubleSide });
    const ringCenterLine = new THREE.Mesh(new THREE.RingGeometry(64.1, 64.4, 96), dashMat);
    ringCenterLine.rotation.x = -Math.PI / 2;
    ringCenterLine.position.y = 0.075;
    this.scene.add(ringCenterLine);

    for (const [rx, rz, rw, rd] of [
      [0, -104, 4.6, 76],
      [0, 104, 4.6, 76],
      [-112, 0, 88, 4.6],
      [112, 0, 88, 4.6],
    ] as [number, number, number, number][]) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.05, rz);
      this.scene.add(road);
    }

    // Concentric tactical range rings across enlarged airfield plateau
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const r of [28, 52, 80]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.18, r + 0.18, 96), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.055;
      this.scene.add(ring);
    }

    // Dense layered pine forests across valley floor and surrounding foothills
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.6, 6);
    trunkGeo.translate(0, 0.8, 0);
    const canopyLowGeo = new THREE.ConeGeometry(1.85, 2.75, 7);
    canopyLowGeo.translate(0, 2.35, 0);
    const canopyTopGeo = new THREE.ConeGeometry(1.26, 2.65, 7);
    canopyTopGeo.translate(0, 3.85, 0);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1f, roughness: 0.96, envMapIntensity: 0.08 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x2b4022,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.1,
    });

    const treeMax = 240;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeMax);
    const canopiesLow = new THREE.InstancedMesh(canopyLowGeo, canopyMat, treeMax);
    const canopiesTop = new THREE.InstancedMesh(canopyTopGeo, canopyMat, treeMax);
    let treeIdx = 0;

    for (let i = 0; i < treeMax; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const dist = 70 + ((i * 23) % 108);
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      // Keep runway & highway corridors clear
      if (Math.abs(z) < 16 && Math.abs(x) < 140) continue;
      if (Math.abs(x) < 10 && Math.abs(z) < 145) continue;

      const yGround = this.sampleTerrainHeight(x, z);
      if (yGround > 26) continue;

      const s = 0.85 + ((i * 3) % 8) * 0.11;
      _vecA.set(x, Math.max(0, yGround - 0.15), z);
      _quat.setFromEuler(new THREE.Euler(0, a, 0));
      _scale.set(s, s * (0.9 + (i % 3) * 0.15), s);
      _mat4.compose(_vecA, _quat, _scale);
      trunks.setMatrixAt(treeIdx, _mat4);
      canopiesLow.setMatrixAt(treeIdx, _mat4);
      canopiesTop.setMatrixAt(treeIdx, _mat4);
      const gVar = 0.72 + (i % 5) * 0.08;
      _color.setRGB(gVar * 0.94, gVar * 1.07, gVar * 0.8);
      canopiesLow.setColorAt(treeIdx, _color);
      _color.setRGB(gVar * 1.03, gVar * 1.15, gVar * 0.88);
      canopiesTop.setColorAt(treeIdx, _color);
      treeIdx++;
    }
    trunks.count = treeIdx;
    canopiesLow.count = treeIdx;
    canopiesTop.count = treeIdx;
    trunks.computeBoundingSphere();
    canopiesLow.computeBoundingSphere();
    canopiesTop.computeBoundingSphere();
    this.scene.add(trunks);
    this.scene.add(canopiesLow);
    this.scene.add(canopiesTop);
  }

  private initAirbase(): void {
    // North & South Concrete Aprons flanking the clean Runway 09/27 strip
    const apronMat = new THREE.MeshStandardMaterial({
      map: this.textures.concreteAlbedo,
      color: 0xc2cbd1,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const northApron = new THREE.Mesh(new THREE.PlaneGeometry(54, 18), apronMat);
    northApron.rotation.x = -Math.PI / 2;
    northApron.position.set(0, 0.05, -15.5);
    northApron.receiveShadow = true;
    this.scene.add(northApron);

    const southApron = new THREE.Mesh(new THREE.PlaneGeometry(46, 15), apronMat);
    southApron.rotation.x = -Math.PI / 2;
    southApron.position.set(0, 0.05, 14.5);
    southApron.receiveShadow = true;
    this.scene.add(southApron);

    // Tier 2 (Wave 6+) and Tier 3 (Wave 11+) Expansion Concrete Apron Slabs
    const expDefs: { tier: 2 | 3; x: number; z: number; w: number; d: number }[] = [
      { tier: 2, x: -34, z: -26, w: 30, d: 18 },
      { tier: 2, x: 34, z: -26, w: 30, d: 18 },
      { tier: 3, x: -34, z: 26, w: 30, d: 18 },
      { tier: 3, x: 34, z: 26, w: 30, d: 18 },
    ];
    for (const def of expDefs) {
      const slab = new THREE.Mesh(new THREE.PlaneGeometry(def.w, def.d), apronMat);
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(def.x, 0.045, def.z);
      slab.receiveShadow = true;
      slab.visible = false;
      this.scene.add(slab);
      this.expansionAprons.push({ tier: def.tier, mesh: slab });
    }

    // Main Extended Runway 09 / 27 (completely clear strip along z = 0)
    const runwayMat = new THREE.MeshStandardMaterial({
      map: this.textures.runwayAlbedo,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.05,
      envMapIntensity: 0.18,
    });
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(108, 12.6), runwayMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.11, 0);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // Amber runway edge lights + extended approach strobe bars
    const edgeLightGeo = new THREE.SphereGeometry(0.24, 6, 6);
    const edgeLightMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const appLightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let x = -50; x <= 50; x += 10) {
      for (const z of [-6.5, 6.5]) {
        const l = new THREE.Mesh(edgeLightGeo, edgeLightMat);
        l.position.set(x, 0.25, z);
        this.scene.add(l);
      }
    }
    for (const dir of [-1, 1]) {
      for (let d = 60; d <= 78; d += 9) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 4.4), appLightMat);
        bar.position.set(dir * d, 0.2, 0);
        this.scene.add(bar);
      }
    }

    // Taxiway connectors
    const taxiMat = new THREE.MeshStandardMaterial({ color: 0x383f45, roughness: 0.86, metalness: 0.04 });
    for (const x of [-16, 16, -34, 34]) {
      const tw = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 24), taxiMat);
      tw.rotation.x = -Math.PI / 2;
      tw.position.set(x, 0.08, 0);
      this.scene.add(tw);
    }

    // Expanded Base Perimeter Security Fencing (radius 60m)
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x5c666d, roughness: 0.65, metalness: 0.45 });
    const postGeo = new THREE.BoxGeometry(0.32, 1.85, 0.32);
    const postCount = 56;
    const posts = new THREE.InstancedMesh(postGeo, fenceMat, postCount);
    for (let i = 0; i < postCount; i++) {
      const a = (i / postCount) * Math.PI * 2;
      _vecA.set(Math.cos(a) * 60, 0.92, Math.sin(a) * 60);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_vecA, _quat, _scale);
      posts.setMatrixAt(i, _mat4);
    }
    posts.computeBoundingSphere();
    this.scene.add(posts);

    // 6 Perimeter Guard Watchtowers framing the bigger 360° airbase
    const towerWood = new THREE.MeshStandardMaterial({ color: 0x4b555c, roughness: 0.78, metalness: 0.3 });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x67727a, roughness: 0.68, metalness: 0.25 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 4;
      const wx = Math.cos(a) * 60;
      const wz = Math.sin(a) * 60;
      const tower = new THREE.Group();
      tower.position.set(wx, 0, wz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 6.2, 4), towerWood);
      col.position.y = 3.1;
      tower.add(col);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.6), cabMat);
      cab.position.y = 6.9;
      tower.add(cab);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampMat);
      lamp.position.y = 8.2;
      tower.add(lamp);
      this.scene.add(tower);
    }

    // Parked Armored Logistics Trucks across inner aprons & outer perimeter road
    const truckSpots: [number, number, number][] = [
      [-23, -18, 0.3],
      [23, -18, -0.45],
      [-21, 18, 1.4],
      [21, 17, -1.2],
      [-52, -32, 0.9],
      [52, -32, -0.8],
      [-52, 32, 2.1],
      [52, 32, -2.0],
    ];
    for (const [tx, tz, rot] of truckSpots) {
      const tr = buildSupplyTruck();
      tr.position.set(tx, 0.06, tz);
      tr.rotation.y = rot;
      this.scene.add(tr);
    }

    // All 9 Protected Airbase Structures (5 Tier 1 + 2 Tier 2 + 2 Tier 3)
    const hpBgGeo = new THREE.PlaneGeometry(6.8, 0.72);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0b1014, depthTest: false, transparent: true, opacity: 0.82 });
    const hpFillGeo = new THREE.PlaneGeometry(6.4, 0.44);
    hpFillGeo.translate(3.2, 0, 0);

    for (const def of BASE_STRUCTURES) {
      const rig = buildBaseStructureModel(def.id, def.expansionKind);
      rig.root.position.set(def.x, 0.08, def.z);
      rig.root.visible = def.unlockTier === 1;
      this.scene.add(rig.root);

      // Defilade HESCO blast berm around Fuel Depots
      let bermGroup: THREE.Group | null = null;
      if (def.volatileFuel) {
        bermGroup = buildHescoBerm(5.9);
        bermGroup.position.set(def.x, 0.06, def.z);
        bermGroup.visible = def.unlockTier === 1;
        this.scene.add(bermGroup);
      }

      const sh = new THREE.Mesh(
        this.shadowGeo,
        new THREE.MeshBasicMaterial({ map: this.textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.4 }),
      );
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(def.radius * 1.45, def.radius * 1.45, 1);
      sh.position.set(def.x, 0.09, def.z);
      sh.visible = def.unlockTier === 1;
      this.scene.add(sh);

      const hpBarBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBarBg.position.set(def.x, 12.8, def.z - def.radius - 1.0);
      hpBarBg.renderOrder = 20;
      hpBarBg.visible = false;
      this.scene.add(hpBarBg);

      const hpBarFill = new THREE.Mesh(
        hpFillGeo,
        new THREE.MeshBasicMaterial({ color: 0x10b981, depthTest: false }),
      );
      hpBarFill.position.set(def.x - 3.2, 12.8, def.z - def.radius - 0.95);
      hpBarFill.renderOrder = 21;
      hpBarFill.visible = false;
      this.scene.add(hpBarFill);

      this.structures.push({
        id: def.id,
        name: def.name,
        x: def.x,
        z: def.z,
        radius: def.radius,
        hp: def.maxHp,
        maxHp: def.maxHp,
        destroyed: false,
        volatileFuel: Boolean(def.volatileFuel),
        unlockTier: def.unlockTier,
        unlocked: def.unlockTier === 1,
        hitFlash: 0,
        rig,
        shadowMesh: sh,
        bermGroup,
        hpBarBg,
        hpBarFill,
      });
    }

    // 20 Defilade-Fortified Concrete Hardpoints (12 initial, +4 at Wave 6, +4 at Wave 11)
    const padGeo = new THREE.CylinderGeometry(3.15, 3.55, 0.34, 8);
    const padMat = new THREE.MeshStandardMaterial({
      map: this.textures.concreteAlbedo,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.14,
    });
    const hitGeo = new THREE.CylinderGeometry(4.5, 4.5, 2.5, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (const hp of HARDPOINTS) {
      const startVisible = hp.unlockTier === 1;
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.set(hp.x, 0.17, hp.z);
      padMesh.receiveShadow = true;
      padMesh.castShadow = !this.isSoftwareGl;
      padMesh.visible = startVisible;
      this.scene.add(padMesh);

      const bermGroup = buildHescoBerm(4.2);
      bermGroup.position.set(hp.x, 0.04, hp.z);
      bermGroup.visible = startVisible;
      this.scene.add(bermGroup);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(3.25, 3.72, 8), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.rotation.z = Math.PI / 8;
      ringMesh.position.set(hp.x, 0.38, hp.z);
      ringMesh.visible = startVisible;
      this.scene.add(ringMesh);

      const hitBox = new THREE.Mesh(hitGeo, hitMat);
      hitBox.position.set(hp.x, 1.1, hp.z);
      hitBox.userData = { padId: hp.id };
      hitBox.visible = false;
      this.scene.add(hitBox);

      this.pads.push({
        id: hp.id,
        label: hp.label,
        x: hp.x,
        z: hp.z,
        unlockTier: hp.unlockTier,
        unlocked: startVisible,
        padMesh,
        bermGroup,
        ringMat,
        ringMesh,
        hitBox,
        turret: null,
        rig: null,
        sweepGroup: null,
        recoilAmount: 0,
        laserBeam: null,
        laserTimer: 0,
        currentYaw: 0,
        currentPitch: -0.4,
      });
    }
  }

  private initParticlePools(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        kind: 'fire',
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        grow: 1,
        gravity: 0,
        color: new THREE.Color(0xffffff),
      });
    }

    for (let i = 0; i < 140; i++) {
      const f = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      f.visible = false;
      this.scene.add(f);
      this.fireSprites.push(f);
    }

    for (let i = 0; i < 140; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.smokePuff,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      s.visible = false;
      this.scene.add(s);
      this.smokeSprites.push(s);
    }

    const debrisGeo = new THREE.BoxGeometry(0.42, 0.24, 0.65);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff5a1f,
      emissiveIntensity: 0.7,
      roughness: 0.55,
      metalness: 0.4,
    });
    this.debrisInstanced = new THREE.InstancedMesh(debrisGeo, debrisMat, 140);
    this.debrisInstanced.frustumCulled = false;
    this.debrisInstanced.count = 0;
    this.scene.add(this.debrisInstanced);
  }

  private initOverlayHelpers(): void {
    this.rangeCircle = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.rangeCircle.rotation.x = -Math.PI / 2;
    this.rangeCircle.position.y = 0.28;
    this.rangeCircle.visible = false;
    this.scene.add(this.rangeCircle);

    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    this.rangeRingBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }),
    );
    this.rangeRingBorder.position.y = 0.34;
    this.rangeRingBorder.visible = false;
    this.scene.add(this.rangeRingBorder);

    this.ghostMarker = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 8),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.ghostMarker.rotation.x = -Math.PI / 2;
    this.ghostMarker.position.y = 0.45;
    this.ghostMarker.visible = false;
    this.scene.add(this.ghostMarker);

    this.targetReticle = new THREE.Group();
    const retRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.55, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, depthTest: false }),
    );
    retRing.rotation.x = -Math.PI / 2;
    this.targetReticle.add(retRing);
    this.targetReticle.visible = false;
    this.targetReticle.renderOrder = 30;
    this.scene.add(this.targetReticle);
  }

  // ---- LIMITED-TIME FIGHTER JETS (SHOP AIR SUPPORT CONTRACTS) ----

  private spawnFighterJet(
    lifeSec: number,
    initialAngle: number,
    options: { instantAirborne?: boolean; fireInterval?: number; isDemoFlyby?: boolean } = {},
  ): void {
    const { instantAirborne = false, fireInterval = 1.7, isDemoFlyby = false } = options;
    const rig = buildActiveFighterJet(this.textures.softGlow);
    const orbitRadius = 38 + Math.random() * 10;
    const cruiseAlt = 20 + Math.random() * 5;
    const startPos = instantAirborne
      ? new THREE.Vector3(Math.cos(initialAngle) * orbitRadius, cruiseAlt, Math.sin(initialAngle) * orbitRadius)
      : new THREE.Vector3(-34, 1.4, 0);

    rig.root.position.copy(startPos);
    this.dynamicGroup.add(rig.root);

    const makeWingTrail = () => {
      const buf = new Float32Array(JET_TRAIL_POINTS * 3);
      for (let i = 0; i < JET_TRAIL_POINTS; i++) {
        buf[i * 3] = startPos.x;
        buf[i * 3 + 1] = startPos.y;
        buf[i * 3 + 2] = startPos.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(buf, 3));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.22 }),
      );
      this.dynamicGroup.add(line);
      return { buf, line };
    };

    const left = makeWingTrail();
    const right = makeWingTrail();

    this.jets.push({
      id: this.nextEntityId++,
      lifeLeft: lifeSec,
      isDemoFlyby,
      state: instantAirborne ? 'patrol' : 'takeoff',
      orbitAngle: initialAngle,
      orbitRadius,
      cruiseAlt,
      speed: 33,
      pos: startPos,
      vel: new THREE.Vector3(instantAirborne ? 0 : 32, 0, 0),
      bank: 0,
      fireCooldown: 0.8 + Math.random() * 0.6,
      fireInterval,
      rig,
      trailLeftPositions: left.buf,
      trailRightPositions: right.buf,
      trailLeftLine: left.line,
      trailRightLine: right.line,
      trailTimer: 0,
    });
  }

  private updateFighterJets(dt: number, combatEnabled: boolean): void {
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const jet = this.jets[i];
      if (!jet.isDemoFlyby && jet.state !== 'depart') {
        jet.lifeLeft -= dt;
        if (jet.lifeLeft <= 0) {
          jet.lifeLeft = 0;
          jet.state = 'depart';
          this.pushRadio('VIPER-1', 'Bingo fuel — returning to base. Airspace handed back to SAMs.', 'info');
        }
      }

      if (jet.state === 'takeoff') {
        jet.pos.x += dt * 36;
        jet.pos.y += Math.max(0, (jet.pos.x + 12) * 0.42) * dt;
        jet.vel.set(36, Math.max(0, (jet.pos.x + 12) * 0.42), 0);
        jet.rig.root.position.copy(jet.pos);
        _vecA.copy(jet.pos).add(jet.vel);
        jet.rig.root.lookAt(_vecA);

        if (jet.pos.x > 34 || jet.pos.y >= jet.cruiseAlt) {
          jet.state = 'patrol';
          jet.orbitAngle = Math.atan2(jet.pos.z, jet.pos.x);
        }
      } else if (jet.state === 'depart') {
        // Fuel expired — climb away smoothly out of the combat valley (RTB)
        _vecA.set(Math.cos(jet.orbitAngle), 0.35, Math.sin(jet.orbitAngle)).normalize();
        jet.vel.lerp(_vecA.multiplyScalar(54), Math.min(1, dt * 4));
        jet.pos.addScaledVector(jet.vel, dt);
        jet.rig.root.position.copy(jet.pos);
        _vecB.copy(jet.pos).add(jet.vel);
        jet.rig.root.lookAt(_vecB);
        if (distance2D(jet.pos.x, jet.pos.z, 0, 0) > 155 || jet.pos.y > 75) {
          this.disposeJetVisuals(jet);
          this.jets.splice(i, 1);
          continue;
        }
      } else {
        const angularSpeed = (jet.speed / jet.orbitRadius) * (jet.id % 2 === 0 ? 1 : -1);
        jet.orbitAngle += angularSpeed * dt;
        const tx = Math.cos(jet.orbitAngle) * jet.orbitRadius;
        const tz = Math.sin(jet.orbitAngle) * jet.orbitRadius;
        const ty = jet.cruiseAlt + Math.sin(this.simTime * 0.8 + jet.id) * 2.2;

        _vecA.set(tx, ty, tz).sub(jet.pos);
        const dir = _vecA.lengthSq() > 0.01 ? _vecA.normalize() : _vecC.set(1, 0, 0);
        jet.vel.lerp(dir.multiplyScalar(jet.speed), Math.min(1, dt * 4.5));
        jet.pos.addScaledVector(jet.vel, dt);

        jet.rig.root.position.copy(jet.pos);
        _vecB.copy(jet.pos).add(jet.vel);
        jet.rig.root.lookAt(_vecB);
        jet.bank = THREE.MathUtils.damp(jet.bank, angularSpeed > 0 ? -0.45 : 0.45, 4, dt);
        jet.rig.root.rotateZ(jet.bank);

        if (combatEnabled) {
          jet.fireCooldown -= dt;
          if (jet.fireCooldown <= 0) {
            const target = this.pickJetTarget(jet);
            if (target) {
              this.fireJetMissile(jet, target);
              jet.fireCooldown = jet.fireInterval;
            } else {
              jet.fireCooldown = 0.4;
            }
          }
        }
      }

      // Pulse afterburners gently
      const flicker = 1.2 + Math.sin(this.simTime * 28 + jet.id) * 0.25;
      for (const b of jet.rig.burners) b.scale.set(flicker, flicker, 1);

      // Wingtip condensation contrails
      jet.trailTimer += dt;
      if (jet.trailTimer >= 0.045) {
        jet.trailTimer = 0;
        const updateWing = (buf: Float32Array, line: THREE.Line, side: number) => {
          for (let k = JET_TRAIL_POINTS - 1; k > 0; k--) {
            buf[k * 3] = buf[(k - 1) * 3];
            buf[k * 3 + 1] = buf[(k - 1) * 3 + 1];
            buf[k * 3 + 2] = buf[(k - 1) * 3 + 2];
          }
          _vecC.set(side * 3.1, 0, -1.5).applyQuaternion(jet.rig.root.quaternion).add(jet.pos);
          buf[0] = _vecC.x;
          buf[1] = _vecC.y;
          buf[2] = _vecC.z;
          (line.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        };
        updateWing(jet.trailLeftPositions, jet.trailLeftLine, -1);
        updateWing(jet.trailRightPositions, jet.trailRightLine, 1);
      }
    }
  }

  private pickJetTarget(jet: ActiveJet): ActiveThreat | null {
    let best: ActiveThreat | null = null;
    let bestScore = -Infinity;
    for (const t of this.threats) {
      if (!t.detected || t.hp <= 0) continue;
      const d = distance3D(jet.pos, t.pos);
      if (d > 78) continue;
      const w = THREAT_SPECS[t.type].threatWeight * 22 - d * 0.6;
      if (w > bestScore) {
        bestScore = w;
        best = t;
      }
    }
    return best;
  }

  private fireJetMissile(jet: ActiveJet, target: ActiveThreat): void {
    const speed = 78;
    const lead = solveInterceptPoint(jet.pos, target.pos, target.vel, speed, 1.5);
    const dir = _vecC.set(lead.point.x, lead.point.y, lead.point.z).sub(jet.pos).normalize();

    const mesh = new THREE.Mesh(this.projMissileGeo, this.projMissileMat);
    mesh.position.copy(jet.pos);
    mesh.lookAt(lead.point.x, lead.point.y, lead.point.z);
    this.dynamicGroup.add(mesh);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xfef08a,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    glow.scale.set(2.0, 2.0, 1);
    mesh.add(glow);

    const trailPositions = new Float32Array(PROJ_TRAIL_POINTS * 3);
    for (let i = 0; i < PROJ_TRAIL_POINTS; i++) {
      trailPositions[i * 3] = jet.pos.x;
      trailPositions[i * 3 + 1] = jet.pos.y;
      trailPositions[i * 3 + 2] = jet.pos.z;
    }
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailLine = new THREE.Line(
      tGeo,
      new THREE.LineBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.78 }),
    );
    this.dynamicGroup.add(trailLine);

    this.audio.playMissileLaunch(false);

    this.projectiles.push({
      id: this.nextEntityId++,
      fromTurretPad: -1,
      defenseType: 'talon_sam',
      isTracer: false,
      isAirToAir: true,
      pos: jet.pos.clone(),
      vel: dir.clone().multiplyScalar(speed),
      speed,
      damage: 135,
      blastRadius: 6.0,
      turnRate: 6.2,
      targetThreatId: target.id,
      age: 0,
      maxAge: 2.4,
      mesh,
      glow,
      trailPositions,
      trailLine,
    });
  }

  private disposeJetVisuals(jet: ActiveJet): void {
    this.dynamicGroup.remove(jet.rig.root);
    this.dynamicGroup.remove(jet.trailLeftLine);
    this.dynamicGroup.remove(jet.trailRightLine);
    jet.trailLeftLine.geometry.dispose();
    jet.trailRightLine.geometry.dispose();
  }

  // ---- INPUT & EVENTS ----

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleWindowBlur);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private handleContextLost = (e: Event) => e.preventDefault();
  private handleContextMenu = (e: MouseEvent) => e.preventDefault();
  private handleWindowBlur = () => {
    this.keysPressed.clear();
    this.isDragging = false;
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    const aspect = width / height;

    this.orthoCam.left = -this.camZoom * aspect;
    this.orthoCam.right = this.camZoom * aspect;
    this.orthoCam.top = this.camZoom;
    this.orthoCam.bottom = -this.camZoom;
    this.orthoCam.updateProjectionMatrix();

    this.perspCam.aspect = aspect;
    this.perspCam.updateProjectionMatrix();
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.updatePointerNdc(e.clientX, e.clientY);

    if (this.isDragging && this.appState === 'playing') {
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      if (Math.hypot(dx, dy) > 5) this.dragMoved = true;
      if (this.dragMoved) {
        if ((this.dragButton === 2 || this.dragButton === 1) && this.cameraMode === '3d') {
          // Full 360° spherical orbit: horizontal yaw + vertical pitch
          this.camOrbitYawTarget -= dx * 0.0075;
          this.camOrbitPitchTarget = clamp(this.camOrbitPitchTarget + dy * 0.0055, 0.22, 1.42);
        } else {
          const panScale = this.camZoom * 0.0024;
          const cos = Math.cos(this.camOrbitYaw);
          const sin = Math.sin(this.camOrbitYaw);
          this.camTarget.x = clamp(this.camTarget.x - (dx * cos + dy * sin) * panScale, -72, 72);
          this.camTarget.z = clamp(this.camTarget.z - (dy * cos - dx * sin) * panScale, -72, 72);
        }
        this.dragStart = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (this.appState !== 'playing') {
      this.hoveredPadId = null;
      return;
    }

    this.raycaster.setFromCamera(this.pointerNdc, this.activeCam);
    const unlockedHitBoxes = this.pads.filter((p) => p.unlocked).map((p) => p.hitBox);
    const hits = this.raycaster.intersectObjects(unlockedHitBoxes, false);
    this.hoveredPadId = hits.length > 0 ? (hits[0].object.userData.padId as number) : null;
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    this.updatePointerNdc(e.clientX, e.clientY);
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.dragButton = e.button;
    this.dragMoved = false;
    this.isDragging = true;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.dragMoved || this.appState !== 'playing' || e.button !== 0) return;

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.activeCam);

    const unlockedHitBoxes = this.pads.filter((p) => p.unlocked).map((p) => p.hitBox);
    const padHits = this.raycaster.intersectObjects(unlockedHitBoxes, false);
    if (padHits.length > 0) {
      this.handlePadClick(padHits[0].object.userData.padId as number);
      return;
    }

    if (this.threats.length > 0) {
      const hitGround = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hitGround)) {
        let closest: ActiveThreat | null = null;
        let bestDist = 10;
        for (const t of this.threats) {
          const d = distance2D(t.pos.x, t.pos.z, hitGround.x, hitGround.z);
          if (d < bestDist) {
            bestDist = d;
            closest = t;
          }
        }
        if (closest) {
          this.designatedThreatId = closest.id;
          this.audio.playUiClick(1.35);
          this.emitSnapshot();
          return;
        }
      }
    }

    this.selectedPadId = null;
    this.emitSnapshot();
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camZoomTarget = clampCameraZoom(this.camZoomTarget + Math.sign(e.deltaY) * 6);
    this.emitSnapshot();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    const k = e.key.toLowerCase();

    if (this.appState === 'title') {
      if (k === 'enter' || k === ' ') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (k === 'm') {
      this.toggleMute();
      return;
    }
    if (k === 'p' || k === 'escape') {
      e.preventDefault();
      if (this.appState === 'playing') this.setPaused(true);
      else if (this.appState === 'paused') this.setPaused(false);
      return;
    }
    if (k === 'r' && (this.appState === 'playing' || this.appState === 'paused')) {
      this.restartGame();
      return;
    }
    if (this.appState !== 'playing') return;

    this.keysPressed.add(k);

    const buildKeys: Record<string, DefenseSystemId> = {
      '1': 'vigil_radar',
      '2': 'phalanx_ciws',
      '3': 'talon_sam',
      '4': 'iron_mortar',
      '5': 'tempest_hpm',
      '6': 'sentinel_pac',
      '7': 'storm_mlrs',
      '8': 'helios_dew',
      '9': 'aegis_rail',
      '0': 'hyperion_thaad',
    };
    if (buildKeys[k]) {
      this.selectBuildType(buildKeys[k]);
    } else if (k === 'f') {
      this.triggerEmpCountermeasure();
    } else if (k === ' ') {
      if (this.wavePhase === 'prep' || this.wavePhase === 'intermission') {
        e.preventDefault();
        this.startNextWave();
      }
    } else if (k === 'v') {
      this.toggleCameraMode();
    } else if (k === 'home') {
      this.resetCameraView();
    } else if (k === '=' || k === '+') {
      this.zoomIn();
    } else if (k === '-' || k === '_') {
      this.zoomOut();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  // ---- PUBLIC API FOR REACT HUD ----

  public startGame(fromGesture = true): void {
    if (fromGesture) {
      this.audio.unlock();
      this.audio.playUiClick(1.1);
    }
    (document.activeElement as HTMLElement | null)?.blur();
    this.renderer.domElement.focus();
    this.keysPressed.clear();
    if (this.appState === 'title' || this.appState === 'gameover') {
      this.resetRunState('playing');
    } else {
      this.appState = 'playing';
    }
    this.syncBodyState();
    this.audio.setMusicMode(this.wavePhase === 'combat' ? 'combat' : 'prep');
    this.emitSnapshot();
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.playUiClick(0.95);
    this.keysPressed.clear();
    this.resetRunState('playing');
    this.syncBodyState();
    this.audio.setMusicMode('prep');
    this.emitSnapshot();
  }

  public returnToTitle(): void {
    this.audio.playUiClick(0.85);
    this.keysPressed.clear();
    this.resetRunState('title');
    this.syncBodyState();
    this.audio.setMusicMode('menu');
    this.emitSnapshot();
  }

  public setPaused(paused: boolean): void {
    if (this.appState === 'title' || this.appState === 'gameover') return;
    this.appState = paused ? 'paused' : 'playing';
    if (paused) this.voice.cancel();
    this.audio.setMusicMode(paused ? 'paused' : this.wavePhase === 'combat' ? 'combat' : 'prep');
    this.syncBodyState();
    this.emitSnapshot();
  }

  public updateLeaderboardCallsign(rawName: string): void {
    if (!this.currentRunId) return;
    const clean = rawName.replace(/[^a-zA-Z0-9\-_ ]/g, '').trim().slice(0, 16) || 'COMMANDER';
    const existing = this.leaderboard.find((e) => e.id === this.currentRunId);
    if (!existing) return;
    this.leaderboard = mergeLeaderboard(this.leaderboard, { ...existing, callsign: clean.toUpperCase() }, 8);
    this.saveLeaderboard();
    this.emitSnapshot();
  }

  public toggleMute(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.voice.setMuted(muted);
    this.emitSnapshot();
  }

  public toggleVoice(): void {
    this.audio.unlock();
    this.voice.toggleEnabled();
    this.emitSnapshot();
  }

  public toggleCameraMode(): void {
    this.audio.playUiClick(1.1);
    this.cameraMode = this.cameraMode === '3d' ? '2d' : '3d';
    this.emitSnapshot();
  }

  public rotateCameraBy(deltaDeg: number): void {
    this.audio.unlock();
    this.audio.playUiClick(1.05);
    this.camOrbitYawTarget += (deltaDeg * Math.PI) / 180;
    this.emitSnapshot();
  }

  public resetCameraView(): void {
    this.audio.unlock();
    this.audio.playUiClick(1.0);
    this.camOrbitYawTarget = 0;
    this.camOrbitPitchTarget = 0.48;
    this.camTarget.set(0, 0, 5);
    this.camZoomTarget = DEFAULT_CAM_ZOOM;
    this.emitSnapshot();
  }

  public zoomIn(): void {
    this.camZoomTarget = clampCameraZoom(this.camZoomTarget - 10);
    this.emitSnapshot();
  }

  public zoomOut(): void {
    this.camZoomTarget = clampCameraZoom(this.camZoomTarget + 10);
    this.emitSnapshot();
  }

  public setZoomPct(pct: number): void {
    const norm = clamp(pct / 100, 0, 1);
    this.camZoomTarget = MAX_CAM_ZOOM - norm * (MAX_CAM_ZOOM - MIN_CAM_ZOOM);
    this.emitSnapshot();
  }

  public toggleSpeed(): void {
    this.audio.playUiClick(1.05);
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.emitSnapshot();
  }

  public selectBuildType(type: DefenseSystemId | null): void {
    this.audio.unlock();
    this.audio.playUiClick(1.15);
    this.selectedBuildType = this.selectedBuildType === type ? null : type;
    if (this.selectedBuildType) this.selectedPadId = null;
    this.emitSnapshot();
  }

  public clearSelection(): void {
    this.selectedPadId = null;
    this.emitSnapshot();
  }

  public handlePadClick(padId: number): void {
    const pad = this.pads[padId];
    if (!pad) return;
    if (pad.turret) {
      this.selectedPadId = padId;
      this.selectedBuildType = null;
      this.audio.playUiClick(1.1);
      this.emitSnapshot();
      return;
    }
    if (this.selectedBuildType) {
      this.installDefenseOnPad(padId, this.selectedBuildType);
    } else {
      this.selectedPadId = padId;
      this.emitSnapshot();
    }
  }

  public installDefenseOnPad(padId: number, type: DefenseSystemId): boolean {
    const pad = this.pads[padId];
    if (!pad || !pad.unlocked || pad.turret) return false;
    const cost = DEFENSE_SPECS[type].cost;
    if (!canAfford(this.credits, cost)) {
      this.audio.playUiClick(0.65);
      return false;
    }
    this.credits -= cost;
    this.mountTurret(pad, type, 1);
    this.recalculateRadarLinks();
    this.selectedPadId = padId;
    this.audio.playBuildInstall();
    this.spawnRingWave(pad.x, 0.35, pad.z, 6.2, 0x38bdf8, 0.45);
    this.pushRadio('BATTERY', `${DEFENSE_SPECS[type].name} online on ${pad.label}. Ready to engage.`, 'command');
    this.emitSnapshot();
    return true;
  }

  public upgradeSelectedTurret(): void {
    if (this.selectedPadId === null) return;
    const pad = this.pads[this.selectedPadId];
    if (!pad?.turret || pad.turret.tier >= 3) return;
    const cost = getUpgradeCost(pad.turret.type, pad.turret.tier);
    if (!canAfford(this.credits, cost)) return;
    this.credits -= cost;
    pad.turret.tier = (pad.turret.tier + 1) as 1 | 2 | 3;
    this.recalculateRadarLinks();
    pad.turret.hp = pad.turret.maxHp;
    if (pad.rig) {
      pad.rig.tierRings[0].visible = pad.turret.tier >= 2;
      pad.rig.tierRings[1].visible = pad.turret.tier >= 3;
    }
    this.audio.playBuildInstall();
    this.spawnRingWave(pad.x, 0.4, pad.z, 8.2, 0xf59e0b, 0.55);
    this.pushRadio('ENG-OPS', `${DEFENSE_SPECS[pad.turret.type].name} upgraded to Mk ${pad.turret.tier} on ${pad.label}.`, 'success');
    this.emitSnapshot();
  }

  public repairSelectedTurret(): void {
    if (this.selectedPadId === null) return;
    const pad = this.pads[this.selectedPadId];
    if (!pad?.turret) return;
    const cost = getRepairCost(pad.turret.hp, pad.turret.maxHp);
    if (cost <= 0 || !canAfford(this.credits, cost)) return;
    this.credits -= cost;
    pad.turret.hp = pad.turret.maxHp;
    this.audio.playUiClick(1.25);
    this.pushRadio('ENG-OPS', `${pad.label} battery restored to 100% integrity.`, 'success');
    this.emitSnapshot();
  }

  public cycleSelectedPriority(): void {
    if (this.selectedPadId === null) return;
    const pad = this.pads[this.selectedPadId];
    if (!pad?.turret) return;
    const order: TargetPriority[] = ['closest', 'highest_threat', 'ballistic_first'];
    pad.turret.priority = order[(order.indexOf(pad.turret.priority) + 1) % order.length];
    this.audio.playUiClick(1.1);
    this.emitSnapshot();
  }

  public sellSelectedTurret(): void {
    if (this.selectedPadId === null) return;
    const pad = this.pads[this.selectedPadId];
    if (!pad?.turret) return;
    const name = DEFENSE_SPECS[pad.turret.type].name;
    const refund = getSellRefund(pad.turret.type, pad.turret.tier);
    this.credits += refund;
    this.unmountTurret(pad);
    this.recalculateRadarLinks();
    this.selectedPadId = null;
    this.audio.playUiClick(0.8);
    this.pushRadio('LOGISTICS', `${name} dismantled from ${pad.label}. Refunded +$${refund}.`, 'info');
    this.emitSnapshot();
  }

  public triggerEmpCountermeasure(): void {
    if (this.appState !== 'playing' || this.empCooldown > 0) return;
    this.audio.unlock();
    this.empCooldown = EMP_COOLDOWN_SEC;
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.hitstopTimer = 0.045;
    this.audio.playExplosion('emp');
    this.spawnRingWave(0, 6.5, 0, 58, 0x38bdf8, 0.85);
    this.spawnRingWave(0, 1.2, 0, 54, 0xfde047, 0.72);
    this.spawnBlastLight(0, 12, 0, 26, 0.55);

    for (let i = this.threats.length - 1; i >= 0; i--) {
      const t = this.threats[i];
      if (distance2D(t.pos.x, t.pos.z, 0, 0) <= 58) {
        this.damageThreat(t, t.type === 'shaheen_drone' ? 999 : 70, null);
      }
    }
    this.pushRadio('OVERLORD', 'EMP Blast Dome discharged — electromagnetic wave sweeping sector!', 'command', true);
    this.emitSnapshot();
  }

  public startNextWave(): void {
    if (this.appState !== 'playing') return;
    if (this.wavePhase !== 'prep' && this.wavePhase !== 'intermission') return;
    this.audio.unlock();
    this.audio.playUiClick(1.15);
    const nextNum = this.wavePhase === 'prep' ? 1 : this.wave + 1;
    this.beginWave(nextNum);
    this.emitSnapshot();
  }

  public purchaseShopItem(itemId: ShopItemId): boolean {
    if (this.appState !== 'playing') return false;
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item || !canAfford(this.credits, item.cost)) {
      this.audio.playUiClick(0.65);
      return false;
    }

    if (item.category === 'air_support') {
      this.credits -= item.cost;
      const count = item.jetCount ?? 1;
      const dur = item.durationSec ?? 28;
      for (let i = 0; i < count; i++) {
        this.spawnFighterJet(dur, (i / count) * Math.PI * 2, {
          instantAirborne: false,
          fireInterval: item.jetFireInterval ?? 1.7,
        });
      }
      this.audio.playShopPurchase();
      this.audio.playMissileLaunch(true);
      this.pushRadio(
        'VIPER-1',
        count > 1
          ? `Scrambling ${count}x interceptors down Runway 09/27 — on station for ${dur}s.`
          : `Viper-1 airborne off Runway 09/27 — weapons free for ${dur}s.`,
        'command',
      );
      this.emitSnapshot();
      return true;
    }

    if (item.id === 'emp_charge') {
      if (this.empCooldown <= 0.1) return false;
      this.credits -= item.cost;
      this.empCooldown = 0;
      this.audio.playShopPurchase();
      this.pushRadio('ENG-OPS', 'EMP Dome capacitors cycled — ready to fire!', 'success');
      this.emitSnapshot();
      return true;
    }

    if (item.id === 'base_repair') {
      const needsRepair = this.structures.some((s) => s.unlocked && !s.destroyed && s.hp < s.maxHp);
      if (!needsRepair) return false;
      this.credits -= item.cost;
      for (const s of this.structures) {
        if (!s.unlocked || s.destroyed) continue;
        s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.28));
        const pct = s.hp / s.maxHp;
        s.hpBarFill.scale.x = Math.max(0.01, pct);
        (s.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(
          pct > 0.55 ? 0x10b981 : pct > 0.25 ? 0xf59e0b : 0xef4444,
        );
        if (pct >= 0.99) {
          s.hpBarBg.visible = false;
          s.hpBarFill.visible = false;
        }
      }
      this.audio.playShopPurchase();
      this.spawnRingWave(0, 1.0, 0, 32, 0x10b981, 0.72);
      this.pushRadio('ENG-OPS', 'Field repair crews patched surviving structures (+28% HP).', 'success');
      this.emitSnapshot();
      return true;
    }

    return false;
  }

  // ---- INTERNAL STATE HELPERS ----

  private pushRadio(sender: string, text: string, tone: RadioTone, urgent = false): void {
    const m = Math.floor(this.survivalSec / 60);
    const s = Math.floor(this.survivalSec % 60);
    const timestamp = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    this.radioMessages = [
      ...this.radioMessages.slice(-3),
      { id: this.nextRadioId++, sender, text, tone, timestamp },
    ];
    if (this.appState === 'playing') {
      this.audio.playRadioChirp(urgent);
      this.voice.speak(sender, text, urgent);
    }
  }

  private saveLeaderboard(): void {
    try {
      localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(this.leaderboard));
    } catch {
      // ignore storage errors
    }
  }

  private applyBaseTier(tier: 1 | 2 | 3, announce = false): void {
    const grew = tier > this.baseTier;
    this.baseTier = tier;

    for (const slab of this.expansionAprons) {
      slab.mesh.visible = slab.tier <= tier;
    }
    for (const s of this.structures) {
      const shouldUnlock = s.unlockTier <= tier;
      if (shouldUnlock && !s.unlocked) {
        s.unlocked = true;
        s.hp = s.maxHp;
        s.destroyed = false;
        s.rig.root.scale.set(1, 1, 1);
        for (const m of s.rig.baseColorMats) m.mat.color.setHex(m.origColor);
      }
      s.rig.root.visible = s.unlocked;
      s.shadowMesh.visible = s.unlocked;
      if (s.bermGroup) s.bermGroup.visible = s.unlocked;
      if (!s.unlocked) {
        s.hpBarBg.visible = false;
        s.hpBarFill.visible = false;
      }
    }
    for (const p of this.pads) {
      const shouldUnlock = p.unlockTier <= tier;
      p.unlocked = shouldUnlock;
      p.padMesh.visible = shouldUnlock;
      p.bermGroup.visible = shouldUnlock;
      p.ringMesh.visible = shouldUnlock;
    }

    if (announce && grew) {
      this.spawnRingWave(0, 0.5, 0, 72, 0x10b981, 1.0);
      // Do NOT override the player's camera angle or zoom on base expansion!
      this.pushRadio(
        'OVERLORD',
        tier === 2
          ? 'SECTOR EXPANSION TIER 2 — North aprons live! +4 new defense pads & 2 facilities online.'
          : 'SECTOR EXPANSION TIER 3 — Forward annexes online! +4 more pads unlocked. Full perimeter alert.',
        'success',
        true,
      );
    }
  }

  private beginWave(waveNum: number): void {
    const targetTier = getBaseTierForWave(waveNum);
    if (targetTier > this.baseTier) {
      this.applyBaseTier(targetTier, true);
    }

    const plan = buildUnlimitedWavePlan(waveNum);
    this.wave = plan.wave;
    this.wavePhase = 'combat';
    this.waveSpawnQueue = [...plan.queue];
    this.enemyFighterQueue = plan.enemyFighterCount;
    this.enemyFighterSpawnTimer = 2.6;
    this.waveTotalEnemies = plan.queue.length + plan.enemyFighterCount;
    this.waveSpawnInterval = plan.spawnInterval;
    this.waveHpScale = plan.hpScale;
    this.waveSpeedScale = plan.speedScale;
    this.waveBonusCredits = plan.bonusCredits;
    this.waveBonusScore = plan.bonusScore;
    this.waveIntermissionTimer = 0;
    this.waveTimerMaxSec = 0;
    this.nextSpawnTimer = waveNum === 1 ? 1.5 : 0.85;
    this.audio.setMusicMode('combat');

    if (plan.enemyFighterCount > 0) {
      this.pushRadio(
        'OVERLORD',
        `WAVE ${waveNum} — Bandits detected! ${plan.enemyFighterCount}x hostile CRIMSON-29 fighters inbound!`,
        'alert',
        true,
      );
    } else if (waveNum === 1) {
      this.pushRadio('TOWER', 'Radar green — Wave 1 hostiles entering valley. Weapons free!', 'alert');
    } else {
      this.pushRadio(
        'TOWER',
        `Wave ${waveNum} inbound — ${this.waveTotalEnemies} bogeys on scope. Hold the line!`,
        'alert',
      );
    }
  }

  private resetRunState(initialAppState: AppState): void {
    this.appState = initialAppState;
    this.credits = STARTING_CREDITS;
    this.score = 0;
    this.isNewBest = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.survivalSec = 0;
    this.totalIntercepted = 0;
    this.totalImpacts = 0;
    this.empCooldown = 0;
    this.speedMultiplier = 1;
    this.selectedBuildType = 'talon_sam';
    this.selectedPadId = null;
    this.designatedThreatId = null;
    this.currentRunId = null;
    this.voice.cancel();
    this.radioMessages = [];
    this.lastImpactRadioAt = -10;
    this.lastKillRadioAt = -10;
    this.camTarget.set(0, 0, 5);
    this.camZoom = DEFAULT_CAM_ZOOM;
    this.camZoomTarget = DEFAULT_CAM_ZOOM;
    this.camOrbitYaw = 0;
    this.camOrbitYawTarget = 0;
    this.camOrbitPitch = 0.48;
    this.camOrbitPitchTarget = 0.48;
    this.handleResize();

    for (const t of this.threats) this.disposeThreatVisuals(t);
    this.threats = [];
    for (const p of this.projectiles) this.disposeProjectileVisuals(p);
    this.projectiles = [];
    for (const j of this.jets) this.disposeJetVisuals(j);
    this.jets = [];
    while (this.craterGroup.children.length > 0) this.craterGroup.remove(this.craterGroup.children[0]);
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    }
    this.shockwaves = [];
    for (const pt of this.particles) pt.active = false;
    this.debrisInstanced.count = 0;

    for (const s of this.structures) {
      s.hp = s.maxHp;
      s.destroyed = false;
      s.hitFlash = 0;
      s.hpBarBg.visible = false;
      s.hpBarFill.visible = false;
      s.rig.root.scale.set(1, 1, 1);
      for (const m of s.rig.baseColorMats) m.mat.color.setHex(m.origColor);
    }

    for (const pad of this.pads) this.unmountTurret(pad);
    this.baseTier = 1;
    this.applyBaseTier(1, false);

    // Start with 1 VIGIL-400 Radar + 1 TALON-SAM battery
    this.mountTurret(this.pads[INITIAL_RADAR_PAD_ID], 'vigil_radar', 1);
    this.mountTurret(this.pads[INITIAL_SAM_PAD_ID], 'talon_sam', 1);
    this.recalculateRadarLinks();

    // Start in Pre-Wave 1 Prep phase so player can buy & position weapons first!
    this.wave = 1;
    this.wavePhase = 'prep';
    const previewPlan = buildUnlimitedWavePlan(1);
    this.waveSpawnQueue = [];
    this.enemyFighterQueue = 0;
    this.waveTotalEnemies = previewPlan.queue.length;
    this.waveBonusCredits = previewPlan.bonusCredits;
    this.waveBonusScore = previewPlan.bonusScore;
    this.waveTimerMaxSec = PRE_WAVE_PREP_SEC;
    this.waveIntermissionTimer = PRE_WAVE_PREP_SEC;

    if (initialAppState === 'title') {
      // Pure visual flyby on title screen; gameplay starts with ZERO permanent jets!
      this.spawnFighterJet(999, 0.4, { instantAirborne: true, isDemoFlyby: true });
      this.spawnFighterJet(999, Math.PI + 0.4, { instantAirborne: true, isDemoFlyby: true });
      this.audio.setMusicMode('menu');
    } else {
      this.audio.setMusicMode('prep');
      this.pushRadio(
        'OVERLORD',
        `Bastion Command online. Deploy weapons now — Wave 1 arrives in ${PRE_WAVE_PREP_SEC}s.`,
        'command',
      );
      this.pushRadio('TOWER', 'Tip: Press B for tactical jets or Space to launch early.', 'info');
    }
  }

  private mountTurret(pad: PadVisual, type: DefenseSystemId, tier: 1 | 2 | 3): void {
    this.unmountTurret(pad);
    const spec = DEFENSE_SPECS[type];
    const stats = computeSystemEffectiveStats(type, tier, false, 0);
    const turret: InstalledTurret = {
      padId: pad.id,
      type,
      tier,
      priority: type === 'hyperion_thaad' || type === 'sentinel_pac' ? 'ballistic_first' : 'closest',
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      kills: 0,
      ammo: spec.magazineSize,
      reloadTimer: 0,
      magazineTimer: 0,
      beamHeat: 0,
      radarLinked: false,
      effectiveRange: stats.range,
      effectiveReload: stats.reload,
      effectiveDamage: stats.damage,
    };

    const rig = buildDefenseModel(type);
    rig.root.position.set(pad.x, 0.34, pad.z);
    rig.tierRings[0].visible = tier >= 2;
    rig.tierRings[1].visible = tier >= 3;
    this.scene.add(rig.root);

    pad.turret = turret;
    pad.rig = rig;
    pad.currentYaw = 0;
    pad.currentPitch = -0.4;

    if (type === 'vigil_radar') {
      const sweepGroup = new THREE.Group();
      sweepGroup.position.set(pad.x, 0.36, pad.z);
      const sector = new THREE.Mesh(
        new THREE.CircleGeometry(stats.range, 32, 0, Math.PI * 0.24),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      sector.rotation.x = -Math.PI / 2;
      sweepGroup.add(sector);
      this.scene.add(sweepGroup);
      pad.sweepGroup = sweepGroup;
    }

    if (type === 'helios_dew') {
      const beam = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95 }),
      );
      beam.visible = false;
      this.scene.add(beam);
      pad.laserBeam = beam;
    }
  }

  private unmountTurret(pad: PadVisual): void {
    if (pad.rig) this.scene.remove(pad.rig.root);
    if (pad.sweepGroup) this.scene.remove(pad.sweepGroup);
    if (pad.laserBeam) this.scene.remove(pad.laserBeam);
    pad.rig = null;
    pad.sweepGroup = null;
    pad.laserBeam = null;
    pad.turret = null;
  }

  private recalculateRadarLinks(): void {
    const installed = this.pads.map((p) => p.turret).filter((t): t is InstalledTurret => Boolean(t));
    const coverage = computeRadarCoverage(installed);

    for (const pad of this.pads) {
      if (!pad.turret) continue;
      const radarTier = coverage.get(pad.id) ?? 0;
      const linked = radarTier > 0 && pad.turret.type !== 'vigil_radar';
      pad.turret.radarLinked = linked;
      const stats = computeSystemEffectiveStats(pad.turret.type, pad.turret.tier, linked, radarTier);
      pad.turret.effectiveRange = stats.range;
      pad.turret.effectiveReload = stats.reload;
      pad.turret.effectiveDamage = stats.damage;
      pad.turret.maxHp = stats.maxHp;

      if (pad.sweepGroup && pad.turret.type === 'vigil_radar') {
        (pad.sweepGroup.children[0] as THREE.Mesh).scale.setScalar(
          stats.range / DEFENSE_SPECS.vigil_radar.range,
        );
      }
      if (pad.rig) {
        pad.rig.statusLight.color.setHex(
          pad.turret.type === 'vigil_radar' ? 0x10b981 : linked ? 0x38bdf8 : 0xf59e0b,
        );
      }
    }
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.appState;
  }

  private getBaseHp(): number {
    return this.structures.reduce((acc, s) => (s.unlocked ? acc + Math.max(0, Math.round(s.hp)) : acc), 0);
  }

  private getBaseMaxHp(): number {
    return this.structures.reduce((acc, s) => (s.unlocked ? acc + s.maxHp : acc), 0);
  }

  private emitSnapshot(): void {
    const installedByPad: Record<number, { type: DefenseSystemId; tier: 1 | 2 | 3; radarLinked: boolean }> = {};
    let installedCount = 0;
    let radarCount = 0;
    let unlockedPadCount = 0;
    for (const pad of this.pads) {
      if (pad.unlocked) unlockedPadCount++;
      if (pad.turret) {
        installedCount++;
        if (pad.turret.type === 'vigil_radar') radarCount++;
        installedByPad[pad.id] = {
          type: pad.turret.type,
          tier: pad.turret.tier,
          radarLinked: pad.turret.radarLinked,
        };
      }
    }

    const selTurret =
      this.selectedPadId !== null && this.pads[this.selectedPadId]?.turret
        ? { ...this.pads[this.selectedPadId].turret! }
        : null;

    const activeCombatJets = this.jets.filter((j) => !j.isDemoFlyby && j.state !== 'depart');
    const jetMaxLifeLeft = activeCombatJets.reduce((mx, j) => Math.max(mx, j.lifeLeft), 0);
    const enemyFightersActive = this.threats.filter((t) => t.type === 'enemy_fighter').length;

    this.onSnapshot({
      appState: this.appState,
      cameraMode: this.cameraMode,
      cameraYawDeg: normalizeAngleDeg(this.camOrbitYawTarget),
      muted: this.audio.isMuted(),
      voiceEnabled: this.voice.isEnabled(),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      isNewBest: this.isNewBest,
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: computeStreakMultiplier(this.combo),
      wave: this.wave,
      wavePhase: this.wavePhase,
      waveEnemiesLeft: this.waveSpawnQueue.length + this.enemyFighterQueue + this.threats.length,
      waveTotalEnemies: this.waveTotalEnemies,
      waveTimerSec: Math.max(0, Math.ceil(this.waveIntermissionTimer)),
      waveTimerMaxSec: Math.max(1, this.waveTimerMaxSec),
      waveBonusCredits: this.waveBonusCredits,
      baseTier: this.baseTier,
      unlockedPadCount,
      survivalSec: Math.floor(this.survivalSec),
      credits: Math.round(this.credits),
      baseHp: this.getBaseHp(),
      baseMaxHp: this.getBaseMaxHp(),
      selectedBuildType: this.selectedBuildType,
      selectedPadId: this.selectedPadId,
      selectedTurret: selTurret,
      installedCount,
      radarCount,
      threatsActive: this.threats.length,
      enemyFightersActive,
      designatedThreatId: this.designatedThreatId,
      empCooldown: this.empCooldown,
      empMaxCooldown: EMP_COOLDOWN_SEC,
      jetsActive: activeCombatJets.length,
      jetMaxLifeLeft,
      zoomPct: computeZoomPct(this.camZoomTarget),
      structures: this.structures
        .filter((s) => s.unlocked)
        .map((s) => ({
          id: s.id,
          name: s.name,
          hp: Math.round(s.hp),
          maxHp: s.maxHp,
          destroyed: s.destroyed,
        })),
      radioMessages: this.radioMessages,
      leaderboard: this.leaderboard,
      currentRunId: this.currentRunId,
      totalIntercepted: this.totalIntercepted,
      totalImpacts: this.totalImpacts,
      speedMultiplier: this.speedMultiplier,
      installedByPad,
    });
  }

  // ---- MAIN SIMULATION & RENDER LOOP ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.updateCamera(rawDt);
    this.updateVisualEffects(rawDt);

    if (this.appState === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        const simDt = rawDt * this.speedMultiplier;
        this.simTime += simDt;
        this.stepSimulation(simDt);
      }
      this.updatePlacementHelpers();
    } else {
      this.simTime += rawDt;
      this.animateAmbientWorld(rawDt);
    }

    this.renderer.render(this.scene, this.activeCam);

    this.snapshotTimer += rawDt;
    if (this.snapshotTimer >= 0.14) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }

    this.scheduleNextFrame();
  };

  private animateAmbientWorld(dt: number): void {
    for (const s of this.structures) {
      if (s.rig.rotatingPart) s.rig.rotatingPart.rotation.y += dt * 1.1;
    }
    for (const pad of this.pads) {
      if (pad.turret?.type === 'vigil_radar' && pad.rig) {
        pad.rig.yawPivot.rotation.y += dt * 1.15;
        if (pad.sweepGroup) pad.sweepGroup.rotation.y = pad.rig.yawPivot.rotation.y;
      }
    }
    this.updateFighterJets(dt, false);
    this.rangeCircle.visible = false;
    this.rangeRingBorder.visible = false;
    this.ghostMarker.visible = false;
  }

  private updateCamera(dt: number): void {
    // Smooth zoom damping applied to BOTH 3D Third-Person and 2D Map!
    this.camZoom = THREE.MathUtils.damp(this.camZoom, this.camZoomTarget, 8.5, dt);
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    this.orthoCam.left = -this.camZoom * aspect;
    this.orthoCam.right = this.camZoom * aspect;
    this.orthoCam.top = this.camZoom;
    this.orthoCam.bottom = -this.camZoom;
    this.orthoCam.updateProjectionMatrix();

    if (this.appState === 'playing') {
      let mx = 0;
      let mz = 0;
      if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) mz -= 1;
      if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) mz += 1;
      if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) mx -= 1;
      if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) mx += 1;
      // Full 360° yaw rotation (Q/E) & elevation tilt (Z/C or PageUp/PageDown)
      if (this.keysPressed.has('q')) this.camOrbitYawTarget += dt * 1.6;
      if (this.keysPressed.has('e')) this.camOrbitYawTarget -= dt * 1.6;
      if (this.keysPressed.has('z') || this.keysPressed.has('pagedown')) {
        this.camOrbitPitchTarget = clamp(this.camOrbitPitchTarget - dt * 0.9, 0.22, 1.42);
      }
      if (this.keysPressed.has('c') || this.keysPressed.has('pageup')) {
        this.camOrbitPitchTarget = clamp(this.camOrbitPitchTarget + dt * 0.9, 0.22, 1.42);
      }

      const panSpeed = this.camZoom * 0.9;
      const cos = Math.cos(this.camOrbitYaw);
      const sin = Math.sin(this.camOrbitYaw);
      this.camPanVel.x = THREE.MathUtils.damp(this.camPanVel.x, (mx * cos + mz * sin) * panSpeed, 10, dt);
      this.camPanVel.z = THREE.MathUtils.damp(this.camPanVel.z, (mz * cos - mx * sin) * panSpeed, 10, dt);
      this.camTarget.x = clamp(this.camTarget.x + this.camPanVel.x * dt, -72, 72);
      this.camTarget.z = clamp(this.camTarget.z + this.camPanVel.z * dt, -72, 72);
    } else if (this.appState === 'title') {
      // Sweeping 360° scenic orbit over the expanded valley airbase
      this.camOrbitYawTarget = this.simTime * 0.14;
      this.camOrbitPitchTarget = 0.44;
      this.camTarget.set(0, 0, 0);
      this.camZoomTarget = 62;
    }

    this.camOrbitYaw = THREE.MathUtils.damp(this.camOrbitYaw, this.camOrbitYawTarget, 9, dt);
    this.camOrbitPitch = THREE.MathUtils.damp(this.camOrbitPitch, this.camOrbitPitchTarget, 9, dt);

    this.trauma = Math.max(0, this.trauma - dt * 1.45);
    const shake = this.trauma * this.trauma * 1.6;
    const sx = (Math.random() - 0.5) * shake;
    const sz = (Math.random() - 0.5) * shake;

    const targetBlend = this.cameraMode === '3d' ? 1 : 0;
    this.camBlend = THREE.MathUtils.damp(this.camBlend, targetBlend, 6.5, dt);

    // 2D Tactical Overhead Map (clear vertical margin above bottom dock)
    this.orthoCam.position.set(this.camTarget.x + sx, 165, this.camTarget.z + 4 + sz);
    this.orthoCam.lookAt(this.camTarget.x + sx * 0.3, 0, this.camTarget.z + sz * 0.3);

    // True 360° Spherical Third-Person Command Camera (yaw + pitch + zoom)
    const radius = this.camZoom * 1.52;
    const horiz = Math.cos(this.camOrbitPitch) * radius;
    const vert = Math.sin(this.camOrbitPitch) * radius;
    this.perspCam.position.set(
      this.camTarget.x + Math.sin(this.camOrbitYaw) * horiz + sx,
      Math.max(9, vert),
      this.camTarget.z + Math.cos(this.camOrbitYaw) * horiz + sz,
    );
    this.perspCam.lookAt(this.camTarget.x, 1.5, this.camTarget.z);

    this.activeCam = this.camBlend > 0.5 ? this.perspCam : this.orthoCam;
  }

  private updatePlacementHelpers(): void {
    const showPadId = this.selectedPadId ?? this.hoveredPadId;
    let ringShown = false;

    if (this.hoveredPadId !== null) {
      const pad = this.pads[this.hoveredPadId];
      this.ghostMarker.position.set(pad.x, 0.45, pad.z);
      this.ghostMarker.visible = true;
      (this.ghostMarker.material as THREE.MeshBasicMaterial).color.setHex(
        !pad.turret && this.selectedBuildType ? 0x10b981 : 0xf59e0b,
      );
    } else {
      this.ghostMarker.visible = false;
    }

    if (showPadId !== null) {
      const pad = this.pads[showPadId];
      let radius = 0;
      let colorHex = 0x38bdf8;
      if (pad.turret) {
        radius = pad.turret.effectiveRange;
        colorHex = new THREE.Color(DEFENSE_SPECS[pad.turret.type].accentHex).getHex();
      } else if (this.selectedBuildType) {
        radius = DEFENSE_SPECS[this.selectedBuildType].range;
        colorHex = new THREE.Color(DEFENSE_SPECS[this.selectedBuildType].accentHex).getHex();
      }
      if (radius > 0) {
        this.rangeCircle.position.set(pad.x, 0.26, pad.z);
        this.rangeCircle.scale.setScalar(radius);
        (this.rangeCircle.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        this.rangeCircle.visible = true;

        this.rangeRingBorder.position.set(pad.x, 0.34, pad.z);
        this.rangeRingBorder.scale.setScalar(radius);
        (this.rangeRingBorder.material as THREE.LineBasicMaterial).color.setHex(colorHex);
        this.rangeRingBorder.visible = true;
        ringShown = true;
      }
    }
    if (!ringShown) {
      this.rangeCircle.visible = false;
      this.rangeRingBorder.visible = false;
    }

    for (const pad of this.pads) {
      if (!pad.unlocked) continue;
      if (pad.id === this.selectedPadId) {
        pad.ringMat.color.setHex(0xf59e0b);
        pad.ringMat.opacity = 0.95;
      } else if (!pad.turret && this.selectedBuildType) {
        pad.ringMat.color.setHex(0x10b981);
        pad.ringMat.opacity = 0.56 + Math.sin(this.simTime * 4) * 0.16;
      } else if (pad.turret?.radarLinked) {
        pad.ringMat.color.setHex(0x38bdf8);
        pad.ringMat.opacity = 0.5;
      } else {
        pad.ringMat.color.setHex(0xcbd5e1);
        pad.ringMat.opacity = 0.28;
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.survivalSec += dt;
    if (this.empCooldown > 0) this.empCooldown = Math.max(0, this.empCooldown - dt);

    for (const s of this.structures) {
      if (s.rig.rotatingPart && !s.destroyed) s.rig.rotatingPart.rotation.y += dt * 1.3;
      if (s.hitFlash > 0) {
        s.hitFlash -= dt;
        const on = s.hitFlash > 0;
        for (const m of s.rig.baseColorMats) m.mat.color.setHex(on ? 0xffffff : m.origColor);
      }
      if (s.hpBarBg.visible) {
        s.hpBarBg.quaternion.copy(this.activeCam.quaternion);
        s.hpBarFill.quaternion.copy(this.activeCam.quaternion);
      }
    }

    // Unlimited wave phase state machine: prep -> combat -> intermission -> combat ...
    if (this.wavePhase === 'combat') {
      if (this.waveSpawnQueue.length > 0) {
        this.nextSpawnTimer -= dt;
        if (this.nextSpawnTimer <= 0) {
          const type = this.waveSpawnQueue.shift()!;
          const angle = Math.random() * Math.PI * 2;
          const alive = this.structures.filter((s) => s.unlocked && !s.destroyed);
          const targetStruct =
            alive.length > 0
              ? alive[Math.floor(Math.random() * alive.length)]
              : this.structures[0];

          this.createThreatEntity(
            type,
            {
              x: Math.cos(angle) * SPAWN_OUTER_RADIUS,
              y: type === 'shaheen_drone' ? 6 : 2,
              z: Math.sin(angle) * SPAWN_OUTER_RADIUS,
            },
            {
              x: targetStruct.x + (Math.random() - 0.5) * 3.0,
              y: 0.4,
              z: targetStruct.z + (Math.random() - 0.5) * 3.0,
            },
            targetStruct.id,
            false,
          );
          this.nextSpawnTimer = this.waveSpawnInterval * (0.86 + Math.random() * 0.28);
        }
      }

      if (this.enemyFighterQueue > 0) {
        this.enemyFighterSpawnTimer -= dt;
        if (this.enemyFighterSpawnTimer <= 0) {
          this.enemyFighterQueue -= 1;
          const angle = Math.random() * Math.PI * 2;
          this.createThreatEntity(
            'enemy_fighter',
            {
              x: Math.cos(angle) * (SPAWN_OUTER_RADIUS + 6),
              y: 19 + Math.random() * 4,
              z: Math.sin(angle) * (SPAWN_OUTER_RADIUS + 6),
            },
            { x: 0, y: 0.4, z: 0 },
            'hq',
            false,
          );
          this.enemyFighterSpawnTimer = Math.max(2.4, 5.2 - this.wave * 0.14);
        }
      }

      if (this.waveSpawnQueue.length === 0 && this.enemyFighterQueue === 0 && this.threats.length === 0) {
        // Wave cleared! Award wave bonus, expand base every 5 waves, enter intermission timer
        this.credits += this.waveBonusCredits;
        this.score += this.waveBonusScore;
        if (this.score > this.bestScore) {
          this.bestScore = Math.round(this.score);
          this.isNewBest = true;
          try {
            localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
          } catch {
            // ignore
          }
        }
        const nextTier = getBaseTierForWave(this.wave + 1);
        this.wavePhase = 'intermission';
        this.waveTimerMaxSec = WAVE_INTERMISSION_SEC;
        this.waveIntermissionTimer = WAVE_INTERMISSION_SEC;
        this.audio.playWaveClearChime();
        this.audio.setMusicMode('prep');
        this.pushRadio(
          'TOWER',
          `Wave ${this.wave} cleared! +$${this.waveBonusCredits}. Next wave in ${WAVE_INTERMISSION_SEC}s.`,
          'success',
        );
        if (nextTier > this.baseTier) {
          this.applyBaseTier(nextTier, true);
        }
        this.emitSnapshot();
      }
      this.audio.setCombatIntensity(clamp(0.32 + this.threats.length * 0.08 + this.wave * 0.04, 0.3, 1));
    } else {
      // Both 'prep' (before Wave 1) and 'intermission' (between waves) count down cleanly
      this.waveIntermissionTimer -= dt;
      if (this.waveIntermissionTimer <= 0) {
        this.beginWave(this.wavePhase === 'prep' ? 1 : this.wave + 1);
        this.emitSnapshot();
      }
    }

    this.updateFighterJets(dt, this.wavePhase === 'combat');
    this.updateThreats(dt);
    this.updateDefenseBatteries(dt);
    this.updateProjectiles(dt);

    if (this.getBaseHp() <= 0 && this.appState === 'playing') {
      this.appState = 'gameover';
      const runId = `run_${Date.now()}`;
      this.currentRunId = runId;
      const entry: LeaderboardEntry = {
        id: runId,
        callsign: 'COMMANDER',
        score: Math.round(this.score),
        wave: this.wave,
        intercepted: this.totalIntercepted,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      };
      this.leaderboard = mergeLeaderboard(this.leaderboard, entry, 8);
      if (this.leaderboard[0]?.score > this.bestScore) {
        this.bestScore = this.leaderboard[0].score;
      }
      this.saveLeaderboard();
      this.pushRadio('OVERLORD', 'All airbase structures lost. Command evacuating.', 'alert', true);
      this.syncBodyState();
      this.audio.setMusicMode('defeat');
      this.emitSnapshot();
    }
  }

  private createThreatEntity(
    type: ThreatTypeId,
    start: Vec3,
    target: Vec3,
    targetStructureId: string,
    isSubmunition: boolean,
  ): ActiveThreat {
    const spec = THREAT_SPECS[type];
    const hpScale = isSubmunition ? 0.42 : this.waveHpScale;
    const horizDist = Math.max(12, distance2D(start.x, start.z, target.x, target.z));
    const speed = spec.speed * (isSubmunition ? 1.18 : this.waveSpeedScale);
    const duration = horizDist / speed;

    const rig = buildThreatModel(type, this.textures.softGlow);
    if (isSubmunition) rig.root.scale.setScalar(0.68);
    rig.root.position.set(start.x, start.y, start.z);
    this.dynamicGroup.add(rig.root);

    const shadowDisc = new THREE.Mesh(
      this.shadowGeo,
      new THREE.MeshBasicMaterial({ map: this.textures.contactShadow, transparent: true, opacity: 0.44, depthWrite: false }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.scale.setScalar(1.8);
    shadowDisc.position.set(start.x, 0.14, start.z);
    this.dynamicGroup.add(shadowDisc);

    const dropLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(spec.accentHex), transparent: true, opacity: 0.34 }),
    );
    this.dynamicGroup.add(dropLine);

    const impactRing = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.25, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.accentHex),
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.position.set(target.x, 0.22, target.z);
    impactRing.visible =
      spec.category === 'ballistic' || spec.category === 'mirv' || spec.category === 'hypersonic';
    this.dynamicGroup.add(impactRing);

    const trailPositions = new Float32Array(TRAIL_POINTS * 3);
    for (let i = 0; i < TRAIL_POINTS; i++) {
      trailPositions[i * 3] = start.x;
      trailPositions[i * 3 + 1] = start.y;
      trailPositions[i * 3 + 2] = start.z;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({
        color: spec.category === 'drone' ? 0xcbd5e1 : new THREE.Color(spec.accentHex),
        transparent: true,
        opacity: spec.category === 'drone' ? 0.38 : 0.72,
      }),
    );
    this.dynamicGroup.add(trailLine);

    const entity: ActiveThreat = {
      id: this.nextEntityId++,
      type,
      hp: spec.hp * hpScale,
      maxHp: spec.hp * hpScale,
      start,
      target,
      targetStructureId,
      pos: new THREE.Vector3(start.x, start.y, start.z),
      prevPos: new THREE.Vector3(start.x, start.y, start.z),
      vel: new THREE.Vector3(),
      elapsed: 0,
      totalDuration: duration,
      weavePhase: Math.random() * Math.PI * 2,
      weaveAmp: spec.category === 'cruise' ? 5.5 + Math.random() * 4 : 0,
      hasSplit: isSubmunition,
      detected: true,
      rig,
      shadowDisc,
      dropLine,
      impactRing,
      trailPositions,
      trailLine,
      trailTimer: 0,
      isSubmunition,
      apexHeight: isSubmunition ? 16 : spec.cruiseAltitude,
      slowTimer: 0,
      orbitAngle: Math.atan2(start.z, start.x),
      orbitRadius: 34 + Math.random() * 14,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      attackCooldown: 3.2 + Math.random() * 1.8,
      bankAngle: 0,
    };
    this.threats.push(entity);
    return entity;
  }

  private updateThreats(dt: number): void {
    const radars = this.pads.filter((p) => p.turret?.type === 'vigil_radar');
    let reticleMatched = false;

    for (let i = this.threats.length - 1; i >= 0; i--) {
      const t = this.threats[i];
      const spec = THREAT_SPECS[t.type];
      t.prevPos.copy(t.pos);
      if (t.slowTimer > 0) t.slowTimer = Math.max(0, t.slowTimer - dt);
      const speedMult = t.slowTimer > 0 ? 0.48 : 1;
      t.elapsed += dt * speedMult;
      const progress = t.type === 'enemy_fighter' ? 0.5 : clamp(t.elapsed / t.totalDuration, 0, 1);

      if (t.type === 'enemy_fighter') {
        // Hostile CRIMSON-29 circles the valley & fires air-to-ground missiles toward base structures
        const fighterSpeed = spec.speed * this.waveSpeedScale * speedMult;
        const angVel = (fighterSpeed / Math.max(18, t.orbitRadius)) * t.orbitDir;
        t.orbitAngle += angVel * dt;
        const tx = Math.cos(t.orbitAngle) * t.orbitRadius;
        const tz = Math.sin(t.orbitAngle) * t.orbitRadius;
        const ty = spec.cruiseAltitude + Math.sin(t.elapsed * 0.9 + t.weavePhase) * 2.5;
        _vecA.set(tx, ty, tz).sub(t.pos);
        const dir = _vecA.lengthSq() > 0.01 ? _vecA.normalize() : _vecC.set(1, 0, 0);
        t.vel.lerp(dir.multiplyScalar(fighterSpeed), Math.min(1, dt * 3.8));
        t.pos.addScaledVector(t.vel, dt);
        t.rig.root.position.copy(t.pos);
        if (t.vel.lengthSq() > 0.01) {
          _vecB.copy(t.pos).add(t.vel);
          t.rig.root.lookAt(_vecB);
        }
        t.bankAngle = THREE.MathUtils.damp(t.bankAngle, t.orbitDir > 0 ? -0.45 : 0.45, 3.5, dt);
        t.rig.root.rotateZ(t.bankAngle);

        t.attackCooldown -= dt;
        if (t.attackCooldown <= 0 && distance2D(t.pos.x, t.pos.z, 0, 0) < 58) {
          t.attackCooldown = Math.max(3.1, 5.2 - this.wave * 0.1);
          const alive = this.structures.filter((s) => s.unlocked && !s.destroyed);
          const sTarget = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : this.structures[0];
          if (sTarget) {
            this.createThreatEntity(
              'kalibr_cruise',
              { x: t.pos.x, y: t.pos.y - 1.2, z: t.pos.z },
              { x: sTarget.x + (Math.random() - 0.5) * 3, y: 0.4, z: sTarget.z + (Math.random() - 0.5) * 3 },
              sTarget.id,
              true,
            );
            this.audio.playMissileLaunch(false);
          }
        }
      } else {
        let nextPos: Vec3;
        if (t.type === 'iskandar_ballistic' || t.type === 'cerberus_mirv' || t.isSubmunition) {
          nextPos = calculateBallisticPos(t.start, t.target, t.apexHeight, progress);
        } else if (t.type === 'avangard_hypersonic') {
          nextPos = calculateHypersonicPos(t.start, t.target, spec.cruiseAltitude, progress, t.weavePhase);
        } else {
          nextPos = calculateCruisePos(
            t.start,
            t.target,
            spec.cruiseAltitude,
            progress,
            t.type === 'shaheen_drone' ? 2.5 : t.weaveAmp,
            t.weavePhase,
          );
        }

        t.pos.set(nextPos.x, nextPos.y, nextPos.z);
        t.vel.subVectors(t.pos, t.prevPos).divideScalar(Math.max(0.001, dt));
        t.rig.root.position.copy(t.pos);
        if (t.vel.lengthSq() > 0.01) {
          _vecA.copy(t.pos).add(t.vel);
          t.rig.root.lookAt(_vecA);
        }
        if (t.rig.propSpin) t.rig.propSpin.rotation.z += dt * 36;
      }

      let isSeen = distance2D(t.pos.x, t.pos.z, 0, 0) < 42;
      for (const rPad of radars) {
        const effRange = rPad.turret!.effectiveRange * (1 - spec.stealthFactor * 0.4);
        if (distance2D(t.pos.x, t.pos.z, rPad.x, rPad.z) <= effRange) {
          isSeen = true;
          break;
        }
      }
      t.detected = isSeen;
      t.rig.root.visible = isSeen;
      t.shadowDisc.visible = isSeen;
      t.dropLine.visible = isSeen && t.pos.y > 1.8;
      t.trailLine.visible = isSeen;

      t.shadowDisc.position.set(t.pos.x, 0.14, t.pos.z);
      const dAttr = t.dropLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      dAttr.setXYZ(0, t.pos.x, t.pos.y, t.pos.z);
      dAttr.setXYZ(1, t.pos.x, 0.15, t.pos.z);
      dAttr.needsUpdate = true;

      if (t.impactRing.visible) {
        t.impactRing.scale.setScalar(1 + (1 - progress) * 0.7);
      }

      t.trailTimer += dt;
      if (t.trailTimer >= 0.04) {
        t.trailTimer = 0;
        for (let k = TRAIL_POINTS - 1; k > 0; k--) {
          t.trailPositions[k * 3] = t.trailPositions[(k - 1) * 3];
          t.trailPositions[k * 3 + 1] = t.trailPositions[(k - 1) * 3 + 1];
          t.trailPositions[k * 3 + 2] = t.trailPositions[(k - 1) * 3 + 2];
        }
        t.trailPositions[0] = t.pos.x;
        t.trailPositions[1] = t.pos.y;
        t.trailPositions[2] = t.pos.z;
        (t.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

        if (isSeen && (spec.category === 'ballistic' || spec.category === 'mirv' || spec.category === 'hypersonic')) {
          this.spawnParticle('smoke', t.pos.x, t.pos.y, t.pos.z, 0, 0.4, 0, 1.4, 1.8, 0.85, 0xc8d0d6);
        }
      }

      if (t.id === this.designatedThreatId) {
        reticleMatched = true;
        this.targetReticle.visible = true;
        this.targetReticle.position.set(t.pos.x, t.pos.y, t.pos.z);
        this.targetReticle.rotation.y += dt * 3.5;
      }

      // MIRV mid-course warhead separation
      if (t.type === 'cerberus_mirv' && !t.hasSplit && progress >= 0.56) {
        t.hasSplit = true;
        this.spawnRingWave(t.pos.x, t.pos.y, t.pos.z, 9, 0xe11d48, 0.48);
        this.audio.playExplosion('light');
        const count = spec.splitCount ?? 3;
        for (let m = 0; m < count; m++) {
          const sTarget = this.structures[Math.floor(Math.random() * this.structures.length)];
          this.createThreatEntity(
            'iskandar_ballistic',
            { x: t.pos.x + (Math.random() - 0.5) * 3, y: t.pos.y, z: t.pos.z + (Math.random() - 0.5) * 3 },
            { x: sTarget.x + (Math.random() - 0.5) * 5, y: 0.4, z: sTarget.z + (Math.random() - 0.5) * 5 },
            sTarget.id,
            true,
          );
        }
        this.disposeThreatVisuals(t);
        this.threats.splice(i, 1);
        continue;
      }

      if (t.type !== 'enemy_fighter' && progress >= 1) {
        this.handleGroundImpact(t);
        this.disposeThreatVisuals(t);
        this.threats.splice(i, 1);
      }
    }

    if (!reticleMatched) {
      this.designatedThreatId = null;
      this.targetReticle.visible = false;
    }
  }

  private updateDefenseBatteries(dt: number): void {
    for (const pad of this.pads) {
      const turret = pad.turret;
      const rig = pad.rig;
      if (!turret || !rig) continue;
      const spec = DEFENSE_SPECS[turret.type];

      if (turret.type === 'vigil_radar') {
        rig.yawPivot.rotation.y += dt * spec.turnSpeed * (1 + (turret.tier - 1) * 0.2);
        if (pad.sweepGroup) pad.sweepGroup.rotation.y = rig.yawPivot.rotation.y;
        continue;
      }

      if (pad.recoilAmount > 0 && rig.recoilGroup) {
        pad.recoilAmount = Math.max(0, pad.recoilAmount - dt * 5);
        rig.recoilGroup.position.z = -pad.recoilAmount * 0.45;
      }
      if (pad.laserBeam && pad.laserTimer > 0) {
        pad.laserTimer -= dt;
        if (pad.laserTimer <= 0) pad.laserBeam.visible = false;
      }

      if (spec.magazineSize > 0 && turret.ammo <= 0) {
        turret.magazineTimer -= dt;
        if (turret.magazineTimer <= 0) turret.ammo = spec.magazineSize;
        continue;
      }
      if (turret.reloadTimer > 0) turret.reloadTimer -= dt;

      const target = this.pickTargetForBattery(pad, turret);
      if (!target) continue;

      const shooterOrigin = _vecB.set(pad.x, rig.muzzleOffset.y, pad.z);
      const lead =
        spec.projectileSpeed > 0
          ? solveInterceptPoint(shooterOrigin, target.pos, target.vel, spec.projectileSpeed)
          : { point: { x: target.pos.x, y: target.pos.y, z: target.pos.z }, tti: 0 };

      const dx = lead.point.x - pad.x;
      const dz = lead.point.z - pad.z;
      let deltaYaw = Math.atan2(dx, dz) - pad.currentYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const maxTurn = spec.turnSpeed * dt;
      pad.currentYaw += clamp(deltaYaw, -maxTurn, maxTurn);
      rig.yawPivot.rotation.y = pad.currentYaw;

      if (rig.pitchPivot && (turret.type === 'phalanx_ciws' || turret.type === 'helios_dew')) {
        const elev = Math.atan2(lead.point.y - rig.muzzleOffset.y, Math.max(0.1, Math.hypot(dx, dz)));
        pad.currentPitch = THREE.MathUtils.damp(pad.currentPitch, -clamp(elev, 0.05, 1.15), 10, dt);
        rig.pitchPivot.rotation.x = pad.currentPitch;
      }

      if (turret.reloadTimer <= 0 && Math.abs(deltaYaw) < 0.44) {
        this.fireBattery(pad, turret, target, lead.point);
        turret.reloadTimer = turret.effectiveReload;
        if (spec.magazineSize > 0) {
          turret.ammo -= 1;
          if (turret.ammo <= 0) turret.magazineTimer = spec.magazineReloadTime * (turret.radarLinked ? 0.85 : 1);
        }
      }
    }
  }

  private pickTargetForBattery(pad: PadVisual, turret: InstalledTurret): ActiveThreat | null {
    const spec = DEFENSE_SPECS[turret.type];
    let best: ActiveThreat | null = null;
    let bestScore = -Infinity;
    for (const t of this.threats) {
      if (!t.detected || t.hp <= 0) continue;
      if (t.pos.y > spec.maxTargetAltitude * (1 + (turret.tier - 1) * 0.12)) continue;
      const d = distance2D(pad.x, pad.z, t.pos.x, t.pos.z);
      if (d > turret.effectiveRange) continue;
      const tSpec = THREAT_SPECS[t.type];
      let score = t.id === this.designatedThreatId ? 1000 : 0;
      if (turret.priority === 'closest') score += 120 - d;
      else if (turret.priority === 'highest_threat') score += tSpec.threatWeight * 28 - d * 0.4;
      else {
        const isBal =
          tSpec.category === 'ballistic' || tSpec.category === 'mirv' || tSpec.category === 'hypersonic';
        score += (isBal ? 180 : 40) + tSpec.threatWeight * 12 - d * 0.25;
      }
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  private fireBattery(
    pad: PadVisual,
    turret: InstalledTurret,
    target: ActiveThreat,
    aimPoint: Vec3,
  ): void {
    const spec = DEFENSE_SPECS[turret.type];
    const rig = pad.rig!;
    const muzzleX = pad.x + Math.sin(pad.currentYaw) * 1.4;
    const muzzleY = rig.muzzleOffset.y;
    const muzzleZ = pad.z + Math.cos(pad.currentYaw) * 1.4;

    if (turret.type === 'helios_dew') {
      if (pad.laserBeam) {
        const attr = pad.laserBeam.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.setXYZ(0, muzzleX, muzzleY, muzzleZ);
        attr.setXYZ(1, target.pos.x, target.pos.y, target.pos.z);
        attr.needsUpdate = true;
        pad.laserBeam.visible = true;
        pad.laserTimer = 0.095;
      }
      this.spawnParticle('fire', target.pos.x, target.pos.y, target.pos.z, 0, 1, 0, 2.2, 2.5, 0.12, 0x67e8f9);
      this.damageThreat(target, turret.effectiveDamage * computeDamageMultiplier(turret.type, target.type), turret);
      this.audio.playLaserPulse();
      return;
    }

    if (turret.type === 'tempest_hpm') {
      // Wide microwave area pulse slowing and damaging swarms inside blast radius!
      this.spawnRingWave(target.pos.x, target.pos.y, target.pos.z, spec.blastRadius, 0xa78bfa, 0.55);
      this.spawnRingWave(pad.x, rig.muzzleOffset.y, pad.z, 10, 0xc4b5fd, 0.36);
      this.audio.playHpmZap();
      for (let i = this.threats.length - 1; i >= 0; i--) {
        const th = this.threats[i];
        if (distance3D(th.pos, target.pos) <= spec.blastRadius) {
          th.slowTimer = 2.6;
          this.damageThreat(th, turret.effectiveDamage * computeDamageMultiplier(turret.type, th.type), turret);
        }
      }
      return;
    }

    const isTracer = turret.type === 'phalanx_ciws' || turret.type === 'aegis_rail';
    const isRail = turret.type === 'aegis_rail';
    if (isRail) {
      pad.recoilAmount = 1;
      this.audio.playRailgunShot();
      this.spawnParticle('fire', muzzleX, muzzleY, muzzleZ, 0, 0.5, 0, 2.8, 3.6, 0.16, 0x22d3ee);
    } else if (turret.type === 'phalanx_ciws') {
      pad.recoilAmount = 1;
      this.audio.playCiwsBurst();
    } else {
      if (turret.type === 'iron_mortar') pad.recoilAmount = 0.85;
      this.audio.playMissileLaunch(turret.type === 'hyperion_thaad' || turret.type === 'sentinel_pac');
      this.spawnParticle('smoke', muzzleX, muzzleY, muzzleZ, 0, 1.4, 0, 1.8, 3.2, 0.65, 0xd8dee4);
    }

    const salvo = spec.salvoCount ?? 1;
    const speed = computeSystemEffectiveStats(
      turret.type,
      turret.tier,
      turret.radarLinked,
      turret.radarLinked ? 1 : 0,
    ).projectileSpeed;

    for (let sIdx = 0; sIdx < salvo; sIdx++) {
      const lateralOffset = salvo > 1 ? (sIdx === 0 ? -0.95 : 0.95) : 0;
      const sx = muzzleX + Math.cos(pad.currentYaw) * lateralOffset;
      const sz = muzzleZ - Math.sin(pad.currentYaw) * lateralOffset;
      const dir = _vecC.set(aimPoint.x - sx, aimPoint.y - muzzleY, aimPoint.z - sz).normalize();

      const mesh = new THREE.Mesh(
        isTracer ? this.projTracerGeo : this.projMissileGeo,
        isRail
          ? new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
          : isTracer
            ? this.projTracerMat
            : this.projMissileMat,
      );
      if (isRail) mesh.scale.set(1.8, 1.8, 2.2);
      mesh.position.set(sx, muzzleY, sz);
      mesh.lookAt(aimPoint.x, aimPoint.y, aimPoint.z);
      this.dynamicGroup.add(mesh);

      let glow: THREE.Sprite | null = null;
      if (!isTracer || isRail) {
        glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.softGlow,
            color: new THREE.Color(spec.accentHex),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
          }),
        );
        glow.scale.set(isRail ? 3.2 : 2.0, isRail ? 3.2 : 2.0, 1);
        mesh.add(glow);
      }

      const trailPositions = new Float32Array(PROJ_TRAIL_POINTS * 3);
      for (let i = 0; i < PROJ_TRAIL_POINTS; i++) {
        trailPositions[i * 3] = sx;
        trailPositions[i * 3 + 1] = muzzleY;
        trailPositions[i * 3 + 2] = sz;
      }
      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trailLine = new THREE.Line(
        tGeo,
        new THREE.LineBasicMaterial({
          color: isRail ? 0x22d3ee : isTracer ? 0xfef08a : 0xe0f2fe,
          transparent: true,
          opacity: isRail ? 0.9 : isTracer ? 0.55 : 0.72,
        }),
      );
      this.dynamicGroup.add(trailLine);

      this.projectiles.push({
        id: this.nextEntityId++,
        fromTurretPad: pad.id,
        defenseType: turret.type,
        isTracer,
        isAirToAir: false,
        pos: new THREE.Vector3(sx, muzzleY, sz),
        vel: dir.clone().multiplyScalar(speed),
        speed,
        damage: turret.effectiveDamage,
        blastRadius: spec.blastRadius,
        turnRate: isTracer ? 0 : turret.type === 'talon_sam' || turret.type === 'storm_mlrs' ? 5.2 : 3.6,
        targetThreatId: target.id,
        age: 0,
        maxAge: turret.effectiveRange / Math.max(12, speed) + 1.1,
        mesh,
        glow,
        trailPositions,
        trailLine,
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      const target =
        p.targetThreatId !== null ? this.threats.find((t) => t.id === p.targetThreatId) ?? null : null;

      if (target && !p.isTracer) {
        const lead = solveInterceptPoint(p.pos, target.pos, target.vel, p.speed, 1.2);
        _vecA.set(lead.point.x, lead.point.y, lead.point.z).sub(p.pos).normalize().multiplyScalar(p.speed);
        p.vel.lerp(_vecA, Math.min(1, p.turnRate * dt));
        p.vel.normalize().multiplyScalar(p.speed);
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.vel.lengthSq() > 0.1) {
        _vecA.copy(p.pos).add(p.vel);
        p.mesh.lookAt(_vecA);
      }

      for (let k = PROJ_TRAIL_POINTS - 1; k > 0; k--) {
        p.trailPositions[k * 3] = p.trailPositions[(k - 1) * 3];
        p.trailPositions[k * 3 + 1] = p.trailPositions[(k - 1) * 3 + 1];
        p.trailPositions[k * 3 + 2] = p.trailPositions[(k - 1) * 3 + 2];
      }
      p.trailPositions[0] = p.pos.x;
      p.trailPositions[1] = p.pos.y;
      p.trailPositions[2] = p.pos.z;
      (p.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      let detonated = false;
      const fuseDist = p.isTracer ? 2.2 : Math.max(2.8, p.blastRadius * 0.65);
      if (target && distance3D(p.pos, target.pos) <= fuseDist) {
        detonated = true;
      } else {
        for (const t of this.threats) {
          if (t.detected && distance3D(p.pos, t.pos) <= fuseDist) {
            detonated = true;
            break;
          }
        }
      }

      if (detonated) {
        this.detonateInterceptor(p);
        this.disposeProjectileVisuals(p);
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.age >= p.maxAge || p.pos.y < -0.5) {
        this.disposeProjectileVisuals(p);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private detonateInterceptor(p: ActiveProjectile): void {
    const pad = p.fromTurretPad >= 0 ? this.pads[p.fromTurretPad] : null;
    const turret = pad?.turret ?? null;

    if (p.isTracer) {
      this.spawnParticle('fire', p.pos.x, p.pos.y, p.pos.z, 0, 0.5, 0, 1.4, 2.2, 0.14, 0xfef08a);
    } else {
      this.spawnExplosion(p.pos.x, p.pos.y, p.pos.z, p.blastRadius * 0.95, 'air');
      this.audio.playExplosion('air');
    }

    for (let i = this.threats.length - 1; i >= 0; i--) {
      const t = this.threats[i];
      const d = distance3D(p.pos, t.pos);
      if (d <= p.blastRadius + 1.2) {
        const baseDmg = p.isTracer ? p.damage : calculateExplosionDamage(d, p.blastRadius + 1.5, p.damage);
        const mult = p.isAirToAir ? 1.25 : computeDamageMultiplier(p.defenseType, t.type);
        this.damageThreat(t, baseDmg * mult, turret);
      }
    }
  }

  private damageThreat(t: ActiveThreat, damage: number, sourceTurret: InstalledTurret | null): void {
    if (damage <= 0 || t.hp <= 0) return;
    t.hp -= damage;
    if (t.hp > 0) return;

    const spec = THREAT_SPECS[t.type];
    const idx = this.threats.indexOf(t);
    if (idx === -1) return;

    const heavy = spec.category === 'ballistic' || spec.category === 'mirv' || spec.category === 'hypersonic';
    this.spawnExplosion(t.pos.x, t.pos.y, t.pos.z, heavy ? 7.5 : 4.4, 'air');
    if (heavy) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      this.trauma = Math.min(1, this.trauma + 0.34);
    } else {
      this.trauma = Math.min(1, this.trauma + 0.1);
    }

    if (sourceTurret) sourceTurret.kills += 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.totalIntercepted += 1;

    this.score += computeInterceptScore(t.type, this.combo, this.wave, t.isSubmunition);
    this.credits += t.isSubmunition ? Math.round(spec.reward * 0.45) : spec.reward;

    if (this.score > this.bestScore) {
      this.bestScore = Math.round(this.score);
      this.isNewBest = true;
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }

    if (t.type === 'enemy_fighter') {
      this.pushRadio(
        sourceTurret ? 'BATTERY' : 'VIPER-1',
        `Splash one CRIMSON-29! Hostile jet down (+$${spec.reward}).`,
        'success',
        true,
      );
    } else if (heavy && this.survivalSec - this.lastKillRadioAt > 6) {
      this.lastKillRadioAt = this.survivalSec;
      this.pushRadio('BATTERY', `${spec.name} intercepted mid-air! Good kill.`, 'success');
    }

    this.disposeThreatVisuals(t);
    this.threats.splice(idx, 1);
  }

  private handleGroundImpact(t: ActiveThreat): void {
    const spec = THREAT_SPECS[t.type];
    this.totalImpacts += 1;
    this.combo = 0; // Ground hit breaks the Temple Run-style streak multiplier!
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstopTimer = 0.048;

    this.spawnExplosion(t.pos.x, 0.4, t.pos.z, spec.blastRadius * 1.45, 'ground');
    this.audio.playExplosion('ground');

    if (this.survivalSec - this.lastImpactRadioAt > 4.5) {
      this.lastImpactRadioAt = this.survivalSec;
      this.pushRadio('STRIKE-WARN', `Impact inside perimeter! ${spec.name} breached defenses.`, 'alert', true);
    }

    if (this.craterGroup.children.length < 40) {
      const crater = new THREE.Mesh(this.craterGeo, this.craterMat);
      crater.rotation.x = -Math.PI / 2;
      crater.scale.setScalar(spec.blastRadius * 0.55);
      crater.position.set(t.pos.x, 0.16, t.pos.z);
      this.craterGroup.add(crater);
    }

    for (const s of this.structures) {
      if (!s.unlocked || s.destroyed) continue;
      const d = Math.max(0, distance2D(t.pos.x, t.pos.z, s.x, s.z) - s.radius * 0.65);
      const dmg = calculateExplosionDamage(d, spec.blastRadius + 3.5, spec.damage);
      if (dmg > 0) {
        s.hp = Math.max(0, s.hp - dmg);
        s.hitFlash = 0.14;
        const pct = s.hp / s.maxHp;
        s.hpBarBg.visible = true;
        s.hpBarFill.visible = true;
        s.hpBarFill.scale.x = Math.max(0.01, pct);
        (s.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(
          pct > 0.55 ? 0x10b981 : pct > 0.25 ? 0xf59e0b : 0xef4444,
        );
        if (s.hp <= 0) {
          s.destroyed = true;
          s.rig.root.scale.set(1, 0.35, 1);
          for (const m of s.rig.baseColorMats) m.mat.color.setHex(0x2a2d30);
          if (s.volatileFuel) {
            this.spawnExplosion(s.x, 1.5, s.z, 13, 'ground');
            this.trauma = 1;
          }
        }
      }
    }
  }

  // ---- REALISTIC MULTI-LAYER EXPLOSION & PARTICLE PHYSICS ----

  private spawnExplosion(x: number, y: number, z: number, radius: number, kind: 'air' | 'ground'): void {
    this.spawnRingWave(x, Math.max(0.28, y), z, radius * 2.1, kind === 'ground' ? 0xfbbf24 : 0xffeed0, 0.46);
    if (kind === 'ground') {
      this.spawnRingWave(x, 0.22, z, radius * 2.7, 0xd6dadd, 0.68);
    }
    this.spawnBlastLight(x, y + 1.5, z, kind === 'ground' ? 30 : 18, 0.38);

    const fireCount = kind === 'ground' ? 14 : 9;
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.2 + Math.random() * 0.8) * radius * 1.4;
      const vy = (Math.random() - (kind === 'ground' ? 0.08 : 0.45)) * radius * 1.6;
      const col = i < 3 ? 0xfff5d6 : i < fireCount * 0.6 ? 0xff9a2e : 0xdf3b1d;
      this.spawnParticle(
        'fire',
        x + (Math.random() - 0.5) * radius * 0.3,
        Math.max(0.4, y + (Math.random() - 0.5) * 1.2),
        z + (Math.random() - 0.5) * radius * 0.3,
        Math.cos(a) * spd,
        vy,
        Math.sin(a) * spd,
        radius * (0.65 + Math.random() * 0.4),
        radius * 0.8,
        0.34 + Math.random() * 0.26,
        col,
      );
    }

    const smokeCount = kind === 'ground' ? 12 : 7;
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = Math.random() * radius * 0.7;
      this.spawnParticle(
        'smoke',
        x + Math.cos(a) * radius * 0.25,
        Math.max(0.5, y),
        z + Math.sin(a) * radius * 0.25,
        Math.cos(a) * spd + 0.8,
        2.2 + Math.random() * (kind === 'ground' ? 5.2 : 2.5),
        Math.sin(a) * spd,
        radius * 0.58,
        radius * 0.95,
        1.15 + Math.random() * 1.1,
        i % 2 === 0 ? 0x4b5157 : 0x6f757b,
      );
    }

    const debrisCount = kind === 'ground' ? 16 : 9;
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = radius * (1.2 + Math.random() * 2.2);
      this.spawnParticle(
        'debris',
        x,
        Math.max(0.6, y),
        z,
        Math.cos(a) * spd,
        kind === 'ground' ? 8 + Math.random() * 14 : (Math.random() - 0.3) * 14,
        Math.sin(a) * spd,
        0.55 + Math.random() * 0.7,
        0,
        0.85 + Math.random() * 0.95,
        0xffa236,
      );
    }
  }

  private spawnRingWave(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    colorHex: number,
    duration: number,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.0, 40), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, age: 0, duration, maxRadius });
  }

  private spawnBlastLight(x: number, y: number, z: number, intensity: number, duration: number): void {
    let slot = this.blastLights[0];
    for (const b of this.blastLights) {
      if (b.age >= b.duration) {
        slot = b;
        break;
      }
    }
    slot.light.position.set(x, y, z);
    slot.peakIntensity = intensity;
    slot.duration = duration;
    slot.age = 0;
  }

  private spawnParticle(
    kind: Particle['kind'],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    grow: number,
    maxLife: number,
    colorHex: number,
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.kind = kind;
        pt.pos.set(x, y, z);
        pt.vel.set(vx, vy, vz);
        pt.life = 0;
        pt.maxLife = maxLife;
        pt.size = size;
        pt.grow = grow;
        pt.gravity = kind === 'debris' ? -26 : kind === 'smoke' ? 0.5 : 0;
        pt.color.setHex(colorHex);
        return;
      }
    }
  }

  private updateVisualEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = clamp(sw.age / sw.duration, 0, 1);
      sw.mesh.scale.setScalar(0.5 + sw.maxRadius * (1 - Math.pow(1 - t, 3)));
      sw.mat.opacity = (1 - t) * 0.85;
      if (sw.age >= sw.duration) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    for (const b of this.blastLights) {
      if (b.age < b.duration) {
        b.age += dt;
        const t = 1 - clamp(b.age / b.duration, 0, 1);
        b.light.intensity = b.peakIntensity * t * t;
      } else b.light.intensity = 0;
    }

    let fireIdx = 0;
    let smokeIdx = 0;
    let debrisIdx = 0;

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        continue;
      }
      const norm = pt.life / pt.maxLife;
      const drag = pt.kind === 'debris' ? 0.99 : 0.94;
      pt.vel.multiplyScalar(Math.pow(drag, dt * 60));
      pt.vel.y += pt.gravity * dt;
      pt.pos.addScaledVector(pt.vel, dt);

      if (pt.kind === 'debris' && pt.pos.y <= 0.15) {
        pt.pos.y = 0.15;
        pt.vel.y = Math.abs(pt.vel.y) * 0.36;
        pt.vel.x *= 0.65;
        pt.vel.z *= 0.65;
      }

      if (pt.kind === 'fire' && fireIdx < this.fireSprites.length) {
        const sp = this.fireSprites[fireIdx++];
        sp.visible = true;
        sp.position.copy(pt.pos);
        const s = pt.size + pt.grow * norm;
        sp.scale.set(s, s, 1);
        sp.material.color.copy(pt.color);
        sp.material.opacity = (1 - norm * norm) * 0.95;
      } else if (pt.kind === 'smoke' && smokeIdx < this.smokeSprites.length) {
        const sp = this.smokeSprites[smokeIdx++];
        sp.visible = true;
        sp.position.copy(pt.pos);
        const s = pt.size + pt.grow * norm;
        sp.scale.set(s, s, 1);
        sp.material.color.copy(pt.color);
        sp.material.opacity = Math.sin(norm * Math.PI) * 0.56;
      } else if (pt.kind === 'debris' && debrisIdx < 140) {
        const s = pt.size * (1 - norm * 0.5);
        _quat.setFromEuler(new THREE.Euler(pt.life * 8, pt.life * 11, pt.life * 5));
        _scale.set(s, s, s);
        _mat4.compose(pt.pos, _quat, _scale);
        this.debrisInstanced.setMatrixAt(debrisIdx++, _mat4);
      }
    }

    for (let i = fireIdx; i < this.fireSprites.length; i++) this.fireSprites[i].visible = false;
    for (let i = smokeIdx; i < this.smokeSprites.length; i++) this.smokeSprites[i].visible = false;
    this.debrisInstanced.count = debrisIdx;
    this.debrisInstanced.instanceMatrix.needsUpdate = true;
  }

  private disposeThreatVisuals(t: ActiveThreat): void {
    this.dynamicGroup.remove(t.rig.root);
    this.dynamicGroup.remove(t.shadowDisc);
    this.dynamicGroup.remove(t.dropLine);
    this.dynamicGroup.remove(t.impactRing);
    this.dynamicGroup.remove(t.trailLine);
    t.dropLine.geometry.dispose();
    t.trailLine.geometry.dispose();
  }

  private disposeProjectileVisuals(p: ActiveProjectile): void {
    this.dynamicGroup.remove(p.mesh);
    this.dynamicGroup.remove(p.trailLine);
    p.trailLine.geometry.dispose();
    if (p.glow) p.glow.material.dispose();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.voice.dispose();
    this.audio.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleWindowBlur);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver?.disconnect();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) this.container.removeChild(dom);
  }
}
