import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface StatusModalProps {
  snap: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSetCallsign: (name: string) => void;
}

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function StatusModal({ snap, onResume, onRestart, onTitle, onSetCallsign }: StatusModalProps) {
  const [callsign, setCallsign] = useState('COMMANDER');

  useEffect(() => {
    if (snap.appState === 'gameover' && snap.currentRunId) {
      const me = snap.leaderboard.find((e) => e.id === snap.currentRunId);
      if (me) setCallsign(me.callsign);
    }
  }, [snap.appState, snap.currentRunId, snap.leaderboard]);

  if (snap.appState === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="hud-panel-solid rounded-lg p-7 w-full max-w-sm text-center"
        >
          <h2
            id="pause-title"
            className="text-2xl font-bold text-white tracking-wider"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PAUSED
          </h2>
          <p className="text-sm text-slate-400 mt-1 tabular-nums">
            Wave {snap.wave} · Base T{snap.baseTier} · Score {snap.score.toLocaleString()}
          </p>

          <div className="flex flex-col gap-2.5 mt-6">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold tracking-wider text-sm cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              RESUME DEFENSE
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium border border-slate-600/60 cursor-pointer"
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2.5 rounded-md text-slate-300 hover:text-white text-sm cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.appState === 'gameover') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="outcome-title"
          data-testid="gameover-modal"
          className="hud-panel-solid rounded-lg p-6 w-full max-w-lg text-center max-h-[92vh] overflow-y-auto"
        >
          <div className="text-xs tracking-[0.22em] font-semibold text-amber-400">
            {snap.isNewBest ? 'NEW HIGH SCORE' : 'AIR BASE OVERRUN'}
          </div>
          <h2
            id="outcome-title"
            className="text-4xl font-bold text-white tracking-wider mt-1 font-mono tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {snap.score.toLocaleString()}
          </h2>

          <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-slate-700/60">
            <div>
              <div className="text-[10px] tracking-[0.14em] text-slate-400">WAVE</div>
              <div className="text-lg font-bold text-amber-400 font-mono tabular-nums mt-0.5">{snap.wave}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.14em] text-slate-400">BASE TIER</div>
              <div className="text-lg font-bold text-emerald-400 font-mono tabular-nums mt-0.5">T{snap.baseTier}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.14em] text-slate-400">INTERCEPTS</div>
              <div className="text-lg font-bold text-sky-400 font-mono tabular-nums mt-0.5">{snap.totalIntercepted}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.14em] text-slate-400">SURVIVED</div>
              <div className="text-lg font-bold text-slate-200 font-mono tabular-nums mt-0.5">
                {formatClock(snap.survivalSec)}
              </div>
            </div>
          </div>

          {/* Callsign editor */}
          <div className="mt-4 flex items-center gap-2 bg-slate-900/90 border border-slate-700/70 rounded-md px-3 py-2">
            <label htmlFor="callsign-input" className="text-[10px] font-mono tracking-[0.14em] text-slate-400 shrink-0">
              CALLSIGN
            </label>
            <input
              id="callsign-input"
              type="text"
              maxLength={16}
              value={callsign}
              onChange={(e) => {
                setCallsign(e.target.value);
                onSetCallsign(e.target.value);
              }}
              className="flex-1 bg-transparent text-sm font-mono font-bold text-amber-300 uppercase outline-none"
              placeholder="COMMANDER"
            />
          </div>

          {/* Persistent Top Scorers Leaderboard */}
          <div className="mt-5 text-left" data-testid="leaderboard-panel">
            <div className="flex items-center gap-1.5 text-[11px] font-mono tracking-[0.16em] text-amber-400 font-bold mb-2">
              <Trophy className="w-3.5 h-3.5" />
              <span>TOP SCORERS</span>
            </div>
            <div className="border border-slate-700/70 rounded-md overflow-hidden bg-slate-900/70">
              <div className="grid grid-cols-[40px_1fr_64px_86px] text-[10px] font-mono text-slate-400 px-3 py-1.5 bg-slate-800/70 border-b border-slate-700/60">
                <span>#</span>
                <span>CALLSIGN</span>
                <span className="text-right">WAVE</span>
                <span className="text-right">SCORE</span>
              </div>
              {snap.leaderboard.length === 0 ? (
                <div className="px-3 py-4 text-xs text-slate-400 text-center">No runs recorded yet.</div>
              ) : (
                snap.leaderboard.map((entry, idx) => {
                  const isCurrent = entry.id === snap.currentRunId;
                  return (
                    <div
                      key={entry.id}
                      className={`grid grid-cols-[40px_1fr_64px_86px] text-xs font-mono px-3 py-1.5 border-b last:border-b-0 border-slate-800 tabular-nums ${
                        isCurrent ? 'bg-amber-500/15 text-amber-200 font-bold' : 'text-slate-200'
                      }`}
                    >
                      <span className={idx === 0 ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                        {idx + 1}
                      </span>
                      <span className="truncate pr-2">{entry.callsign}</span>
                      <span className="text-right text-slate-300">W{entry.wave}</span>
                      <span className="text-right font-bold">{entry.score.toLocaleString()}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 mt-5">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold tracking-wider text-sm cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PLAY AGAIN
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2 rounded-md text-slate-300 hover:text-white text-sm cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
