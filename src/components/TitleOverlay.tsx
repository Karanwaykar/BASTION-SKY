import { useState } from 'react';
import { Download, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import type { LeaderboardEntry } from '../game/types';

interface TitleOverlayProps {
  bestScore: number;
  leaderboard: LeaderboardEntry[];
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({ bestScore, leaderboard, muted, onStart, onToggleMute }: TitleOverlayProps) {
  const [showScores, setShowScores] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch('/bastion-sky.zip');
      if (!res.ok) throw new Error('ZIP unavailable');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bastion-sky.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      const a = document.createElement('a');
      a.href = '/bastion-sky.zip';
      a.download = 'bastion-sky.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Measured directional scrim keeping the patrolling jets & sunlit third-person airbase unobstructed */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(100deg, rgba(10,16,22,0.88) 0%, rgba(10,16,22,0.58) 32%, rgba(10,16,22,0.08) 65%, rgba(10,16,22,0.22) 100%)',
        }}
      />

      <div className="flex justify-end items-center gap-2">
        {leaderboard.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowScores((s) => !s);
            }}
            className="pointer-events-auto hud-panel h-11 px-3.5 rounded-md flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>TOP SCORERS</span>
          </button>
        )}
        <button
          type="button"
          data-testid="download-zip-btn"
          disabled={downloading}
          onClick={(e) => {
            e.currentTarget.blur();
            void handleDownloadZip();
          }}
          aria-label="Download full game source as ZIP"
          title="Download full game source code (.zip)"
          className="pointer-events-auto hud-panel h-11 px-3.5 rounded-md flex items-center gap-1.5 text-xs font-mono font-bold text-sky-300 hover:text-sky-200 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'SAVING…' : 'DOWNLOAD ZIP'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto hud-panel w-11 h-11 rounded-md flex items-center justify-center text-slate-200 hover:text-amber-400 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {showScores && leaderboard.length > 0 && (
        <div className="pointer-events-auto fixed top-20 right-6 md:right-10 w-80 hud-panel-solid rounded-lg p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-mono tracking-[0.14em] text-amber-400 font-bold">
              <Trophy className="w-3.5 h-3.5" />
              <span>TOP SCORERS</span>
            </div>
            <button
              type="button"
              onClick={() => setShowScores(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close leaderboard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs font-mono py-1 border-b last:border-b-0 border-slate-800 text-slate-200 tabular-nums"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={idx === 0 ? 'text-amber-400 font-bold w-4' : 'text-slate-400 w-4'}>
                    {idx + 1}
                  </span>
                  <span className="truncate">{entry.callsign}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-slate-400">W{entry.wave}</span>
                  <span className="text-amber-300 font-bold">{entry.score.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-w-lg my-auto">
        <div className="flex items-center gap-3.5 mb-5">
          <svg
            viewBox="0 0 56 56"
            className="w-12 h-12 md:w-14 md:h-14 shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M28 3L49 11v17c0 13.5-8.9 21.8-21 25C15.9 49.8 7 41.5 7 28V11L28 3z"
              fill="#121c24"
              stroke="#f59e0b"
              strokeWidth="2.4"
            />
            <path d="M28 9v38M12 28h32" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.45" />
            <circle cx="28" cy="28" r="10.5" stroke="#10b981" strokeWidth="1.6" strokeOpacity="0.7" />
            <path d="M28 15l5 12h-10l5-12z" fill="#f59e0b" />
            <path d="M20 37l8-6 8 6" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <div>
            <h1
              className="font-bold tracking-wider text-white hud-text-shadow leading-none"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.5rem, 5vw, 4rem)',
              }}
            >
              BASTION SKY
            </h1>
            <p className="text-xs md:text-sm tracking-[0.22em] text-amber-400 font-medium mt-1.5 hud-text-shadow">
              UNLIMITED WAVE AIR DEFENSE
            </p>
          </div>
        </div>

        <p className="text-slate-200/95 text-sm md:text-base leading-relaxed max-w-md mb-8 hud-text-shadow">
          Deploy defenses before Wave 1, expand your air base every 5 waves, fight off enemy jet
          raids after Wave 6, and coordinate live air defense comms to top the leaderboard.
        </p>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pointer-events-auto px-8 py-3.5 rounded-md bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold tracking-wider text-base transition-colors cursor-pointer whitespace-nowrap shadow-lg"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            START DEFENSE
          </button>

          {bestScore > 0 && (
            <div className="text-xs text-slate-200 hud-text-shadow tabular-nums">
              BEST SCORE{' '}
              <span className="font-mono text-amber-300 font-bold text-sm ml-1.5">
                {bestScore.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-slate-200/85 hud-text-shadow">
        Space launch wave · 1–0 select weapon · B tactical shop · F EMP burst · V 3D/2D · Q/E or Right-drag 360° · Z/C tilt · Home reset view · Scroll/+/- zoom · WASD pan · P pause
      </div>
    </div>
  );
}
