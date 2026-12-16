# BrightQuest product and build plan

> One app, two modes: **Kids** learn through adaptive games; **Parents** see exactly how that time is spent. It grows into a curated, creator-driven learning game platform with weekly regional competitions, plus a school edition.

## 1. Who it's for

| Segment | Age | What they get |
|---|---|---|
| Early learners | 4–8 | Adaptive tutor for reading, writing, numbers. Short sessions, big buttons, voice-friendly. |
| Explorers | 9–15 | Game hub (math, physics, chemistry, reading, memory), ranks, weekly competitions, community-made games. |
| Parents | — | Time, attention span, accuracy, skill mastery, activity feed, daily limits, weekly insights. |
| Schools | — | Class rosters, assignments, class/school leagues, teacher dashboard (planned, see `FUTURE_SCOPE.md`). |

## 2. MVP scope (built in this repo)

**Kids mode**
- Home: avatar, XP and level, learning streak, daily goal, minutes left today.
- Game hub sorted by subject and by popularity (plays + ratings with time decay).
- Built-in adaptive games:
  - **Number Ninja**: arithmetic from counting to division; difficulty follows the child's skill rating.
  - **Memory Grid**: flash a pattern, recall it; grid grows with skill (mental-math/memory style).
  - **Word Builder**: early reading and spelling with picture cues.
  - **Science Lab**: physics and chemistry questions tiered by age and skill.
  - **Community quizzes**: games authored by creators as JSON, moderated before publishing.
- Leaderboards: global, by region, weekly; nicknames only.
- Weekly competitions (e.g. "Math Sprint: India-North") with a timed round and a ranked table.
- Healthy limits: daily time limit set by parents, break screen, parental gate to leave kid mode.

**Parents mode**
- Sign in, add children (nickname, age, region, daily limit).
- Per-child dashboard: minutes per day (7 days), time by subject, accuracy, average focused-session length ("attention span"), response-time trend, focus breaks, skill mastery, recent activity, plain-language insights.
- "Hand to child" switches the device to that child's kid mode.

**Creators (API in MVP, UI later)**
- Submit quiz games; admin approves; approved games appear in the hub and rise with plays and ratings.

## 3. Adaptive learning model

- Every skill (`math.add`, `read.spell`, `memory.grid`, `sci.physics`...) has an Elo-style rating per child (starts at 1000).
- Each answer updates the rating against the question's difficulty; the next question targets ~75–80% expected success (the "desirable difficulty" zone).
- Ratings map to difficulty levels 1–10 that each game interprets.
- Mastery = rating band + recent accuracy, shown to parents as Beginner → Mastered.

## 4. Attention and engagement signals

| Signal | How it's measured |
|---|---|
| Focused session length | Session time minus idle gaps (>20s without input) |
| Focus breaks | App backgrounded or idle gaps during a session |
| Response time trend | Median ms per answer, first half vs second half of a session (fatigue) |
| Accuracy | Correct / attempted, per subject and skill |
| Consistency | Days active in the last 7, current streak |

## 5. Architecture (MVP)

```
Expo app (iOS / Android / Web)  ──HTTP JSON──▶  Node 24 + Express API  ──▶  SQLite (WAL)
   kid mode │ parent mode                          auth, sessions, skills,        (Postgres in prod)
                                                    games, leaderboards, comps
```

- Stateless API with signed tokens, so it scales horizontally behind a load balancer.
- 1,000 users ≈ a few requests per minute each: one small instance handles this comfortably. See `ARCHITECTURE.md` for the 100k+ path.

## 6. Ethics as a feature

We use motivation that serves learning (mastery, autonomy, friendly competition, streaks that forgive) and refuse dark patterns (loot boxes, pay-to-win, infinite feeds, guilt-tripping streak loss, open chat). See `RESEARCH.md` §4.

## 7. Delivery steps

1. Research → `docs/RESEARCH.md`
2. API + seed data + tests → `server/`
3. App (kid and parent modes, 4 games) → `app/`
4. Verify end to end on web
5. Pitch, guide and future scope → `docs/PITCH.md`, `README.md`, `docs/FUTURE_SCOPE.md`
