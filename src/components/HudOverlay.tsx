import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  FastForward,
  Pause,
  Plane,
  Play,
  RotateCcw,
  RotateCw,
  ShoppingCart,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { canAfford, getRepairCost, getSellRefund, getUpgradeCost } from '../game/rules';
import { DEFENSE_ORDER, DEFENSE_SPECS, type DefenseSystemId, type HudSnapshot } from '../game/types';
import { DefenseIcon } from './DefenseIcon';
import { RadioFeed } from './RadioFeed';

interface HudOverlayProps {
  snap: HudSnapshot;
  onSelectBuild: (type: DefenseSystemId | null) => void;
  onUpgrade: () => void;
  onRepair: () => void;
  onCyclePriority: () => void;
  onSell: () => void;
  onClearSelection: () => void;
  onTriggerEmp: () => void;
  onOpenShop: () => void;
  onNextWave: () => void;
  onToggleCamera: () => void;
  onRotateCamera: (deltaDeg: number) => void;
  onResetCamera: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onPause: () => void;
  onRestart: () => void;
}

export function HudOverlay({
  snap,
  onSelectBuild,
  onUpgrade,
  onRepair,
  onCyclePriority,
  onSell,
  onClearSelection,
  onTriggerEmp,
  onOpenShop,
  onNextWave,
  onToggleCamera,
  onRotateCamera,
  onResetCamera,
  onZoomIn,
  onZoomOut,
  onToggleSpeed,
  onToggleMute,
  onToggleVoice,
  onPause,
  onRestart,
}: HudOverlayProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const [ghostHpPct, setGhostHpPct] = useState(100);
  const prevHpRef = useRef(snap.baseHp);

  const hpPct = Math.max(0, Math.min(100, Math.round((snap.baseHp / Math.max(1, snap.baseMaxHp)) * 100)));

  useEffect(() => {
    if (snap.baseHp < prevHpRef.current) {
      const timer = window.setTimeout(() => setGhostHpPct(hpPct), 380);
      prevHpRef.current = snap.baseHp;
      return () => window.clearTimeout(timer);
    }
    prevHpRef.current = snap.baseHp;
    setGhostHpPct(hpPct);
  }, [snap.baseHp, hpPct]);

  const priorityLabels = {
    closest: 'Closest',
    highest_threat: 'Highest Threat',
    ballistic_first: 'Ballistic First',
  } as const;

  const selTurret = snap.selectedTurret;
  const selSpec = selTurret ? DEFENSE_SPECS[selTurret.type] : null;
  const upgradeCost = selTurret ? getUpgradeCost(selTurret.type, selTurret.tier) : 0;
  const repairCost = selTurret ? getRepairCost(selTurret.hp, selTurret.maxHp) : 0;
  const sellRefund = selTurret ? getSellRefund(selTurret.type, selTurret.tier) : 0;

  const empReady = snap.empCooldown <= 0.05;
  const empPct = Math.round((1 - snap.empCooldown / Math.max(1, snap.empMaxCooldown)) * 100);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {hpPct <= 30 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 110px rgba(220, 38, 38, 0.38)' }}
        />
      )}

      {/* TOP PERIMETER BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Wave (Unlimited), Score, Streak, Base HP & Funds */}
        <div className="hud-panel rounded-md px-3.5 py-2 flex items-center gap-3 md:gap-4 pointer-events-auto">
          <div>
            <div className="text-[10px] tracking-[0.16em] text-slate-400 font-medium">WAVE</div>
            <div
              className="text-xl md:text-2xl font-bold leading-none text-amber-400 tabular-nums mt-0.5 font-mono"
              data-testid="hud-wave"
            >
              {snap.wave}
            </div>
          </div>

          <div className="w-px h-7 bg-slate-600/40" />

          <div>
            <div className="text-[10px] tracking-[0.16em] text-slate-400 font-medium flex items-center gap-1.5">
              <span>SCORE</span>
              {snap.isNewBest && snap.score > 120 && <span className="text-amber-400 font-bold">NEW</span>}
            </div>
            <div
              className="text-xl md:text-2xl font-bold leading-none text-white tabular-nums mt-0.5 font-mono"
              data-testid="hud-score"
            >
              {snap.score.toLocaleString()}
            </div>
          </div>

          <div className="w-px h-7 bg-slate-600/40 hidden sm:block" />

          <div className="hidden sm:block">
            <div className="text-[10px] tracking-[0.16em] text-slate-400 font-medium">STREAK</div>
            <div
              className={`text-xl md:text-2xl font-bold leading-none tabular-nums mt-0.5 font-mono ${
                snap.multiplier >= 4 ? 'text-amber-400' : snap.multiplier >= 2 ? 'text-sky-400' : 'text-slate-200'
              }`}
              data-testid="hud-multiplier"
            >
              ×{snap.multiplier}
            </div>
          </div>

          <div className="w-px h-7 bg-slate-600/40" />

          <div className="min-w-[78px] md:min-w-[98px]">
            <div className="flex items-center justify-between text-[10px] tracking-[0.14em] text-slate-400 font-medium">
              <span>BASE HP</span>
              <span className="font-mono text-slate-200 tabular-nums">{hpPct}%</span>
            </div>
            <div className="relative h-2 w-full bg-slate-800 rounded-sm overflow-hidden mt-1.5">
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/65 transition-all duration-500"
                style={{ width: `${ghostHpPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-200 ${
                  hpPct > 55 ? 'bg-emerald-500' : hpPct > 28 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          <div className="w-px h-7 bg-slate-600/40" />

          <div>
            <div className="text-[10px] tracking-[0.16em] text-slate-400 font-medium">FUNDS</div>
            <div
              className="text-xl md:text-2xl font-bold leading-none text-amber-400 tabular-nums mt-0.5 font-mono"
              data-testid="hud-credits"
            >
              ${snap.credits}
            </div>
          </div>
        </div>

        {/* Top-Center: Base Tier, Hostile Fighter Alert, Active Friendly Jets & Wave Status */}
        <div className="hidden lg:flex items-center gap-2 pointer-events-auto">
          <div
            data-testid="base-tier-badge"
            title={`${snap.unlockedPadCount} defense pads unlocked`}
            className="hud-panel rounded-md px-2.5 py-2 text-[11px] font-mono font-bold text-emerald-400 whitespace-nowrap tabular-nums"
          >
            BASE T{snap.baseTier} · {snap.unlockedPadCount} PADS
          </div>

          {snap.wavePhase === 'combat' && (
            <div className="hud-panel rounded-md px-3.5 py-2 flex items-center gap-2.5 text-xs text-slate-200 whitespace-nowrap">
              <span className="tabular-nums">
                <span className="font-mono text-white font-bold">{snap.waveEnemiesLeft}</span> /{' '}
                {snap.waveTotalEnemies} threats
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300 tabular-nums">
                Bonus <span className="font-mono text-amber-300">+${snap.waveBonusCredits}</span>
              </span>
            </div>
          )}

          {snap.enemyFightersActive > 0 && (
            <div
              data-testid="hostile-jets-badge"
              className="bg-red-950/95 border border-red-500/80 rounded-md px-3 py-2 flex items-center gap-1.5 text-xs text-red-200 font-mono font-bold whitespace-nowrap"
            >
              <Plane className="w-3.5 h-3.5 text-red-400 rotate-45" />
              <span>
                {snap.enemyFightersActive} HOSTILE JET{snap.enemyFightersActive > 1 ? 'S' : ''}
              </span>
            </div>
          )}

          {snap.jetsActive > 0 && (
            <div
              data-testid="active-jets-badge"
              className="hud-panel rounded-md px-3 py-2 flex items-center gap-1.5 text-xs text-sky-300 font-mono font-bold whitespace-nowrap"
            >
              <Plane className="w-3.5 h-3.5" />
              <span>
                {snap.jetsActive} JET{snap.jetsActive > 1 ? 'S' : ''} · {Math.ceil(snap.jetMaxLifeLeft)}s
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: 360° Orbit + Zoom + View + Speed + Utility Controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="hidden md:flex hud-panel rounded-md h-10 items-center px-1 gap-0.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="cam-rotate-left"
              onClick={(e) => {
                e.currentTarget.blur();
                onRotateCamera(-45);
              }}
              aria-label="Rotate camera left 45 degrees"
              title="Rotate Left 45° [Q]"
              className="w-8 h-8 rounded flex items-center justify-center text-slate-200 hover:text-amber-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cam-heading"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCamera();
              }}
              aria-label="Reset camera view and heading"
              title="Reset 360° View [Home]"
              className="h-8 px-1.5 rounded text-[11px] font-mono text-amber-300 hover:text-amber-200 hover:bg-slate-800/70 min-w-[40px] text-center tabular-nums cursor-pointer"
            >
              {String(snap.cameraYawDeg).padStart(3, '0')}°
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cam-rotate-right"
              onClick={(e) => {
                e.currentTarget.blur();
                onRotateCamera(45);
              }}
              aria-label="Rotate camera right 45 degrees"
              title="Rotate Right 45° [E]"
              className="w-8 h-8 rounded flex items-center justify-center text-slate-200 hover:text-amber-400 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden sm:flex hud-panel rounded-md h-10 items-center px-1 gap-0.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="zoom-out-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomOut();
              }}
              aria-label="Zoom out"
              title="Zoom Out [-]"
              className="w-8 h-8 rounded flex items-center justify-center text-slate-200 hover:text-amber-400 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono text-slate-200 w-9 text-center tabular-nums" data-testid="zoom-pct">
              {snap.zoomPct}%
            </span>
            <button
              type="button"
              tabIndex={-1}
              data-testid="zoom-in-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onZoomIn();
              }}
              aria-label="Zoom in"
              title="Zoom In [+]"
              className="w-8 h-8 rounded flex items-center justify-center text-slate-200 hover:text-amber-400 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            aria-label={`Switch to ${snap.cameraMode === '3d' ? '2D' : '3D'} view`}
            title="Toggle 3D Third-Person / 2D Map [V]"
            className={`hud-panel h-10 px-2.5 rounded-md flex items-center gap-1.5 text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
              snap.cameraMode === '3d' ? 'text-amber-400' : 'text-sky-400'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>{snap.cameraMode.toUpperCase()}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            aria-label={`Game speed ${snap.speedMultiplier}x`}
            title="Toggle 1x / 2x Speed"
            className={`hud-panel h-10 px-2.5 rounded-md flex items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
              snap.speedMultiplier === 2 ? 'text-amber-400' : 'text-slate-200 hover:text-white'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{snap.speedMultiplier}×</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={snap.muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute [M]"
            className="hud-panel w-10 h-10 rounded-md flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            {snap.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause [P]"
            className="hud-panel w-10 h-10 rounded-md flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart run"
            title="Restart [R]"
            className="hud-panel w-10 h-10 rounded-md flex items-center justify-center text-slate-200 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PROMINENT WAVE PREP / INTERMISSION COUNTDOWN BANNER */}
      {(snap.wavePhase === 'prep' || snap.wavePhase === 'intermission') && snap.appState === 'playing' && (
        <div className="pointer-events-auto self-center mt-2 mb-auto">
          <div
            data-testid="wave-timer-banner"
            className="bg-[#0e151c]/95 border border-amber-400/75 rounded-lg px-4 py-2.5 shadow-xl flex flex-col gap-2 min-w-[300px] sm:min-w-[390px]"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-mono tracking-[0.18em] text-amber-400 font-bold">
                  {snap.wavePhase === 'prep' ? 'PRE-WAVE SETUP · BUY WEAPONS' : 'INTERMISSION · FORTIFY & UPGRADE'}
                </div>
                <div className="text-sm sm:text-base font-bold text-white font-mono tabular-nums mt-0.5">
                  WAVE {snap.wavePhase === 'prep' ? 1 : snap.wave + 1} IN{' '}
                  <span className="text-amber-300 text-lg">{snap.waveTimerSec}s</span>
                </div>
              </div>
              <button
                type="button"
                data-testid="next-wave-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onNextWave();
                }}
                className="px-3.5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>LAUNCH [SPACE]</span>
              </button>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{
                  width: `${Math.max(0, Math.min(100, (snap.waveTimerSec / Math.max(1, snap.waveTimerMaxSec)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM UNIFIED COLLAPSIBLE COMMAND DOCK + LIVE RADIO COMMS */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[1320px] flex items-end justify-between gap-2">
          <div className="flex-1 min-w-0 mb-1.5">
            <RadioFeed
              messages={snap.radioMessages}
              voiceEnabled={snap.voiceEnabled}
              muted={snap.muted}
              onToggleVoice={onToggleVoice}
            />
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setDockOpen((o) => !o);
            }}
            aria-label={dockOpen ? 'Collapse command dock' : 'Expand command dock'}
            className="pointer-events-auto hud-panel px-3 py-1 rounded-t-md border-b-0 flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
          <div className="hidden md:block flex-1" />
        </div>

        {dockOpen && (
          <div className="pointer-events-auto hud-panel-solid rounded-lg p-2.5 w-full max-w-[1320px]">
            {selTurret && selSpec ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-1">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-md bg-slate-800/90 border border-slate-700 flex items-center justify-center shrink-0">
                    <DefenseIcon type={selTurret.type} color={selSpec.accentHex} className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="text-base font-bold text-white tracking-wide"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {selSpec.name}
                      </span>
                      <span className="text-xs font-mono text-amber-400">Mk {selTurret.tier}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-xs text-slate-300">
                        {selTurret.radarLinked || selTurret.type === 'vigil_radar' ? 'Radar Linked' : 'Autonomous'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      Range {Math.round(selTurret.effectiveRange)}m · Kills {selTurret.kills} · HP{' '}
                      {Math.round(selTurret.hp)}/{selTurret.maxHp}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selTurret.type !== 'vigil_radar' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCyclePriority();
                      }}
                      className="px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-600/60 cursor-pointer whitespace-nowrap"
                    >
                      Priority: <span className="text-white font-semibold">{priorityLabels[selTurret.priority]}</span>
                    </button>
                  )}

                  {repairCost > 0 && (
                    <button
                      type="button"
                      disabled={!canAfford(snap.credits, repairCost)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onRepair();
                      }}
                      className="px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      Repair ${repairCost}
                    </button>
                  )}

                  {selTurret.tier < 3 ? (
                    <button
                      type="button"
                      disabled={!canAfford(snap.credits, upgradeCost)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onUpgrade();
                      }}
                      className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-xs font-bold text-slate-950 cursor-pointer whitespace-nowrap tabular-nums"
                    >
                      Upgrade Mk {selTurret.tier + 1} (${upgradeCost})
                    </button>
                  ) : (
                    <span className="px-3 py-2 text-xs font-semibold text-sky-400">Max Tier</span>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSell();
                    }}
                    className="px-3 py-2 rounded-md bg-red-950/90 hover:bg-red-900 text-xs font-medium text-red-200 border border-red-700/60 cursor-pointer whitespace-nowrap tabular-nums"
                  >
                    Sell +${sellRefund}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onClearSelection();
                    }}
                    className="px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-2">
                <div className="flex gap-1.5 flex-1 overflow-x-auto pb-0.5">
                  {DEFENSE_ORDER.map((id) => {
                    const spec = DEFENSE_SPECS[id];
                    const active = snap.selectedBuildType === id;
                    const affordable = canAfford(snap.credits, spec.cost);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectBuild(id);
                        }}
                        aria-label={`Select ${spec.name} costing $${spec.cost}`}
                        title={spec.role}
                        className={`relative rounded-md px-1.5 py-1.5 min-w-[86px] flex-1 flex flex-col items-start text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-800 border-amber-400'
                            : affordable
                              ? 'bg-slate-900/90 border-slate-700/70 hover:border-slate-500'
                              : 'bg-slate-900/50 border-slate-800 opacity-50'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full gap-1">
                          <DefenseIcon type={id} color={spec.accentHex} className="w-5 h-5 shrink-0" />
                          <span className="text-[10px] font-mono text-slate-400">[{spec.hotkey}]</span>
                        </div>
                        <div
                          className="text-[10.5px] font-bold text-white mt-1 leading-tight tracking-tight whitespace-nowrap w-full"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {spec.name}
                        </div>
                        <div className="flex items-center justify-between w-full mt-0.5 text-[10px] font-mono tabular-nums">
                          <span className={affordable ? 'text-amber-400 font-semibold' : 'text-red-400'}>
                            ${spec.cost}
                          </span>
                          <span className="text-slate-400">{spec.range}m</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Shop + Countermeasure Actions */}
                <div className="shrink-0 flex items-stretch gap-1.5 xl:pl-2 xl:border-l xl:border-slate-700/60">
                  <button
                    type="button"
                    data-testid="open-shop-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenShop();
                    }}
                    className="flex-1 xl:w-[116px] min-h-[54px] px-2.5 rounded-md border bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950 font-bold tracking-wider text-xs flex flex-col items-center justify-center cursor-pointer transition-colors whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <div className="flex items-center gap-1.5">
                      <ShoppingCart className="w-4 h-4" />
                      <span>SHOP [B]</span>
                    </div>
                    <span className="text-[9px] font-sans font-semibold opacity-85 mt-0.5">Jets & Support</span>
                  </button>

                  <button
                    type="button"
                    disabled={!empReady}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerEmp();
                    }}
                    className={`relative overflow-hidden flex-1 xl:w-[106px] min-h-[54px] px-2.5 rounded-md border font-bold tracking-wider text-xs flex flex-col items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                      empReady
                        ? 'bg-sky-500/95 hover:bg-sky-400 border-sky-300 text-slate-950'
                        : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {!empReady && (
                      <div className="absolute inset-y-0 left-0 bg-sky-500/20" style={{ width: `${empPct}%` }} />
                    )}
                    <div className="relative flex items-center gap-1">
                      <Zap className="w-4 h-4" />
                      <span>{empReady ? 'EMP [F]' : `${Math.ceil(snap.empCooldown)}s`}</span>
                    </div>
                    <span className="relative text-[9px] font-sans font-normal opacity-85 mt-0.5">Blast Dome</span>
                  </button>
                </div>
              </div>
            )}

            {!selTurret && snap.selectedBuildType && (
              <div className="mt-2 pt-1.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                <span>
                  <span className="font-semibold text-white">{DEFENSE_SPECS[snap.selectedBuildType].name}</span> —{' '}
                  {DEFENSE_SPECS[snap.selectedBuildType].role}
                </span>
                <span className="hidden sm:inline text-slate-400">
                  B shop · Q/E or Right-drag 360° · Z/C tilt · Home reset · Scroll/+/- zoom
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
