import { useState } from 'react';
import { Plane, Shield, Wrench, X, Zap } from 'lucide-react';
import { canAfford } from '../game/rules';
import {
  DEFENSE_ORDER,
  DEFENSE_SPECS,
  SHOP_ITEMS,
  type DefenseSystemId,
  type HudSnapshot,
  type ShopItemId,
} from '../game/types';
import { DefenseIcon } from './DefenseIcon';

interface ShopModalProps {
  snap: HudSnapshot;
  open: boolean;
  onClose: () => void;
  onBuyItem: (id: ShopItemId) => void;
  onSelectWeapon: (type: DefenseSystemId) => void;
}

export function ShopModal({ snap, open, onClose, onBuyItem, onSelectWeapon }: ShopModalProps) {
  const [tab, setTab] = useState<'support' | 'weapons'>('support');

  if (!open || snap.appState !== 'playing') return null;

  const baseDamaged = snap.baseHp < snap.baseMaxHp;
  const empOnCooldown = snap.empCooldown > 0.1;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        data-testid="shop-modal"
        className="hud-panel-solid rounded-lg w-full max-w-3xl max-h-[84vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/70">
          <div className="flex items-center gap-3">
            <h2
              id="shop-title"
              className="text-xl font-bold text-white tracking-wider"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              TACTICAL SHOP
            </h2>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 tabular-nums">
              ${snap.credits}
            </span>
            {snap.jetsActive > 0 && (
              <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-300 tabular-nums">
                {snap.jetsActive} JET{snap.jetsActive > 1 ? 'S' : ''} · {Math.ceil(snap.jetMaxLifeLeft)}s
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="w-8 h-8 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-2 border-b border-slate-800">
          <button
            type="button"
            data-testid="shop-tab-support"
            onClick={() => setTab('support')}
            className={`px-4 py-2 rounded-md text-xs font-bold tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
              tab === 'support'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Plane className="w-3.5 h-3.5" />
            <span>AIR SUPPORT & OPS</span>
          </button>
          <button
            type="button"
            data-testid="shop-tab-weapons"
            onClick={() => setTab('weapons')}
            className={`px-4 py-2 rounded-md text-xs font-bold tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
              tab === 'weapons'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>WEAPONS ARMORY ({DEFENSE_ORDER.length})</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto flex-1">
          {tab === 'support' ? (
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                Hire limited-time fighter jet sorties (they launch down Runway 09/27 and RTB when fuel expires) or call emergency base support.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SHOP_ITEMS.map((item) => {
                  const affordable = canAfford(snap.credits, item.cost);
                  const unavailable =
                    (item.id === 'emp_charge' && !empOnCooldown) ||
                    (item.id === 'base_repair' && !baseDamaged);
                  const disabled = !affordable || unavailable;

                  return (
                    <div
                      key={item.id}
                      className="rounded-md bg-slate-900/90 border border-slate-700/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-9 h-9 rounded-md flex items-center justify-center border border-slate-700"
                              style={{ backgroundColor: `${item.accentHex}1f`, color: item.accentHex }}
                            >
                              {item.category === 'air_support' ? (
                                <Plane className="w-5 h-5" />
                              ) : item.id === 'emp_charge' ? (
                                <Zap className="w-5 h-5" />
                              ) : (
                                <Wrench className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <div
                                className="text-sm font-bold text-white tracking-wide leading-tight"
                                style={{ fontFamily: 'var(--font-display)' }}
                              >
                                {item.name}
                              </div>
                              <div
                                className="text-[10px] font-mono font-bold mt-0.5"
                                style={{ color: item.accentHex }}
                              >
                                {item.badge}
                              </div>
                            </div>
                          </div>
                          <span className="text-sm font-mono font-bold text-amber-400 tabular-nums">
                            ${item.cost}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">{item.description}</p>
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        data-testid={`buy-${item.id}`}
                        onClick={() => onBuyItem(item.id)}
                        className={`w-full py-2 rounded-md text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                          disabled
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {item.id === 'emp_charge' && !empOnCooldown
                          ? 'EMP ALREADY READY'
                          : item.id === 'base_repair' && !baseDamaged
                            ? 'BASE AT FULL HP'
                            : affordable
                              ? item.category === 'air_support'
                                ? 'DEPLOY JET SORTIE'
                                : 'PURCHASE'
                              : 'INSUFFICIENT FUNDS'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DEFENSE_ORDER.map((id) => {
                const spec = DEFENSE_SPECS[id];
                const affordable = canAfford(snap.credits, spec.cost);
                const active = snap.selectedBuildType === id;
                return (
                  <div
                    key={id}
                    className={`rounded-md p-3.5 border flex flex-col justify-between gap-2.5 ${
                      active
                        ? 'bg-slate-800/90 border-amber-400'
                        : 'bg-slate-900/90 border-slate-700/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                            <DefenseIcon type={id} color={spec.accentHex} className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-sm font-bold text-white tracking-wide"
                                style={{ fontFamily: 'var(--font-display)' }}
                              >
                                {spec.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">[{spec.hotkey}]</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{spec.realInspiration}</div>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-mono font-bold tabular-nums ${
                            affordable ? 'text-amber-400' : 'text-red-400'
                          }`}
                        >
                          ${spec.cost}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-2">{spec.role}</p>
                      <div className="flex items-center gap-3 mt-2 text-[10px] font-mono text-slate-400 tabular-nums">
                        <span>RANGE {spec.range}m</span>
                        {spec.damage > 0 && <span>DMG {spec.damage}</span>}
                        {spec.salvoCount && spec.salvoCount > 1 && (
                          <span className="text-orange-300">×{spec.salvoCount} SALVO</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWeapon(id);
                        onClose();
                      }}
                      className={`w-full py-1.5 rounded text-xs font-bold tracking-wider cursor-pointer ${
                        affordable
                          ? 'bg-sky-500/90 hover:bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {active ? 'EQUIPPED — CLICK PAD' : 'SELECT & PLACE'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
