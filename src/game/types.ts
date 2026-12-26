export type DefenseSystemId =
  | 'vigil_radar'
  | 'phalanx_ciws'
  | 'talon_sam'
  | 'sentinel_pac'
  | 'hyperion_thaad'
  | 'helios_dew'
  | 'aegis_rail'
  | 'iron_mortar'
  | 'storm_mlrs'
  | 'tempest_hpm';

export type ShopItemId =
  | 'jet_viper'
  | 'jet_squadron'
  | 'jet_ace'
  | 'emp_charge'
  | 'base_repair';

export type ThreatTypeId =
  | 'shaheen_drone'
  | 'kalibr_cruise'
  | 'khan_supersonic'
  | 'iskandar_ballistic'
  | 'cerberus_mirv'
  | 'avangard_hypersonic'
  | 'enemy_fighter';

export type TargetPriority = 'closest' | 'highest_threat' | 'ballistic_first';

export type AppState = 'title' | 'playing' | 'paused' | 'gameover';
export type CameraMode = '3d' | '2d';
export type WavePhase = 'prep' | 'combat' | 'intermission';
export type RadioTone = 'info' | 'alert' | 'success' | 'command';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RadioMessage {
  id: number;
  sender: string;
  text: string;
  tone: RadioTone;
  timestamp: string;
}

export interface LeaderboardEntry {
  id: string;
  callsign: string;
  score: number;
  wave: number;
  intercepted: number;
  date: string;
}

export interface DefenseSpec {
  id: DefenseSystemId;
  hotkey: string;
  name: string;
  realInspiration: string;
  role: string;
  cost: number;
  range: number;
  reloadTime: number;
  magazineSize: number;
  magazineReloadTime: number;
  projectileSpeed: number;
  turnSpeed: number;
  damage: number;
  blastRadius: number;
  accuracy: number;
  maxTargetAltitude: number;
  antiBallisticBonus: number;
  antiAirBonus: number;
  requiresRadarBonus: boolean;
  accentHex: string;
  bodyHex: string;
  effectiveAgainst: ThreatTypeId[];
  salvoCount?: number;
}

export interface ShopItemSpec {
  id: ShopItemId;
  name: string;
  category: 'air_support' | 'ops';
  cost: number;
  durationSec?: number;
  jetCount?: number;
  jetFireInterval?: number;
  description: string;
  badge: string;
  accentHex: string;
}

export interface ThreatSpec {
  id: ThreatTypeId;
  name: string;
  category: 'drone' | 'cruise' | 'supersonic' | 'ballistic' | 'mirv' | 'hypersonic' | 'fighter';
  hp: number;
  speed: number;
  cruiseAltitude: number;
  damage: number;
  blastRadius: number;
  reward: number;
  scoreValue: number;
  threatWeight: number;
  stealthFactor: number;
  accentHex: string;
  splitCount?: number;
}

export interface HardpointDef {
  id: number;
  label: string;
  ring: 'inner' | 'mid' | 'outer' | 'expanded';
  x: number;
  z: number;
  unlockTier: 1 | 2 | 3;
}

export interface BaseStructureDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  maxHp: number;
  unlockTier: 1 | 2 | 3;
  volatileFuel?: boolean;
  expansionKind?: 'ammo' | 'relay' | 'fuel_aux' | 'command_aux';
}

export interface InstalledTurret {
  padId: number;
  type: DefenseSystemId;
  tier: 1 | 2 | 3;
  priority: TargetPriority;
  hp: number;
  maxHp: number;
  kills: number;
  ammo: number;
  reloadTimer: number;
  magazineTimer: number;
  beamHeat: number;
  radarLinked: boolean;
  effectiveRange: number;
  effectiveReload: number;
  effectiveDamage: number;
}

export interface StructureSnapshot {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface HudSnapshot {
  appState: AppState;
  cameraMode: CameraMode;
  cameraYawDeg: number;
  muted: boolean;
  voiceEnabled: boolean;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  combo: number;
  maxCombo: number;
  multiplier: number;
  wave: number;
  wavePhase: WavePhase;
  waveEnemiesLeft: number;
  waveTotalEnemies: number;
  waveTimerSec: number;
  waveTimerMaxSec: number;
  waveBonusCredits: number;
  baseTier: 1 | 2 | 3;
  unlockedPadCount: number;
  survivalSec: number;
  credits: number;
  baseHp: number;
  baseMaxHp: number;
  selectedBuildType: DefenseSystemId | null;
  selectedPadId: number | null;
  selectedTurret: InstalledTurret | null;
  installedCount: number;
  radarCount: number;
  threatsActive: number;
  enemyFightersActive: number;
  designatedThreatId: number | null;
  empCooldown: number;
  empMaxCooldown: number;
  jetsActive: number;
  jetMaxLifeLeft: number;
  zoomPct: number;
  structures: StructureSnapshot[];
  radioMessages: RadioMessage[];
  leaderboard: LeaderboardEntry[];
  currentRunId: string | null;
  totalIntercepted: number;
  totalImpacts: number;
  speedMultiplier: 1 | 2;
  installedByPad: Record<number, { type: DefenseSystemId; tier: 1 | 2 | 3; radarLinked: boolean }>;
}

export const STARTING_CREDITS = 900;
export const EMP_COOLDOWN_SEC = 18;
export const PRE_WAVE_PREP_SEC = 25;
export const WAVE_INTERMISSION_SEC = 18;
export const MIN_CAM_ZOOM = 22;
export const MAX_CAM_ZOOM = 148;
export const DEFAULT_CAM_ZOOM = 64;
export const SPAWN_OUTER_RADIUS = 128;

export const SHOP_ITEMS: ShopItemSpec[] = [
  {
    id: 'jet_viper',
    name: 'VIPER-F22 Interceptor',
    category: 'air_support',
    cost: 180,
    durationSec: 28,
    jetCount: 1,
    jetFireInterval: 1.85,
    description: 'Scrambles 1 stealth interceptor down Runway 09/27 to hunt missiles & enemy jets, then RTBs when fuel expires.',
    badge: '28s FUEL',
    accentHex: '#38bdf8',
  },
  {
    id: 'jet_squadron',
    name: 'Twin CAP Squadron',
    category: 'air_support',
    cost: 310,
    durationSec: 32,
    jetCount: 2,
    jetFireInterval: 1.7,
    description: 'Deploys a pair of banking Viper jets providing heavy overlapping air-to-air coverage for 32 seconds.',
    badge: '2 JETS · 32s',
    accentHex: '#f59e0b',
  },
  {
    id: 'jet_ace',
    name: 'Apex Strike Wing',
    category: 'air_support',
    cost: 480,
    durationSec: 38,
    jetCount: 3,
    jetFireInterval: 1.25,
    description: 'Calls in 3 elite rapid-fire interceptors for emergency hostile fighter & swarm suppression.',
    badge: '3 JETS · 38s',
    accentHex: '#fb7185',
  },
  {
    id: 'emp_charge',
    name: 'EMP Dome Recharge',
    category: 'ops',
    cost: 120,
    description: 'Instantly recharges your EMP Blast Dome countermeasure so it can fire again immediately.',
    badge: 'INSTANT',
    accentHex: '#67e8f9',
  },
  {
    id: 'base_repair',
    name: 'Field Repair Crew',
    category: 'ops',
    cost: 160,
    description: 'Dispatches emergency engineers to restore 28% HP to all surviving airbase buildings.',
    badge: '+28% HP',
    accentHex: '#10b981',
  },
];

export const DEFENSE_ORDER: DefenseSystemId[] = [
  'vigil_radar',
  'phalanx_ciws',
  'talon_sam',
  'iron_mortar',
  'tempest_hpm',
  'sentinel_pac',
  'storm_mlrs',
  'helios_dew',
  'aegis_rail',
  'hyperion_thaad',
];

export const DEFENSE_SPECS: Record<DefenseSystemId, DefenseSpec> = {
  vigil_radar: {
    id: 'vigil_radar',
    hotkey: '1',
    name: 'VIGIL-400',
    realInspiration: 'AN/TPY-2 / S-400 Radar',
    role: 'Radar · Tracks threats & boosts nearby batteries',
    cost: 220,
    range: 54,
    reloadTime: 0,
    magazineSize: 0,
    magazineReloadTime: 0,
    projectileSpeed: 0,
    turnSpeed: 1.6,
    damage: 0,
    blastRadius: 0,
    accuracy: 1,
    maxTargetAltitude: 90,
    antiBallisticBonus: 1,
    antiAirBonus: 1,
    requiresRadarBonus: false,
    accentHex: '#10b981',
    bodyHex: '#506055',
    effectiveAgainst: [],
  },
  phalanx_ciws: {
    id: 'phalanx_ciws',
    hotkey: '2',
    name: 'PHALANX-20',
    realInspiration: 'Phalanx / Goalkeeper CIWS',
    role: 'Point Defense · Rapid 20mm flak vs drones & cruise',
    cost: 140,
    range: 25,
    reloadTime: 0.15,
    magazineSize: 20,
    magazineReloadTime: 2.0,
    projectileSpeed: 108,
    turnSpeed: 6.8,
    damage: 15,
    blastRadius: 1.9,
    accuracy: 0.9,
    maxTargetAltitude: 24,
    antiBallisticBonus: 0.45,
    antiAirBonus: 1.25,
    requiresRadarBonus: false,
    accentHex: '#e2e8f0',
    bodyHex: '#68737a',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise'],
  },
  talon_sam: {
    id: 'talon_sam',
    hotkey: '3',
    name: 'TALON-SAM',
    realInspiration: 'NASAMS / IRIS-T Battery',
    role: 'SHORAD · Agile homing missiles vs air & enemy jets',
    cost: 240,
    range: 38,
    reloadTime: 0.82,
    magazineSize: 4,
    magazineReloadTime: 3.4,
    projectileSpeed: 56,
    turnSpeed: 4.0,
    damage: 62,
    blastRadius: 4.5,
    accuracy: 0.94,
    maxTargetAltitude: 36,
    antiBallisticBonus: 0.78,
    antiAirBonus: 1.22,
    requiresRadarBonus: true,
    accentHex: '#38bdf8',
    bodyHex: '#4f5d4e',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise', 'khan_supersonic', 'enemy_fighter'],
  },
  iron_mortar: {
    id: 'iron_mortar',
    hotkey: '4',
    name: 'IRON-MORTAR',
    realInspiration: 'Skyranger / Gepard 35mm AHEAD',
    role: 'Flak Airburst · Wide splash shells shred drone swarms',
    cost: 310,
    range: 34,
    reloadTime: 0.72,
    magazineSize: 8,
    magazineReloadTime: 2.8,
    projectileSpeed: 74,
    turnSpeed: 5.2,
    damage: 46,
    blastRadius: 6.8,
    accuracy: 0.92,
    maxTargetAltitude: 30,
    antiBallisticBonus: 0.65,
    antiAirBonus: 1.32,
    requiresRadarBonus: true,
    accentHex: '#facc15',
    bodyHex: '#5b6150',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise'],
  },
  tempest_hpm: {
    id: 'tempest_hpm',
    hotkey: '5',
    name: 'TEMPEST-HPM',
    realInspiration: 'Leonidas High-Power Microwave',
    role: 'Pulse Array · Area microwave slows & fries swarms',
    cost: 360,
    range: 28,
    reloadTime: 1.65,
    magazineSize: 0,
    magazineReloadTime: 0,
    projectileSpeed: 0,
    turnSpeed: 4.2,
    damage: 38,
    blastRadius: 11.5,
    accuracy: 1.0,
    maxTargetAltitude: 32,
    antiBallisticBonus: 0.35,
    antiAirBonus: 1.55,
    requiresRadarBonus: false,
    accentHex: '#a78bfa',
    bodyHex: '#49505e',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise'],
  },
  sentinel_pac: {
    id: 'sentinel_pac',
    hotkey: '6',
    name: 'SENTINEL-PAC',
    realInspiration: 'Patriot PAC-3 / SAMP-T',
    role: 'Long-Range · Supersonic hit-to-kill vs ballistic & jets',
    cost: 380,
    range: 56,
    reloadTime: 1.38,
    magazineSize: 4,
    magazineReloadTime: 4.5,
    projectileSpeed: 80,
    turnSpeed: 2.8,
    damage: 122,
    blastRadius: 5.8,
    accuracy: 0.96,
    maxTargetAltitude: 54,
    antiBallisticBonus: 1.38,
    antiAirBonus: 1.08,
    requiresRadarBonus: true,
    accentHex: '#f59e0b',
    bodyHex: '#7f7860',
    effectiveAgainst: ['khan_supersonic', 'iskandar_ballistic', 'kalibr_cruise', 'enemy_fighter'],
  },
  storm_mlrs: {
    id: 'storm_mlrs',
    hotkey: '7',
    name: 'STORM-MLRS',
    realInspiration: 'Iron Dome Tamir Salvo Pod',
    role: 'Twin Salvo · Rapid dual micro-missiles vs heavy waves',
    cost: 440,
    range: 46,
    reloadTime: 1.15,
    magazineSize: 6,
    magazineReloadTime: 3.8,
    projectileSpeed: 68,
    turnSpeed: 3.8,
    damage: 54,
    blastRadius: 4.8,
    accuracy: 0.94,
    maxTargetAltitude: 48,
    antiBallisticBonus: 1.05,
    antiAirBonus: 1.24,
    requiresRadarBonus: true,
    accentHex: '#fb923c',
    bodyHex: '#5a5f58',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise', 'khan_supersonic', 'iskandar_ballistic', 'enemy_fighter'],
    salvoCount: 2,
  },
  helios_dew: {
    id: 'helios_dew',
    hotkey: '8',
    name: 'HELIOS-DEW',
    realInspiration: 'Iron Beam / HELIOS Laser',
    role: 'Laser Turret · Instant beam melts drone swarms',
    cost: 410,
    range: 32,
    reloadTime: 0.08,
    magazineSize: 0,
    magazineReloadTime: 0,
    projectileSpeed: 0,
    turnSpeed: 7.5,
    damage: 13,
    blastRadius: 0.5,
    accuracy: 1.0,
    maxTargetAltitude: 28,
    antiBallisticBonus: 0.55,
    antiAirBonus: 1.4,
    requiresRadarBonus: false,
    accentHex: '#67e8f9',
    bodyHex: '#6f7982',
    effectiveAgainst: ['shaheen_drone', 'kalibr_cruise'],
  },
  aegis_rail: {
    id: 'aegis_rail',
    hotkey: '9',
    name: 'AEGIS-RAIL',
    realInspiration: 'Hypervelocity Electromagnetic Railgun',
    role: 'Railgun · Ultra-fast kinetic slug vs hypersonics & jets',
    cost: 490,
    range: 64,
    reloadTime: 1.75,
    magazineSize: 0,
    magazineReloadTime: 0,
    projectileSpeed: 152,
    turnSpeed: 3.2,
    damage: 165,
    blastRadius: 3.2,
    accuracy: 0.98,
    maxTargetAltitude: 74,
    antiBallisticBonus: 1.52,
    antiAirBonus: 1.28,
    requiresRadarBonus: true,
    accentHex: '#22d3ee',
    bodyHex: '#43505e',
    effectiveAgainst: ['khan_supersonic', 'iskandar_ballistic', 'avangard_hypersonic', 'enemy_fighter'],
  },
  hyperion_thaad: {
    id: 'hyperion_thaad',
    hotkey: '0',
    name: 'HYPERION-ABM',
    realInspiration: 'THAAD / Arrow-3 Exo-Interceptor',
    role: 'High-Altitude · Stops MIRV buses & hypersonics',
    cost: 520,
    range: 72,
    reloadTime: 2.0,
    magazineSize: 3,
    magazineReloadTime: 5.4,
    projectileSpeed: 102,
    turnSpeed: 2.3,
    damage: 225,
    blastRadius: 9.0,
    accuracy: 0.97,
    maxTargetAltitude: 85,
    antiBallisticBonus: 1.65,
    antiAirBonus: 0.9,
    requiresRadarBonus: true,
    accentHex: '#fb7185',
    bodyHex: '#59636e',
    effectiveAgainst: ['cerberus_mirv', 'avangard_hypersonic', 'iskandar_ballistic'],
  },
};

export const THREAT_SPECS: Record<ThreatTypeId, ThreatSpec> = {
  shaheen_drone: {
    id: 'shaheen_drone',
    name: 'SHAHEEN Drone',
    category: 'drone',
    hp: 36,
    speed: 9.8,
    cruiseAltitude: 6.0,
    damage: 55,
    blastRadius: 4.5,
    reward: 34,
    scoreValue: 55,
    threatWeight: 1,
    stealthFactor: 0.08,
    accentHex: '#eab308',
  },
  kalibr_cruise: {
    id: 'kalibr_cruise',
    name: 'KALIBR-X Cruise',
    category: 'cruise',
    hp: 72,
    speed: 14.5,
    cruiseAltitude: 4.8,
    damage: 95,
    blastRadius: 6.2,
    reward: 58,
    scoreValue: 115,
    threatWeight: 2,
    stealthFactor: 0.2,
    accentHex: '#f97316',
  },
  khan_supersonic: {
    id: 'khan_supersonic',
    name: 'KHAN-S Supersonic',
    category: 'supersonic',
    hp: 105,
    speed: 22.0,
    cruiseAltitude: 9.0,
    damage: 135,
    blastRadius: 7.0,
    reward: 86,
    scoreValue: 190,
    threatWeight: 3.2,
    stealthFactor: 0.26,
    accentHex: '#ef4444',
  },
  iskandar_ballistic: {
    id: 'iskandar_ballistic',
    name: 'ISKANDAR-B Ballistic',
    category: 'ballistic',
    hp: 150,
    speed: 16.5,
    cruiseAltitude: 36.0,
    damage: 190,
    blastRadius: 8.5,
    reward: 116,
    scoreValue: 270,
    threatWeight: 4.0,
    stealthFactor: 0.14,
    accentHex: '#dc2626',
  },
  cerberus_mirv: {
    id: 'cerberus_mirv',
    name: 'CERBERUS MIRV',
    category: 'mirv',
    hp: 210,
    speed: 14.0,
    cruiseAltitude: 46.0,
    damage: 180,
    blastRadius: 7.5,
    reward: 185,
    scoreValue: 480,
    threatWeight: 5.5,
    stealthFactor: 0.18,
    accentHex: '#e11d48',
    splitCount: 3,
  },
  avangard_hypersonic: {
    id: 'avangard_hypersonic',
    name: 'AVANGARD-H Glide',
    category: 'hypersonic',
    hp: 180,
    speed: 26.5,
    cruiseAltitude: 28.0,
    damage: 215,
    blastRadius: 9.0,
    reward: 215,
    scoreValue: 560,
    threatWeight: 6.0,
    stealthFactor: 0.4,
    accentHex: '#ff5722',
  },
  enemy_fighter: {
    id: 'enemy_fighter',
    name: 'CRIMSON-29 Fighter',
    category: 'fighter',
    hp: 230,
    speed: 24.0,
    cruiseAltitude: 19.0,
    damage: 90,
    blastRadius: 6.5,
    reward: 195,
    scoreValue: 520,
    threatWeight: 5.8,
    stealthFactor: 0.28,
    accentHex: '#ef4444',
  },
};

export const BASE_STRUCTURES: BaseStructureDef[] = [
  // Tier 1 core airbase (Waves 1+)
  { id: 'hq', name: 'Command HQ', x: 0, z: -15, radius: 5.4, maxHp: 340, unlockTier: 1 },
  { id: 'hangar_n', name: 'West Hangar', x: -16, z: -16, radius: 5.0, maxHp: 220, unlockTier: 1 },
  { id: 'hangar_s', name: 'East Hangar', x: 16, z: -16, radius: 5.0, maxHp: 220, unlockTier: 1 },
  { id: 'fuel', name: 'Fuel Depot', x: -15, z: 14.5, radius: 4.6, maxHp: 150, unlockTier: 1, volatileFuel: true },
  { id: 'power', name: 'Power & Ops', x: 15, z: 14.5, radius: 4.4, maxHp: 130, unlockTier: 1 },

  // Tier 2 expansion sector (Unlocks after Wave 5 -> Wave 6!)
  { id: 'ammo_west', name: 'Munitions Bunker', x: -34, z: -26, radius: 4.8, maxHp: 210, unlockTier: 2, expansionKind: 'ammo' },
  { id: 'relay_east', name: 'North Radar Array', x: 34, z: -26, radius: 4.6, maxHp: 190, unlockTier: 2, expansionKind: 'relay' },

  // Tier 3 forward command expansion (Unlocks after Wave 10 -> Wave 11!)
  { id: 'fuel_south', name: 'Reserve Fuel Farm', x: -34, z: 26, radius: 4.8, maxHp: 200, unlockTier: 3, volatileFuel: true, expansionKind: 'fuel_aux' },
  { id: 'cmd_east', name: 'Tactical Annex', x: 34, z: 26, radius: 4.8, maxHp: 220, unlockTier: 3, expansionKind: 'command_aux' },
];

export const TOTAL_BASE_MAX_HP = BASE_STRUCTURES.filter((s) => s.unlockTier === 1).reduce((acc, s) => acc + s.maxHp, 0);

// 20 total hardpoints: 12 at start, +4 at Wave 6 (Tier 2), +4 at Wave 11 (Tier 3)
export const HARDPOINTS: HardpointDef[] = [
  // Tier 1 (Initial 12 pads)
  { id: 0, label: 'P-1', ring: 'inner', x: -8.5, z: -10.5, unlockTier: 1 },
  { id: 1, label: 'P-2', ring: 'inner', x: 8.5, z: -10.5, unlockTier: 1 },
  { id: 2, label: 'P-3', ring: 'inner', x: -6.5, z: 11.5, unlockTier: 1 },
  { id: 3, label: 'P-4', ring: 'inner', x: 6.5, z: 11.5, unlockTier: 1 },
  { id: 4, label: 'P-5', ring: 'mid', x: -29, z: -14, unlockTier: 1 },
  { id: 5, label: 'P-6', ring: 'mid', x: 29, z: -14, unlockTier: 1 },
  { id: 6, label: 'P-7', ring: 'mid', x: -29, z: 14, unlockTier: 1 },
  { id: 7, label: 'P-8', ring: 'mid', x: 29, z: 14, unlockTier: 1 },
  { id: 8, label: 'P-9', ring: 'outer', x: 0, z: -31, unlockTier: 1 },
  { id: 9, label: 'P-10', ring: 'outer', x: -43, z: 11.2, unlockTier: 1 },
  { id: 10, label: 'P-11', ring: 'outer', x: 43, z: 11.2, unlockTier: 1 },
  { id: 11, label: 'P-12', ring: 'outer', x: 0, z: 25, unlockTier: 1 },

  // Tier 2 Expansion (+4 pads after Wave 5!)
  { id: 12, label: 'P-13', ring: 'expanded', x: -22, z: -31, unlockTier: 2 },
  { id: 13, label: 'P-14', ring: 'expanded', x: 22, z: -31, unlockTier: 2 },
  { id: 14, label: 'P-15', ring: 'expanded', x: -44, z: -20, unlockTier: 2 },
  { id: 15, label: 'P-16', ring: 'expanded', x: 44, z: -20, unlockTier: 2 },

  // Tier 3 Expansion (+4 pads after Wave 10!)
  { id: 16, label: 'P-17', ring: 'expanded', x: -22, z: 27, unlockTier: 3 },
  { id: 17, label: 'P-18', ring: 'expanded', x: 22, z: 27, unlockTier: 3 },
  { id: 18, label: 'P-19', ring: 'expanded', x: -44, z: 20, unlockTier: 3 },
  { id: 19, label: 'P-20', ring: 'expanded', x: 44, z: 20, unlockTier: 3 },
];

export const INITIAL_RADAR_PAD_ID = 3;
export const INITIAL_SAM_PAD_ID = 0;
