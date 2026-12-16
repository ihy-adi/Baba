import React, { useState } from 'react';
import { SafeAreaView, View, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from './src/session';
import { Loading } from './src/ui';
import Welcome from './src/screens/Welcome';
import { ParentLogin, ParentHome } from './src/screens/Parent';
import Dashboard from './src/screens/Dashboard';
import KidHome from './src/screens/Kid';
import Play from './src/screens/Play';
import { colors } from './src/theme';
import type { Game } from './src/api';

export type Route =
  | { name: 'welcome' }
  | { name: 'parentLogin' }
  | { name: 'parentHome' }
  | { name: 'dashboard'; childId: number }
  | { name: 'kid' }
  | { name: 'play'; game: Game; competitionId?: number };

function Router() {
  const s = useSession();
  // Restore where the device was left: kid mode stays in kid mode (a parent gate guards the exit).
  const [route, setRoute] = useState<Route | null>(null);
  if (!s.ready) return <Loading />;
  const current: Route = route ?? (s.childToken ? { name: 'kid' } : s.parentToken ? { name: 'parentHome' } : { name: 'welcome' });
  const go = (r: Route) => setRoute(r);

  switch (current.name) {
    case 'welcome': return <Welcome go={go} />;
    case 'parentLogin': return <ParentLogin go={go} />;
    case 'parentHome': return s.parentToken ? <ParentHome go={go} /> : <ParentLogin go={go} />;
    case 'dashboard': return <Dashboard go={go} childId={current.childId} />;
    case 'kid': return s.childToken ? <KidHome go={go} /> : <Welcome go={go} />;
    case 'play': return <Play go={go} game={current.game} competitionId={current.competitionId} />;
  }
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
