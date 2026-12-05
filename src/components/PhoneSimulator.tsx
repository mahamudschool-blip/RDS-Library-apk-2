import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, RotateCcw, Smartphone, Wifi } from 'lucide-react';

type SimStage = 'launcher' | 'splash' | 'webview';

interface PhoneSimulatorProps {
  appName: string;
  targetUrl: string;
  splashDurationMs: number;
  iconSrc: string;
  splashGifSrc: string;
  onLaunchFullscreen: () => void;
}

export const PhoneSimulator: React.FC<PhoneSimulatorProps> = ({
  appName,
  targetUrl,
  splashDurationMs,
  iconSrc,
  splashGifSrc,
  onLaunchFullscreen,
}) => {
  const [stage, setStage] = useState<SimStage>('splash');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [splashKey, setSplashKey] = useState(0);

  useEffect(() => {
    if (stage !== 'splash') return;

    setElapsedMs(0);
    const startTime = performance.now();
    const duration = Math.max(500, splashDurationMs);

    const intervalId = window.setInterval(() => {
      const next = performance.now() - startTime;
      if (next >= duration) {
        setElapsedMs(duration);
        window.clearInterval(intervalId);
        setStage('webview');
      } else {
        setElapsedMs(next);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [stage, splashDurationMs, splashKey]);

  const replaySplash = () => {
    setSplashKey((prev) => prev + 1);
    setStage('splash');
  };

  const progressPct = Math.min(100, Math.round((elapsedMs / Math.max(500, splashDurationMs)) * 100));

  return (
    <div className="flex flex-col items-center">
      {/* Simulator toolbar */}
      <div className="w-full max-w-[340px] flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setStage('launcher')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stage === 'launcher'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Icon
          </button>
          <button
            type="button"
            onClick={replaySplash}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stage === 'splash'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Splash
          </button>
          <button
            type="button"
            onClick={() => setStage('webview')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stage === 'webview'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            WebView
          </button>
        </div>

        <button
          type="button"
          onClick={replaySplash}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/25 rounded-lg hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Replay Flow
        </button>
      </div>

      {/* Android Phone Frame */}
      <div className="relative w-[320px] h-[640px] rounded-[40px] bg-slate-900 p-3 border border-slate-700/80 shadow-2xl shadow-black/60">
        {/* Speaker / camera notch */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-20 h-4 bg-slate-950 rounded-b-xl z-20 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-slate-800" />
        </div>

        <div className="relative w-full h-full rounded-[30px] overflow-hidden bg-[#060919] flex flex-col">
          {/* Android Status Bar */}
          {stage !== 'splash' && (
            <div className="h-7 px-5 pt-1 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300 bg-[#060919] border-b border-slate-800/60 shrink-0 z-10">
              <span>12:30</span>
              <div className="flex items-center gap-1.5">
                <Wifi className="w-3 h-3 text-slate-300" />
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Stage 1: Android Home Screen with App Icon */}
          {stage === 'launcher' && (
            <div
              className="flex-1 flex flex-col justify-between p-6"
              style={{
                background:
                  'radial-gradient(circle at 50% 25%, rgba(28, 63, 138, 0.35), #060919 72%)',
              }}
            >
              <div className="pt-8 text-center">
                <p className="text-3xl font-display font-semibold text-white tabular-nums">12:30</p>
                <p className="text-xs text-slate-400 mt-1">Tap the app icon to launch splash screen</p>
              </div>

              <div className="grid grid-cols-4 gap-4 items-start my-auto">
                <button
                  type="button"
                  onClick={replaySplash}
                  className="col-span-2 col-start-2 flex flex-col items-center gap-2 group focus:outline-none"
                >
                  <div className="w-20 h-20 rounded-[20px] overflow-hidden border border-white/15 shadow-lg shadow-sky-950/50 group-hover:scale-105 group-active:scale-95 transition-transform bg-[#090E23]">
                    <img
                      src={iconSrc}
                      alt={`${appName} Launcher Icon`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-100 truncate max-w-[110px]">
                    {appName}
                  </span>
                </button>
              </div>

              <div className="pb-2 flex justify-center">
                <button
                  type="button"
                  onClick={replaySplash}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Launch App
                </button>
              </div>
            </div>
          )}

          {/* Stage 2: Animated GIF Splash Screen */}
          {stage === 'splash' && (
            <div className="relative flex-1 bg-[#060919] flex items-center justify-center">
              <img
                key={splashKey}
                src={splashGifSrc}
                alt={`${appName} Animated Splash`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-200 mb-1.5">
                  <span>Redirecting to target URL</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-75"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Stage 3: Redirected WebView Destination */}
          {stage === 'webview' && (
            <div className="flex-1 flex flex-col bg-slate-950 min-h-0">
              <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
                <span className="text-[11px] font-mono text-slate-400 truncate">{targetUrl}</span>
                <a
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 shrink-0"
                >
                  Open
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <iframe
                title={`${appName} WebView Preview`}
                src={targetUrl}
                className="w-full flex-1 bg-white border-0"
                sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
              />
            </div>
          )}

          {/* Android Gesture Bar */}
          <div className="h-4 bg-[#060919] flex items-center justify-center shrink-0">
            <div className="w-24 h-1 rounded-full bg-slate-700" />
          </div>
        </div>
      </div>

      {/* Fullscreen splash redirect trigger */}
      <div className="w-full max-w-[340px] mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={onLaunchFullscreen}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium border border-slate-700 transition-colors"
        >
          <Smartphone className="w-4 h-4 text-sky-400" />
          Test Fullscreen Splash Redirect
        </button>
        <p className="text-xs text-slate-400 text-center">
          Plays the full-screen splash GIF and redirects directly to rdslibrary.vercel.app
        </p>
      </div>
    </div>
  );
};
