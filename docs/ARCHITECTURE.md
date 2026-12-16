# Architecture

## Overview

```
┌──────────────────────────── app/ (Expo · React Native · TypeScript) ─────────────────────────────┐
│  Welcome ─▶ Parent login ─▶ Parent home ─┬─▶ Dashboard (report, limits)                           │
│                                          └─▶ "Hand to child" ─▶ Kid home ─┬─ Play tab ─▶ Play ─▶ game │
│                                                                  ├─ Ranks tab (leaderboards)     │
│                                                                  └─ Compete tab (weekly comps)   │
│  games/useGameSession.ts: response times, focus breaks, answers ─▶ POST /api/sessions             │
└───────────────────────────────────────────────┬───────────────────────────────────────────────────┘
                                                │ JSON over HTTPS, Bearer tokens
┌───────────────────────────────────────────────▼───────────────────────────────────────────────────┐
│ server/ (Node 24 · Express)                                                                       │
│  auth.js      scrypt passwords, HMAC-signed tokens (adult token {uid}, child token {cid,pid}, 12h) │
│  learning.js  Elo skill ratings → levels 1–10, mastery bands, attention metrics, XP                │
│  app.js       routes: auth, children, kid home, games (+UGC, moderation, ratings), adaptive,       │
│               sessions, parent report, leaderboard, competitions                                  │
│  db.js        SQLite (node:sqlite, WAL) · portable SQL for a Postgres move                         │
│  seed.js      demo family, 40 bot players in 8 regions, 14 days history, live competitions         │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

## Key design decisions

| Decision | Why |
|---|---|
| Expo (React Native) for one codebase on iOS, Android and web | Parents check dashboards on phones and laptops; schools use Chromebooks. One team ships all three. |
| Child tokens issued by a parent | Kids never hold credentials. COPPA-friendly: the parent account is the consent anchor. |
| Telemetry = one write per finished game | Cheap at scale (≈ 10–20 writes per child per day), and easy to reason about for privacy reviews. |
| Attention from answer timing only | No camera, no microphone, no keystroke logging. Easy to explain to parents and schools. |
| Elo per skill, not per game | Any game (including community games) can feed and read the same skill model. |
| Popularity with time decay | New community games can rise; old hits don't lock the top forever. |
| Weekly leaderboards | A fresh start every Monday keeps competition motivating, not discouraging. |

## Data model

`users` (parents, creators, admins) → `children` → `sessions` (one per game played) and `skills` (rating per skill).
`games` (builtin and community quiz JSON, moderation status, plays, ratings) · `competitions` → `competition_entries` (best score per child).

## Scaling plan

| Users | Setup |
|---|---|
| ≤ 5k (now) | One small VM or container: Node + SQLite WAL. ~1 request per child per minute at peak. |
| 5k–100k | Postgres (managed), 2+ stateless API instances behind a load balancer, Redis for rate limits and leaderboard sorted sets, CDN for the web build. |
| 100k+ | Event stream (Kafka/Kinesis) for session telemetry, nightly rollups for reports, read replicas, regional deployments for data residency (India DPDP, EU GDPR). |

Move to Postgres: replace `db.js` helpers with `pg` and change `INSERT OR REPLACE` to `ON CONFLICT` (already used in most places).

## Security notes

- Passwords: scrypt with per-user salt. Tokens: HMAC-SHA256, set `TOKEN_SECRET` in production.
- Every child-scoped query checks ownership (`ownChild`). Tests cover cross-family access.
- Body size limit, per-IP rate limit, `nosniff`/`DENY` headers. Put TLS and WAF at the gateway.
- Community games are text-only JSON, validated server-side, and hidden until a moderator approves them.
