import { useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import { fx } from '../feedback';

export type Answer = { skill: string; level: number; correct: boolean; ms: number };
export type GameResult = { answers: Answer[]; score: number; startedAt: number; endedAt: number; appBackgrounded: number };

/**
 * Shared telemetry for every game. Call `markShown()` when a question appears and
 * `record(skill, level, correct)` when the child answers. Response time and
 * app-backgrounding (a focus break) are captured automatically.
 */
export function useGameSession() {
  const startedAt = useRef(Date.now());
  const shownAt = useRef(Date.now());
  const answers = useRef<Answer[]>([]);
  const backgrounded = useRef(0);
  const streak = useRef(0);

  useEffect(() => {
    fx.warmUp();
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') backgrounded.current += 1; });
    return () => sub.remove();
  }, []);

  const markShown = useCallback(() => { shownAt.current = Date.now(); }, []);
  const record = useCallback((skill: string, level: number, correct: boolean) => {
    answers.current.push({ skill, level, correct, ms: Date.now() - shownAt.current });
    // Game feel: sound + haptic on every answer, a bigger flourish on streak milestones.
    streak.current = correct ? streak.current + 1 : 0;
    if (correct && [3, 5, 10, 15, 20].includes(streak.current)) fx.streak(streak.current);
    else if (correct) fx.correct();
    else fx.wrong();
  }, []);
  const finish = useCallback((score: number): GameResult => ({
    answers: answers.current, score, startedAt: startedAt.current, endedAt: Date.now(), appBackgrounded: backgrounded.current,
  }), []);

  return { markShown, record, finish, answers };
}

/** Props every game component receives. */
export type GameProps = {
  age: number;
  /** Starting difficulty 1..10 from the server's adaptive engine for this game's main skill. */
  level: number;
  /** Timed competition mode: fixed 60s round, score matters. */
  competition?: boolean;
  /** Quiz content for community games. */
  content?: { questions: { q: string; options: string[]; answer: string; level: number }[] };
  onFinish: (r: GameResult) => void;
  onQuit: () => void;
};

/** In-game adaptivity: step difficulty up after 3 right in a row, down after 2 wrong. */
export function nextLevel(level: number, streakRight: number, streakWrong: number) {
  if (streakRight >= 3) return Math.min(10, level + 1);
  if (streakWrong >= 2) return Math.max(1, level - 1);
  return level;
}
