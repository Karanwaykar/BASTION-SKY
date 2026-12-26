import {
  DEFENSE_SPECS,
  HARDPOINTS,
  MAX_CAM_ZOOM,
  MIN_CAM_ZOOM,
  THREAT_SPECS,
  type DefenseSystemId,
  type InstalledTurret,
  type LeaderboardEntry,
  type ThreatTypeId,
  type Vec3,
} from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function distance3D(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function distance2D(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

export function canAfford(credits: number, cost: number): boolean {
  return credits >= cost && cost >= 0;
}

export function getUpgradeCost(type: DefenseSystemId, currentTier: 1 | 2 | 3): number {
  if (currentTier >= 3) return 0;
  const base = DEFENSE_SPECS[type].cost;
  return Math.round((base * (currentTier === 1 ? 0.78 : 1.18)) / 10) * 10;
}

export function getSellRefund(type: DefenseSystemId, tier: 1 | 2 | 3): number {
  let invested = DEFENSE_SPECS[type].cost;
  if (tier >= 2) invested += getUpgradeCost(type, 1);
  if (tier >= 3) invested += getUpgradeCost(type, 2);
  return Math.round((invested * 0.75) / 5) * 5;
}

export function getRepairCost(hp: number, maxHp: number): number {
  if (hp >= maxHp) return 0;
  const missingRatio = (maxHp - hp) / maxHp;
  return Math.max(15, Math.round((missingRatio * 90) / 5) * 5);
}

export function getBaseTierForWave(wave: number): 1 | 2 | 3 {
  if (wave >= 11) return 3;
  if (wave >= 6) return 2;
  return 1;
}

export function computeSystemEffectiveStats(
  type: DefenseSystemId,
  tier: 1 | 2 | 3,
  radarLinked: boolean,
  bestRadarTier: 0 | 1 | 2 | 3,
): { range: number; reload: number; damage: number; maxHp: number; projectileSpeed: number } {
  const spec = DEFENSE_SPECS[type];
  const tierRangeMult = 1 + (tier - 1) * 0.16;
  const tierDamageMult = 1 + (tier - 1) * 0.36;
  const tierReloadMult = Math.max(0.55, 1 - (tier - 1) * 0.13);
  const tierHpMult = 1 + (tier - 1) * 0.35;
  const tierSpeedMult = 1 + (tier - 1) * 0.1;

  const radarRangeBoost =
    radarLinked && type !== 'vigil_radar' ? 1 + (0.12 + (bestRadarTier - 1) * 0.05) : 1;
  const radarReloadFactor =
    radarLinked && type !== 'vigil_radar'
      ? Math.max(0.65, 1 - (0.14 + (bestRadarTier - 1) * 0.06))
      : 1;

  return {
    range: spec.range * tierRangeMult * radarRangeBoost,
    reload: spec.reloadTime * tierReloadMult * radarReloadFactor,
    damage: spec.damage * tierDamageMult,
    maxHp: Math.round(140 * tierHpMult),
    projectileSpeed: spec.projectileSpeed * tierSpeedMult,
  };
}

export function computeRadarCoverage(turrets: InstalledTurret[]): Map<number, 0 | 1 | 2 | 3> {
  const coverage = new Map<number, 0 | 1 | 2 | 3>();
  const radars = turrets.filter((t) => t.type === 'vigil_radar' && t.hp > 0);

  for (const pad of HARDPOINTS) {
    let bestTier: 0 | 1 | 2 | 3 = 0;
    for (const r of radars) {
      const rPad = HARDPOINTS[r.padId];
      if (!rPad) continue;
      const rRange = computeSystemEffectiveStats('vigil_radar', r.tier, false, 0).range;
      if (distance2D(pad.x, pad.z, rPad.x, rPad.z) <= rRange && r.tier > bestTier) {
        bestTier = r.tier;
      }
    }
    coverage.set(pad.id, bestTier);
  }
  return coverage;
}

// ---- UNLIMITED WAVE SYSTEM, ENEMY FIGHTERS, & LEADERBOARD ----

export interface UnlimitedWavePlan {
  wave: number;
  queue: ThreatTypeId[];
  enemyFighterCount: number;
  spawnInterval: number;
  hpScale: number;
  speedScale: number;
  bonusCredits: number;
  bonusScore: number;
}

export function getEnemyFighterCountForWave(wave: number): number {
  if (wave <= 6) return 0;
  return Math.min(10, wave - 6);
}

export function computeWaveBonus(wave: number): { credits: number; score: number } {
  const w = Math.max(1, Math.floor(wave));
  const expansionBonus = w === 5 || w === 10 ? 220 : 0;
  return {
    credits: 150 + w * 48 + expansionBonus,
    score: 260 * w,
  };
}

export function pickWaveThreat(wave: number, rand01: number): ThreatTypeId {
  const r = clamp(rand01, 0, 0.9999);
  if (wave <= 1) {
    return r < 0.78 ? 'shaheen_drone' : 'kalibr_cruise';
  }
  if (wave === 2) {
    if (r < 0.5) return 'shaheen_drone';
    if (r < 0.85) return 'kalibr_cruise';
    return 'iskandar_ballistic';
  }
  if (wave <= 4) {
    if (r < 0.32) return 'shaheen_drone';
    if (r < 0.62) return 'kalibr_cruise';
    if (r < 0.82) return 'khan_supersonic';
    return 'iskandar_ballistic';
  }
  if (wave <= 6) {
    if (r < 0.22) return 'shaheen_drone';
    if (r < 0.46) return 'kalibr_cruise';
    if (r < 0.66) return 'khan_supersonic';
    if (r < 0.85) return 'iskandar_ballistic';
    return 'cerberus_mirv';
  }
  if (r < 0.16) return 'shaheen_drone';
  if (r < 0.34) return 'kalibr_cruise';
  if (r < 0.52) return 'khan_supersonic';
  if (r < 0.7) return 'iskandar_ballistic';
  if (r < 0.85) return 'cerberus_mirv';
  return 'avangard_hypersonic';
}

export function buildUnlimitedWavePlan(
  wave: number,
  rng: () => number = Math.random,
): UnlimitedWavePlan {
  const w = Math.max(1, Math.floor(wave));
  const totalCount = Math.min(64, 6 + w * 3);
  const spawnInterval = clamp(2.15 * Math.pow(0.92, w - 1), 0.52, 2.15);
  const hpScale = 1 + (w - 1) * 0.14;
  const speedScale = 1 + Math.min(0.58, (w - 1) * 0.048);
  const enemyFighterCount = getEnemyFighterCountForWave(w);
  const { credits, score } = computeWaveBonus(w);

  const queue: ThreatTypeId[] = [];
  for (let i = 0; i < totalCount; i++) {
    if (i === totalCount - 1 && w >= 5 && w % 2 === 1) {
      queue.push('cerberus_mirv');
    } else if (i === totalCount - 1 && w >= 6 && w % 2 === 0) {
      queue.push('avangard_hypersonic');
    } else {
      queue.push(pickWaveThreat(w, rng()));
    }
  }

  return {
    wave: w,
    queue,
    enemyFighterCount,
    spawnInterval,
    hpScale,
    speedScale,
    bonusCredits: credits,
    bonusScore: score,
  };
}

export function mergeLeaderboard(
  existing: LeaderboardEntry[],
  entry: LeaderboardEntry,
  maxEntries = 8,
): LeaderboardEntry[] {
  const filtered = existing.filter((e) => e.id !== entry.id);
  const merged = [...filtered, entry].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.wave - a.wave;
  });
  return merged.slice(0, maxEntries);
}

export function computeStreakMultiplier(combo: number): number {
  return clamp(1 + Math.floor(Math.max(0, combo) / 4), 1, 10);
}

export function computeInterceptScore(
  threatType: ThreatTypeId,
  combo: number,
  wave: number,
  isSubmunition = false,
): number {
  const base = THREAT_SPECS[threatType].scoreValue * (isSubmunition ? 0.5 : 1);
  const mult = computeStreakMultiplier(combo);
  const waveBoost = 1 + Math.max(0, wave - 1) * 0.18;
  return Math.round(base * mult * waveBoost);
}

export function clampCameraZoom(zoom: number): number {
  return clamp(zoom, MIN_CAM_ZOOM, MAX_CAM_ZOOM);
}

export function computeZoomPct(zoom: number): number {
  const norm = 1 - (clampCameraZoom(zoom) - MIN_CAM_ZOOM) / (MAX_CAM_ZOOM - MIN_CAM_ZOOM);
  return Math.round(norm * 100);
}

export function normalizeAngleDeg(radians: number): number {
  const deg = (radians * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360) % 360;
}

// ---- 3D BALLISTIC, CRUISE, HYPERSONIC & INTERCEPT PHYSICS ----

export function calculateBallisticPos(
  start: Vec3,
  target: Vec3,
  apexHeight: number,
  progress: number,
): Vec3 {
  const t = clamp(progress, 0, 1);
  const easeT = t < 0.5 ? t * 0.94 + t * t * 0.12 : t * 1.06 - 0.06 * (1 - t) * (1 - t);
  const clamped = clamp(easeT, 0, 1);
  const baseY = start.y + (target.y - start.y) * clamped;
  const arcY = 4 * apexHeight * clamped * (1 - clamped);
  return {
    x: start.x + (target.x - start.x) * clamped,
    y: Math.max(target.y, baseY + arcY),
    z: start.z + (target.z - start.z) * clamped,
  };
}

export function calculateCruisePos(
  start: Vec3,
  target: Vec3,
  cruiseAlt: number,
  progress: number,
  weaveAmp: number,
  weavePhase: number,
): Vec3 {
  const t = clamp(progress, 0, 1);
  const dx = target.x - start.x;
  const dz = target.z - start.z;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  const perpX = -dz / len;
  const perpZ = dx / len;

  const env = Math.sin(Math.PI * t);
  const offset = Math.sin(t * Math.PI * 2.5 + weavePhase) * weaveAmp * env;
  const climb = clamp(t / 0.14, 0, 1);
  const dive = t > 0.85 ? 1 - Math.pow((t - 0.85) / 0.15, 2) : 1;
  const alt = Math.max(target.y, cruiseAlt * climb * dive);

  return {
    x: start.x + dx * t + perpX * offset,
    y: alt,
    z: start.z + dz * t + perpZ * offset,
  };
}

export function calculateHypersonicPos(
  start: Vec3,
  target: Vec3,
  glideAlt: number,
  progress: number,
  phase: number,
): Vec3 {
  const t = clamp(progress, 0, 1);
  const dx = target.x - start.x;
  const dz = target.z - start.z;
  const len = Math.max(0.001, Math.hypot(dx, dz));
  const perpX = -dz / len;
  const perpZ = dx / len;

  const weaveEnv = Math.sin(Math.PI * clamp((t - 0.1) / 0.78, 0, 1));
  const lateral = Math.sin(t * Math.PI * 4.2 + phase) * 9.5 * weaveEnv;

  let alt = glideAlt;
  if (t < 0.22) {
    alt = glideAlt * Math.sin((t / 0.22) * (Math.PI / 2));
  } else if (t < 0.78) {
    const glideT = (t - 0.22) / 0.56;
    alt = glideAlt * (1 - glideT * 0.42) + Math.sin(glideT * Math.PI * 2) * 3.8;
  } else {
    const diveT = (t - 0.78) / 0.22;
    alt = glideAlt * 0.58 * (1 - diveT * diveT);
  }

  return {
    x: start.x + dx * t + perpX * lateral,
    y: Math.max(target.y, alt),
    z: start.z + dz * t + perpZ * lateral,
  };
}

export function solveInterceptPoint(
  shooterPos: Vec3,
  targetPos: Vec3,
  targetVel: Vec3,
  projectileSpeed: number,
  maxLeadTime = 2.6,
): { point: Vec3; tti: number } {
  if (projectileSpeed <= 0.1) {
    return { point: { ...targetPos }, tti: 0 };
  }
  let t = clamp(distance3D(shooterPos, targetPos) / projectileSpeed, 0.04, maxLeadTime);
  for (let i = 0; i < 4; i++) {
    const px = targetPos.x + targetVel.x * t;
    const py = Math.max(0.5, targetPos.y + targetVel.y * t);
    const pz = targetPos.z + targetVel.z * t;
    const dist = distance3D(shooterPos, { x: px, y: py, z: pz });
    t = clamp(dist / projectileSpeed, 0.04, maxLeadTime);
  }
  return {
    point: {
      x: targetPos.x + targetVel.x * t,
      y: Math.max(0.5, targetPos.y + targetVel.y * t),
      z: targetPos.z + targetVel.z * t,
    },
    tti: t,
  };
}

export function calculateExplosionDamage(
  distance: number,
  blastRadius: number,
  maxDamage: number,
): number {
  if (blastRadius <= 0 || distance >= blastRadius) return 0;
  if (distance <= 0) return maxDamage;
  const ratio = 1 - distance / blastRadius;
  return Math.round(maxDamage * Math.pow(ratio, 0.72));
}

export function computeDamageMultiplier(
  defenseType: DefenseSystemId,
  threatType: ThreatTypeId,
): number {
  const def = DEFENSE_SPECS[defenseType];
  const threat = THREAT_SPECS[threatType];
  const isBallisticClass =
    threat.category === 'ballistic' ||
    threat.category === 'mirv' ||
    threat.category === 'hypersonic';
  return isBallisticClass ? def.antiBallisticBonus : def.antiAirBonus;
}
