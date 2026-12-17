# Future scope

What's built is a working MVP. Below is what comes next, roughly in priority order.

## Next 3 months: make it lovable

- **Voice for ages 4–6 (later)**: read questions aloud, phonics sounds, tap-to-hear words. Game sound effects and haptics are already built.
- **Handwriting practice**: trace letters and numbers on screen (react-native-skia), scored by stroke similarity.
- **Spaced review queue**: resurface skills a child hasn't practised in a while, at rising intervals.
- **Avatar shop with earned coins only**: cosmetic items unlocked by learning, never sold for money.
- **Push notifications to parents**: weekly email or push summary of the dashboard insights.
- **Offline play**: queue sessions locally and sync later.
- **Accessibility**: dyslexia-friendly font, colour-blind palette, larger text mode.

## 3–6 months: the platform (Roblox-style, learning-only)

- **Creator studio**: web editor for quiz, drag-and-drop and simulation games; templates; preview on device.
- **Creator economy**: revenue share from a pool based on learning minutes (not purchases); creator analytics.
- **Moderation pipeline**: automated text checks, then human review; age ratings; report button.
- **Game discovery**: "because you liked…" recommendations driven by skill gaps, not only popularity.
- **Arena upgrades**: Balloon Race and Dragon Dash 1v1 (friend codes, quick match, bots, trophies) are built. Next: WebSockets or Supabase Realtime instead of 1-second polling, emoji reactions (no free chat), seasons with trophy resets, 2v2 team races.
- **Physics and chemistry simulations**: virtual lab (mix compounds, build circuits, ramps and friction).

## More game ideas (from popular classroom games)

Patterns that work in widely used kids' math games ([InfiniLearn](https://www.infinilearn.com/blog/multiplayer-math-games), [Fletcher's Math](https://fletchersmath.store/blog/best-multiplayer-math-games-for-classroom-competition/), [Brighterly](https://brighterly.com/blog/math-games/)), adapted to our no-dark-patterns rules:

| Idea | Inspired by | Our version |
|---|---|---|
| **Gold Grab** | Blooket Gold Quest | Answer to open chests; some chests let you "borrow" gold from a rival. Class-wide mode for schools. |
| **Number Tower Defense** | Blooket Tower Defense | Correct answers build towers that stop number monsters walking a path. Great for times tables. |
| **Rocket Relay** | Arcademics racing | 4-player race (any mix of friends and bots), same engine as Balloon Race. |
| **Fraction Kitchen** | Blooket Cafe | Serve orders by combining fractions to make the right amount. |
| **Treehouse builder** | Sumdog house | Spend earned (never bought) coins to build a treehouse friends can visit. |
| **Homework mode** | Quizizz self-paced | Async challenges: beat your friend's score anytime this week. |
| **Daily 24** | The 24 game | Use 4 numbers and + − × ÷ to make 24; one shared puzzle per day, leaderboard by time. |

## 6–12 months: schools and competitions

- **School edition**: teacher accounts, class rosters (Google Classroom/Clever import), assignments, class dashboards, printable reports.
- **Leagues**: class vs class, school vs school, district and state ladders.
- **Regional olympiads**: qualifier rounds in app, proctored finals, certificates; partner with olympiad bodies.
- **Curriculum alignment**: map skills to CBSE/ICSE, Common Core and UK National Curriculum.
- **Efficacy study**: randomised pilot with partner schools to reach ESSA Tier II/III evidence.

## AI tutor layer

- **Explain-my-mistake**: an LLM tutor (Claude) gives a short, age-appropriate hint after a wrong answer, with strict safety prompts and no free chat.
- **Auto-generated practice**: generate new questions at a target level, verified by rules before a child sees them.
- **Parent coach**: weekly "try this at home" suggestions based on the child's skill gaps.

## Platform and compliance

- Postgres + Redis, stateless API cluster, CDN, observability (OpenTelemetry), CI/CD.
- Verifiable parental consent flow (COPPA 2025 rule), data export and delete, retention limits.
- India DPDP (children's provisions from 2027), GDPR-K and UK Age Appropriate Design Code reviews.
- SOC 2 and a student data privacy agreement template for schools.
- Store releases: App Store and Google Play "Kids" categories (requires no third-party ads or analytics SDKs).

## Business

- Freemium launch, Family plan, School per-seat licensing, sponsored competitions (prizes only, no ads to kids).
- Ambassador program with teachers and parent communities.
