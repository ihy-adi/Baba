# BrightQuest pitch

## 1. One-liner and elevator pitch

**One-liner:** BrightQuest is the learning app kids want to play and parents can actually see into.

**30-second pitch:** Most parents feel stuck between two bad options. Kids' apps are either dull or built to keep children tapping. BrightQuest does something different. Kids play adaptive games in math, reading, physics, chemistry and memory. The difficulty adjusts to each child, sessions end cleanly, and nothing is for sale that makes learning easier.

Parents get a dashboard that shows where the time went, what's being mastered and when focus fades, in plain language. As kids grow, BrightQuest grows with them: from a friendly tutor at ages 4–8 to a game platform at 9–15, with community-made games and weekly regional contests.

We use the same motivation science that commercial games use. We point it at learning, and we add guardrails.

## 2. The problem parents feel

**Screen-time guilt.** In January 2026 the American Academy of Pediatrics (AAP) moved from hard hour caps toward quality, co-viewing and protecting sleep, play and in-person time. It's a sensible shift. It also leaves parents asking a harder question: is this screen time any good?

**Not knowing what kids learn.** Many apps report stars and badges. Few say whether a child is improving at fractions or has been guessing for ten minutes.

**Apps built to hook, not teach.** Prodigy draws heavy criticism for upsell pressure and was the subject of a 2021 FTC complaint. Matiks reportedly sells streak protection and XP boosts. Parents have noticed.

## 3. What BrightQuest is

One app, two modes.

**Kids mode** is where children play. **Parent mode** is where adults see what's happening. A parental gate keeps kids out of the second one.

**Ages 4–8: a tutor.** Short sessions, big buttons and picture cues (read-aloud audio is next on the roadmap). Children build early reading, spelling and number skills.

**Ages 9–15: a game platform.** A hub of learning games, ranks, weekly regional competitions and community-made games. Creators submit games, and every one is reviewed before it's published.

**Five subjects:** math, reading, physics, chemistry and memory.

**In the MVP today:** Number Ninja (arithmetic), Memory Grid (pattern recall), Word Builder (early reading and spelling), Science Lab (physics and chemistry) and community quizzes, plus leaderboards, weekly competitions, daily limits and the full parent dashboard. The creator submission API is built; the creator-facing interface comes later.

## 4. Why kids love it

Every game that holds a child's attention uses a handful of psychological levers. We use the same ones, aimed at learning.

- **Mastery.** Each skill has its own rating. Kids see themselves move from Beginner to Mastered, and badges are tied to skills, not playtime.
- **Autonomy.** Kids choose their games, avatars and goals.
- **Friendly competition.** Weekly contests with brackets by age and skill, so a child races peers at their own level. Opt-in only.
- **Forgiving streaks.** Streaks work as a gentle weekly goal with built-in rest days. Missing a day doesn't punish anyone.
- **Flow.** Adaptive difficulty aims for roughly 75–80% expected success, hard enough to stay interesting, easy enough to stay fun.

We build on spaced practice and low-stakes retrieval, which research supports. The effects are modest: a 2025 math meta-analysis found a small-to-medium spacing benefit (g = 0.28), and a smaller, less certain one for testing. We praise effort and strategy because it's good practice, not because mindset interventions are a miracle. Their average effect is small.

### The no dark patterns pledge

We refuse:

- Loot boxes or any paid random reward
- Pay-to-win advantages or paid progress
- Streak freezes or streak rescue sold for money
- Infinite scroll, autoplay-next, or sessions with no natural end
- FOMO timers and limited-time offers aimed at children
- Guilt notifications and confirm-shaming
- Public shaming of low rankers, or feedback that is only a rank
- Open chat between children

Every session ends with a clear "done for today" screen. 

## 5. What parents see

This is the live dashboard, not a mockup.

- **Minutes per day** over 7, 14 or 30 days. Bars turn red above the daily limit.
- **Time by subject**, with accuracy for each.
- **Accuracy and its change** against the previous period.
- **Focused minutes per session**, shown next to what's typical for the child's age.
- **Late-session slowdown.** Do answers get slower toward the end? That's a hint to shorten sessions.
- **Focus breaks**, counted from idle gaps and leaving the app.
- **Skill mastery** from Beginner to Mastered, for each skill.
- **Recent activity**, with game, duration, level and accuracy.
- **Plain-language weekly insights**, written for people who don't read charts.
- **Daily limits** of 15 to 90 minutes. When time is up, the child sees a friendly break screen. No penalties, and streaks are safe.
- **Parental gate** between kid mode and parent mode.
- **No camera, no microphone.** Focus is inferred from answer timing and idle gaps only.

One honest note. The "typical for age" focus figures are working assumptions, not established norms. We're validating them in pilots. Some jurisdictions, including India under its 2027 children's data rules, restrict behavioral tracking of minors, so we'll get legal review before enabling these analytics there.

## 6. Why now, and how we're different

Roblox has tightened age checks and chat, and the amended COPPA Rule became enforceable on April 22, 2026. Trust is becoming a feature.

| Product | Price (per RESEARCH.md; verify) | Ages | What it does well | The gap BrightQuest fills |
|---|---|---|---|---|
| Khan Academy Kids | Free, no ads | 2–8 | Broad curriculum, nonprofit trust | Ends around 8; no competition or creators |
| Prodigy | Free math; about $59–$119/year | Primary | A game wrapper kids love | Upsell pressure, FTC complaint, thin efficacy evidence |
| ABCmouse | About $15/month, or $45–$80/year | Early learners | Large early-learning library | Dated; subscription friction |
| Roblox | Free; Robux economy | 5–15 (Kids and Select accounts) | Huge creator ecosystem | Not learning-first; safety reputation |
| Matiks | Free plus in-app purchases | Adult-oriented | Real-time duels, clubs | Sells streak protection; not built for kids |
| **BrightQuest** | **Free core; optional Family plan** | **4–15** | **Adaptive learning, parent insight, safe community** | |

## 7. Pitch for schools

Teachers want practice that adapts and privacy paperwork they can sign. Here's where each piece stands.

| Capability | Status |
|---|---|
| Adaptive games, skill mastery, nickname-only leaderboards | **Live in MVP** |
| Per-child progress reports | **Live in MVP** (parent dashboard) |
| Class rosters and assignments | **Planned** |
| Teacher dashboard | **Planned** |
| Class and inter-school leagues | **Planned** (builds on live weekly competitions) |
| Regional olympiads | **Planned** (builds on live weekly regional competitions) |
| FERPA and COPPA posture | **In design.** School acts under direct school control; no targeted advertising; data minimization; no third-party ad SDKs |
| District paperwork (data privacy agreement template, SOC 2 Type II) | **Planned** |

**Pilot offer.** We'll run a free semester pilot with a small number of classrooms, alongside a pre-registered efficacy study. We're realistic about where we start. Under the Every Student Succeeds Act (ESSA), a young product begins at Tier IV, with a logic model and a study underway. Our aim is to reach Tier II or III with matched-comparison data, and to publish the results whatever they show.

## 8. Pricing proposal

These are proposals to test, not final prices. Anchors come from RESEARCH.md and need verifying against vendor sites.

| Plan | Price | What's included |
|---|---|---|
| **Free** | $0 | All learning content, all games, daily limits, a basic weekly summary, leaderboards, weekly competitions |
| **Family** | About $4.99/month or $39/year, up to 4 children | Deeper history (30 days and beyond), co-play prompts and conversation starters, multi-child comparison, priority support |
| **School** | Per seat, per year, to test in pilots (a starting hypothesis is under $5) | Rosters, assignments, teacher dashboard, leagues, privacy agreements |

The Family price sits below Prodigy ($59–$119/year) and ABCmouse ($45–$180/year range) and above Khan Academy Kids (free). Subscription fatigue is high, so the free tier is generous on purpose.

**The rule:** every piece of learning content is reachable without paying. Paid plans buy insight and convenience for parents, never advantage for kids. There is no pay-to-win, no paid randomized rewards, and nothing sold to children.

## 9. Objection handling

**Isn't this more screen time?**
It can be, and we won't pretend otherwise. We design for "less but better." Sessions are short, a parent-set daily limit ends play with a friendly break screen, and there's no autoplay or feed. The AAP's guidance emphasizes quality and what screens displace, and the dashboard helps parents judge that.

**Are leaderboards stressful?**
They can be, which is why ours are opt-in. Kids use nicknames and avatars, are bracketed by age band and skill tier, and see rank within a small cohort. Nobody is publicly shamed, and rewards are cosmetic and earned. Kids who prefer to play without ranks never see one.

**Is my child's data safe?**
We collect as little as we can. No camera, no microphone, no precise location (region is shown at country or state level), no free-text chat, and no third-party ad SDKs. We're building to the amended COPPA Rule: separate consent for third-party disclosure, limited retention and a written security program. We'll have counsel review before launch. Where laws differ, such as India's DPDP rules, we'll follow the stricter reading.

**Is it just another game?**
It's a game that measures learning. Difficulty follows each child's skill, and the dashboard reports mastery, not playtime. We don't promise higher grades. We promise that a parent will see what their child practiced and how it went.

**What age?**
4 to 15. Ages 4–8 get a tutor with short sessions and big buttons. Ages 9–15 get a game hub, contests and community games. One account follows a child through both.

## 10. Closing call to action

Parents don't need another app that competes for their child's attention. They need one that earns it, and then lets go.

**Try BrightQuest free.** Add a child, set a daily limit, and read the first weekly insight. No payment required, and everything kids learn from is open.

**Schools: join the pilot.** Bring one classroom and we'll build the study with you.

### Pitch deck outline (8 slides)

**Slide 1. Learning kids choose, parents can see**
- BrightQuest: adaptive games for ages 4–15
- Kids mode and parent mode in one app
- Free to learn, always

**Slide 2. Parents are stuck**
- Screen-time guilt, with no way to judge quality
- Little visibility into what kids actually learn
- Apps built to hook, not teach

**Slide 3. One app, two modes**
- Ages 4–8: a calm adaptive tutor
- Ages 9–15: game hub, community creators, weekly contests
- Math, reading, physics, chemistry and memory

**Slide 4. Motivation science, with guardrails**
- Mastery, autonomy, friendly competition, forgiving streaks, flow
- Spaced practice, which research supports (modest effects)
- The no dark patterns pledge, published and auditable

**Slide 5. The parent dashboard**
- Time by day and subject, accuracy trend, skill mastery
- Focused minutes versus typical for age, late-session slowdown
- Plain-language insights, daily limits, no camera or mic

**Slide 6. A clear lane**
- Khan Academy Kids stops at 8; Prodigy and Matiks sell pressure
- Roblox has the creators but isn't learning-first
- BrightQuest: trusted, curated, 4–15

**Slide 7. Schools and business model**
- Pilot with an efficacy study aimed at ESSA Tier II–III
- Rosters, leagues and olympiads planned; core games live
- Free core, Family plan, per-seat school pricing; no pay-to-win

**Slide 8. Join us**
- Parents: try it free this week
- Schools: pilot a classroom with a built-in study
- Partners: help us prove it, openly
