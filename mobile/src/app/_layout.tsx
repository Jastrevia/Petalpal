import { PanelThemeProvider, usePanelTheme } from '../components/features/PanelTheme';
import { AuthProvider, useAuth } from "../services/auth";
import { ProductionRouteGate } from "../components/ProductionRouteGate";
import { AuthGate } from "../components/AuthGate";
import { nativeSecurityEnabled } from '../services/nativeSecurity';
import { DarkTheme, DefaultTheme, Slot, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import type React from 'react';
import { StyleSheet, View } from 'react-native';

import { leaveBook } from '@/components/opening/openingStage';
import { StorybookOpening } from '@/components/opening/StorybookOpening';
import SidewaysStatusBar from '@/components/SidewaysStatusBar';
import AppTabs from '@/components/app-tabs';
import { FeedbackDraftProvider, GlobalHelpFeedback } from '../components/feedback';
import { WorldTimeProvider } from '@/components/garden/world-time';
import { keepWebPageInPlace } from '../services/webPageGuard';
import { guestRouteAllowed, useGuest } from '../services/guest';
import { devVariant } from '../services/deviceReset';
import { DeviceResetDone } from '../components/features/DeviceReset';
import { useEffect } from 'react';
import { useAppReloadKey } from '../services/appReload';
import { startMonitoring } from '../services/monitoring';
import { useOtaUpdates } from '../services/otaUpdates';
import { useSignedOutCleanup } from '../services/useSignedOutCleanup';
import { AppConfigGate } from '../components/AppConfigGate';

// Onboarding preview shell (/onboarding-preview): DEV-only, a synthetic signed-in owner and an
// in-memory API instead of Firebase and Render. Production never loads it.
const onboardingPreview: typeof import('../components/onboarding/preview/OnboardingPreviewShell') | null = __DEV__
  ? require('../components/onboarding/preview/OnboardingPreviewShell') : null;

// Partner login/entrance preview host: DEV-only, so production keeps its plain Stack.
const DevLoginEntranceHost: React.ComponentType<{ children: React.ReactNode }> = __DEV__
  ? require('../components/auth/LoginEntranceTransitionHost').LoginEntranceTransitionHost
  : ({ children }: { children: React.ReactNode }) => <>{children}</>;

SplashScreen.preventAutoHideAsync();
keepWebPageInPlace();
// Crash reports from store builds (off without a DSN and in development).
startMonitoring();

export default function Layout() {
  const pathname = usePathname();
  useOtaUpdates();
  if (__DEV__ && nativeSecurityEnabled) {
    const HarnessScreen = require('../components/NativeSecurityHarnessScreen').default;
    return <AuthProvider><HarnessScreen /></AuthProvider>;
  }
  if (onboardingPreview?.usesOnboardingPreviewShell(pathname)) {
    const { OnboardingPreviewShell } = onboardingPreview;
    return <OnboardingPreviewShell><AuthGate><RoutedContent /></AuthGate></OnboardingPreviewShell>;
  }
  return <AuthProvider><AppConfigGate><AuthGate><RoutedContent /></AuthGate></AppConfigGate>{devVariant ? <DeviceResetDone /> : null}<StorybookOpening /><SidewaysStatusBar /><SignedOutCleanup /></AuthProvider>;
}

function SignedOutCleanup() { useSignedOutCleanup(); return null; }

function RoutedContent() {
  const pathname = usePathname();
  const guest = useGuest();
  // A guest who reaches an account page (a link, a notification) is asked for an account instead of seeing it.
  const blocked = Boolean(guest) && !guestRouteAllowed(pathname);
  useEffect(() => { if (blocked) guest?.requestAccount(); }, [blocked, guest]);
  // Opened on another page (a notification, a link): there is no Garden behind the storybook to open into.
  useEffect(() => { if (pathname !== '/') leaveBook(); }, [pathname]);
  if (blocked) return null;
  return <ProductionRouteGate pathname={pathname}><TabLayout /></ProductionRouteGate>;
}

// Screens behind the panels (and between two screens) use the app's own light/dark choice, not the
// phone's: otherwise a dark app on a phone set to light flashes white.
function AppNavigationTheme({ children }: { children: React.ReactNode }) {
  const { light, theme } = usePanelTheme();
  const base = light ? DefaultTheme : DarkTheme;
  return <ThemeProvider value={{ ...base, colors: { ...base.colors, background: theme.background, card: theme.surface, text: theme.text, border: theme.border } }}>{children}</ThemeProvider>;
}

function TabLayout() {
  const { session } = useAuth();
  // A native Refresh (services/appReload) starts the navigator and its screens again.
  const reloadKey = useAppReloadKey();
  const pathname = usePathname();

  // DEV previews need a stable parent navigator outside NativeTabs' route list.
  // Functional Garden routes also need this navigator in exported builds.
  // Other existing preview/tab routes retain their current presentation.
  let content;
  if (__DEV__ || pathname === '/' || pathname === '/journal' || pathname === '/garden-history' || pathname === '/staff' || pathname === '/bookhouse' || pathname === '/mailbox' || pathname === '/reflection' || pathname.startsWith('/feature/') || pathname.startsWith('/visit/')) {
    content = (
      <AppNavigationTheme>
        <DevLoginEntranceHost>
        <Stack key={reloadKey}>
          <Stack.Screen name="index" options={{ title: 'Garden', headerShown: false }} />
          {/* No swipe-back: on iOS 26 a rightward drag anywhere pops the screen, and the pavilion's sideways
              look-around drag would leave it. The pavilion's own back button still leaves. */}
          <Stack.Screen name="reflection" options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
          {/* The Treehouse stays upright on a phone: its open-journal scene is one tall column (bookcase, desk,
              journal) that a sideways phone's 390-point height cannot hold. Entering it from a sideways Garden
              turns the screen upright; leaving turns it back. Its sheets stay upright too (PORTRAIT_MODAL_ORIENTATIONS). */}
          <Stack.Screen name="bookhouse" options={{ headerShown: false, animation: 'fade', orientation: 'portrait_up' }} />
          <Stack.Screen name="mailbox" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="journal" options={{ title: 'Events / Flowers' }} />
          <Stack.Screen name="garden-history" options={{ title: 'Garden history', headerShown: false, animation: 'fade' }} />
          {/* Team only: the screen itself asks the backend (MODERATOR_FIREBASE_UIDS) and shows nothing to others. */}
          <Stack.Screen name="staff" options={{ title: 'Staff', headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="feature/[feature]" options={{ title: 'PetalPal' }} />
          <Stack.Screen name="visit/[ownerId]" options={{ title: 'Friend Garden', headerShown: false }} />
          <Stack.Screen name="garden-test" options={{ title: 'Garden preview' }} />
          {__DEV__ && <Stack.Screen name="treehouse-test" options={{ title: 'Treehouse preview' }} />}
          {__DEV__ && <Stack.Screen name="swing-test" options={{ title: 'Swing preview' }} />}
          {__DEV__ && <Stack.Screen name="moon-bed-test" options={{ title: 'Moon Bed preview' }} />}
          {__DEV__ && <Stack.Screen name="water-test" options={{ title: 'Water preview' }} />}
          {__DEV__ && <Stack.Screen name="player-preview" options={{ headerShown: false, animation: 'none' }} />}
          {__DEV__ && <Stack.Screen name="login-preview" options={{ headerShown: false, animation: 'none' }} />}
          {__DEV__ && <Stack.Screen name="onboarding-preview" options={{ headerShown: false, animation: 'none' }} />}
          {__DEV__ && <Stack.Screen name="fairy-loading-test" options={{ headerShown: false }} />}
          {__DEV__ && <Stack.Screen name="critters-test" options={{ title: 'Garden visitors preview' }} />}
          {__DEV__ && <Stack.Screen name="reading-fairy-test" options={{ title: 'Reading companion preview' }} />}
        </Stack>
        </DevLoginEntranceHost>
      </AppNavigationTheme>
    );
  } else if (pathname === '/treehouse-test') {
    content = <Slot />;
  } else {
    content = (
      <AppNavigationTheme>
        <AppTabs key={reloadKey} />
      </AppNavigationTheme>
    );
  }

  // Partner Help/Feedback overlay: DEV-only until a real feedback backend and a
  // production placement decision exist (its transport only records locally).
  return <PanelThemeProvider key={session?.user.id} userId={session?.user.id}><WorldTimeProvider key={session?.user.id}>
    {__DEV__ ? <FeedbackDraftProvider>
      <View style={styles.rootShell}>
        {content}
        <GlobalHelpFeedback />
      </View>
    </FeedbackDraftProvider> : content}
  </WorldTimeProvider></PanelThemeProvider>;
}

const styles = StyleSheet.create({
  rootShell: {
    flex: 1,
    position: 'relative',
    width: '100%',
    height: '100%',
  },
});
