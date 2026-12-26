import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUnlimitedWavePlan,
  calculateBallisticPos,
  calculateCruisePos,
  calculateExplosionDamage,
  calculateHypersonicPos,
  canAfford,
  clampCameraZoom,
  computeDamageMultiplier,
  computeInterceptScore,
  computeRadarCoverage,
  computeStreakMultiplier,
  computeSystemEffectiveStats,
  computeWaveBonus,
  computeZoomPct,
  getBaseTierForWave,
  getEnemyFighterCountForWave,
  getSellRefund,
  getUpgradeCost,
  mergeLeaderboard,
  normalizeAngleDeg,
  solveInterceptPoint,
} from './rules';
import {
  DEFENSE_ORDER,
  DEFENSE_SPECS,
  HARDPOINTS,
  MAX_CAM_ZOOM,
  MIN_CAM_ZOOM,
  SHOP_ITEMS,
  type InstalledTurret,
} from './types';

test('ballistic trajectory launches at start, peaks near apex, and impacts target', () => {
  const start = { x: -60, y: 2, z: 0 };
  const target = { x: 0, y: 0, z: 0 };
  const p0 = calculateBallisticPos(start, target, 40, 0);
  const pMid = calculateBallisticPos(start, target, 40, 0.5);
  const pEnd = calculateBallisticPos(start, target, 40, 1);

  assert.ok(Math.abs(p0.x - start.x) < 0.01);
  assert.ok(pMid.y > 38 && pMid.y < 43);
  assert.ok(Math.abs(pEnd.x - target.x) < 0.01);
  assert.equal(pEnd.y, 0);
});

test('cruise and hypersonic paths behave realistically', () => {
  const start = { x: 0, y: 4, z: -70 };
  const target = { x: 0, y: 0, z: 0 };
  const cMid = calculateCruisePos(start, target, 5.2, 0.5, 6, 0.5);
  assert.ok(cMid.y > 4 && cMid.y < 6);

  const hMid = calculateHypersonicPos(start, target, 28, 0.45, 0.2);
  assert.ok(hMid.y > 16);
});

test('lead intercept solver aims ahead of moving target', () => {
  const res = solveInterceptPoint(
    { x: 0, y: 2, z: 0 },
    { x: -30, y: 8, z: 20 },
    { x: 10, y: 0, z: -4 },
    60,
  );
  assert.ok(res.point.x > -30);
  assert.ok(res.point.z < 20);
  assert.ok(res.tti > 0);
});

test('explosion damage falls off smoothly with distance', () => {
  assert.equal(calculateExplosionDamage(0, 10, 100), 100);
  assert.equal(calculateExplosionDamage(10, 10, 100), 0);
  const mid = calculateExplosionDamage(5, 10, 100);
  assert.ok(mid > 45 && mid < 70);
});

test('airbase expands every 5 waves unlocking extra defense pads', () => {
  assert.equal(getBaseTierForWave(1), 1);
  assert.equal(getBaseTierForWave(5), 1);
  assert.equal(getBaseTierForWave(6), 2);
  assert.equal(getBaseTierForWave(10), 2);
  assert.equal(getBaseTierForWave(11), 3);

  assert.equal(HARDPOINTS.filter((p) => p.unlockTier <= 1).length, 12);
  assert.equal(HARDPOINTS.filter((p) => p.unlockTier <= 2).length, 16);
  assert.equal(HARDPOINTS.filter((p) => p.unlockTier <= 3).length, 20);
});

test('enemy fighters begin after wave 6 and increase each wave', () => {
  assert.equal(getEnemyFighterCountForWave(1), 0);
  assert.equal(getEnemyFighterCountForWave(6), 0);
  assert.equal(getEnemyFighterCountForWave(7), 1);
  assert.equal(getEnemyFighterCountForWave(8), 2);
  assert.equal(getEnemyFighterCountForWave(10), 4);
  assert.ok(buildUnlimitedWavePlan(9).enemyFighterCount === 3);
});

test('leaderboard sorts top scorers cleanly and keeps max length', () => {
  const initial = [
    { id: 'a', callsign: 'ALPHA', score: 1200, wave: 3, intercepted: 18, date: '1/1' },
    { id: 'b', callsign: 'BRAVO', score: 3400, wave: 6, intercepted: 42, date: '1/2' },
  ];
  const merged = mergeLeaderboard(initial, {
    id: 'c',
    callsign: 'VIPER',
    score: 2600,
    wave: 5,
    intercepted: 33,
    date: '1/3',
  });
  assert.deepEqual(
    merged.map((e) => e.callsign),
    ['BRAVO', 'VIPER', 'ALPHA'],
  );
  const renamed = mergeLeaderboard(merged, { ...merged[1], callsign: 'ACE' });
  assert.equal(renamed.filter((e) => e.id === 'c').length, 1);
  assert.equal(renamed[1].callsign, 'ACE');
});

test('all 10 defense weapons, bonuses, zoom, and radar coverage work cleanly', () => {
  assert.equal(DEFENSE_ORDER.length, 10);
  for (const id of DEFENSE_ORDER) {
    assert.ok(DEFENSE_SPECS[id].cost > 0);
  }
  assert.ok(computeWaveBonus(5).credits > computeWaveBonus(4).credits + 100);
  assert.ok(computeDamageMultiplier('aegis_rail', 'enemy_fighter') > 1.2);
  assert.ok(SHOP_ITEMS.some((i) => i.category === 'air_support' && (i.durationSec ?? 0) > 0));
  assert.equal(computeStreakMultiplier(8), 3);
  assert.ok(computeInterceptScore('enemy_fighter', 8, 8) > computeInterceptScore('shaheen_drone', 0, 1));
  assert.equal(clampCameraZoom(2), MIN_CAM_ZOOM);
  assert.equal(clampCameraZoom(999), MAX_CAM_ZOOM);
  assert.equal(computeZoomPct(MIN_CAM_ZOOM), 100);
  assert.equal(canAfford(500, 490), true);
  assert.ok(getUpgradeCost('talon_sam', 1) > 0 && getSellRefund('talon_sam', 2) > 0);
  assert.ok(
    computeSystemEffectiveStats('aegis_rail', 1, true, 2).range >
      computeSystemEffectiveStats('aegis_rail', 1, false, 0).range,
  );
  const radarTurret: InstalledTurret = {
    padId: 3,
    type: 'vigil_radar',
    tier: 1,
    priority: 'closest',
    hp: 140,
    maxHp: 140,
    kills: 0,
    ammo: 0,
    reloadTimer: 0,
    magazineTimer: 0,
    beamHeat: 0,
    radarLinked: false,
    effectiveRange: 54,
    effectiveReload: 0,
    effectiveDamage: 0,
  };
  assert.equal(computeRadarCoverage([radarTurret]).get(10), 1);
});

test('360-degree camera heading normalization wraps cleanly', () => {
  assert.equal(normalizeAngleDeg(0), 0);
  assert.equal(normalizeAngleDeg(-Math.PI / 2), 270);
  assert.equal(normalizeAngleDeg(Math.PI), 180);
  assert.equal(normalizeAngleDeg(Math.PI * 2.5), 90);
  assert.equal(normalizeAngleDeg(-Math.PI * 4), 0);
  assert.ok(MAX_CAM_ZOOM >= 140);
});
