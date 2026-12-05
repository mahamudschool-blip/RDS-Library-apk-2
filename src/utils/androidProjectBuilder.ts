import JSZip from 'jszip';

export interface AndroidAppConfig {
  appName: string;
  packageName: string;
  targetUrl: string;
  splashDurationMs: number;
  versionName: string;
  versionCode: number;
  enablePullToRefresh: boolean;
  statusBarColor: string;
  iconSrc: string;
  splashGifSrc: string;
}

const MIPMAP_SIZES: Array<{ folder: string; size: number }> = [
  { folder: 'mipmap-mdpi', size: 48 },
  { folder: 'mipmap-hdpi', size: 72 },
  { folder: 'mipmap-xhdpi', size: 96 },
  { folder: 'mipmap-xxhdpi', size: 144 },
  { folder: 'mipmap-xxxhdpi', size: 192 },
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function renderIconPng(
  img: HTMLImageElement,
  size: number,
  options: { round?: boolean; safeZonePaddingRatio?: number; backgroundColor?: string } = {}
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D context unavailable'));
      return;
    }

    if (options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor;
      ctx.fillRect(0, 0, size, size);
    }

    if (options.round) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
    }

    const padRatio = options.safeZonePaddingRatio ?? 0;
    const pad = Math.round(size * padRatio);
    const drawSize = size - pad * 2;
    ctx.drawImage(img, pad, pad, drawSize, drawSize);

    if (options.round) {
      ctx.restore();
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to encode PNG icon'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

function sanitizePackageName(pkg: string): string {
  const cleaned = pkg
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.|\.$/g, '');
  return cleaned.includes('.') ? cleaned : 'com.rdslibrary.app';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateKotlinFiles(config: AndroidAppConfig) {
  const safePkg = sanitizePackageName(config.packageName);
  const safeUrl = config.targetUrl.trim() || 'https://rdslibrary.vercel.app/';
  const safeName = config.appName.trim() || 'RDS Library';

  let allowedHost = 'rdslibrary.vercel.app';
  try {
    allowedHost = new URL(safeUrl).hostname;
  } catch {
    allowedHost = 'rdslibrary.vercel.app';
  }

  const splashActivityKt = `package ${safePkg}

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.webkit.WebView
import android.widget.ImageView
import androidx.appcompat.app.AppCompatActivity

class SplashActivity : AppCompatActivity() {

    private val handler = Handler(Looper.getMainLooper())
    private var navigated = false

    private val navigateRunnable = Runnable {
        openMainActivity()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_splash)

        val splashImage = findViewById<ImageView>(R.id.splashImageView)
        val splashWebFallback = findViewById<WebView>(R.id.splashWebViewFallback)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val source = ImageDecoder.createSource(assets, "splash.gif")
                val drawable = ImageDecoder.decodeDrawable(source)
                splashImage.setImageDrawable(drawable)
                splashImage.visibility = View.VISIBLE
                splashWebFallback.visibility = View.GONE
                if (drawable is AnimatedImageDrawable) {
                    drawable.start()
                }
            } catch (_: Exception) {
                loadGifInWebView(splashImage, splashWebFallback)
            }
        } else {
            loadGifInWebView(splashImage, splashWebFallback)
        }

        handler.postDelayed(navigateRunnable, ${Math.max(500, Math.round(config.splashDurationMs))}L)
    }

    private fun loadGifInWebView(splashImage: ImageView, splashWebFallback: WebView) {
        splashImage.visibility = View.GONE
        splashWebFallback.visibility = View.VISIBLE
        splashWebFallback.settings.allowFileAccess = true
        splashWebFallback.settings.loadWithOverviewMode = true
        splashWebFallback.settings.useWideViewPort = true
        splashWebFallback.setBackgroundColor(0xFF060919.toInt())
        splashWebFallback.loadUrl("file:///android_asset/splash.html")
    }

    private fun openMainActivity() {
        if (navigated || isFinishing) return
        navigated = true
        val intent = Intent(this, MainActivity::class.java)
        startActivity(intent)
        @Suppress("DEPRECATION")
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out)
        finish()
    }

    override fun onDestroy() {
        handler.removeCallbacks(navigateRunnable)
        super.onDestroy()
    }
}
`;

  const mainActivityKt = `package ${safePkg}

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var errorContainer: LinearLayout
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val targetUrl = "${safeUrl}"
    private val primaryHost = "${allowedHost}"

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        val results = WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
        filePathCallback?.onReceiveValue(results)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.mainWebView)
        progressBar = findViewById(R.id.topProgressBar)
        swipeRefresh = findViewById(R.id.swipeRefreshLayout)
        errorContainer = findViewById(R.id.offlineErrorLayout)
        val retryButton = findViewById<Button>(R.id.retryButton)

        swipeRefresh.isEnabled = ${config.enablePullToRefresh ? 'true' : 'false'}
        swipeRefresh.setOnRefreshListener {
            webView.reload()
        }

        retryButton.setOnClickListener {
            errorContainer.visibility = View.GONE
            webView.visibility = View.VISIBLE
            webView.loadUrl(targetUrl)
        }

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.allowFileAccess = true
        settings.mediaPlaybackRequiresUserGesture = false

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                errorContainer.visibility = View.GONE
                progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    progressBar.visibility = View.GONE
                    swipeRefresh.isRefreshing = false
                    webView.visibility = View.GONE
                    errorContainer.visibility = View.VISIBLE
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""

                if (scheme == "http" || scheme == "https") {
                    val host = uri.host?.lowercase() ?: ""
                    if (host == primaryHost || host.endsWith(".$primaryHost")) {
                        return false
                    }
                }

                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    true
                } catch (_: Exception) {
                    false
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                if (newProgress >= 100) {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent()
                    if (intent != null) {
                        fileChooserLauncher.launch(intent)
                        true
                    } else {
                        false
                    }
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(targetUrl)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.RDSLibrary">

        <activity
            android:name=".SplashActivity"
            android:exported="true"
            android:screenOrientation="portrait"
            android:theme="@style/Theme.RDSLibrary.Splash">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:exported="false" />
    </application>

</manifest>
`;

  const appBuildGradleKts = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${safePkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${safePkg}"
        minSdk = 24
        targetSdk = 35
        versionCode = ${Math.max(1, Math.round(config.versionCode))}
        versionName = "${escapeXml(config.versionName || '1.0.0')}"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
}
`;

  const githubActionYml = `name: Build RDS Library Android APK

on:
  push:
    branches: [ "**" ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout project
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Android SDK
        uses: android-actions/setup-android@v3

      - name: Accept Android SDK licenses
        run: yes | sdkmanager --licenses > /dev/null || true

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`;

  return {
    safePkg,
    safeUrl,
    safeName,
    splashActivityKt,
    mainActivityKt,
    manifestXml,
    appBuildGradleKts,
    githubActionYml,
  };
}

export async function buildAndroidProjectZip(config: AndroidAppConfig): Promise<Blob> {
  const zip = new JSZip();
  const {
    safePkg,
    safeUrl,
    safeName,
    splashActivityKt,
    mainActivityKt,
    manifestXml,
    appBuildGradleKts,
    githubActionYml,
  } = generateKotlinFiles(config);

  const packagePath = safePkg.replace(/\./g, '/');
  const statusHex = /^#[0-9a-fA-F]{6}$/.test(config.statusBarColor)
    ? config.statusBarColor
    : '#090E23';

  // Root Gradle files
  zip.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${escapeXml(safeName)}"
include(":app")
`
  );

  zip.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  );

  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  );

  zip.file('.github/workflows/build-apk.yml', githubActionYml);

  zip.file(
    'README.md',
    `# ${safeName} — Android WebView APK Project

- **Target URL**: ${safeUrl}
- **Package Name**: \`${safePkg}\`
- **Splash Duration**: ${config.splashDurationMs}ms animated GIF splash before redirecting to \`MainActivity\`

## Option 1: Build APK with Android Studio (Local)
1. Unzip this folder and open it in **Android Studio**.
2. Wait for Gradle Sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Find the compiled APK at \`app/build/outputs/apk/debug/app-debug.apk\`.

## Option 2: Build APK Free in Cloud (GitHub Actions, No Android Studio Required)
1. Create a new repository on GitHub and upload the **contents** of this extracted folder (so \`app/\`, \`build.gradle.kts\`, and \`.github/\` are at the repository root, not inside an extra subfolder).
2. **Important for browser uploads**: Windows/macOS/Android often hide folders starting with a dot (\`.github\`) during drag-and-drop upload. If you don't see **Build RDS Library Android APK** in the GitHub **Actions** tab, click **Actions > set up a workflow yourself** on GitHub and paste the contents of \`.github/workflows/build-apk.yml\`, then commit.
3. Run **Build RDS Library Android APK** from the **Actions** tab.
4. Download the compiled \`app-debug.apk\` directly from the workflow Artifacts.
`
  );

  // App module files
  zip.file('app/build.gradle.kts', appBuildGradleKts);
  zip.file('app/proguard-rules.pro', `# ProGuard rules for ${safeName}\n`);
  zip.file('app/src/main/AndroidManifest.xml', manifestXml);

  zip.file(`app/src/main/java/${packagePath}/SplashActivity.kt`, splashActivityKt);
  zip.file(`app/src/main/java/${packagePath}/MainActivity.kt`, mainActivityKt);

  // Splash GIF & HTML fallback
  const gifResponse = await fetch(config.splashGifSrc);
  if (!gifResponse.ok) {
    throw new Error('Could not load splash GIF asset');
  }
  const gifBlob = await gifResponse.blob();
  zip.file('app/src/main/assets/splash.gif', gifBlob);

  zip.file(
    'app/src/main/assets/splash.html',
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: #060919;
    }
    img {
      width: 100vw;
      height: 100vh;
      object-fit: cover;
      display: block;
    }
  </style>
</head>
<body>
  <img src="splash.gif" alt="${escapeXml(safeName)} Splash" />
</body>
</html>
`
  );

  // Layouts
  zip.file(
    'app/src/main/res/layout/activity_splash.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/splash_bg">

    <ImageView
        android:id="@+id/splashImageView"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:contentDescription="@string/app_name"
        android:scaleType="centerCrop" />

    <WebView
        android:id="@+id/splashWebViewFallback"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:visibility="gone" />

</FrameLayout>
`
  );

  zip.file(
    'app/src/main/res/layout/activity_main.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/splash_bg">

    <androidx.swiperefreshlayout.widget.SwipeRefreshLayout
        android:id="@+id/swipeRefreshLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent">

        <WebView
            android:id="@+id/mainWebView"
            android:layout_width="match_parent"
            android:layout_height="match_parent" />

    </androidx.swiperefreshlayout.widget.SwipeRefreshLayout>

    <ProgressBar
        android:id="@+id/topProgressBar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="3dp"
        android:layout_gravity="top"
        android:max="100"
        android:progressTint="#38BDF8"
        android:visibility="gone" />

    <LinearLayout
        android:id="@+id/offlineErrorLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:background="@color/splash_bg"
        android:gravity="center"
        android:orientation="vertical"
        android:padding="28dp"
        android:visibility="gone">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Unable to load RDS Library"
            android:textColor="#F8FAFC"
            android:textSize="20sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:gravity="center"
            android:text="Please check your internet connection and try again."
            android:textColor="#94A3B8"
            android:textSize="14sp" />

        <Button
            android:id="@+id/retryButton"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:text="Retry" />

    </LinearLayout>

</FrameLayout>
`
  );

  // Values
  zip.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(safeName)}</string>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/colors.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="status_bar">${statusHex}</color>
    <color name="splash_bg">#060919</color>
    <color name="ic_launcher_background">${statusHex}</color>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/themes.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.RDSLibrary" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="android:statusBarColor">@color/status_bar</item>
        <item name="android:navigationBarColor">@color/splash_bg</item>
        <item name="android:windowBackground">@color/splash_bg</item>
    </style>

    <style name="Theme.RDSLibrary.Splash" parent="Theme.RDSLibrary">
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowBackground">@color/splash_bg</item>
    </style>
</resources>
`
  );

  // Adaptive launcher XML
  zip.file(
    'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  );

  zip.file(
    'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  );

  // Convert launcher icon across all mipmap densities + adaptive foreground
  const iconImg = await loadImage(config.iconSrc);

  for (const { folder, size } of MIPMAP_SIZES) {
    const standardPng = await renderIconPng(iconImg, size, { round: false });
    const roundPng = await renderIconPng(iconImg, size, { round: true });
    zip.file(`app/src/main/res/${folder}/ic_launcher.png`, standardPng);
    zip.file(`app/src/main/res/${folder}/ic_launcher_round.png`, roundPng);
  }

  const adaptiveForegroundPng = await renderIconPng(iconImg, 432, {
    safeZonePaddingRatio: 0.16,
    backgroundColor: statusHex,
  });
  zip.file('app/src/main/res/drawable/ic_launcher_foreground.png', adaptiveForegroundPng);

  return zip.generateAsync({ type: 'blob' });
}
