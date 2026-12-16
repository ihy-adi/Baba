import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Child } from './api';

type State = { parentToken: string | null; parentName: string | null; childToken: string | null; child: Child | null };
type Ctx = State & {
  ready: boolean;
  setParent: (token: string | null, name?: string | null) => void;
  setChild: (token: string | null, child: Child | null) => void;
};

const KEY = 'brightquest.session.v1';
const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ parentToken: null, parentName: null, childToken: null, child: null });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => { if (raw) setState(JSON.parse(raw)); }).finally(() => setReady(true));
  }, []);
  const save = (next: State) => { setState(next); AsyncStorage.setItem(KEY, JSON.stringify(next)); };

  return (
    <SessionCtx.Provider value={{ ...state, ready,
      setParent: (parentToken, parentName = null) => save({ ...state, parentToken, parentName, ...(parentToken ? {} : { childToken: null, child: null }) }),
      setChild: (childToken, child) => save({ ...state, childToken, child }),
    }}>
      {children}
    </SessionCtx.Provider>
  );
}

export const useSession = () => {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside provider');
  return c;
};
