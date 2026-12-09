import React, { useState } from 'react';
import { Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setGuideOpen(true);
    }
  };

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-orange-500 hover:text-slate-950 border border-orange-500/40 text-xs font-semibold text-orange-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
      >
        <Download size={14} />
        <span>Download App</span>
      </button>

      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone size={18} className="text-orange-400" />
                <h3 className="font-display text-xl font-bold uppercase text-white">
                  Install CricScorer App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-sm text-slate-300">
                <p>To install CricScorer PRISM Live on iPhone or iPad:</p>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300 bg-slate-900/80 p-3.5 rounded-xl border border-white/10">
                  <li>
                    Open this page in <strong>Safari</strong>.
                  </li>
                  <li>
                    Tap the <strong>Share</strong> icon in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-300">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Install CricScorer PRISM Live directly on your Android phone or computer for full-screen offline scoring without a browser bar.
                </p>
                {inIframe && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <ExternalLink size={14} />
                    <span>Open Standalone Tab to Install</span>
                  </a>
                )}
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300 bg-slate-900/80 p-3.5 rounded-xl border border-white/10">
                  <li>Open in Chrome or Edge browser.</li>
                  <li>
                    Tap the browser menu (<strong>⋮</strong>) or install icon in the address bar.
                  </li>
                  <li>
                    Select <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-40 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg">
      Offline Mode · Match & team data saved locally
    </div>
  );
};
