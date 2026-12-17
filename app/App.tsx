import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { SafeAreaView, View, Platform, BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from './src/session';
import { Loading } from './src/ui';
import Welcome from './src/screens/Welcome';
import { ParentLogin, ParentHome } from './src/screens/Parent';
import Dashboard from './src/screens/Dashboard';
import KidHome from './src/screens/Kid';
import Play from './src/screens/Play';
import Arena from './src/screens/Arena';
import { colors } from './src/theme';
import type { Game } from './src/api';

export type Route =
  | { name: 'welcome' }
  | { name: 'parentLogin' }
  | { name: 'parentHome' }
  | { name: 'dashboard'; childId: number }
  | { name: 'kid' }
  | { name: 'arena' }
  | { name: 'play'; game: Game; competitionId?: number };

/**
 * Navigation = a simple history stack.
 *  go(route)    open a screen on top (Back returns to where you were)
 *  back()       return to the previous screen (also: Android back button, browser back button)
 *  reset(route) start a fresh stack, used when switching modes (sign in/out, hand to child, parent gate)
 */
type Nav = { go: (r: Route) => void; back: () => void; reset: (r: Route) => void; canGoBack: boolean };
const NavCtx = createContext<Nav | null>(null);
export const useNav = () => {
  const n = useContext(NavCtx);
  if (!n) throw new Error('useNav outside navigator');
  return n;
};

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

function Router() {
  const s = useSession();
  const [stack, setStack] = useState<Route[] | null>(null);
  const stackRef = useRef<Route[]>([]);

  // First screen depends on where the device was left: kid mode stays in kid mode.
  useEffect(() => {
    if (!s.ready || stack) return;
    const first: Route = s.childToken ? { name: 'kid' } : s.parentToken ? { name: 'parentHome' } : { name: 'welcome' };
    setStack([first]);
  }, [s.ready]);
  useEffect(() => { if (stack) stackRef.current = stack; }, [stack]);

  const pop = useCallback(() => setStack((st) => (st && st.length > 1 ? st.slice(0, -1) : st)), []);
  const go = useCallback((r: Route) => {
    setStack((st) => [...(st || []), r]);
    if (isWeb) window.history.pushState({ bq: true }, '');
  }, []);
  // On web the browser owns history: our Back calls history.back(), and popstate pops the stack.
  const back = useCallback(() => {
    if (stackRef.current.length <= 1) return;
    if (isWeb) window.history.back(); else pop();
  }, [pop]);
  const reset = useCallback((r: Route) => setStack([r]), []);

  useEffect(() => {
    if (isWeb) {
      const onPop = () => pop();
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }
    // Android hardware back: go back a screen. In kid mode at the root, swallow it so a child
    // can't leave the app's kid mode by accident (the parent gate is the way out).
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const st = stackRef.current;
      if (st.length > 1) { pop(); return true; }
      return st[0]?.name === 'kid';
    });
    return () => sub.remove();
  }, [pop]);

  if (!s.ready || !stack) return <Loading />;
  const current = stack[stack.length - 1];
  const nav: Nav = { go, back, reset, canGoBack: stack.length > 1 };

  let screen: React.ReactNode;
  switch (current.name) {
    case 'welcome': screen = <Welcome go={go} />; break;
    case 'parentLogin': screen = <ParentLogin go={go} />; break;
    case 'parentHome': screen = s.parentToken ? <ParentHome go={go} /> : <ParentLogin go={go} />; break;
    case 'dashboard': screen = <Dashboard go={go} childId={current.childId} />; break;
    case 'kid': screen = s.childToken ? <KidHome go={go} /> : <Welcome go={go} />; break;
    case 'arena': screen = <Arena go={go} back={back} />; break;
    case 'play': screen = <Play go={go} game={current.game} competitionId={current.competitionId} />; break;
  }
  return <NavCtx.Provider value={nav}>{screen}</NavCtx.Provider>;
}

export default function App() {
  return (
    <SessionProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="dark" />
        <View style={{ flex: 1, ...(Platform.OS === 'web' ? { minHeight: '100%' as any } : {}) }}>
          <Router />
        </View>
      </SafeAreaView>
    </SessionProvider>
  );
}
