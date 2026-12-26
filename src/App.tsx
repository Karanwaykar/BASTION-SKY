/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { BastionGameEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BastionGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const shopOpenRef = useRef(false);

  useEffect(() => {
    shopOpenRef.current = shopOpen;
  }, [shopOpen]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new BastionGameEngine(container, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'b' && engineRef.current) {
        setShopOpen((prev) => !prev);
      } else if (k === 'escape' && shopOpenRef.current) {
        e.stopPropagation();
        e.preventDefault();
        setShopOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);

    return () => {
      window.removeEventListener('keydown', onKey, true);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (snap?.appState !== 'playing') {
      setShopOpen(false);
    }
  }, [snap?.appState]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#12181e]">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {snap?.appState === 'title' && (
        <TitleOverlay
          bestScore={snap.bestScore}
          leaderboard={snap.leaderboard}
          muted={snap.muted}
          onStart={() => engineRef.current?.startGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {snap && snap.appState !== 'title' && (
        <HudOverlay
          snap={snap}
          onSelectBuild={(t) => engineRef.current?.selectBuildType(t)}
          onUpgrade={() => engineRef.current?.upgradeSelectedTurret()}
          onRepair={() => engineRef.current?.repairSelectedTurret()}
          onCyclePriority={() => engineRef.current?.cycleSelectedPriority()}
          onSell={() => engineRef.current?.sellSelectedTurret()}
          onClearSelection={() => engineRef.current?.clearSelection()}
          onTriggerEmp={() => engineRef.current?.triggerEmpCountermeasure()}
          onOpenShop={() => setShopOpen(true)}
          onNextWave={() => engineRef.current?.startNextWave()}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onRotateCamera={(d) => engineRef.current?.rotateCameraBy(d)}
          onResetCamera={() => engineRef.current?.resetCameraView()}
          onZoomIn={() => engineRef.current?.zoomIn()}
          onZoomOut={() => engineRef.current?.zoomOut()}
          onToggleSpeed={() => engineRef.current?.toggleSpeed()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleVoice={() => engineRef.current?.toggleVoice()}
          onPause={() => engineRef.current?.setPaused(snap.appState !== 'paused')}
          onRestart={() => engineRef.current?.restartGame()}
        />
      )}

      {snap && (
        <ShopModal
          snap={snap}
          open={shopOpen}
          onClose={() => setShopOpen(false)}
          onBuyItem={(id) => engineRef.current?.purchaseShopItem(id)}
          onSelectWeapon={(type) => engineRef.current?.selectBuildType(type)}
        />
      )}

      {snap && (
        <StatusModal
          snap={snap}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
          onSetCallsign={(name) => engineRef.current?.updateLeaderboardCallsign(name)}
        />
      )}
    </main>
  );
}
