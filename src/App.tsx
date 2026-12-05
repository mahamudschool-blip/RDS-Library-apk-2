import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  RefreshCw,
  Smartphone,
  Upload,
} from 'lucide-react';
import { FullscreenLauncher } from './components/FullscreenLauncher';
import { PhoneSimulator } from './components/PhoneSimulator';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  AndroidAppConfig,
  buildAndroidProjectZip,
  generateKotlinFiles,
} from './utils/androidProjectBuilder';

const DEFAULT_ICON_PATH = '/assets/aistudio/icon_072b3472.jpg';
const DEFAULT_SPLASH_PATH = '/assets/aistudio/new_babc5154.gif';
const DEFAULT_TARGET_URL = 'https://rdslibrary.vercel.app/';

type CodeTab = 'splash' | 'main' | 'manifest' | 'gradle' | 'workflow';

export default function App() {
  const initialLaunch =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('launch') === '1';

  const [isFullscreenLaunch, setIsFullscreenLaunch] = useState(initialLaunch);
  const [config, setConfig] = useState<AndroidAppConfig>({
    appName: 'RDS Library',
    packageName: 'com.rdslibrary.app',
    targetUrl: DEFAULT_TARGET_URL,
    splashDurationMs: 3000,
    versionName: '1.0.0',
    versionCode: 1,
    enablePullToRefresh: true,
    statusBarColor: '#090E23',
    iconSrc: DEFAULT_ICON_PATH,
    splashGifSrc: DEFAULT_SPLASH_PATH,
  });

  const [activeCodeTab, setActiveCodeTab] = useState<CodeTab>('splash');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copiedTab, setCopiedTab] = useState<CodeTab | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const generatedFiles = useMemo(() => generateKotlinFiles(config), [config]);

  const activeCodeContent = useMemo(() => {
    switch (activeCodeTab) {
      case 'splash':
        return {
          filename: `app/src/main/java/${generatedFiles.safePkg.replace(/\./g, '/')}/SplashActivity.kt`,
          content: generatedFiles.splashActivityKt,
        };
      case 'main':
        return {
          filename: `app/src/main/java/${generatedFiles.safePkg.replace(/\./g, '/')}/MainActivity.kt`,
          content: generatedFiles.mainActivityKt,
        };
      case 'manifest':
        return {
          filename: 'app/src/main/AndroidManifest.xml',
          content: generatedFiles.manifestXml,
        };
      case 'gradle':
        return {
          filename: 'app/build.gradle.kts',
          content: generatedFiles.appBuildGradleKts,
        };
      case 'workflow':
        return {
          filename: '.github/workflows/build-apk.yml',
          content: generatedFiles.githubActionYml,
        };
    }
  }, [activeCodeTab, generatedFiles]);

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    setDownloadStatus(null);
    try {
      const zipBlob = await buildAndroidProjectZip(config);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      const slug = (config.appName.trim() || 'rds-library')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `${slug}-android-apk-project.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDownloadStatus('Downloaded Android Studio + GitHub Actions APK project ZIP.');
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Failed to generate Android project archive.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCodeContent.content);
      setCopiedTab(activeCodeTab);
      window.setTimeout(() => setCopiedTab(null), 2000);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleAssetUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
    field: 'iconSrc' | 'splashGifSrc'
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setConfig((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const resetAssets = () => {
    setConfig((prev) => ({
      ...prev,
      iconSrc: DEFAULT_ICON_PATH,
      splashGifSrc: DEFAULT_SPLASH_PATH,
      targetUrl: DEFAULT_TARGET_URL,
      appName: 'RDS Library',
      packageName: 'com.rdslibrary.app',
      splashDurationMs: 3000,
    }));
  };

  if (isFullscreenLaunch) {
    return (
      <FullscreenLauncher
        appName={config.appName}
        targetUrl={config.targetUrl}
        splashDurationMs={config.splashDurationMs}
        splashGifSrc={config.splashGifSrc}
        onExit={() => {
          setIsFullscreenLaunch(false);
          if (window.location.search.includes('launch=1')) {
            window.history.replaceState({}, '', '/');
          }
        }}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen bg-[#060919] text-slate-100 flex flex-col">
      {/* Offline banner */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg">
          Offline Mode — Cached studio assets remain available.
        </div>
      )}

      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#060919]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            RDS Library Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#overview"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#configure"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Configure
            </a>
            <a
              href="#source-code"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Source Code
            </a>
            <a
              href="#build-guide"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Build APK
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              {isDownloading ? 'Packaging...' : 'Download Android Project'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 space-y-16">
        {/* Hero + Studio Split */}
        <section id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Workspace Column */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Android WebView Wrapper</span>
                <span aria-hidden="true">·</span>
                <span>Animated GIF Splash</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-sky-400">rdslibrary.vercel.app</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-display font-bold tracking-tight text-white leading-[1.15] text-balance max-w-2xl">
                RDS Library Android App &amp; Splash Launcher
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                Your launcher icon, animated splash GIF, and{' '}
                <span className="font-mono text-sm text-sky-300">{config.targetUrl}</span>{' '}
                redirect are packaged into a complete Kotlin Android Studio project with automated
                mipmap icon scaling and a GitHub Actions APK build workflow.
              </p>

              {/* Action row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isDownloading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderArchive className="w-4 h-4" />
                  {isDownloading ? 'Generating ZIP...' : 'Download APK Project (.zip)'}
                </button>

                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    onClick={install}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="w-4 h-4 text-sky-400" />
                    Install Home Screen App
                  </button>
                )}

                {isIOS && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="w-4 h-4 text-sky-400" />
                    Install on iPhone
                  </button>
                )}

                <a
                  href={config.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Visit Target Site
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {downloadStatus && (
                <p className="text-sm text-emerald-400 font-medium">{downloadStatus}</p>
              )}
              {downloadError && (
                <p className="text-sm text-rose-400 font-medium">{downloadError}</p>
              )}
            </div>

            {/* Uploaded Assets Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-800/80">
              <div className="p-4 rounded-xl bg-[#0B1026] border border-slate-800 flex items-center gap-4">
                <img
                  src={config.iconSrc}
                  alt="App Launcher Icon"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-white/10 shrink-0 bg-[#090E23]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">Launcher Icon</p>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    768 × 768 · Generates 5 mipmap PNGs
                  </p>
                  <label className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Replace Icon
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAssetUpload(e, 'iconSrc')}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0B1026] border border-slate-800 flex items-center gap-4">
                <img
                  src={config.splashGifSrc}
                  alt="Animated Splash GIF"
                  referrerPolicy="no-referrer"
                  className="w-11 h-16 rounded-lg object-cover border border-white/10 shrink-0 bg-[#060919]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">Splash Animation</p>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    270 × 480 GIF · {(config.splashDurationMs / 1000).toFixed(1)}s before redirect
                  </p>
                  <label className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Replace GIF
                    <input
                      type="file"
                      accept="image/gif,image/*"
                      onChange={(e) => handleAssetUpload(e, 'splashGifSrc')}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Configuration Form */}
            <div
              id="configure"
              className="p-6 rounded-xl bg-[#0B1026] border border-slate-800 space-y-5"
            >
              <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-display font-semibold text-white">
                    01. Android APK Configuration
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Values update both the generated Kotlin code and the live simulator in real time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAssets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">App Name</span>
                  <input
                    type="text"
                    value={config.appName}
                    onChange={(e) => setConfig((prev) => ({ ...prev, appName: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Package ID</span>
                  <input
                    type="text"
                    value={config.packageName}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, packageName: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm font-mono text-white focus:outline-none focus:border-sky-500"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-300">
                    Redirect URL (loaded after Splash Screen)
                  </span>
                  <input
                    type="url"
                    value={config.targetUrl}
                    onChange={(e) => setConfig((prev) => ({ ...prev, targetUrl: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm font-mono text-sky-300 focus:outline-none focus:border-sky-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                    <span>Splash Duration</span>
                    <span className="font-mono tabular-nums text-sky-400">
                      {(config.splashDurationMs / 1000).toFixed(1)}s ({config.splashDurationMs} ms)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1500}
                    max={6000}
                    step={250}
                    value={config.splashDurationMs}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        splashDurationMs: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-sky-500 mt-2"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Version</span>
                    <input
                      type="text"
                      value={config.versionName}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, versionName: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-sky-500"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Status Bar</span>
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800">
                      <input
                        type="color"
                        value={config.statusBarColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, statusBarColor: e.target.value }))
                        }
                        className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-xs font-mono text-slate-300 truncate">
                        {config.statusBarColor}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.enablePullToRefresh}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, enablePullToRefresh: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-slate-700 bg-slate-950 accent-sky-500"
                  />
                  <span className="text-sm text-slate-300">
                    Enable Swipe-Down Pull to Refresh in WebView
                  </span>
                </label>

                <span className="text-xs text-slate-400 tabular-nums">
                  minSdk 24 · targetSdk 35 · Kotlin
                </span>
              </div>
            </div>
          </div>

          {/* Right Phone Simulator Column */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex justify-center">
            <PhoneSimulator
              appName={config.appName}
              targetUrl={config.targetUrl}
              splashDurationMs={config.splashDurationMs}
              iconSrc={config.iconSrc}
              splashGifSrc={config.splashGifSrc}
              onLaunchFullscreen={() => setIsFullscreenLaunch(true)}
            />
          </div>
        </section>

        {/* Source Code Inspector */}
        <section id="source-code" className="space-y-4 pt-6 border-t border-slate-800/80">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-display font-semibold text-white">
                02. Generated Android Source Files
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Native Kotlin SplashActivity plays <span className="font-mono">splash.gif</span>{' '}
                using Android <span className="font-mono">ImageDecoder</span> and redirects cleanly
                to <span className="font-mono text-slate-300">{generatedFiles.safeUrl}</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {copiedTab === activeCodeTab ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy File
                </>
              )}
            </button>
          </div>

          {/* Segmented file selector */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit">
            {(
              [
                ['splash', 'SplashActivity.kt'],
                ['main', 'MainActivity.kt'],
                ['manifest', 'AndroidManifest.xml'],
                ['gradle', 'build.gradle.kts'],
                ['workflow', 'build-apk.yml'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveCodeTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeCodeTab === key
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[#0B1026] border border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span className="truncate">{activeCodeContent.filename}</span>
              <span className="shrink-0 tabular-nums">
                {activeCodeContent.content.split('\n').length} lines
              </span>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[420px] leading-relaxed">
              <code>{activeCodeContent.content}</code>
            </pre>
          </div>
        </section>

        {/* Build Guide */}
        <section id="build-guide" className="space-y-6 pt-6 border-t border-slate-800/80">
          <div>
            <h2 className="text-xl font-display font-semibold text-white">
              03. Compile Your Installable .APK File
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              This browser studio generates the complete Android Gradle project with your resized
              icons and splash GIF. Because Android SDK and Gradle are not bundled in web sandboxes,
              compile the final signed or debug <span className="font-mono">.apk</span> using either
              method below.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-[#0B1026] border border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-display font-semibold text-white">
                  Method A: Free Cloud APK Build (GitHub Actions)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedFiles.githubActionYml).catch(() => {});
                    setCopiedTab('workflow');
                    window.setTimeout(() => setCopiedTab(null), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-sky-300 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedTab === 'workflow' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied YAML
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Workflow YAML
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                No Android Studio required. Note: browser drag-and-drop often skips hidden dot-folders like{' '}
                <span className="font-mono text-slate-300">.github</span> or nests files in a subfolder.
              </p>
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside pt-1">
                <li>
                  Upload the extracted files directly to your repo root (so{' '}
                  <span className="font-mono text-slate-200">app/</span> and{' '}
                  <span className="font-mono text-slate-200">build.gradle.kts</span> sit at top level).
                </li>
                <li>
                  If <span className="font-medium text-white">Build RDS Library Android APK</span> is missing
                  in the <span className="font-medium text-white">Actions</span> tab, click{' '}
                  <span className="font-medium text-white">set up a workflow yourself</span> on GitHub,
                  paste the copied YAML above, and commit.
                </li>
                <li>
                  Run the workflow in <span className="font-medium text-white">Actions</span> and
                  download <span className="font-mono text-sky-300">app-debug.apk</span> from Artifacts.
                </li>
              </ol>
            </div>

            <div className="p-6 rounded-xl bg-[#0B1026] border border-slate-800 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">
                Method B: Local Build in Android Studio
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Ideal when you want to sign a release APK or AAB for Google Play Store distribution.
              </p>
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside pt-1">
                <li>Download and extract the Android Project ZIP.</li>
                <li>
                  Open the extracted folder in{' '}
                  <span className="font-medium text-white">Android Studio</span> and let Gradle sync.
                </li>
                <li>
                  Click{' '}
                  <span className="font-medium text-white">
                    Build &gt; Build Bundle(s) / APK(s) &gt; Build APK(s)
                  </span>
                  .
                </li>
                <li>
                  Locate the output at{' '}
                  <span className="font-mono text-sky-300">
                    app/build/outputs/apk/debug/app-debug.apk
                  </span>
                  .
                </li>
              </ol>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span>
            RDS Library Android Wrapper Studio · Target: {generatedFiles.safeUrl}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreenLaunch(true)}
            className="text-sky-400 hover:text-sky-300 font-medium transition-colors"
          >
            Launch Splash Redirect Mode
          </button>
        </div>
      </footer>

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#0B1026] border border-slate-700 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-semibold text-white">
              Add RDS Library to Home Screen
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              1. Tap the <strong className="text-white">Share</strong> button in Safari.
              <br />
              2. Scroll down and select <strong className="text-white">Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
