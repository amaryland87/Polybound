import type { CapacitorConfig } from '@capacitor/cli';

// Wraps the web build (dist/) in a native iOS app. See IOS.md for how to build and ship it.
const config: CapacitorConfig = {
  // The bundle identifier. It can't change once the app is on the App Store, so settle it before then.
  appId: 'com.sometimesfunctional.polybound',
  appName: 'Polybound',
  webDir: 'dist',
  backgroundColor: '#4a2bc2',
  ios: {
    // The page handles the notch and home bar itself with env(safe-area-inset-*)
    contentInset: 'never',
    backgroundColor: '#4a2bc2',
    // No pinch-zoom or link previews: it's a game, not a page
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  plugins: {
    SplashScreen: {
      // Hidden from code once the first screen has drawn, so there's no flash of an empty page
      launchAutoHide: false,
      backgroundColor: '#4a2bc2',
      showSpinner: false,
    },
  },
};

export default config;
