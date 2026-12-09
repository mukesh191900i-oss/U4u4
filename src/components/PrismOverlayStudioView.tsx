import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Eye, EyeOff, RefreshCw, Send, Tv } from 'lucide-react';
import { MatchState } from '../types/cricket';
import {
  buildPrismOverlayUrl,
  publishToPrismOverlay,
  stripUndoForSync,
  subscribePublisherSyncStatus,
  SyncConnectionState,
} from '../utils/prismSync';
import { PrismBroadcastBar } from './PrismBroadcastBar';

interface PrismOverlayStudioViewProps {
  match: MatchState;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
}

export const PrismOverlayStudioView: React.FC<PrismOverlayStudioViewProps> = ({
  match,
  roomCode,
  onChangeRoomCode,
}) => {
  const [roomInput, setRoomInput] = useState(roomCode);
  const [copied, setCopied] = useState(false);
  const [syncedFlash, setSyncedFlash] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [previewBackdrop, setPreviewBackdrop] = useState<'stadium' | 'transparent'>('stadium');
  const [syncStatus, setSyncStatus] = useState<SyncConnectionState>('connecting');

  useEffect(() => {
    setRoomInput(roomCode);
  }, [roomCode]);

  useEffect(() => {
    return subscribePublisherSyncStatus(setSyncStatus);
  }, []);

  const activeRoom = roomInput.trim().toUpperCase() || roomCode;
  const overlayUrl = buildPrismOverlayUrl(roomCode);

  const handleApplyRoom = () => {
    const clean = roomInput.trim().toUpperCase();
    if (clean.length >= 3) {
      onChangeRoomCode(clean);
    }
  };

  const handleGenerateRoom = () => {
    const code = `PRISM-${Math.floor(1000 + Math.random() * 9000)}`;
    setRoomInput(code);
    onChangeRoomCode(code);
  };

  const handleForceSync = () => {
    publishToPrismOverlay(roomCode, match);
    setSyncedFlash(true);
    window.setTimeout(() => setSyncedFlash(false), 1800);
  };

  const handleCopyLink = async () => {
    // Ensure latest room code is applied and published before copying link
    const clean = activeRoom.length >= 3 ? activeRoom : roomCode;
    if (clean !== roomCode) {
      onChangeRoomCode(clean);
    } else {
      publishToPrismOverlay(clean, match);
    }
    const urlToCopy = buildPrismOverlayUrl(clean);
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const el = document.createElement('textarea');
      el.value = urlToCopy;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      {/* Configuration Card */}
      <div className="broadcast-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-orange-400 uppercase tracking-wider">
              <Tv size={14} />
              <span>PRISM Live Studio & OBS Browser Source</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase text-white mt-1">
              Transparent Broadcast Overlay
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Live online cloud sync connects your scorer directly to PRISM Live Studio across different apps and devices using your Room Code.
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'connected'
                    ? 'bg-emerald-400'
                    : syncStatus === 'offline'
                    ? 'bg-red-500'
                    : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-300 font-medium">
                {syncStatus === 'connected'
                  ? 'Online Cloud Sync Connected · Ready for PRISM Live Studio'
                  : syncStatus === 'offline'
                  ? 'Offline · Local Same-Browser Sync Only'
                  : 'Connecting Online Cloud Sync...'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleForceSync}
              className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-400 flex items-center gap-1.5 border border-white/10"
            >
              <Send size={14} />
              <span>{syncedFlash ? 'Score Pushed!' : 'Push Score Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-2 border border-white/10"
            >
              {showPreview ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{showPreview ? 'Hide Preview' : 'Preview Overlay'}</span>
            </button>
            <a
              href={overlayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-400 flex items-center gap-1.5 border border-white/10"
            >
              <ExternalLink size={14} />
              <span>Open Standalone</span>
            </a>
          </div>
        </div>

        {/* Room Code & Copy PRISM Link */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-white/10">
          <div className="lg:col-span-4 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400 uppercase">
              Room Code
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyRoom();
                }}
                className="flex-1 h-11 px-3 rounded-lg bg-slate-950 border border-white/15 font-mono text-sm font-bold text-amber-400 uppercase"
              />
              <button
                type="button"
                onClick={handleApplyRoom}
                className="h-11 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={handleGenerateRoom}
                title="Generate new room code"
                className="h-11 w-11 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400 uppercase">
              PRISM Live Studio Browser Source URL
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={overlayUrl}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="flex-1 h-11 px-3 rounded-lg bg-slate-950 border border-white/15 font-mono text-xs text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="h-11 px-5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'PRISM Link Copied' : 'Copy PRISM Link'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Overlay Preview Canvas */}
      {showPreview && (
        <div className="broadcast-panel rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-950/70 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Live Overlay Preview · Room {roomCode}
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setPreviewBackdrop('stadium')}
                className={`px-2.5 py-1 rounded ${
                  previewBackdrop === 'stadium'
                    ? 'bg-orange-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Stadium Feed
              </button>
              <button
                type="button"
                onClick={() => setPreviewBackdrop('transparent')}
                className={`px-2.5 py-1 rounded ${
                  previewBackdrop === 'transparent'
                    ? 'bg-orange-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Alpha Grid
              </button>
            </div>
          </div>

          <div
            className="relative w-full min-h-[260px] sm:min-h-[340px] flex items-end justify-center p-4 sm:p-8 overflow-hidden"
            style={
              previewBackdrop === 'transparent'
                ? {
                    backgroundImage:
                      'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                    backgroundSize: '24px 24px',
                    backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0px',
                    backgroundColor: '#0f172a',
                  }
                : undefined
            }
          >
            {previewBackdrop === 'stadium' && (
              <svg
                viewBox="0 0 1200 500"
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 w-full h-full object-cover"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="stadiumGlow" cx="50%" cy="20%" r="75%">
                    <stop offset="0%" stopColor="#1e3a5f" />
                    <stop offset="55%" stopColor="#0a1628" />
                    <stop offset="100%" stopColor="#050912" />
                  </radialGradient>
                  <linearGradient id="turfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#14532d" />
                    <stop offset="100%" stopColor="#064e3b" />
                  </linearGradient>
                </defs>
                <rect width="1200" height="500" fill="url(#stadiumGlow)" />
                <circle cx="220" cy="70" r="90" fill="#ffffff" opacity="0.06" />
                <circle cx="980" cy="70" r="90" fill="#ffffff" opacity="0.06" />
                <rect x="205" y="55" width="30" height="14" rx="2" fill="#e2e8f0" opacity="0.7" />
                <rect x="965" y="55" width="30" height="14" rx="2" fill="#e2e8f0" opacity="0.7" />
                <ellipse cx="600" cy="430" rx="760" ry="220" fill="url(#turfGrad)" />
                <ellipse
                  cx="600"
                  cy="440"
                  rx="620"
                  ry="165"
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.28"
                  strokeWidth="3"
                />
                <polygon points="560,260 640,260 685,495 515,495" fill="#d6b88d" opacity="0.78" />
                <line x1="555" y1="290" x2="645" y2="290" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
                <line x1="530" y1="450" x2="670" y2="450" stroke="#ffffff" strokeWidth="2.5" opacity="0.8" />
              </svg>
            )}

            <div className="relative z-10 w-full">
              <PrismBroadcastBar match={stripUndoForSync(match)} />
            </div>
          </div>
        </div>
      )}

      {/* Setup Steps */}
      <div className="broadcast-panel rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
        <div className="space-y-1">
          <div className="font-display text-sm font-bold uppercase text-amber-400">
            01. Copy PRISM Link
          </div>
          <p className="text-slate-400 leading-relaxed">
            Make sure Online Cloud Sync shows Connected, then click Copy PRISM Link. If scoring on another app/device, always open the public Shared URL.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-display text-sm font-bold uppercase text-amber-400">
            02. Add Web / Browser Source
          </div>
          <p className="text-slate-400 leading-relaxed">
            In PRISM Live Studio (or OBS), add a Web / Browser Source, paste the URL, and set canvas size to 1920x1080 or 1280x720.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-display text-sm font-bold uppercase text-amber-400">
            03. Score Live in Real Time
          </div>
          <p className="text-slate-400 leading-relaxed">
            Every run, wicket, extra, and strike change automatically syncs to PRISM Live Studio in real time over HTTPS/WSS.
          </p>
        </div>
      </div>
    </div>
  );
};
