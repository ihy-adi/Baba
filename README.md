# BrightQuest 🌟

**An adaptive learning world for kids, with a window for parents.**
Kids play games that adapt to them (math, reading, memory, physics, chemistry). Parents see time spent, focus, accuracy and skill growth in plain language. It grows into a curated, creator-driven learning game platform with weekly regional competitions and a school edition.

> Status: working MVP (API + iOS/Android/web app + demo data + tests). See [docs/FUTURE_SCOPE.md](docs/FUTURE_SCOPE.md) for what's next.

---

## Start here (guide for humans)

| If you want to… | Go to |
|---|---|
| Understand the idea in 2 minutes | This page, then [docs/PITCH.md](docs/PITCH.md) |
| Sell it to parents or schools | [docs/PITCH.md](docs/PITCH.md) (pitch, pricing, FAQ, deck outline) |
| See the research behind it (shows rated, child psychology, competitors, laws) | [docs/RESEARCH.md](docs/RESEARCH.md) |
| See the product plan and MVP scope | [docs/PLAN.md](docs/PLAN.md) |
| Understand how the code fits together and how it scales | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| See every API endpoint | [docs/API.md](docs/API.md) |
| Know what's not built yet | [docs/FUTURE_SCOPE.md](docs/FUTURE_SCOPE.md) |
| Run it on your machine | [Run it locally](#run-it-locally) below |

## What's in the box

```
brightquest/
├── README.md               ← you are here
├── docs/
│   ├── PLAN.md             product plan, MVP scope, adaptive model, attention signals
│   ├── RESEARCH.md         kids' shows rated, learning science, engagement psychology, competitors, COPPA/DPDP
│   ├── PITCH.md            parent and school pitch, pricing, objections, deck outline
│   ├── ARCHITECTURE.md     diagram, design decisions, data model, scaling 1k → 100k+ users
│   ├── API.md              endpoint reference
│   └── FUTURE_SCOPE.md     roadmap: voice, creator studio, multiplayer, schools, AI tutor
├── server/                 Node 24 + Express API (no database server needed)
│   ├── src/app.js          all routes
│   ├── src/learning.js     adaptive engine (Elo skill ratings → levels), attention metrics, XP
│   ├── src/auth.js         password hashing + signed tokens (parent and child tokens)
│   ├── src/db.js           SQLite schema (built into Node)
│   ├── src/seed.js         demo family, 40 bot players across 8 regions, competitions
│   └── test/api.test.js    end-to-end API tests
└── app/                    Expo (React Native) app for iOS, Android and web
    ├── App.tsx             screen router
    └── src/
        ├── screens/        Welcome, Parent (login, home, add child), Dashboard, Kid (play, ranks, compete), Play
        ├── games/          NumberNinja, MemoryGrid, WordBuilder, ScienceLab, QuizGame (community games)
        │   └── useGameSession.ts   shared telemetry: response times, focus breaks
        ├── api.ts          API client and types
        ├── session.tsx     saved parent/child sessions on the device
        ├── ui.tsx, theme.ts  shared components and colours
```

## Features

**Kids mode**
- Home with avatar, level, XP bar, streak and minutes left today.
- 4 built-in adaptive games + community games, filterable by subject, sorted by popularity.
- Difficulty adapts within a game (3 right → harder, 2 wrong → easier) and across days (skill ratings).
- Weekly leaderboards by region or global, nicknames only.
- Weekly competitions (e.g. "India-North Math Olympiad qualifier") with timed 60-second rounds.
- Break screen when the daily limit is reached; a parental gate guards leaving kid mode.

**Parents mode**
- Family account, multiple children, "hand to child" to switch the device into kid mode.
- Dashboard: plain-language insights, minutes per day, time by subject, accuracy vs previous period, focused minutes per session vs typical for age, late-session slowdown (fatigue), focus breaks, skill mastery, recent activity, daily-limit setting.

**Platform**
- Creators submit quiz games via the API; moderators approve; ratings and plays drive popularity.

## Run it locally

Needs Node 22.5+ (uses the built-in SQLite).

```bash
cd server && npm install && npm start
```

```bash
cd app && npm install && npx expo start --web
```

Open http://localhost:8081 and sign in with the pre-filled demo parent: `demo@brightquest.app` / `demo1234`.
Other demo users (same password): `creator@brightquest.app`, `admin@brightquest.app` (moderator).

- Phone: install Expo Go, run `npx expo start` and scan the QR code. Set `EXPO_PUBLIC_API_URL=http://<your-computer-ip>:4000` so the phone can reach the API.
- Reset demo data: `cd server && npm run seed`.
- Tests: `cd server && npm test`.

> npm note: if the public npm registry is blocked on your network, `npm_config_registry=https://registry.npmmirror.com npm install` works as a mirror. The app pins `expo@58.1.3` with an override for `@expo/metro-config` because of a mirror lag.

## Try this demo path

1. Sign in as the demo parent → open **Aarav's progress** to see the dashboard.
2. Back → **Hand to child** on Mia → play **Number Ninja** → see XP and skill changes.
3. **Ranks** tab → see India-North and global boards. **Compete** tab → play a 60-second round and watch your rank.
4. Tap **🔒 Grown-ups**, answer the gate, go back to Mia's dashboard: the new session is there.

## Principles

No ads. No loot boxes. No pay-to-win. No open chat. Nicknames only. Time limits that parents control. Focus measured from answer timing, never camera or mic.
