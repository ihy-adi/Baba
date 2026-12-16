import { Platform } from 'react-native';

// Set EXPO_PUBLIC_API_URL for devices on your network, e.g. http://192.168.1.20:4000
const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
export const API_URL = process.env.EXPO_PUBLIC_API_URL || fallback;

export async function api<T = any>(path: string, opts: { token?: string | null; body?: unknown; method?: string } = {}): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export type Child = { id: number; nickname: string; avatar: string; age: number; region: string; dailyLimitMin: number; xp: number; level: number };
export type Game = {
  id: number; slug: string; title: string; subject: string; description: string; emoji: string;
  minAge: number; maxAge: number; kind: 'builtin' | 'quiz'; plays: number; rating: number | null;
  content?: { questions: { q: string; options: string[]; answer: string; level: number }[] };
};
export type Competition = {
  id: number; title: string; subject: string; gameSlug: string; region: string; minAge: number; maxAge: number;
  startsAt: number; endsAt: number; prize: string | null; live: boolean; entrants: number;
  top: { rank: number; nickname: string; avatar: string; region: string; score: number; isMe: boolean }[];
  myBest: number | null; myRank: number | null;
};
