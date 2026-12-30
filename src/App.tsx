import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CampusProvider, useCampus } from './context/CampusContext';
import { AppShell } from './components/layout/AppShell';

function NativeBridgeHandler() {
  const {
    isNavigating,
    exitNavigation,
    activeRoute,
    clearRoute,
    activeSection,
    setActiveSection,
    theme,
  } = useCampus();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    SplashScreen.hide().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const isDark = theme === 'dark';
    (window as Window & { AndroidTheme?: { setDark?: (d: boolean) => void } }).AndroidTheme?.setDark?.(
      isDark
    );
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => undefined);
    StatusBar.setBackgroundColor({
      color: isDark ? '#09090B' : '#FFFFFF',
    }).catch(() => undefined);
  }, [theme]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (isNavigating) {
        exitNavigation();
      } else if (activeRoute) {
        clearRoute();
      } else if (activeSection !== 'map') {
        setActiveSection('map');
      } else {
        CapApp.exitApp();
      }
    });
    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => undefined);
    };
  }, [isNavigating, exitNavigation, activeRoute, clearRoute, activeSection, setActiveSection]);

  return null;
}

export function App() {
  return (
    <CampusProvider>
      <NativeBridgeHandler />
      <AppShell />
    </CampusProvider>
  );
}

export default App;
