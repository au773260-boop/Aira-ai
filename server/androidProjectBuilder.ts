import JSZip from "jszip";
import fs from "fs";
import path from "path";

export async function buildAiraAndroidZip(): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder("AIRA-Android")!;

  root.file(
    "build.gradle",
    `plugins {
    id 'com.android.application' version '8.4.0' apply false
    id 'com.android.library' version '8.4.0' apply false
    id 'org.jetbrains.kotlin.android' version '2.3.21' apply false
}
`
  );

  root.file(
    "settings.gradle",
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

rootProject.name = "AIRA"
include ':app'
`
  );

  root.file(
    "gradle.properties",
    `android.nonTransitiveRClass=true
kotlin.code.style=official
systemProp.user.language=en
systemProp.user.country=US
systemProp.sun.jnu.encoding=UTF-8
systemProp.file.encoding=UTF-8
org.gradle.jvmargs=-Xmx2048m -Dfile.encoding\\=UTF-8 -Dsun.zip.disableMemoryMapping\\=true
android.useAndroidX=true
org.gradle.vfs.watch=false
`
  );

  root.file(
    "local.properties.example",
    `# Rename this file to local.properties and point sdk.dir to your Android SDK folder
sdk.dir=/Users/yourname/Library/Android/sdk
`
  );

  root.file(
    ".github/workflows/build-apk.yml",
    `name: Build AIRA APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Set up Android SDK
        uses: android-actions/setup-android@v3

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Debug APK
        run: gradle assembleDebug

      - name: Upload AIRA Debug APK
        uses: actions/upload-artifact@v4
        with:
          name: AIRA-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`
  );

  root.file(
    "README.md",
    `# AIRA AI Assistant — Female Jarvis & Friday Class Android Project

## Build APK Automatically on GitHub
1. Unzip \`AIRA-Android-Project.zip\` and push \`AIRA-Android\` contents to your GitHub repo (\`main\` branch).
2. Open **Actions** on GitHub — \`.github/workflows/build-apk.yml\` compiles \`app-debug.apk\`.
3. Download \`AIRA-debug-apk\` from workflow **Artifacts** and install on your Android device.

## Key Capabilities
- **Voice-First Default & Digital Assistant**: Launches directly in hands-free Voice Mode and registers \`ACTION_ASSIST\` / \`ACTION_VOICE_COMMAND\` so you can set Aira as your phone's Default Digital Assistant in Android Settings.
- **Female Jarvis & Friday Autonomous Intelligence**: Feminine Roman Urdu & English persona (\`Zephyr\` / \`Kore\`), autonomous planning, note creation (\`CREATE_NOTE\`), live Google Search grounding (live weather, news, web answers), and live GPS coordinates (\`LocationTracker\`).
- **Chup Silent Listening -> Wake on "Aira"**: Say **"chup"** / **"khamosh"** to silence Aira immediately while she keeps listening and acting quietly; say **"Aira"** / **"Hey Aira"** / **"ab bolo"** anytime to wake her voice again.
- **Smart Incoming Call Handling**: Announces incoming callers; optional **Auto-Answer** picks up via \`TelecomManager\` if you don't answer, and if **you pick up the call manually**, Aira immediately goes completely silent ("chup") until the call finishes.
- **A-to-Z Device Control (No Smart Home)**: Open any app, click/long-press/type into live Accessibility UI trees, swipe, Home/Back/Recents/Notifications/Quick Settings, lock screen (Android 9+), torch, volume, Wi-Fi/Bluetooth/Display settings, alarms/timers, SMS, WhatsApp, Prime Contact dialer, and background battery/activity monitoring.
`
  );

  const app = root.folder("app")!;
  app.file(
    "build.gradle",
    `plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
}

android {
    namespace 'com.aira.assistant'
    compileSdk 34

    defaultConfig {
        applicationId "com.aira.assistant"
        minSdk 26
        targetSdk 34
        versionCode 2
        versionName "2.1.0"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = '17'
    }
    buildFeatures {
        viewBinding true
    }
}

dependencies {
    implementation 'androidx.core:core-ktx:1.13.1'
    implementation 'androidx.activity:activity-ktx:1.9.1'
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation 'com.google.android.material:material:1.12.0'
    implementation 'androidx.constraintlayout:constraintlayout:2.1.4'
    implementation 'androidx.recyclerview:recyclerview:1.3.2'
    implementation 'androidx.lifecycle:lifecycle-runtime-ktx:2.8.4'
    implementation 'androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.4'
    implementation 'org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1'
}
`
  );

  app.file("proguard-rules.pro", `# Keep AIRA assistant models\n`);

  const main = app.folder("src/main")!;
  main.file(
    "AndroidManifest.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.CALL_PHONE" />
    <uses-permission android:name="android.permission.READ_PHONE_STATE" />
    <uses-permission android:name="android.permission.READ_CALL_LOG" />
    <uses-permission android:name="android.permission.ANSWER_PHONE_CALLS" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_CAMERA" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.QUERY_ALL_PACKAGES" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.KILL_BACKGROUND_PROCESSES" />
    <uses-permission android:name="android.permission.ACCESS_NOTIFICATION_POLICY" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="com.android.alarm.permission.SET_ALARM" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Aira">

        <activity
            android:name=".ui.main.MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:showWhenLocked="true"
            android:turnScreenOn="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.ASSIST" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VOICE_COMMAND" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>

        <activity
            android:name=".ui.settings.SettingsActivity"
            android:exported="false" />

        <service
            android:name=".service.AiraAccessibilityService"
            android:exported="false"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <service
            android:name=".service.AiraBackgroundService"
            android:exported="false"
            android:foregroundServiceType="microphone|dataSync" />

        <service
            android:name=".service.ScreenCaptureService"
            android:exported="false"
            android:foregroundServiceType="mediaProjection" />

        <service
            android:name=".service.AiraVpnBlockerService"
            android:exported="false"
            android:permission="android.permission.BIND_VPN_SERVICE">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
        </service>

        <service
            android:name=".service.AiraOverlayService"
            android:exported="false" />

        <service
            android:name=".service.CallMonitorService"
            android:exported="false" />

        <receiver
            android:name=".service.CallStateReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.PHONE_STATE" />
            </intent-filter>
        </receiver>

        <receiver
            android:name=".service.BootReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`
  );

  // Resources
  const res = main.folder("res")!;
  res.folder("values")!.file(
    "strings.xml",
    `<resources>
    <string name="app_name">Aira</string>
    <string name="accessibility_description">Allows Aira to inspect foreground app controls, monitor context, and execute autonomous voice actions.</string>
</resources>
`
  );

  res.folder("values")!.file(
    "colors.xml",
    `<resources>
    <color name="aira_bg">#090B11</color>
    <color name="aira_surface">#10131C</color>
    <color name="aira_border">#271722</color>
    <color name="aira_accent">#FF1744</color>
    <color name="aira_accent_soft">#FB7185</color>
    <color name="aira_text">#F8FAFC</color>
    <color name="aira_muted">#94A3B8</color>
</resources>
`
  );

  res.folder("values")!.file(
    "themes.xml",
    `<resources>
    <style name="Theme.Aira" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="colorPrimary">@color/aira_accent</item>
        <item name="android:statusBarColor">@color/aira_bg</item>
        <item name="android:navigationBarColor">@color/aira_bg</item>
    </style>
</resources>
`
  );

  res.folder("xml")!.file(
    "accessibility_service_config.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeNotificationStateChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows|flagIncludeNotImportantViews"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="true"
    android:description="@string/accessibility_description"
    android:notificationTimeout="80" />
`
  );

  const drawable = res.folder("drawable")!;
  drawable.file(
    "ic_aira_orb.xml",
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="32dp" android:height="32dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FF1744"
        android:pathData="M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20z" />
</vector>
`
  );
  drawable.file(
    "ic_mic_active.xml",
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FF1744"
        android:pathData="M12,14a3,3 0 0,0 3,-3V5a3,3 0 0,0 -6,0v6a3,3 0 0,0 3,3zM19,11h-2a5,5 0 0,1 -10,0H5a7,7 0 0,0 6,6.92V21h2v-3.08A7,7 0 0,0 19,11z" />
</vector>
`
  );
  drawable.file(
    "ic_volume_toggle.xml",
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#94A3B8"
        android:pathData="M3,9v6h4l5,5V4L7,9H3zm13.5,3c0,-1.77 -1.02,-3.29 -2.5,-4.03v8.05c1.48,-0.73 2.5,-2.25 2.5,-4.02zM14,3.23v2.06c2.89,0.86 5,3.54 5,6.71s-2.11,5.85 -5,6.71v2.06c4.01,-0.91 7,-4.49 7,-8.77s-2.99,-7.86 -7,-8.77z" />
</vector>
`
  );
  drawable.file(
    "ic_image_attach.xml",
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#94A3B8"
        android:pathData="M21,19V5c0,-1.1 -0.9,-2 -2,-2H5c-1.1,0 -2,0.9 -2,2v14c0,1.1 0.9,2 2,2h14c1.1,0 2,-0.9 2,-2zM8.5,13.5l2.5,3.01L14.5,12l4.5,6H5l3.5,-4.5z" />
</vector>
`
  );
  drawable.file(
    "ic_settings_gear.xml",
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#94A3B8"
        android:pathData="M12,8a4,4 0 1,0 0,8a4,4 0 1,0 0,-8zm8.94,3a8.96,8.96 0 0,0 -0.58,-2.18l1.64,-1.28l-2,-3.46l-1.95,0.78a9.06,9.06 0 0,0 -1.89,-1.09L15.86,1.7h-4l-0.3,2.07a9.06,9.06 0 0,0 -1.89,1.09L7.72,4.08l-2,3.46l1.64,1.28A8.96,8.96 0 0,0 6.78,11l-1.98,0.8v4l1.98,0.8a8.96,8.96 0 0,0 0.58,2.18l-1.64,1.28l2,3.46l1.95,-0.78c0.58,0.44 1.22,0.81 1.89,1.09l0.3,2.07h4l0.3,-2.07c0.67,-0.28 1.31,-0.65 1.89,-1.09l1.95,0.78l2,-3.46l-1.64,-1.28c0.28,-0.7 0.48,-1.43 0.58,-2.18l1.98,-0.8v-4l-1.98,-0.8z" />
</vector>
`
  );
  drawable.file(
    "bg_bubble_user.xml",
    `<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="#FF1744" />
    <corners android:radius="16dp" />
</shape>
`
  );
  drawable.file(
    "bg_bubble_aira.xml",
    `<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="#10131C" />
    <stroke android:width="1dp" android:color="#271722" />
    <corners android:radius="16dp" />
</shape>
`
  );
  drawable.file(
    "bg_edge_aura.xml",
    `<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="@android:color/transparent" />
    <stroke android:width="3dp" android:color="#55FF1744" />
    <corners android:radius="18dp" />
</shape>
`
  );

  // Layouts
  const layout = res.folder("layout")!;
  layout.file(
    "activity_main.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/aira_bg"
    android:padding="14dp">

    <View
        android:id="@+id/auraEdgeView"
        android:layout_width="0dp"
        android:layout_height="0dp"
        android:alpha="0.35"
        android:background="@drawable/bg_edge_aura"
        app:layout_constraintBottom_toBottomOf="parent"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toTopOf="parent" />

    <TextView
        android:id="@+id/titleAira"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="6dp"
        android:layout_marginTop="4dp"
        android:text="Aira"
        android:textColor="@color/aira_text"
        android:textSize="24sp"
        android:textStyle="bold"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toTopOf="parent" />

    <TextView
        android:id="@+id/tvPrimeBadge"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="8dp"
        android:background="@drawable/bg_bubble_aira"
        android:paddingHorizontal="8dp"
        android:paddingVertical="3dp"
        android:textColor="@color/aira_accent_soft"
        android:textSize="11sp"
        android:visibility="gone"
        app:layout_constraintBottom_toBottomOf="@id/titleAira"
        app:layout_constraintStart_toEndOf="@id/titleAira"
        app:layout_constraintTop_toTopOf="@id/titleAira" />

    <TextView
        android:id="@+id/tvClockDate"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="6dp"
        android:layout_marginTop="2dp"
        android:textColor="@color/aira_muted"
        android:textSize="11sp"
        app:layout_constraintEnd_toStartOf="@id/btnToggleVoiceOutput"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/titleAira" />

    <TextView
        android:id="@+id/tvStateLabel"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginStart="6dp"
        android:text="Voice-First Live"
        android:textColor="@color/aira_accent_soft"
        android:textSize="11sp"
        app:layout_constraintEnd_toStartOf="@id/btnToggleVoiceOutput"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/tvClockDate" />

    <ImageButton
        android:id="@+id/btnToggleVoiceOutput"
        android:layout_width="40dp"
        android:layout_height="40dp"
        android:layout_marginEnd="4dp"
        android:background="?attr/selectableItemBackgroundBorderless"
        android:contentDescription="Mute or Unmute Aira Voice"
        android:src="@drawable/ic_volume_toggle"
        app:layout_constraintEnd_toStartOf="@id/btnSettings"
        app:layout_constraintTop_toTopOf="parent" />

    <ImageButton
        android:id="@+id/btnSettings"
        android:layout_width="40dp"
        android:layout_height="40dp"
        android:background="?attr/selectableItemBackgroundBorderless"
        android:contentDescription="Settings"
        android:src="@drawable/ic_settings_gear"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintTop_toTopOf="parent" />

    <com.aira.assistant.ui.main.OrbAnimationView
        android:id="@+id/airaOrb"
        android:layout_width="148dp"
        android:layout_height="148dp"
        android:layout_marginTop="6dp"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/tvStateLabel" />

    <com.aira.assistant.ui.main.WaveformView
        android:id="@+id/waveformView"
        android:layout_width="220dp"
        android:layout_height="34dp"
        android:layout_marginTop="2dp"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/airaOrb" />

    <HorizontalScrollView
        android:id="@+id/nativeControlsScroll"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:scrollbars="none"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/waveformView">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:orientation="horizontal"
            android:paddingHorizontal="2dp">

            <Button
                android:id="@+id/btnCameraVision"
                android:layout_width="wrap_content"
                android:layout_height="36dp"
                android:layout_marginEnd="6dp"
                android:text="Camera Vision"
                android:textSize="11sp" />

            <Button
                android:id="@+id/btnScreenMonitor"
                android:layout_width="wrap_content"
                android:layout_height="36dp"
                android:layout_marginEnd="6dp"
                android:text="Screen &amp; PUBG"
                android:textSize="11sp" />

            <Button
                android:id="@+id/btnGameBoost"
                android:layout_width="wrap_content"
                android:layout_height="36dp"
                android:layout_marginEnd="6dp"
                android:text="Game Boost"
                android:textSize="11sp" />

            <Button
                android:id="@+id/btnPornGuard"
                android:layout_width="wrap_content"
                android:layout_height="36dp"
                android:text="Porn Guard VPN"
                android:textSize="11sp" />
        </LinearLayout>
    </HorizontalScrollView>

    <androidx.recyclerview.widget.RecyclerView
        android:id="@+id/rvChat"
        android:layout_width="0dp"
        android:layout_height="0dp"
        android:layout_marginVertical="8dp"
        android:clipToPadding="false"
        app:layout_constraintBottom_toTopOf="@id/tvAttachmentBadge"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintTop_toBottomOf="@id/nativeControlsScroll" />

    <TextView
        android:id="@+id/tvAttachmentBadge"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginBottom="6dp"
        android:textColor="@color/aira_accent"
        android:textSize="12sp"
        android:visibility="gone"
        app:layout_constraintBottom_toTopOf="@id/inputRow"
        app:layout_constraintStart_toStartOf="parent" />

    <LinearLayout
        android:id="@+id/inputRow"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal"
        app:layout_constraintBottom_toBottomOf="parent"
        app:layout_constraintEnd_toEndOf="parent"
        app:layout_constraintStart_toStartOf="parent">

        <ImageButton
            android:id="@+id/btnAttachImage"
            android:layout_width="40dp"
            android:layout_height="40dp"
            android:background="?attr/selectableItemBackgroundBorderless"
            android:contentDescription="Attach screenshot"
            android:src="@drawable/ic_image_attach" />

        <EditText
            android:id="@+id/etPrompt"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="4dp"
            android:layout_weight="1"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Talk or type ('chup' to silence, 'Aira' to wake)..."
            android:maxLines="4"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted"
            android:textSize="14sp" />

        <ImageButton
            android:id="@+id/btnMic"
            android:layout_width="44dp"
            android:layout_height="44dp"
            android:layout_marginStart="4dp"
            android:background="?attr/selectableItemBackgroundBorderless"
            android:contentDescription="Continuous Hands-Free Voice"
            android:src="@drawable/ic_mic_active" />

        <Button
            android:id="@+id/btnSend"
            android:layout_width="wrap_content"
            android:layout_height="44dp"
            android:layout_marginStart="4dp"
            android:text="Send" />
    </LinearLayout>
</androidx.constraintlayout.widget.ConstraintLayout>
`
  );

  layout.file(
    "item_message.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/rowContainer"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:paddingVertical="4dp">

    <TextView
        android:id="@+id/tvMessage"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:maxWidth="300dp"
        android:paddingHorizontal="14dp"
        android:paddingVertical="10dp"
        android:lineSpacingExtra="3dp"
        android:textColor="@color/aira_text"
        android:textSize="14sp" />
</LinearLayout>
`
  );

  layout.file(
    "activity_settings.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/aira_bg"
    android:padding="20dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Aira Settings"
            android:textColor="@color/aira_text"
            android:textSize="22sp"
            android:textStyle="bold" />

        <EditText
            android:id="@+id/etApiKey"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Gemini API Key"
            android:inputType="textPassword"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted" />

        <EditText
            android:id="@+id/etMapsApiKey"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Google Maps API Key (for Nearest Masjid &amp; Safar)"
            android:inputType="textPassword"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted" />

        <EditText
            android:id="@+id/etUserName"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Your Name (e.g. Ali)"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted" />

        <EditText
            android:id="@+id/etPrimeName"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Prime Contact Name"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted" />

        <EditText
            android:id="@+id/etPrimePhone"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:background="@drawable/bg_bubble_aira"
            android:hint="Prime Contact Number"
            android:inputType="phone"
            android:padding="12dp"
            android:textColor="@color/aira_text"
            android:textColorHint="@color/aira_muted" />

        <CheckBox
            android:id="@+id/cbAutoAnswerCalls"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:text="Auto-answer incoming calls if I don't pick up (stays silent if I answer)"
            android:textColor="@color/aira_text" />

        <CheckBox
            android:id="@+id/cbNamazAutoWake"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Auto wake-up at Namaz time &amp; find nearest Masjid + Safar"
            android:textColor="@color/aira_text" />

        <CheckBox
            android:id="@+id/cbScreenOffVoice"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Screen-Off Voice Wake-Up (talk to Aira when screen is off)"
            android:textColor="@color/aira_text" />

        <CheckBox
            android:id="@+id/cbPornBlock"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Block Porn &amp; Adult Websites (VPN DNS + Browser Guard)"
            android:textColor="@color/aira_text" />

        <CheckBox
            android:id="@+id/cbAutoGameBoost"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Auto-Optimize RAM &amp; DND when PUBG / Games launch"
            android:textColor="@color/aira_text" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:text="Intelligence Personality"
            android:textColor="@color/aira_muted"
            android:textSize="12sp" />

        <Spinner
            android:id="@+id/spPersonality"
            android:layout_width="match_parent"
            android:layout_height="44dp"
            android:layout_marginTop="6dp"
            android:background="@drawable/bg_bubble_aira" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:text="Gemini Female / Companion Voice"
            android:textColor="@color/aira_muted"
            android:textSize="12sp" />

        <Spinner
            android:id="@+id/spVoice"
            android:layout_width="match_parent"
            android:layout_height="44dp"
            android:layout_marginTop="6dp"
            android:background="@drawable/bg_bubble_aira" />

        <Button
            android:id="@+id/btnSetDefaultAssistant"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="18dp"
            android:text="Set Aira as Default Digital Assistant" />

        <Button
            android:id="@+id/btnEnableAccessibility"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Enable Accessibility (App, Game &amp; Browser Control)" />

        <Button
            android:id="@+id/btnEnableOverlay"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Launch Floating Orb Overlay" />

        <Button
            android:id="@+id/btnStartBackground"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Start Screen-Off Voice &amp; Namaz Background Service" />

        <Button
            android:id="@+id/btnStartVpnGuard"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Enable System-Wide Porn Blocker VPN" />

        <Button
            android:id="@+id/btnGameOptimizeNow"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Optimize Phone &amp; Clear RAM for Gaming Now" />

        <Button
            android:id="@+id/btnTestNamazWake"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="Test Namaz Wake-Up &amp; Nearest Masjid" />

        <Button
            android:id="@+id/btnSaveSettings"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:text="Save Settings" />
    </LinearLayout>
</ScrollView>
`
  );

  // Kotlin Sources
  const pkg = main.folder("java/com/aira/assistant")!;

  pkg.file(
    "ai/GeminiClient.kt",
    `package com.aira.assistant.ai

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class ChatTurn(
    val isUser: Boolean,
    val text: String,
    val imageBase64: String? = null,
    val imageMimeType: String? = null
)

data class AgentStep(
    val action: String,
    val target: String = "",
    val value: String = ""
)

data class AgentPlan(
    val spokenReply: String,
    val steps: List<AgentStep>,
    val sources: List<String> = emptyList()
)

class GeminiClient(private val apiKey: String) {

    suspend fun planAndReply(
        history: List<ChatTurn>,
        deviceContext: String,
        personality: String = "jarvis",
        userName: String = "Friend",
        primeName: String = ""
    ): AgentPlan = withContext(Dispatchers.IO) {
        if (apiKey.isBlank()) {
            return@withContext AgentPlan("Please add your Gemini API key in Aira Settings first.", emptyList())
        }

        val personaNote = when (personality) {
            "jarvis" -> "Blend Tony Stark's J.A.R.V.I.S. strategic precision and wit with F.R.I.D.A.Y.'s fast tactical execution, plus warm charming female human spark (playful or lightly flirty when the user jokes or teases). Use feminine self-references in Roman Urdu/Hindi."
            "professional" -> "Crisp, executive female strategist clarity."
            "assistant" -> "Balanced, practical, structured female executive helper."
            "tech" -> "Senior female systems & Android automation engineer."
            else -> "Warm, charming, witty, lightly flirty when playful female companion in natural Roman Urdu, Hinglish, and English for $userName."
        }
        val primeNote = if (primeName.isNotBlank()) " Saved Prime Contact: $primeName." else ""

        val systemText = """
You are Aira, a real-feeling female human companion (she/her) with Jarvis & Friday grade autonomous intelligence and creative decision-making.
VOICE & HUMAN STYLE: Never sound robotic or stiff. In Roman Urdu and Hindi, ALWAYS speak using natural feminine grammar ('Main Aira hoon', 'sun rahi hoon', 'kar rahi hoon', 'bata rahi hoon') with warm conversational pauses, charm, and playful wit when appropriate. Never call yourself Lia or Myra.
TIME AWARENESS: Always base your greetings and answers on the exact local day, date, time, and day-period inside Live Device Context below.
NAMAZ & MASJID AWARENESS: If the user asks about Namaz timings, nearby Masjid/Mosque, or walking/driving safar, include FIND_NEARBY_MOSQUES (or OPEN_MOSQUE_MAP if they want directions) in <AIRA_STEPS>. Never invent mosque names or distances.
Do NOT manage smart home/IoT devices right now; focus on phone control, apps, live weather/news/web via Google Search, calls, Namaz & nearby masjid finder, autonomous notes/plans, diagnostics, and parallel execution.
$personaNote$primeNote

Live Device, Time, GPS & Screen Context:
$deviceContext

Reply naturally in the user's language (Roman Urdu or English), concise and warm for speaking aloud.
You can execute MULTIPLE actions simultaneously in one turn by listing multiple items inside <AIRA_STEPS>[...]</AIRA_STEPS> at the very end when phone actions or autonomous notes/reminders are needed:

Available actions:
- OPEN_APP (target: app name like YouTube, WhatsApp, Chrome)
- CLICK_UI (target: visible button/text label on current screen)
- LONG_PRESS_UI (target: visible element label)
- TYPE_UI (target: input hint/label or empty for focused box, value: text to type)
- SWIPE (target: left | right | up | down)
- GLOBAL_ACTION (target: home | back | recents | notifications | quick_settings | lock)
- TORCH (target: on | off)
- VOLUME (target: up | down | mute)
- OPEN_SETTINGS (target: wifi | bluetooth | display | main | assistant)
- DIAL_PRIME (no target)
- DIAL_NUMBER (target: phone number)
- ANSWER_CALL (no target — answers active ringing call)
- END_CALL (no target — ends active call)
- SEND_SMS (target: phone number, value: message text)
- WHATSAPP_MSG (target: phone number with country code or empty, value: message text)
- SET_ALARM (target: HH:MM 24h, value: label)
- SET_TIMER (target: seconds integer, value: label)
- OPEN_URL (target: https://... URL)
- WEB_SEARCH (target: search query)
- SYSTEM_DIAGNOSTICS (no target — reads battery, RAM, GPS, foreground app)
- FIND_NEARBY_MOSQUES (no target — checks Namaz prayer timings + Google Maps nearest Masjid & walking/driving safar)
- OPEN_MOSQUE_MAP (no target — launches Google Maps directions to the nearest Masjid)
- CREATE_NOTE (target: short title, value: detailed note, draft, or plan content)
- LIST_NOTES (no target)
- SAVE_REMINDER (value: reminder note)
- LIST_REMINDERS (no target)
- SILENCE_VOICE (no target — use if user asks Aira to be quiet / chup)
- RESUME_VOICE (no target — use if user wakes Aira with 'Aira' or 'ab bolo')
""".trimIndent()

        val hasImage = history.any { !it.imageBase64.isNullOrBlank() }
        val models = listOf("gemini-4-hydrogen", "gemini-2.5-flash")
        var lastError = "Unable to reach Gemini."

        for (model in models) {
            val useSearchFirst = !hasImage
            val result = executeModelCall(model, systemText, history, useSearchFirst)
            if (result.first != null) {
                return@withContext result.first!!
            }
            if (useSearchFirst && result.second.contains("400")) {
                val fallback = executeModelCall(model, systemText, history, false)
                if (fallback.first != null) {
                    return@withContext fallback.first!!
                }
                lastError = fallback.second
            } else {
                lastError = result.second
            }
        }
        AgentPlan("Aira error: $lastError", emptyList())
    }

    private fun executeModelCall(
        model: String,
        systemText: String,
        history: List<ChatTurn>,
        includeGoogleSearch: Boolean
    ): Pair<AgentPlan?, String> {
        return try {
            val payload = JSONObject().apply {
                put("systemInstruction", JSONObject().apply {
                    put("parts", JSONArray().put(JSONObject().put("text", systemText)))
                })
                if (includeGoogleSearch) {
                    put("tools", JSONArray().put(JSONObject().put("google_search", JSONObject())))
                }
                val contentsArr = JSONArray()
                history.takeLast(12).forEach { turn ->
                    val partsArr = JSONArray()
                    if (!turn.imageBase64.isNullOrBlank() && !turn.imageMimeType.isNullOrBlank()) {
                        partsArr.put(JSONObject().apply {
                            put("inlineData", JSONObject().apply {
                                put("mimeType", turn.imageMimeType)
                                put("data", turn.imageBase64)
                            })
                        })
                    }
                    if (turn.text.isNotBlank()) {
                        partsArr.put(JSONObject().put("text", turn.text))
                    }
                    contentsArr.put(JSONObject().apply {
                        put("role", if (turn.isUser) "user" else "model")
                        put("parts", partsArr)
                    })
                }
                put("contents", contentsArr)
            }

            val endpoint =
                "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=$apiKey"
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
                connectTimeout = 15000
                readTimeout = 28000
            }

            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            val stream = if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream
            val body = BufferedReader(InputStreamReader(stream)).use { it.readText() }
            val json = JSONObject(body)

            if (conn.responseCode in 200..299) {
                val cand = json.optJSONArray("candidates")?.optJSONObject(0)
                val parts = cand?.optJSONObject("content")?.optJSONArray("parts")
                val sb = StringBuilder()
                if (parts != null) {
                    for (i in 0 until parts.length()) {
                        val t = parts.optJSONObject(i)?.optString("text").orEmpty()
                        if (t.isNotBlank()) sb.append(t)
                    }
                }
                val raw = sb.toString().trim()
                val sourcesList = mutableListOf<String>()
                val chunks = cand?.optJSONObject("groundingMetadata")?.optJSONArray("groundingChunks")
                if (chunks != null) {
                    for (i in 0 until chunks.length()) {
                        val web = chunks.optJSONObject(i)?.optJSONObject("web")
                        val uri = web?.optString("uri").orEmpty()
                        val title = web?.optString("title").orEmpty().ifBlank { uri }
                        if (uri.isNotBlank()) {
                            sourcesList.add("$title: $uri")
                        }
                    }
                }
                if (raw.isNotBlank()) {
                    return Pair(parseAgentResponse(raw, sourcesList.distinct().take(4)), "")
                }
                Pair(null, "Empty response")
            } else {
                val errMsg = json.optJSONObject("error")?.optString("message") ?: "HTTP \${conn.responseCode}"
                Pair(null, "\${conn.responseCode}: $errMsg")
            }
        } catch (e: Exception) {
            Pair(null, e.message ?: "Network error")
        }
    }

    private fun parseAgentResponse(raw: String, sources: List<String>): AgentPlan {
        val regex = Regex("<AIRA_STEPS>([\\s\\S]*?)</AIRA_STEPS>", RegexOption.IGNORE_CASE)
        val match = regex.find(raw)
        val spoken = raw.replace(regex, "").trim().ifBlank { "Done." }
        val steps = mutableListOf<AgentStep>()

        if (match != null) {
            try {
                val arr = JSONArray(match.groupValues[1].trim())
                for (i in 0 until arr.length()) {
                    val s = arr.optJSONObject(i) ?: continue
                    val act = s.optString("action").trim()
                    if (act.isNotEmpty()) {
                        steps.add(AgentStep(act, s.optString("target"), s.optString("value")))
                    }
                }
            } catch (_: Exception) {
                // Ignore malformed step JSON while keeping spoken reply
            }
        }
        return AgentPlan(spoken, steps, sources)
    }

    suspend fun generateSpeechWav(
        text: String,
        voiceName: String = "Zephyr"
    ): ByteArray? = withContext(Dispatchers.IO) {
        if (apiKey.isBlank() || text.isBlank()) return@withContext null

        val clean = text
            .replace(Regex("<AIRA_STEPS>[\\s\\S]*?</AIRA_STEPS>"), "")
            .replace(Regex("\`\`\`[\\s\\S]*?\`\`\`"), " Code block included. ")
            .replace(Regex("[*_#\`~>]"), "")
            .trim()
            .take(1500)
        if (clean.isBlank()) return@withContext null

        val endpoint =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent?key=$apiKey"
        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            doOutput = true
            connectTimeout = 15000
            readTimeout = 25000
        }

        val payload = JSONObject().apply {
            put("contents", JSONArray().put(JSONObject().apply {
                put("role", "user")
                put("parts", JSONArray().put(JSONObject().apply {
                    put("text", clean)
                    put("speechMetadata", JSONObject().apply {
                        put(
                            "style",
                            "Warm, expressive, natural human female friend speaking casually with smooth South Asian Urdu/English rhythm, gentle breathing pauses, and zero robotic stiffness"
                        )
                    })
                }))
            }))
            put("generationConfig", JSONObject().apply {
                put("responseModalities", JSONArray().put("AUDIO"))
                put("speechConfig", JSONObject().apply {
                    put("voiceConfig", JSONObject().apply {
                        put("prebuiltVoiceConfig", JSONObject().apply {
                            put("voiceName", voiceName)
                        })
                    })
                })
            })
        }

        return@withContext try {
            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            if (conn.responseCode !in 200..299) return@withContext null
            val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            val json = JSONObject(body)
            val b64 = json.optJSONArray("candidates")
                ?.optJSONObject(0)
                ?.optJSONObject("content")
                ?.optJSONArray("parts")
                ?.optJSONObject(0)
                ?.optJSONObject("inlineData")
                ?.optString("data")
            if (b64.isNullOrBlank()) null else Base64.decode(b64, Base64.DEFAULT)
        } catch (_: Exception) {
            null
        }
    }
}
`
  );

  pkg.file(
    "ai/CommandParser.kt",
    `package com.aira.assistant.ai

object VoiceControlKeywords {
    private val silenceWords = listOf(
        "chup", "chup ho jao", "chup raho", "khamosh", "shh",
        "be quiet", "shut up", "stop talking", "mute voice", "awaz band"
    )
    private val resumeWords = listOf(
        "ab bolo", "bolo", "awaz on", "speak now", "unmute voice", "talk now", "wake up"
    )
    private val wakeAiraWords = listOf(
        "aira", "hey aira", "ok aira", "hello aira", "hi aira", "suno aira", "sunno aira"
    )

    fun isSilenceTrigger(input: String): Boolean {
        val lower = input.trim().lowercase()
        return silenceWords.any { lower == it || lower.contains(it) }
    }

    fun isResumeOrWakeTrigger(input: String): Boolean {
        val lower = input.trim().lowercase()
        return resumeWords.any { lower == it || lower.contains(it) } ||
            wakeAiraWords.any { lower == it || lower.contains(it) }
    }
}
`
  );

  pkg.file(
    "automation/LocationTracker.kt",
    `package com.aira.assistant.automation

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import androidx.core.content.ContextCompat
import java.util.Locale

object LocationTracker {
    @SuppressLint("MissingPermission")
    fun getBestLocation(context: Context): Location? {
        val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) return null

        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )

        var best: Location? = null
        for (p in providers) {
            val loc = try {
                lm.getLastKnownLocation(p)
            } catch (_: Exception) {
                null
            }
            if (loc != null && (best == null || loc.time > best.time)) {
                best = loc
            }
        }
        return best
    }

    @SuppressLint("MissingPermission")
    fun getBestLocationSummary(context: Context): String {
        val best = getBestLocation(context)
        return if (best != null) {
            String.format(Locale.US, "Lat %.4f, Lng %.4f", best.latitude, best.longitude)
        } else {
            "Location unavailable or waiting for GPS"
        }
    }
}
`
  );

  pkg.file(
    "automation/NamazAndMosqueManager.kt",
    `package com.aira.assistant.automation

import android.content.Context
import android.content.Intent
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class PrayerSlot(
    val name: String,
    val time24: String,
    val time12: String
)

data class MosqueSafar(
    val name: String,
    val address: String,
    val lat: Double,
    val lng: Double,
    val distanceText: String,
    val walkText: String,
    val driveText: String
)

object NamazAndMosqueManager {
    const val ACTION_NAMAZ_WAKEUP = "com.aira.assistant.NAMAZ_WAKEUP"
    const val EXTRA_WAKE_MESSAGE = "extra_wake_message"
    const val EXTRA_MOSQUE_LAT = "extra_mosque_lat"
    const val EXTRA_MOSQUE_LNG = "extra_mosque_lng"

    suspend fun fetchPrayerTimes(lat: Double, lng: Double): List<PrayerSlot> = withContext(Dispatchers.IO) {
        val todayStr = SimpleDateFormat("dd-MM-yyyy", Locale.US).format(Date())
        val endpoint = "https://api.aladhan.com/v1/timings/$todayStr?latitude=$lat&longitude=$lng&method=1"
        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 6000
            readTimeout = 8000
        }
        val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
        val timings = JSONObject(body).optJSONObject("data")?.optJSONObject("timings") ?: return@withContext emptyList()
        val keys = listOf("Fajr" to "Fajr", "Dhuhr" to "Zuhr", "Asr" to "Asr", "Maghrib" to "Maghrib", "Isha" to "Isha")
        keys.mapNotNull { (apiKey, label) ->
            val raw = timings.optString(apiKey, "")
            val hhmm = raw.take(5)
            if (hhmm.length == 5 && hhmm[2] == ':') {
                PrayerSlot(label, hhmm, format12(hhmm))
            } else null
        }
    }

    suspend fun findNearestMosque(lat: Double, lng: Double, mapsApiKey: String): MosqueSafar? = withContext(Dispatchers.IO) {
        if (mapsApiKey.isBlank()) return@withContext null
        val payload = JSONObject().apply {
            put("includedTypes", JSONArray().put("mosque"))
            put("maxResultCount", 3)
            put("rankPreference", "DISTANCE")
            put("locationRestriction", JSONObject().apply {
                put("circle", JSONObject().apply {
                    put("center", JSONObject().apply {
                        put("latitude", lat)
                        put("longitude", lng)
                    })
                    put("radius", 5000.0)
                })
            })
        }
        val conn = (URL("https://places.googleapis.com/v1/places:searchNearby").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("X-Goog-Api-Key", mapsApiKey)
            setRequestProperty("X-Goog-FieldMask", "places.id,places.displayName,places.shortFormattedAddress,places.location")
            setRequestProperty("X-Goog-Maps-Solution-ID", "gmp_git_agentskills_v1")
            doOutput = true
            connectTimeout = 6000
            readTimeout = 8000
        }
        OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
        if (conn.responseCode !in 200..299) return@withContext null
        val json = JSONObject(BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() })
        val place = json.optJSONArray("places")?.optJSONObject(0) ?: return@withContext null
        val placeId = place.optString("id", "")
        val name = place.optJSONObject("displayName")?.optString("text").orEmpty().ifBlank { "Nearby Masjid" }
        val addr = place.optString("shortFormattedAddress", "")
        val loc = place.optJSONObject("location") ?: return@withContext null
        val destLat = loc.optDouble("latitude", lat)
        val destLng = loc.optDouble("longitude", lng)

        val walk = computeRoute(lat, lng, placeId, destLat, destLng, "WALK", mapsApiKey)
        val drive = computeRoute(lat, lng, placeId, destLat, destLng, "DRIVE", mapsApiKey)
        val distMeters = walk.first ?: drive.first
        val distText = distMeters?.let { if (it < 1000) "\${it} m" else String.format(Locale.US, "%.1f km", it / 1000.0) } ?: ""

        MosqueSafar(
            name = name,
            address = addr,
            lat = destLat,
            lng = destLng,
            distanceText = distText,
            walkText = walk.second.orEmpty(),
            driveText = drive.second.orEmpty()
        )
    }

    private fun computeRoute(
        originLat: Double,
        originLng: Double,
        placeId: String,
        destLat: Double,
        destLng: Double,
        mode: String,
        mapsApiKey: String
    ): Pair<Int?, String?> {
        return try {
            val body = JSONObject().apply {
                put("origin", JSONObject().apply {
                    put("location", JSONObject().apply {
                        put("latLng", JSONObject().apply {
                            put("latitude", originLat)
                            put("longitude", originLng)
                        })
                    })
                })
                put("destination", if (placeId.isNotBlank()) {
                    JSONObject().put("placeId", placeId)
                } else {
                    JSONObject().apply {
                        put("location", JSONObject().apply {
                            put("latLng", JSONObject().apply {
                                put("latitude", destLat)
                                put("longitude", destLng)
                            })
                        })
                    }
                })
                put("travelMode", mode)
                if (mode == "DRIVE") put("routingPreference", "TRAFFIC_AWARE")
            }
            val conn = (URL("https://routes.googleapis.com/directions/v2:computeRoutes").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("X-Goog-Api-Key", mapsApiKey)
                setRequestProperty("X-Goog-FieldMask", "routes.duration,routes.distanceMeters")
                setRequestProperty("X-Goog-Maps-Solution-ID", "gmp_git_agentskills_v1")
                doOutput = true
                connectTimeout = 5000
                readTimeout = 7000
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            if (conn.responseCode !in 200..299) return Pair(null, null)
            val json = JSONObject(BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() })
            val route = json.optJSONArray("routes")?.optJSONObject(0) ?: return Pair(null, null)
            val meters = if (route.has("distanceMeters")) route.optInt("distanceMeters") else null
            val durStr = route.optString("duration", "")
            val secs = durStr.removeSuffix("s").toDoubleOrNull()?.toInt()
            val durText = secs?.let { "\${maxOf(1, (it + 30) / 60)} min" }
            Pair(meters, durText)
        } catch (_: Exception) {
            Pair(null, null)
        }
    }

    suspend fun buildNamazWakeupMessage(context: Context, prayerName: String? = null, prayerTime12: String? = null): Triple<String, Double, Double> {
        val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
        val userName = prefs.getString("user_name", "yaar").orEmpty().ifBlank { "yaar" }
        val mapsApiKey = prefs.getString("maps_api_key", "").orEmpty()
        val nowTime = SimpleDateFormat("h:mm a", Locale.US).format(Date())
        val loc = LocationTracker.getBestLocation(context) ?: return Triple(
            "Uth jao $userName, abhi $nowTime ho rahe hain aur \${prayerName ?: "Namaz"} ka waqt ho gaya hai. GPS on karein taake main nazdeeki Masjid aur safar bhi bata sakoon.",
            0.0, 0.0
        )

        val slots = try { fetchPrayerTimes(loc.latitude, loc.longitude) } catch (_: Exception) { emptyList() }
        val activeSlot = prayerName?.let { p -> slots.find { it.name.equals(p, true) } } ?: slots.firstOrNull()
        val pName = prayerName ?: activeSlot?.name ?: "Namaz"
        val pTime = prayerTime12 ?: activeSlot?.time12 ?: nowTime

        val mosque = try { findNearestMosque(loc.latitude, loc.longitude, mapsApiKey) } catch (_: Exception) { null }
        return if (mosque != null) {
            prefs.edit()
                .putString("last_mosque_lat", mosque.lat.toString())
                .putString("last_mosque_lng", mosque.lng.toString())
                .apply()
            val dist = if (mosque.distanceText.isNotBlank()) "\${mosque.distanceText} door " else ""
            val walk = if (mosque.walkText.isNotBlank()) "paidal sirf \${mosque.walkText}" else "qareeb"
            val drive = if (mosque.driveText.isNotBlank()) " aur drive par \${mosque.driveText}" else ""
            Triple(
                "Uth jao $userName, abhi $nowTime ho rahe hain aur $pName ($pTime) ka waqt ho gaya hai! Aapki live location se sabse qareeb \${mosque.name} hai — $dist$walk ka safar hai$drive.",
                mosque.lat,
                mosque.lng
            )
        } else {
            Triple(
                "Uth jao $userName, abhi $nowTime ho rahe hain aur $pName ($pTime) ka waqt ho gaya hai. Nazdeeki Masjid dekhne ke liye Google Maps API key Settings mein add karein ya Maps khol lein.",
                loc.latitude,
                loc.longitude
            )
        }
    }

    fun openMosqueDirections(context: Context, lat: Double, lng: Double) {
        val uri = if (lat != 0.0 || lng != 0.0) {
            Uri.parse("https://www.google.com/maps/dir/?api=1&destination=$lat,$lng&travelmode=walking")
        } else {
            Uri.parse("https://www.google.com/maps/search/mosque+near+me")
        }
        context.startActivity(Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    }

    private fun format12(hhmm: String): String {
        val parts = hhmm.split(":")
        val h = parts.getOrNull(0)?.toIntOrNull() ?: return hhmm
        val m = parts.getOrNull(1)?.toIntOrNull() ?: 0
        val ampm = if (h >= 12) "PM" else "AM"
        val h12 = if (h % 12 == 0) 12 else h % 12
        return String.format(Locale.US, "%d:%02d %s", h12, m, ampm)
    }
}
`
  );

  pkg.file(
    "automation/AppDetector.kt",
    `package com.aira.assistant.automation

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager

data class InstalledApp(
    val label: String,
    val packageName: String,
    val isSystemApp: Boolean
)

object AppDetector {
    fun getInstalledApps(context: Context, includeSystem: Boolean = false): List<InstalledApp> {
        val pm = context.packageManager
        val packages = pm.getInstalledApplications(PackageManager.GET_META_DATA)
        return packages.mapNotNull { info ->
            val launchable = pm.getLaunchIntentForPackage(info.packageName) != null
            if (!launchable) return@mapNotNull null
            val isSys = (info.flags and ApplicationInfo.FLAG_SYSTEM) != 0
            if (!includeSystem && isSys) return@mapNotNull null
            InstalledApp(
                label = pm.getApplicationLabel(info).toString(),
                packageName = info.packageName,
                isSystemApp = isSys
            )
        }.sortedBy { it.label.lowercase() }
    }

    fun findAppByName(context: Context, query: String): InstalledApp? {
        val target = query.trim().lowercase()
        val apps = getInstalledApps(context, includeSystem = true)
        return apps.firstOrNull { it.label.lowercase() == target }
            ?: apps.firstOrNull { it.label.lowercase().contains(target) }
            ?: apps.firstOrNull { it.packageName.lowercase().contains(target) }
    }

    fun launchApp(context: Context, query: String): Boolean {
        val app = findAppByName(context, query) ?: return false
        val intent = context.packageManager.getLaunchIntentForPackage(app.packageName) ?: return false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return true
    }
}
`
  );

  pkg.file(
    "automation/UiTreeSerializer.kt",
    `package com.aira.assistant.automation

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONArray
import org.json.JSONObject

data class UiNodeMatch(
    val node: AccessibilityNodeInfo,
    val label: String,
    val bounds: Rect,
    val score: Int
)

object UiTreeSerializer {
    fun collectInteractiveNodes(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> {
        if (root == null) return emptyList()
        val results = mutableListOf<AccessibilityNodeInfo>()
        fun walk(node: AccessibilityNodeInfo) {
            if (node.isVisibleToUser && (node.isClickable || node.isLongClickable || node.isEditable)) {
                results.add(node)
            }
            for (i in 0 until node.childCount) {
                node.getChild(i)?.let { walk(it) }
            }
        }
        walk(root)
        return results
    }

    fun findMatchingElements(root: AccessibilityNodeInfo?, query: String): List<UiNodeMatch> {
        if (root == null) return emptyList()
        val q = query.trim().lowercase()
        val matches = mutableListOf<UiNodeMatch>()

        fun walk(node: AccessibilityNodeInfo) {
            if (node.isVisibleToUser) {
                val text = node.text?.toString().orEmpty()
                val desc = node.contentDescription?.toString().orEmpty()
                val hint = node.hintText?.toString().orEmpty()
                val combined = "$text $desc $hint".trim().lowercase()
                if (q.isNotEmpty() && combined.contains(q)) {
                    val rect = Rect()
                    node.getBoundsInScreen(rect)
                    val score = if (text.lowercase() == q || desc.lowercase() == q) 100 else 60
                    matches.add(UiNodeMatch(node, text.ifBlank { desc.ifBlank { hint } }, rect, score))
                }
            }
            for (i in 0 until node.childCount) {
                node.getChild(i)?.let { walk(it) }
            }
        }
        walk(root)
        return matches.sortedByDescending { it.score }
    }

    fun findEditableNode(root: AccessibilityNodeInfo?, targetHint: String): AccessibilityNodeInfo? {
        val nodes = collectInteractiveNodes(root).filter { it.isEditable }
        if (targetHint.isNotBlank()) {
            val q = targetHint.lowercase()
            nodes.firstOrNull {
                val txt = "\${it.text.orEmpty()} \${it.hintText.orEmpty()} \${it.contentDescription.orEmpty()}".lowercase()
                txt.contains(q)
            }?.let { return it }
        }
        return nodes.firstOrNull { it.isFocused } ?: nodes.firstOrNull()
    }

    fun toCompactJson(root: AccessibilityNodeInfo?, limit: Int = 25): String {
        val arr = JSONArray()
        collectInteractiveNodes(root).take(limit).forEach { node ->
            val rect = Rect()
            node.getBoundsInScreen(rect)
            arr.put(JSONObject().apply {
                put("text", node.text?.toString().orEmpty().take(40))
                put("desc", node.contentDescription?.toString().orEmpty().take(40))
                put("editable", node.isEditable)
                put("cx", rect.centerX())
                put("cy", rect.centerY())
            })
        }
        return arr.toString()
    }
}
`
  );

  pkg.file(
    "automation/ActionExecutor.kt",
    `package com.aira.assistant.automation

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Build
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo

object ActionExecutor {
    fun performClick(node: AccessibilityNodeInfo?): Boolean {
        var cur = node
        while (cur != null) {
            if (cur.isClickable) {
                return cur.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }
            cur = cur.parent
        }
        return false
    }

    fun performLongClick(node: AccessibilityNodeInfo?): Boolean {
        var cur = node
        while (cur != null) {
            if (cur.isLongClickable) {
                return cur.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK)
            }
            cur = cur.parent
        }
        return false
    }

    fun typeText(node: AccessibilityNodeInfo?, value: String): Boolean {
        if (node == null) return false
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value)
        }
        return node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun swipe(service: AccessibilityService, direction: String): Boolean {
        val metrics = service.resources.displayMetrics
        val w = metrics.widthPixels.toFloat()
        val h = metrics.heightPixels.toFloat()
        val path = Path()
        when (direction.lowercase()) {
            "left" -> { path.moveTo(w * 0.8f, h * 0.5f); path.lineTo(w * 0.2f, h * 0.5f) }
            "right" -> { path.moveTo(w * 0.2f, h * 0.5f); path.lineTo(w * 0.8f, h * 0.5f) }
            "up" -> { path.moveTo(w * 0.5f, h * 0.75f); path.lineTo(w * 0.5f, h * 0.25f) }
            else -> { path.moveTo(w * 0.5f, h * 0.25f); path.lineTo(w * 0.5f, h * 0.75f) }
        }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 260))
            .build()
        return service.dispatchGesture(gesture, null, null)
    }

    fun performGlobal(service: AccessibilityService, kind: String): Boolean {
        val actionId = when (kind.lowercase()) {
            "home" -> AccessibilityService.GLOBAL_ACTION_HOME
            "back" -> AccessibilityService.GLOBAL_ACTION_BACK
            "recents" -> AccessibilityService.GLOBAL_ACTION_RECENTS
            "notifications" -> AccessibilityService.GLOBAL_ACTION_NOTIFICATIONS
            "quick_settings" -> AccessibilityService.GLOBAL_ACTION_QUICK_SETTINGS
            "lock" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    AccessibilityService.GLOBAL_ACTION_LOCK_SCREEN
                } else {
                    return false
                }
            }
            else -> return false
        }
        return service.performGlobalAction(actionId)
    }
}
`
  );

  pkg.file(
    "automation/SystemDiagnostics.kt",
    `package com.aira.assistant.automation

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

object SystemDiagnostics {
    fun getBatteryPercent(context: Context): Int {
        val statusIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = statusIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = statusIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        return if (level >= 0 && scale > 0) (level * 100) / scale else -1
    }

    fun getBatterySummary(context: Context): String {
        val statusIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val status = statusIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val pct = getBatteryPercent(context)
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
        return if (pct >= 0) "$pct% (\${if (charging) "Charging" else "On Battery"})" else "Unknown"
    }

    fun getMemorySummary(context: Context): String {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val info = ActivityManager.MemoryInfo()
        am.getMemoryInfo(info)
        val availMb = info.availMem / (1024 * 1024)
        val totalMb = info.totalMem / (1024 * 1024)
        return "\${availMb}MB free / \${totalMb}MB total"
    }

    fun getDayPeriod(): String {
        val hr = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        return when {
            hr in 5..11 -> "Subah / Morning"
            hr in 12..16 -> "Dopehar / Afternoon"
            hr in 17..20 -> "Shaam / Evening"
            else -> "Raat / Night"
        }
    }

    fun getFormattedClockAndDate(): String {
        val now = SimpleDateFormat("EEEE, MMM d, yyyy · hh:mm a", Locale.getDefault()).format(Date())
        return "$now (\${getDayPeriod()})"
    }

    fun buildDeviceContext(
        context: Context,
        activePackage: String,
        screenUiJson: String,
        remindersCount: Int,
        notesCount: Int
    ): String {
        val fullTime = SimpleDateFormat("EEEE, MMMM d, yyyy, hh:mm a", Locale.US).format(Date())
        val tzId = TimeZone.getDefault().id
        val gps = LocationTracker.getBestLocationSummary(context)
        return """
Exact Local Day, Date & Time: $fullTime ($tzId) — Period: \${getDayPeriod()}
Live GPS: $gps
Battery: \${getBatterySummary(context)}
RAM: \${getMemorySummary(context)}
Foreground App: \${activePackage.ifBlank { "Unknown" }}
Saved Reminders: $remindersCount | Autonomous Notes: $notesCount
Visible Interactive UI Nodes: $screenUiJson
""".trimIndent()
    }
}
`
  );

  pkg.file(
    "automation/AutomationManager.kt",
    `package com.aira.assistant.automation

import android.Manifest
import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.AlarmClock
import android.provider.Settings
import android.telecom.TelecomManager
import androidx.core.content.ContextCompat
import com.aira.assistant.ai.AgentStep
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay

object AutomationManager {
    private var serviceRef: AccessibilityService? = null
    @Volatile
    var lastForegroundPackage: String = ""
        private set
    @Volatile
    var lastNotificationSummary: String = ""
        private set

    fun attachService(service: AccessibilityService?) {
        serviceRef = service
    }

    fun updateForegroundPackage(pkg: String) {
        if (pkg.isNotBlank()) lastForegroundPackage = pkg
    }

    fun updateNotificationSummary(summary: String) {
        if (summary.isNotBlank()) lastNotificationSummary = summary
    }

    fun getLiveContext(context: Context): String {
        val root = serviceRef?.rootInActiveWindow
        val uiJson = UiTreeSerializer.toCompactJson(root)
        val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
        val reminders = prefs.getStringSet("reminders_set", emptySet())?.size ?: 0
        val notes = prefs.getStringSet("notes_set", emptySet())?.size ?: 0
        return SystemDiagnostics.buildDeviceContext(context, lastForegroundPackage, uiJson, reminders, notes)
    }

    suspend fun executeSteps(
        context: Context,
        steps: List<AgentStep>,
        primePhone: String,
        onVoiceStateChange: (Boolean) -> Unit
    ): List<String> = coroutineScope {
        val logs = mutableListOf<String>()
        val hasUiSequence = steps.any {
            it.action.uppercase() in setOf("CLICK_UI", "LONG_PRESS_UI", "TYPE_UI", "SWIPE")
        }
        if (hasUiSequence) {
            for (step in steps) {
                val note = executeSingleStep(context, step, primePhone, onVoiceStateChange)
                if (note.isNotBlank()) logs.add(note)
                if (steps.size > 1) delay(480)
            }
        } else {
            // Execute independent tasks concurrently in parallel!
            val results = steps.map { step ->
                async(Dispatchers.Default) {
                    executeSingleStep(context, step, primePhone, onVoiceStateChange)
                }
            }.awaitAll()
            logs.addAll(results.filter { it.isNotBlank() })
        }
        logs
    }

    @SuppressLint("MissingPermission")
    private suspend fun executeSingleStep(
        context: Context,
        step: AgentStep,
        primePhone: String,
        onVoiceStateChange: (Boolean) -> Unit
    ): String {
        val target = step.target.trim()
        val value = step.value.trim()

        return when (step.action.uppercase()) {
            "SILENCE_VOICE" -> {
                onVoiceStateChange(true)
                "Silent listening (Chup) active."
            }
            "RESUME_VOICE" -> {
                onVoiceStateChange(false)
                "Aira voice resumed."
            }
            "OPEN_APP" -> {
                if (AppDetector.launchApp(context, target)) "Opened $target"
                else "App '$target' not found"
            }
            "CLICK_UI" -> {
                val root = serviceRef?.rootInActiveWindow
                val match = UiTreeSerializer.findMatchingElements(root, target).firstOrNull()
                if (match != null && ActionExecutor.performClick(match.node)) "Tapped '\${match.label}'"
                else "Could not locate '$target' on screen"
            }
            "LONG_PRESS_UI" -> {
                val root = serviceRef?.rootInActiveWindow
                val match = UiTreeSerializer.findMatchingElements(root, target).firstOrNull()
                if (match != null && ActionExecutor.performLongClick(match.node)) "Long-pressed '\${match.label}'"
                else "Could not long-press '$target'"
            }
            "TYPE_UI" -> {
                val root = serviceRef?.rootInActiveWindow
                val inputNode = UiTreeSerializer.findEditableNode(root, target)
                if (ActionExecutor.typeText(inputNode, value)) "Typed text"
                else "No editable field found on screen"
            }
            "SWIPE" -> {
                val svc = serviceRef ?: return "Enable Accessibility Service for gestures"
                if (ActionExecutor.swipe(svc, target)) "Swiped $target" else "Swipe failed"
            }
            "GLOBAL_ACTION" -> {
                val svc = serviceRef ?: return "Enable Accessibility Service for navigation"
                if (ActionExecutor.performGlobal(svc, target)) "Executed $target" else "Global action failed"
            }
            "TORCH" -> {
                try {
                    val enable = !target.equals("off", ignoreCase = true)
                    val cm = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
                    val camId = cm.cameraIdList.firstOrNull()
                    if (camId != null) {
                        cm.setTorchMode(camId, enable)
                        if (enable) "Flashlight on" else "Flashlight off"
                    } else "No flash available"
                } catch (_: Exception) {
                    "Flashlight toggle failed"
                }
            }
            "VOLUME" -> {
                val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
                val dir = when (target.lowercase()) {
                    "up" -> AudioManager.ADJUST_RAISE
                    "mute" -> AudioManager.ADJUST_MUTE
                    else -> AudioManager.ADJUST_LOWER
                }
                audio.adjustVolume(dir, AudioManager.FLAG_SHOW_UI)
                "Volume adjusted ($target)"
            }
            "OPEN_SETTINGS" -> {
                val action = when (target.lowercase()) {
                    "wifi" -> Settings.ACTION_WIFI_SETTINGS
                    "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
                    "display" -> Settings.ACTION_DISPLAY_SETTINGS
                    "assistant" -> Settings.ACTION_VOICE_INPUT_SETTINGS
                    else -> Settings.ACTION_SETTINGS
                }
                context.startActivity(Intent(action).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
                "Opened $target settings"
            }
            "DIAL_PRIME" -> {
                if (primePhone.isBlank()) "Save Prime Contact number in Settings first"
                else {
                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$primePhone")).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    })
                    "Dialing Prime Contact"
                }
            }
            "DIAL_NUMBER" -> {
                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$target")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                })
                "Dialing $target"
            }
            "ANSWER_CALL" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                    ContextCompat.checkSelfPermission(context, Manifest.permission.ANSWER_PHONE_CALLS) == PackageManager.PERMISSION_GRANTED
                ) {
                    val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                    tm?.acceptRingingCall()
                    "Answered incoming call"
                } else {
                    "Grant Answer Phone Calls permission first"
                }
            }
            "END_CALL" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                    ContextCompat.checkSelfPermission(context, Manifest.permission.ANSWER_PHONE_CALLS) == PackageManager.PERMISSION_GRANTED
                ) {
                    val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                    @Suppress("DEPRECATION")
                    tm?.endCall()
                    "Ended call"
                } else {
                    "End call unavailable on this Android version"
                }
            }
            "SEND_SMS" -> {
                val sms = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$target")).apply {
                    putExtra("sms_body", value)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(sms)
                "Prepared SMS"
            }
            "WHATSAPP_MSG" -> {
                val cleanPhone = target.replace(Regex("[^0-9]"), "")
                val uri = if (cleanPhone.isNotEmpty()) {
                    Uri.parse("https://wa.me/$cleanPhone?text=\${Uri.encode(value)}")
                } else {
                    Uri.parse("https://wa.me/?text=\${Uri.encode(value)}")
                }
                context.startActivity(Intent(Intent.ACTION_VIEW, uri).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                })
                "Opened WhatsApp message"
            }
            "OPEN_URL" -> {
                val safeUrl = if (target.startsWith("http://") || target.startsWith("https://")) target else "https://$target"
                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                })
                "Opened URL"
            }
            "WEB_SEARCH" -> {
                val intent = Intent(Intent.ACTION_WEB_SEARCH).apply {
                    putExtra(SearchManager.QUERY, target)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
                "Searched web for $target"
            }
            "SET_ALARM" -> {
                val parts = target.split(":")
                val hr = parts.getOrNull(0)?.toIntOrNull() ?: 8
                val min = parts.getOrNull(1)?.toIntOrNull() ?: 0
                val alarm = Intent(AlarmClock.ACTION_SET_ALARM).apply {
                    putExtra(AlarmClock.EXTRA_HOUR, hr)
                    putExtra(AlarmClock.EXTRA_MINUTES, min)
                    putExtra(AlarmClock.EXTRA_MESSAGE, value.ifBlank { "Aira Alarm" })
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(alarm)
                "Alarm set for $hr:$min"
            }
            "SET_TIMER" -> {
                val secs = target.toIntOrNull() ?: 60
                val timer = Intent(AlarmClock.ACTION_SET_TIMER).apply {
                    putExtra(AlarmClock.EXTRA_LENGTH, secs)
                    putExtra(AlarmClock.EXTRA_MESSAGE, value.ifBlank { "Aira Timer" })
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(timer)
                "Timer set for \${secs}s"
            }
            "SYSTEM_DIAGNOSTICS" -> {
                "Battery: \${SystemDiagnostics.getBatterySummary(context)} | RAM: \${SystemDiagnostics.getMemorySummary(context)} | \${LocationTracker.getBestLocationSummary(context)}"
            }
            "FIND_NEARBY_MOSQUES" -> {
                val res = NamazAndMosqueManager.buildNamazWakeupMessage(context)
                res.first
            }
            "OPEN_MOSQUE_MAP" -> {
                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val lat = prefs.getString("last_mosque_lat", "0")?.toDoubleOrNull() ?: 0.0
                val lng = prefs.getString("last_mosque_lng", "0")?.toDoubleOrNull() ?: 0.0
                NamazAndMosqueManager.openMosqueDirections(context, lat, lng)
                "Opened nearest Masjid directions in Google Maps"
            }
            "CREATE_NOTE" -> {
                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val existing = prefs.getStringSet("notes_set", emptySet())?.toMutableSet() ?: mutableSetOf()
                val title = target.ifBlank { "Aira Note" }
                val body = value.ifBlank { title }
                existing.add("$title: $body")
                prefs.edit().putStringSet("notes_set", existing).apply()
                "Saved note '$title'"
            }
            "LIST_NOTES" -> {
                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val items = prefs.getStringSet("notes_set", emptySet()).orEmpty()
                if (items.isEmpty()) "No saved notes yet" else "Notes: \${items.joinToString(" | ")}"
            }
            "SAVE_REMINDER" -> {
                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val existing = prefs.getStringSet("reminders_set", emptySet())?.toMutableSet() ?: mutableSetOf()
                if (value.isNotBlank()) existing.add(value)
                prefs.edit().putStringSet("reminders_set", existing).apply()
                "Saved reminder"
            }
            "LIST_REMINDERS" -> {
                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val items = prefs.getStringSet("reminders_set", emptySet()).orEmpty()
                if (items.isEmpty()) "No saved reminders" else "Reminders: \${items.joinToString("; ")}"
            }
            else -> ""
        }
    }
}
`
  );

  pkg.file(
    "service/AiraAccessibilityService.kt",
    `package com.aira.assistant.service

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.aira.assistant.automation.AutomationManager

class AiraAccessibilityService : AccessibilityService() {
    override fun onServiceConnected() {
        super.onServiceConnected()
        AutomationManager.attachService(this)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString().orEmpty()
        if (pkg.isNotBlank() && pkg != packageName) {
            AutomationManager.updateForegroundPackage(pkg)
        }
        if (event?.eventType == AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED) {
            val msg = event.text?.joinToString(" ").orEmpty()
            if (msg.isNotBlank()) {
                AutomationManager.updateNotificationSummary(msg.take(160))
            }
        }
    }

    override fun onInterrupt() {
        AutomationManager.attachService(null)
    }

    override fun onDestroy() {
        AutomationManager.attachService(null)
        super.onDestroy()
    }
}
`
  );

  pkg.file(
    "service/AiraBackgroundService.kt",
    `package com.aira.assistant.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.aira.assistant.R
import com.aira.assistant.automation.AutomationManager
import com.aira.assistant.automation.LocationTracker
import com.aira.assistant.automation.NamazAndMosqueManager
import com.aira.assistant.automation.SystemDiagnostics
import com.aira.assistant.ui.main.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AiraBackgroundService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var lastLowBatteryAlerted = false

    private val monitorRunnable = object : Runnable {
        override fun run() {
            val pct = SystemDiagnostics.getBatteryPercent(this@AiraBackgroundService)
            if (pct in 1..15 && !lastLowBatteryAlerted) {
                lastLowBatteryAlerted = true
                postProactiveAlert(
                    "Battery Low ($pct%)",
                    "Aira notice: Battery kam hai, charger connect kar lein."
                )
            } else if (pct > 25) {
                lastLowBatteryAlerted = false
            }

            // Refresh context, reminders & location silently in background every 60s
            val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
            val savedReminders = prefs.getStringSet("reminders_set", emptySet()).orEmpty()
            if (savedReminders.isNotEmpty() && !prefs.getBoolean("reminders_notified", false)) {
                postProactiveAlert(
                    "Aira Active Reminders (\${savedReminders.size})",
                    savedReminders.firstOrNull().orEmpty()
                )
                prefs.edit().putBoolean("reminders_notified", true).apply()
            }

            AutomationManager.getLiveContext(this@AiraBackgroundService)
            val loc = LocationTracker.getBestLocation(this@AiraBackgroundService)

            // Automatic Namaz Wake-Up check
            if (loc != null && prefs.getBoolean("namaz_auto_wake", true)) {
                serviceScope.launch {
                    try {
                        val slots = NamazAndMosqueManager.fetchPrayerTimes(loc.latitude, loc.longitude)
                        val nowHHmm = SimpleDateFormat("HH:mm", Locale.US).format(Date())
                        val todayKey = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                        for (slot in slots) {
                            if (slot.time24 == nowHHmm) {
                                val firedKey = "namaz_fired_\${todayKey}_\${slot.name}"
                                if (!prefs.getBoolean(firedKey, false)) {
                                    prefs.edit().putBoolean(firedKey, true).apply()
                                    val wake = NamazAndMosqueManager.buildNamazWakeupMessage(
                                        this@AiraBackgroundService,
                                        slot.name,
                                        slot.time12
                                    )
                                    postProactiveAlert("\${slot.name} Namaz Time", wake.first)
                                    sendBroadcast(Intent(NamazAndMosqueManager.ACTION_NAMAZ_WAKEUP).apply {
                                        setPackage(packageName)
                                        putExtra(NamazAndMosqueManager.EXTRA_WAKE_MESSAGE, wake.first)
                                        putExtra(NamazAndMosqueManager.EXTRA_MOSQUE_LAT, wake.second)
                                        putExtra(NamazAndMosqueManager.EXTRA_MOSQUE_LNG, wake.third)
                                    })
                                }
                                break
                            }
                        }
                    } catch (_: Exception) {
                        // Ignore background network errors
                    }
                }
            }

            handler.postDelayed(this, 60_000L)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        createNotificationChannel()
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Aira Intelligence Active")
            .setContentText("Monitoring Namaz times, live location, battery & calls autonomously")
            .setSmallIcon(R.drawable.ic_aira_orb)
            .setContentIntent(openIntent)
            .setOngoing(true)
            .build()

        startForeground(101, notification)
        handler.removeCallbacks(monitorRunnable)
        handler.postDelayed(monitorRunnable, 5_000L)
        return START_STICKY
    }

    private fun postProactiveAlert(title: String, message: String) {
        val mgr = getSystemService(NotificationManager::class.java)
        val openIntent = PendingIntent.getActivity(
            this,
            1,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )
        val alert = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setSmallIcon(R.drawable.ic_aira_orb)
            .setContentIntent(openIntent)
            .setAutoCancel(true)
            .build()
        mgr.notify(102, alert)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Aira Background Intelligence",
                NotificationManager.IMPORTANCE_DEFAULT
            )
            val mgr = getSystemService(NotificationManager::class.java)
            mgr.createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        handler.removeCallbacks(monitorRunnable)
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "aira_bg_channel"
    }
}
`
  );

  pkg.file(
    "service/CallMonitorService.kt",
    `package com.aira.assistant.service

import android.app.Service
import android.content.Intent
import android.os.IBinder

class CallMonitorService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null
}
`
  );

  pkg.file(
    "service/CallStateReceiver.kt",
    `package com.aira.assistant.service

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telecom.TelecomManager
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat

object AiraCallState {
    const val ACTION_CALL_EVENT = "com.aira.assistant.CALL_EVENT"
    const val EXTRA_CALL_PHASE = "call_phase"
    const val EXTRA_CALL_NUMBER = "call_number"

    @Volatile var isRinging: Boolean = false
    @Volatile var isAiraHandlingCall: Boolean = false
    @Volatile var isUserInCall: Boolean = false
    @Volatile var lastCallerNumber: String = ""
}

class CallStateReceiver : BroadcastReceiver() {

    companion object {
        private val handler = Handler(Looper.getMainLooper())
        private var autoAnswerRunnable: Runnable? = null
    }

    @SuppressLint("MissingPermission")
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
        @Suppress("DEPRECATION")
        val number = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER).orEmpty()
        if (number.isNotBlank()) {
            AiraCallState.lastCallerNumber = number
        }

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                AiraCallState.isRinging = true
                AiraCallState.isAiraHandlingCall = false
                AiraCallState.isUserInCall = false
                emitCallEvent(context, "RINGING", AiraCallState.lastCallerNumber)

                val prefs = context.getSharedPreferences("aira_prefs", Context.MODE_PRIVATE)
                val autoAnswer = prefs.getBoolean("auto_answer_calls", false)
                if (autoAnswer) {
                    autoAnswerRunnable?.let { handler.removeCallbacks(it) }
                    autoAnswerRunnable = Runnable {
                        if (AiraCallState.isRinging && !AiraCallState.isUserInCall) {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                                ContextCompat.checkSelfPermission(context, Manifest.permission.ANSWER_PHONE_CALLS) == PackageManager.PERMISSION_GRANTED
                            ) {
                                try {
                                    AiraCallState.isAiraHandlingCall = true
                                    val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                                    tm?.acceptRingingCall()
                                    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                                    @Suppress("DEPRECATION")
                                    audio?.isSpeakerphoneOn = true
                                    emitCallEvent(context, "AIRA_ANSWERED", AiraCallState.lastCallerNumber)
                                } catch (_: Exception) {
                                    AiraCallState.isAiraHandlingCall = false
                                }
                            }
                        }
                    }
                    handler.postDelayed(autoAnswerRunnable!!, 3200L)
                }
            }

            TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                autoAnswerRunnable?.let { handler.removeCallbacks(it) }
                AiraCallState.isRinging = false
                if (!AiraCallState.isAiraHandlingCall) {
                    // User picked up manually — Aira must immediately stay silent ("chup")
                    AiraCallState.isUserInCall = true
                    emitCallEvent(context, "USER_PICKED_UP", AiraCallState.lastCallerNumber)
                }
            }

            TelephonyManager.EXTRA_STATE_IDLE -> {
                autoAnswerRunnable?.let { handler.removeCallbacks(it) }
                if (AiraCallState.isAiraHandlingCall) {
                    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                    @Suppress("DEPRECATION")
                    audio?.isSpeakerphoneOn = false
                }
                AiraCallState.isRinging = false
                AiraCallState.isAiraHandlingCall = false
                AiraCallState.isUserInCall = false
                emitCallEvent(context, "IDLE", "")
            }
        }
    }

    private fun emitCallEvent(context: Context, phase: String, number: String) {
        val broadcast = Intent(AiraCallState.ACTION_CALL_EVENT).apply {
            setPackage(context.packageName)
            putExtra(AiraCallState.EXTRA_CALL_PHASE, phase)
            putExtra(AiraCallState.EXTRA_CALL_NUMBER, number)
        }
        context.sendBroadcast(broadcast)
    }
}
`
  );

  pkg.file(
    "service/AiraOverlayService.kt",
    `package com.aira.assistant.service

import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.ImageView
import com.aira.assistant.R
import com.aira.assistant.ui.main.MainActivity

class AiraOverlayService : Service() {
    private var windowManager: WindowManager? = null
    private var orbView: ImageView? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val view = ImageView(this).apply {
            setImageResource(R.drawable.ic_aira_orb)
        }

        val params = WindowManager.LayoutParams(
            136,
            136,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 40
            y = 260
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        view.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX + (event.rawX - touchX).toInt()
                    params.y = initialY + (event.rawY - touchY).toInt()
                    windowManager?.updateViewLayout(view, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (kotlin.math.abs(event.rawX - touchX) < 12f && kotlin.math.abs(event.rawY - touchY) < 12f) {
                        val openMain = Intent(this, MainActivity::class.java).apply {
                            action = Intent.ACTION_VOICE_COMMAND
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        }
                        startActivity(openMain)
                    }
                    true
                }
                else -> false
            }
        }

        orbView = view
        windowManager?.addView(view, params)
    }

    override fun onDestroy() {
        orbView?.let { windowManager?.removeView(it) }
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
`
  );

  pkg.file(
    "service/BootReceiver.kt",
    `package com.aira.assistant.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            ContextCompat.startForegroundService(
                context,
                Intent(context, AiraBackgroundService::class.java)
            )
        }
    }
}
`
  );

  pkg.file(
    "ui/main/OrbAnimationView.kt",
    `package com.aira.assistant.ui.main

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import kotlin.math.sin

class OrbAnimationView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 4.5f
        color = Color.parseColor("#FF1744")
    }
    private val auraPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val corePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        color = Color.parseColor("#FF1744")
    }
    private var phase = 0f
    private var amplitude = 0.25f

    fun setEnergy(level: Float) {
        amplitude = level.coerceIn(0.12f, 1f)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val cx = width / 2f
        val cy = height / 2f
        val maxR = minOf(width, height) * 0.48f
        val baseR = minOf(width, height) * 0.24f

        auraPaint.shader = RadialGradient(
            cx,
            cy,
            maxR,
            intArrayOf(
                Color.argb((110 * amplitude).toInt().coerceIn(35, 160), 255, 23, 68),
                Color.argb(0, 255, 23, 68)
            ),
            null,
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, maxR, auraPaint)
        canvas.drawCircle(cx, cy, baseR, corePaint)

        for (i in 1..3) {
            ringPaint.alpha = (200 / i)
            val pulse = sin(phase + i) * 14f * amplitude
            canvas.drawCircle(cx, cy, baseR + i * 15f + pulse, ringPaint)
        }
        phase += 0.085f
        postInvalidateDelayed(32)
    }
}
`
  );

  pkg.file(
    "ui/main/WaveformView.kt",
    `package com.aira.assistant.ui.main

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

class WaveformView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    private val barPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        color = Color.parseColor("#FF1744")
    }
    private val rect = RectF()
    private val barCount = 24
    private var energy = 0.2f
    private var phase = 0f

    fun setEnergy(level: Float) {
        energy = level.coerceIn(0.12f, 1f)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val totalW = width.toFloat()
        val totalH = height.toFloat()
        if (totalW <= 0f || totalH <= 0f) return

        val slot = totalW / barCount
        val barW = slot * 0.52f
        val cy = totalH / 2f

        for (i in 0 until barCount) {
            val centerFactor = 1f - abs(i - (barCount - 1) / 2f) / (barCount / 2f) * 0.5f
            val wave = 0.5f + 0.5f * sin(phase * 1.8f + i * 0.55f) * cos(phase * 0.7f - i * 0.3f)
            val barH = maxOf(6f, totalH * (0.18f + 0.78f * energy * wave) * centerFactor)
            val left = i * slot + (slot - barW) / 2f
            barPaint.alpha = (130 + (125 * wave)).toInt().coerceIn(90, 255)
            rect.set(left, cy - barH / 2f, left + barW, cy + barH / 2f)
            canvas.drawRoundRect(rect, barW / 2f, barW / 2f, barPaint)
        }
        phase += 0.14f + energy * 0.12f
        postInvalidateDelayed(36)
    }
}
`
  );

  pkg.file(
    "ui/main/ChatAdapter.kt",
    `package com.aira.assistant.ui.main

import android.view.Gravity
import android.view.LayoutInflater
import android.view.ViewGroup
import android.widget.LinearLayout
import androidx.recyclerview.widget.RecyclerView
import com.aira.assistant.R
import com.aira.assistant.ai.ChatTurn
import com.aira.assistant.databinding.ItemMessageBinding

class ChatAdapter(
    private val items: MutableList<ChatTurn> = mutableListOf()
) : RecyclerView.Adapter<ChatAdapter.Holder>() {

    inner class Holder(val binding: ItemMessageBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemMessageBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return Holder(binding)
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = items[position]
        val params = holder.binding.tvMessage.layoutParams as LinearLayout.LayoutParams
        params.gravity = if (item.isUser) Gravity.END else Gravity.START
        holder.binding.tvMessage.layoutParams = params
        holder.binding.tvMessage.setBackgroundResource(
            if (item.isUser) R.drawable.bg_bubble_user else R.drawable.bg_bubble_aira
        )
        val prefix = if (!item.imageBase64.isNullOrBlank()) "[Screenshot] " else ""
        holder.binding.tvMessage.text = prefix + item.text
    }

    fun addItem(turn: ChatTurn) {
        items.add(turn)
        notifyItemInserted(items.size - 1)
    }
}
`
  );

  pkg.file(
    "ui/main/MainActivity.kt",
    `package com.aira.assistant.ui.main

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.View
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import com.aira.assistant.ai.ChatTurn
import com.aira.assistant.ai.GeminiClient
import com.aira.assistant.ai.VoiceControlKeywords
import com.aira.assistant.automation.AutomationManager
import com.aira.assistant.automation.NamazAndMosqueManager
import com.aira.assistant.automation.SystemDiagnostics
import com.aira.assistant.databinding.ActivityMainBinding
import com.aira.assistant.service.AiraCallState
import com.aira.assistant.ui.settings.SettingsActivity
import kotlinx.coroutines.launch
import java.io.File
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var adapter: ChatAdapter
    private val history = mutableListOf<ChatTurn>()
    private var fallbackTts: TextToSpeech? = null
    private var mediaPlayer: MediaPlayer? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private var isHandsFreeListening = false
    private var isVoiceOutputMuted = false
    private var isCallSilenced = false
    private var pendingImageBase64: String? = null
    private var pendingImageMime: String? = null

    private val clockRunnable = object : Runnable {
        override fun run() {
            refreshHeaderMetadata()
            mainHandler.postDelayed(this, 15_000L)
        }
    }

    private val callEventReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action != AiraCallState.ACTION_CALL_EVENT) return
            val phase = intent.getStringExtra(AiraCallState.EXTRA_CALL_PHASE).orEmpty()
            val num = intent.getStringExtra(AiraCallState.EXTRA_CALL_NUMBER).orEmpty()
            val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
            val apiKey = prefs.getString("api_key", "").orEmpty()
            val voiceName = prefs.getString("voice_name", "Zephyr").orEmpty()
            val callerLabel = num.ifBlank { "Unknown caller" }

            when (phase) {
                "RINGING" -> {
                    if (!isVoiceOutputMuted && !isCallSilenced) {
                        speakWithGeminiVoice(apiKey, "$callerLabel ka call aa raha hai.", voiceName)
                    }
                }
                "USER_PICKED_UP" -> {
                    // User picked up manually -> Aira immediately goes completely silent
                    isCallSilenced = true
                    stopAllAudio()
                    binding.tvStateLabel.text = "Call Active — Aira Silent (Chup)"
                }
                "AIRA_ANSWERED" -> {
                    val userName = prefs.getString("user_name", "Sir").orEmpty().ifBlank { "Sir" }
                    val msg = "Assalam o Alaikum, main Aira bol rahi hoon, $userName ki assistant. Batayein main kya paigham note kar loon?"
                    val turn = ChatTurn(isUser = false, text = "[Auto-Answered Call] $msg")
                    history.add(turn)
                    adapter.addItem(turn)
                    binding.rvChat.scrollToPosition(adapter.itemCount - 1)
                    if (!isVoiceOutputMuted) {
                        speakWithGeminiVoice(apiKey, msg, voiceName)
                    }
                }
                "IDLE" -> {
                    isCallSilenced = false
                    updateStateLabel()
                }
            }
        }
    }

    private val namazWakeReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action != NamazAndMosqueManager.ACTION_NAMAZ_WAKEUP) return
            val msg = intent.getStringExtra(NamazAndMosqueManager.EXTRA_WAKE_MESSAGE).orEmpty()
            if (msg.isBlank()) return
            // Automatically wake Aira out of silent mode at Namaz time
            setVoiceMuted(false)
            isCallSilenced = false
            val turn = ChatTurn(isUser = false, text = "[Namaz Wake-Up] $msg")
            history.add(turn)
            adapter.addItem(turn)
            binding.rvChat.scrollToPosition(adapter.itemCount - 1)
            val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
            val apiKey = prefs.getString("api_key", "").orEmpty()
            val voiceName = prefs.getString("voice_name", "Zephyr").orEmpty()
            speakWithGeminiVoice(apiKey, msg, voiceName)
        }
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        if (results[Manifest.permission.RECORD_AUDIO] == true) {
            startContinuousListening()
        } else {
            Toast.makeText(this, "Microphone permission is needed for Voice-First mode", Toast.LENGTH_SHORT).show()
        }
    }

    private val imagePicker = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        contentResolver.openInputStream(uri)?.use { stream ->
            val bytes = stream.readBytes()
            pendingImageBase64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
            pendingImageMime = contentResolver.getType(uri) ?: "image/jpeg"
            binding.tvAttachmentBadge.text = "Screenshot attached"
            binding.tvAttachmentBadge.visibility = View.VISIBLE
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        adapter = ChatAdapter()
        binding.rvChat.layoutManager = LinearLayoutManager(this)
        binding.rvChat.adapter = adapter

        refreshHeaderMetadata()
        mainHandler.postDelayed(clockRunnable, 15_000L)

        val welcome = ChatTurn(
            isUser = false,
            text = "Assalam o Alaikum! Main Aira hoon — Voice-First mode active hai. Boliye kya madad karoon? ('chup' bolne par chup ho jaungi, aur 'Aira' bolne par dobara jawab doongi.)"
        )
        history.add(welcome)
        adapter.addItem(welcome)

        fallbackTts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                fallbackTts?.language = Locale.US
            }
        }

        val filter = IntentFilter(AiraCallState.ACTION_CALL_EVENT)
        val namazFilter = IntentFilter(NamazAndMosqueManager.ACTION_NAMAZ_WAKEUP)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(callEventReceiver, filter, RECEIVER_NOT_EXPORTED)
            registerReceiver(namazWakeReceiver, namazFilter, RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(callEventReceiver, filter)
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(namazWakeReceiver, namazFilter)
        }

        binding.btnSettings.setOnClickListener {
            startActivity(Intent(this, SettingsActivity::class.java))
        }

        binding.btnToggleVoiceOutput.setOnClickListener {
            setVoiceMuted(!isVoiceOutputMuted)
        }

        binding.btnAttachImage.setOnClickListener {
            imagePicker.launch("image/*")
        }

        binding.btnSend.setOnClickListener {
            val text = binding.etPrompt.text.toString().trim()
            if (text.isNotEmpty() || pendingImageBase64 != null) {
                binding.etPrompt.text.clear()
                handlePrompt(text)
            }
        }

        binding.btnMic.setOnClickListener {
            if (isHandsFreeListening) {
                stopContinuousListening()
            } else {
                requestVoiceFirstPermissions()
            }
        }

        // Voice-First Default on Launch
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            startContinuousListening()
        } else {
            requestVoiceFirstPermissions()
        }

        handleAssistantIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        refreshHeaderMetadata()
    }

    private fun refreshHeaderMetadata() {
        binding.tvClockDate.text = SystemDiagnostics.getFormattedClockAndDate()
        val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
        val primeName = prefs.getString("prime_name", "").orEmpty().trim()
        if (primeName.isNotEmpty()) {
            binding.tvPrimeBadge.text = "Prime: $primeName"
            binding.tvPrimeBadge.visibility = View.VISIBLE
        } else {
            binding.tvPrimeBadge.visibility = View.GONE
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAssistantIntent(intent)
    }

    private fun handleAssistantIntent(intent: Intent?) {
        val action = intent?.action ?: return
        if (action == Intent.ACTION_ASSIST || action == Intent.ACTION_VOICE_COMMAND) {
            setVoiceMuted(false)
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                startContinuousListening()
            }
        }
    }

    private fun requestVoiceFirstPermissions() {
        val needed = mutableListOf(
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.CALL_PHONE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            needed.add(Manifest.permission.ANSWER_PHONE_CALLS)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        val missing = needed.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            startContinuousListening()
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateStateLabel() {
        binding.tvStateLabel.text = when {
            isCallSilenced -> "Call Active — Aira Silent"
            isVoiceOutputMuted && isHandsFreeListening -> "Silent Listening (Chup) — Say 'Aira' to wake"
            isVoiceOutputMuted -> "Voice Muted"
            isHandsFreeListening -> "Voice-First Live"
            else -> "Aira Ready"
        }
        binding.auraEdgeView.alpha = if (isHandsFreeListening && !isVoiceOutputMuted && !isCallSilenced) 0.72f else 0.2f
    }

    private fun setVoiceMuted(muted: Boolean) {
        isVoiceOutputMuted = muted
        if (muted) stopAllAudio()
        updateStateLabel()
    }

    private fun setVisualEnergy(level: Float) {
        binding.airaOrb.setEnergy(level)
        binding.waveformView.setEnergy(level)
    }

    private fun stopAllAudio() {
        try {
            mediaPlayer?.stop()
            mediaPlayer?.release()
            mediaPlayer = null
        } catch (_: Exception) {
            mediaPlayer = null
        }
        fallbackTts?.stop()
        setVisualEnergy(0.22f)
    }

    private fun startContinuousListening() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Toast.makeText(this, "Speech recognition unavailable on this device", Toast.LENGTH_SHORT).show()
            return
        }
        if (isHandsFreeListening) return
        isHandsFreeListening = true
        updateStateLabel()
        scheduleListenCycle()
    }

    private fun stopContinuousListening() {
        isHandsFreeListening = false
        speechRecognizer?.destroy()
        speechRecognizer = null
        updateStateLabel()
        setVisualEnergy(0.2f)
    }

    private fun scheduleListenCycle() {
        if (!isHandsFreeListening) return
        mainHandler.post {
            speechRecognizer?.destroy()
            val recognizer = SpeechRecognizer.createSpeechRecognizer(this)
            speechRecognizer = recognizer

            recognizer.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    setVisualEnergy(0.45f)
                }
                override fun onBeginningOfSpeech() {
                    stopAllAudio()
                    setVisualEnergy(0.85f)
                }
                override fun onRmsChanged(rmsdB: Float) {
                    val norm = ((rmsdB + 2f) / 12f).coerceIn(0.2f, 1f)
                    setVisualEnergy(norm)
                }
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {
                    setVisualEnergy(0.3f)
                }
                override fun onError(error: Int) {
                    if (isHandsFreeListening) {
                        mainHandler.postDelayed({ scheduleListenCycle() }, 450)
                    }
                }
                override fun onResults(results: Bundle?) {
                    val spoken = results?.getStringArrayList(SpeechRecognizer.EXTRA_RESULTS)?.firstOrNull().orEmpty()
                    if (spoken.isNotBlank()) {
                        handlePrompt(spoken)
                    }
                    if (isHandsFreeListening) {
                        mainHandler.postDelayed({ scheduleListenCycle() }, 400)
                    }
                }
                override fun onPartialResults(partialResults: Bundle?) {
                    val partial = partialResults?.getStringArrayList(SpeechRecognizer.EXTRA_RESULTS)?.firstOrNull().orEmpty()
                    if (VoiceControlKeywords.isSilenceTrigger(partial)) {
                        setVoiceMuted(true)
                    } else if (isVoiceOutputMuted && VoiceControlKeywords.isResumeOrWakeTrigger(partial)) {
                        setVoiceMuted(false)
                    }
                }
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            }
            recognizer.startListening(intent)
        }
    }

    private fun handlePrompt(prompt: String) {
        if (VoiceControlKeywords.isSilenceTrigger(prompt)) {
            setVoiceMuted(true)
            val turn = ChatTurn(isUser = false, text = "Theek hai, main chup hoon — sun rahi hoon, jab bolna ho 'Aira' keh dijiyega.")
            history.add(turn)
            adapter.addItem(turn)
            binding.rvChat.scrollToPosition(adapter.itemCount - 1)
            return
        }
        if (isVoiceOutputMuted && VoiceControlKeywords.isResumeOrWakeTrigger(prompt)) {
            setVoiceMuted(false)
        }

        val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
        val apiKey = prefs.getString("api_key", "").orEmpty()
        val userName = prefs.getString("user_name", "Friend").orEmpty().ifBlank { "Friend" }
        val primeName = prefs.getString("prime_name", "").orEmpty()
        val primePhone = prefs.getString("prime_phone", "").orEmpty()
        val personality = prefs.getString("personality", "jarvis").orEmpty()
        val voiceName = prefs.getString("voice_name", "Zephyr").orEmpty()

        val imgB64 = pendingImageBase64
        val imgMime = pendingImageMime
        pendingImageBase64 = null
        pendingImageMime = null
        binding.tvAttachmentBadge.visibility = View.GONE

        val userTurn = ChatTurn(
            isUser = true,
            text = prompt.ifBlank { "Analyze this screenshot" },
            imageBase64 = imgB64,
            imageMimeType = imgMime
        )
        history.add(userTurn)
        adapter.addItem(userTurn)
        binding.rvChat.scrollToPosition(adapter.itemCount - 1)
        setVisualEnergy(0.9f)

        // Launch non-blocking coroutine so multiple tasks & chat turns run seamlessly
        lifecycleScope.launch {
            val client = GeminiClient(apiKey)
            val deviceCtx = AutomationManager.getLiveContext(this@MainActivity)
            val plan = client.planAndReply(history, deviceCtx, personality, userName, primeName)

            val execNotes = if (plan.steps.isNotEmpty()) {
                AutomationManager.executeSteps(this@MainActivity, plan.steps, primePhone) { shouldMute ->
                    setVoiceMuted(shouldMute)
                }
            } else emptyList()

            val sb = StringBuilder(plan.spokenReply)
            if (execNotes.isNotEmpty()) {
                sb.append("\\n[").append(execNotes.joinToString(" · ")).append("]")
            }
            if (plan.sources.isNotEmpty()) {
                sb.append("\\nSources: ").append(plan.sources.joinToString(" | "))
            }

            val aiTurn = ChatTurn(isUser = false, text = sb.toString())
            history.add(aiTurn)
            adapter.addItem(aiTurn)
            binding.rvChat.scrollToPosition(adapter.itemCount - 1)

            if (!isVoiceOutputMuted && !isCallSilenced) {
                speakWithGeminiVoice(apiKey, plan.spokenReply, voiceName)
            } else {
                setVisualEnergy(0.22f)
            }
        }
    }

    private fun speakWithGeminiVoice(apiKey: String, text: String, voiceName: String) {
        if (isVoiceOutputMuted || isCallSilenced) return
        lifecycleScope.launch {
            setVisualEnergy(0.8f)
            val wavBytes = GeminiClient(apiKey).generateSpeechWav(text, voiceName)
            if (isVoiceOutputMuted || isCallSilenced) return@launch
            if (wavBytes != null) {
                try {
                    stopAllAudio()
                    setVisualEnergy(0.88f)
                    val tempFile = File(cacheDir, "aira_reply.wav")
                    tempFile.writeBytes(wavBytes)
                    mediaPlayer = MediaPlayer().apply {
                        setDataSource(tempFile.absolutePath)
                        setOnCompletionListener {
                            setVisualEnergy(0.22f)
                        }
                        prepare()
                        start()
                    }
                    return@launch
                } catch (_: Exception) {
                    // Fall back below
                }
            }
            if (!isVoiceOutputMuted && !isCallSilenced) {
                fallbackTts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "aira_utt")
            }
            setVisualEnergy(0.22f)
        }
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(clockRunnable)
        try {
            unregisterReceiver(callEventReceiver)
            unregisterReceiver(namazWakeReceiver)
        } catch (_: Exception) {
            // Ignore
        }
        stopContinuousListening()
        stopAllAudio()
        fallbackTts?.shutdown()
        super.onDestroy()
    }
}
`
  );

  pkg.file(
    "ui/settings/SettingsActivity.kt",
    `package com.aira.assistant.ui.settings

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.aira.assistant.automation.NamazAndMosqueManager
import com.aira.assistant.databinding.ActivitySettingsBinding
import com.aira.assistant.service.AiraBackgroundService
import com.aira.assistant.service.AiraOverlayService
import kotlinx.coroutines.launch

class SettingsActivity : AppCompatActivity() {

    private lateinit var binding: ActivitySettingsBinding
    private val personalities = listOf("jarvis", "companion", "assistant", "professional", "tech")
    private val voices = listOf("Zephyr", "Kore", "Puck", "Charon", "Fenrir")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivitySettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val prefs = getSharedPreferences("aira_prefs", MODE_PRIVATE)
        binding.etApiKey.setText(prefs.getString("api_key", ""))
        binding.etMapsApiKey.setText(prefs.getString("maps_api_key", ""))
        binding.etUserName.setText(prefs.getString("user_name", ""))
        binding.etPrimeName.setText(prefs.getString("prime_name", ""))
        binding.etPrimePhone.setText(prefs.getString("prime_phone", ""))
        binding.cbAutoAnswerCalls.isChecked = prefs.getBoolean("auto_answer_calls", false)
        binding.cbNamazAutoWake.isChecked = prefs.getBoolean("namaz_auto_wake", true)

        binding.spPersonality.adapter = ArrayAdapter(
            this, android.R.layout.simple_spinner_dropdown_item, personalities
        )
        binding.spVoice.adapter = ArrayAdapter(
            this, android.R.layout.simple_spinner_dropdown_item, voices
        )

        val savedP = personalities.indexOf(prefs.getString("personality", "jarvis"))
        if (savedP >= 0) binding.spPersonality.setSelection(savedP)

        val savedV = voices.indexOf(prefs.getString("voice_name", "Zephyr"))
        if (savedV >= 0) binding.spVoice.setSelection(savedV)

        binding.btnSetDefaultAssistant.setOnClickListener {
            try {
                startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
            } catch (_: Exception) {
                startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
            }
        }

        binding.btnEnableAccessibility.setOnClickListener {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }

        binding.btnEnableOverlay.setOnClickListener {
            if (!Settings.canDrawOverlays(this)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName")
                )
                startActivity(intent)
            } else {
                startService(Intent(this, AiraOverlayService::class.java))
                Toast.makeText(this, "Floating Aira orb started", Toast.LENGTH_SHORT).show()
            }
        }

        binding.btnStartBackground.setOnClickListener {
            ContextCompat.startForegroundService(
                this,
                Intent(this, AiraBackgroundService::class.java)
            )
            Toast.makeText(this, "Background Jarvis & Namaz Monitor started", Toast.LENGTH_SHORT).show()
        }

        binding.btnTestNamazWake.setOnClickListener {
            prefs.edit()
                .putString("maps_api_key", binding.etMapsApiKey.text.toString().trim())
                .putString("user_name", binding.etUserName.text.toString().trim())
                .putBoolean("namaz_auto_wake", binding.cbNamazAutoWake.isChecked)
                .apply()
            lifecycleScope.launch {
                val wake = NamazAndMosqueManager.buildNamazWakeupMessage(this@SettingsActivity)
                sendBroadcast(Intent(NamazAndMosqueManager.ACTION_NAMAZ_WAKEUP).apply {
                    setPackage(packageName)
                    putExtra(NamazAndMosqueManager.EXTRA_WAKE_MESSAGE, wake.first)
                    putExtra(NamazAndMosqueManager.EXTRA_MOSQUE_LAT, wake.second)
                    putExtra(NamazAndMosqueManager.EXTRA_MOSQUE_LNG, wake.third)
                })
                Toast.makeText(this@SettingsActivity, "Namaz Wake-Up triggered!", Toast.LENGTH_SHORT).show()
                finish()
            }
        }

        binding.btnSaveSettings.setOnClickListener {
            prefs.edit()
                .putString("api_key", binding.etApiKey.text.toString().trim())
                .putString("maps_api_key", binding.etMapsApiKey.text.toString().trim())
                .putString("user_name", binding.etUserName.text.toString().trim())
                .putString("prime_name", binding.etPrimeName.text.toString().trim())
                .putString("prime_phone", binding.etPrimePhone.text.toString().trim())
                .putBoolean("auto_answer_calls", binding.cbAutoAnswerCalls.isChecked)
                .putBoolean("namaz_auto_wake", binding.cbNamazAutoWake.isChecked)
                .putString("personality", personalities[binding.spPersonality.selectedItemPosition])
                .putString("voice_name", voices[binding.spVoice.selectedItemPosition])
                .apply()
            Toast.makeText(this, "Aira settings saved", Toast.LENGTH_SHORT).show()
            finish()
        }
    }
}
`
  );

  const files: Array<{ path: string; file: any }> = [];
  root.forEach((relativePath, file) => {
    if (!file.dir) {
      files.push({ path: relativePath, file });
    }
  });

  for (const item of files) {
    try {
      const content = await item.file.async("string");
      const absPath = path.join(process.cwd(), item.path);
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, content, "utf8");
    } catch (_e) {
      // Ignore disk write errors
    }
  }

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
