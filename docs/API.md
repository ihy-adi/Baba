# API reference

Base URL: `http://localhost:4000/api`. JSON in and out. Auth header: `Authorization: Bearer <token>`.

- **Adult token**: from `/auth/login` or `/auth/signup` (parents, creators, admins).
- **Child token**: from `/children/:id/session-token`, issued by the parent, valid 12 hours.

| Method | Path | Token | Purpose |
|---|---|---|---|
| GET | `/health` | – | Liveness |
| POST | `/auth/signup` | – | `{ name, email, password, role? }` → `{ token, user }` (`role`: `parent` or `creator`) |
| POST | `/auth/login` | – | `{ email, password }` → `{ token, user }` |
| GET | `/me` | adult | User and their children |
| POST | `/children` | adult | `{ nickname, age, region, avatar, dailyLimitMin }` |
| PATCH | `/children/:id` | adult | Change `dailyLimitMin`, `region`, `avatar` |
| POST | `/children/:id/session-token` | adult | Hand the device to a child → `{ token, child }` |
| GET | `/children/:id/report?days=7` | adult | Parent dashboard: totals, daily minutes, subjects, attention, skills, insights, recent |
| GET | `/kid/home` | child | Child profile, minutes left, streak, skills |
| GET | `/games?age=&subject=` | – | Approved games sorted by popularity |
| GET | `/games/:slug` | – | One game (quiz content included) |
| POST | `/games` | adult | Submit a community quiz: `{ title, subject, emoji, description, minAge, maxAge, questions: [{ q, options[], answer, level }] }` → `pending` |
| GET | `/moderation/queue` | admin | Pending games |
| POST | `/games/:id/moderate` | admin | `{ approve: true|false }` |
| POST | `/games/:id/rate` | child | `{ stars: 1–5 }` |
| GET | `/adaptive/:skill` | child | Current rating, level 1–10, mastery for a skill |
| POST | `/sessions` | child | Finished game: `{ gameSlug, startedAt, endedAt, score, appBackgrounded, competitionId?, answers: [{ skill, level, correct, ms }] }` → XP, new skill levels, minutes left |
| GET | `/leaderboard?region=&subject=` | – | This week's top 50 by points |
| GET | `/regions` | – | Regions and player counts |
| GET | `/competitions` | optional child | Current and upcoming competitions with top 10 and your rank |

### Arena (child token)

| Method | Path | Purpose |
|---|---|---|
| POST | `/arena/random` | `{ game: 'balloon'|'dragon' }` join a waiting player or queue; a bot joins after ~6s |
| POST | `/arena/friend` | Create a match with a 6-letter `code` to share |
| POST | `/arena/join` | `{ code }` join a friend's match |
| POST | `/arena/:id/bot` | Fill a waiting match with a practice bot |
| GET | `/arena/:id` | Poll match state (status, scores, result, trophyDelta, server `now`) |
| POST | `/arena/:id/progress` | `{ score }` your correct answers (monotonic, rate-limited by time) |
| POST | `/arena/:id/leave` | Cancel a waiting match |
| GET | `/arena/me` | Trophies, tier, wins, losses, recent matches |
| GET | `/arena/leaderboard` | Top 30 by trophies |

Skills in use: `math.count`, `math.add`, `math.sub`, `math.mul`, `math.div`, `math.frac`, `read.spell`, `memory.grid`, `sci.physics`, `sci.chem`, `sci.bio`, `community.quiz`.
