import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

// Android can't receive push notifications without Firebase config. EAS can supply it as a file env var instead.
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);

/** Reversed client id registered as an iOS URL scheme. An iOS client id is used when set. */
function reversedGoogleScheme(clientId: string | undefined): string | undefined {
  const trimmed = clientId?.trim() ?? '';
  if (!trimmed.endsWith('.apps.googleusercontent.com')) return undefined;
  const id = trimmed.slice(0, -'.apps.googleusercontent.com'.length);
  if (!id) return undefined;
  return `com.googleusercontent.apps.${id}`;
}

const googleIosUrlScheme =
  reversedGoogleScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) ??
  reversedGoogleScheme(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);

const config: ExpoConfig = {
  name: 'Rappi Sport',
  slug: 'rappi-sport',
  owner: 'classic_gotlieb',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/app-icon.png',
  scheme: 'rappisport',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.rappisportshub.app',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: 'com.rappisportshub.app',
    // Keep the bag, wishlist and account data out of Google cloud backups.
    allowBackup: false,
    googleServicesFile,
    adaptiveIcon: {
      backgroundColor: '#121212',
      foregroundImage: './assets/images/adaptive-foreground.png',
      monochromeImage: './assets/images/adaptive-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/app-icon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    'expo-sharing',
    [
      // Release builds are shrunk and obfuscated with R8 (Play flags apps below 25% obfuscation).
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // Nitro objects are created from C++/JNI, so R8 cannot see they are used.
          extraProguardRules: '-keep class com.margelo.nitro.** { *; }\n-dontwarn com.margelo.nitro.**',
        },
      },
    ],
    [
      'expo-notifications',
      {
        color: '#41d113',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Rappi Sport uses your photos so you can choose a profile picture.',
        cameraPermission: 'Rappi Sport uses the camera so you can take a profile picture.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#121212',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId: 'e6d1496d-3f53-46d4-8db8-9d837ad45641',
    },
  },
};

// Registers the iOS URL scheme. The ID token audience is the web client, set when sign-in runs.
if (googleIosUrlScheme) {
  config.plugins?.push(['react-native-nitro-google-signin', { iosUrlScheme: googleIosUrlScheme }]);
}

export default config;
