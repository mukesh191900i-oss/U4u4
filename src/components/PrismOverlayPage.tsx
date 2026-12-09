import React, { useEffect, useState } from 'react';
import { MatchState } from '../types/cricket';
import { loadActiveMatch, loadSavedTeams } from '../utils/storage';
import {
  stripUndoForSync,
  subscribeToPrismOverlay,
  SyncConnectionState,
} from '../utils/prismSync';
import { PrismBroadcastBar } from './PrismBroadcastBar';

interface PrismOverlayPageProps {
  roomCode: string;
}

export const PrismOverlayPage: React.FC<PrismOverlayPageProps> = ({ roomCode }) => {
  const [match, setMatch] = useState<Omit<MatchState, 'undoStack'> | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncConnectionState>('connecting');

  useEffect(() => {
    document.documentElement.classList.add('prism-overlay-mode');
    const unsubscribe = subscribeToPrismOverlay(
      roomCode,
      (payload) => {
        setMatch(payload.match);
      },
      (status) => {
        setSyncStatus(status);
      }
    );

    // Fallback after 1.8s if neither cloud retained state nor local storage exists yet
    const fallbackTimer = window.setTimeout(() => {
      setMatch((current) => {
        if (current) return current;
        const teams = loadSavedTeams();
        return stripUndoForSync(loadActiveMatch(teams));
      });
    }, 1800);

    return () => {
      unsubscribe();
      window.clearTimeout(fallbackTimer);
    };
  }, [roomCode]);

  return (
    <div className="fixed inset-0 bg-transparent flex items-end justify-center p-3 sm:p-6 pointer-events-none">
      {match ? (
        <PrismBroadcastBar match={match} />
      ) : (
        <div className="px-4 py-2 rounded-lg bg-[#060a14]/90 border border-white/15 text-xs font-mono text-slate-300">
          {syncStatus === 'connected'
            ? `Connected · Waiting for score in Room ${roomCode}`
            : `Connecting PRISM Room ${roomCode}...`}
        </div>
      )}
    </div>
  );
};
