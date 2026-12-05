import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

interface FullscreenLauncherProps {
  appName: string;
  targetUrl: string;
  splashDurationMs: number;
  splashGifSrc: string;
  onExit: () => void;
}

export const FullscreenLauncher: React.FC<FullscreenLauncherProps> = ({
  appName,
  targetUrl,
  splashDurationMs,
  splashGifSrc,
  onExit,
}) => {
  const [remainingMs, setRemainingMs] = useState(splashDurationMs);

  useEffect(() => {
    const start = performance.now();
    const duration = Math.max(500, splashDurationMs);

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const left = Math.max(0, duration - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        window.location.replace(targetUrl);
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [splashDurationMs, targetUrl]);

  const progress = Math.min(
    100,
    Math.round(((splashDurationMs - remainingMs) / Math.max(500, splashDurationMs)) * 100)
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#060919] flex flex-col items-center justify-center overflow-hidden">
      <img
        src={splashGifSrc}
        alt={`${appName} Splash Screen`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover max-w-md mx-auto"
      />

      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        <a
          href={targetUrl}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
        >
          Skip
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          Back to Studio
        </button>
      </div>

      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-64 px-4 py-2.5 rounded-xl bg-slate-950/75 backdrop-blur border border-white/10">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-300 mb-1.5">
          <span>Opening {appName}</span>
          <span>{(remainingMs / 1000).toFixed(1)}s</span>
        </div>
        <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-400 transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
