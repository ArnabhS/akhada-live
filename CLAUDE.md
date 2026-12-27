# Akhada Live

Akhada Live is a fitness habit app for the Sarvam AI year-end hackathon, in the "Hit the Gym" track. The phone camera tracks the user's body, counts reps and checks form on the device. An AI commentator calls the workout live in the user's language, the way a cricket match is called, and the user can talk back ("my knee hurts") to change the workout.

The habit loop is the product: a daily "match" chosen for the user, automatic rep counting, live form correction, a scorecard after each match, streaks, and duels with friends. Commentary is what makes it fun; the loop is what makes it useful.

It is built as a mobile-first web app (installable as a PWA) so evaluators can open one link in a browser and try it without signing up.

## Phase 1 (first release)

**Phase 1 is live. Build items under "Later work" only when the user asks.**

Phase 1 goal: a deployed app with all three screens on mock data, plus a proven connection to the Sarvam APIs. The user needs this to show progress at the hackathon checkpoint.

Phase 1 is done when all of these are true:

1. The project is scaffolded, runs locally with `npm run dev`, and builds with `npm run build`.
2. The three screens in "Screens" below exist and are navigable. Reps, scores, streak and record come from real matches. A screen for something not built yet may show sample data, but must say so on the screen.
3. The Match screen shows the live camera preview after the user grants permission, with a clear fallback state when permission is denied. Rep count, form chips and joint overlay are mocked in Phase 1.
4. The language picker switches all interface text between the 10 languages listed below.
5. Server routes exist for the four Sarvam calls (chat, text-to-speech, speech-to-text, translate), and the API key never reaches the browser.
6. A `/status` page calls each route once with a tiny test input and shows pass or fail per product, with the error message on failure.
7. One real end-to-end path works from the Match screen: a "Hear a commentary sample" button asks Sarvam-105B for one short commentary line about a mock event (for example "rep 7, good depth, knees caving in") in the chosen language, turns it into audio with Bulbul, shows the text, and plays it.
8. The app is deployed and the live link works on a phone and on a laptop.
9. `README.md` explains what Akhada Live is, which Sarvam products it uses, how to run it, and the live link.

Out of scope for Phase 1: body tracking, real rep counting, form checks, voice input, duels, accounts, saving data to a server.

## Tech stack

- `frontend/`: Next.js (App Router) with TypeScript, exported to plain files and served by nginx. It has no server code.
- `backend/`: a separate FastAPI service in Python. It is the only part that calls Sarvam.
- `docker-compose.yml` runs both services. `render.yaml` creates the same two on Render, which cannot run Compose files.
- Tailwind CSS
- Camera through `getUserMedia`; body tracking later with MediaPipe Pose Landmarker running in the browser
- Progress and settings in `localStorage`, wrapped in try/catch
- Deploy on Render
- No login. MongoDB holds only the tournament

## Sarvam API

Facts confirmed from docs.sarvam.ai on 25 December 2026:

- Base URL: `https://api.sarvam.ai`
- Auth header: `api-subscription-key: <key>`
- Chat: `POST /v2/chat/completions`, model `sarvam-105b` (`/v1` is legacy). Send `reasoning_effort: "none"`: `null` leaves thinking on and returns an empty line.
- Decisions (Prism): `POST /v2/systemone`, model `sarvam-prism`. Takes text or JSON and returns a probability.
- Speech to text: `POST /speech-to-text`, multipart form with `file`, `model` (Saaras) and `mode` (`transcribe`, `translate`, `codemix` and others)
- Dictate: `POST /v2/dictate`, optional `model` (`dictate-v1`; the app does not pin a dated one), for clips up to 30 seconds. Saaras plus an editing step, so it returns tidy text and the raw transcript. English and 22 Indian languages, ₹0.50 per minute of audio.
- Text to speech (Bulbul): `POST /text-to-speech`
- Document AI: `POST /doc-ai/v1/job/extract` (multipart `file` and a JSON `schema`), then `GET /doc-ai/v1/job/{id}/status` and `/results`. Model `sarvam-vision-v1`. ₹1 a page.
- Token Factory: the `/v2` API. Sarvam's docs say it covers Sarvam-105B, Prism and the open-weight models; the hackathon page describes it as the open-weight ones only (GLM, Gemma, DeepSeek, Kimi, Qwen). The app calls one for Drona's drill. `GET /v2/models` lists models and prices, with no key.
    - Best fit for us: `deepseekv4.1-flash-1214`, same endpoint and key as `sarvam-105b`, strict JSON, `reasoning_effort: "none"`. ₹14 in and ₹55 out per million tokens until the end of 2026. The GLM models cannot turn thinking off.
    - 50 requests a minute on pay as you go.
- Prices, read on 27 December 2026, without GST: Sarvam-105B ₹10 in and ₹25 out per million tokens, Prism ₹4 in, Bulbul v4 Flash and Mayura ₹2 per 1,000 characters each, Saaras ₹0.49 a minute. **Credits are tight: give the user a cost in rupees and wait for a yes before any bulk run.**
- Translate (Mayura / Sarvam Translate): `POST /translate`
- There are official Python and JavaScript SDKs, and a docs MCP server at `https://docs.sarvam.ai/_mcp/server`

Rules:

- **Before writing any Sarvam call, read the current docs page for that endpoint** (`https://docs.sarvam.ai/llms.txt` is the index). Do not guess request fields, model version strings, speaker names or language codes. Model versions change often.
- The key lives in `SARVAM_API_KEY` in `.env` or `.env.local` at the repo root (and in the Render dashboard). Commit a `.env.example`, never the key.
- All Sarvam calls go through the backend service. The browser never calls `api.sarvam.ai` directly.
- Add a simple per-IP rate limit on these routes so a shared link cannot drain credits.
- Show text first and let audio follow, so the screen never waits silently on speech generation.
- Every Sarvam failure shows a readable message in the interface and falls back to text where possible.

The hackathon's Bulbul v4 Pro early access details are shared on the Sarvam Discord, not in the public docs. Ask the user for them before using v4 Pro.

## Languages

Support these 10 Indian languages from the start (the leaderboard gives points per language, up to 10), with English as an eleventh option:

Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia.

- Keep interface strings in one file per language under `frontend/src/i18n/`.
- Confirm each language's Sarvam code and Bulbul support in the docs before wiring it up. If Bulbul does not support one, swap it for a supported language and tell the user.
- Commentary is generated directly in the chosen language by Sarvam-105B, in the style of a local sports commentator, not translated from English. Only if that fails or is too slow does Mayura translate a fixed, plain English line as a backup. Do not translate commentary into other languages: tests showed it can reverse a form tip.

## Design

The look is the Mitti theme in `design/`. Read `design/DESIGN.md` before any interface work, and use its colours, type and motion. The colour names are set in `frontend/src/app/globals.css`. The coach is called Drona everywhere.

## Screens

Mobile-first, single column, max width about 480px and centered on desktop. A top bar on every screen has the app name, the language picker and a streak chip. Bottom navigation: Today, Match, Scores, Duel.

0. **Hero (`/`, built):** the only full-width page: what the app is, "Try now" (opens Today), the sample match and the demo video. A figure does squats while a commentary line changes language; "Hear it" plays its recorded voice. The lines are in `frontend/src/match/hero-lines.ts`, copied from the bank, and a test checks that they still match.

1. **Today (`/today`):** today's match (exercises, rounds, estimated minutes), the streak, the record to beat, and a large "Start match" button.
2. **Match (the main screen):**
    - Match strip: round, exercise name, timer.
    - Camera view with a joint overlay and a large rep counter.
    - Form chips for the current exercise (for squats: depth, back, knees).
    - Commentary card: the current line as text, with audio playing.
    - Actions: "Ask Drona" (opens the talk screen) and "Pause".
    - Third umpire strip: shows the verdict on a borderline rep.
    - Before each exercise: a short demo with spoken instructions, then practice reps with the figure (not counted). Two buttons: Skip, and Continue, which unlocks only after a rep with the right form and then goes by itself after 5 seconds. A setting turns the demo off.
3. **Scores:** the scorecard after a match (reps, clean-form percentage, comparison with last session) and a short history.

The Duel tab invites a friend by link, or races a ghost.

## Two headline features: Dangal (multiplayer) and Drona (coach)

These are what set the app apart. They are built in the later phases, not Phase 1.

**Dangal, live battles** (built: rooms and ghost mode)

Code: `backend/duel.py`, `frontend/src/match/use-duel.ts`, `frontend/src/match/duel.ts`, `frontend/src/match/ghost.ts`, `frontend/src/match/use-ghost.ts`, `frontend/src/app/duel/`. A live duel and a ghost race share one screen, `duel/live`.

- A player creates a room and shares a link. A friend joins, no account needed.
- 60-second rep battle. Only clean reps score. One commentator calls both players.
- Both players show side by side: you on camera, your friend as a moving figure (`frontend/src/tracking/pose.ts`, `drawFigure` in `draw.ts`, `components/friend-figure.tsx`). A ghost moves too. Push-ups are stacked.
- Send only rep events and joint positions (13 points, 12 times a second) through our own backend, over a WebSocket at `/api/duel`. Never send video. A pose goes only to an app that said `poses: true`, and is dropped rather than queued. Rooms are in memory and outlive a dropped connection.
- **Ghost mode:** play against a recorded run (your own best, or a built-in rival), so a lone evaluator can try a battle.
- Start with two players. Add more only if time allows.

**Drona, the coach that steps in**
- One bad rep: a short spoken cue.
- The same fault twice in a row: pause the count, show the correct position against the user's joint outline, explain the fix in one sentence, and ask for one practice rep before resuming.
- The user can ask "why?" by voice.
- In a battle, do not pause; give a short cue, and the bad rep does not score.
- After the match: name the most frequent fault and add a drill for it to the next match.

## Talking to Drona by voice (built)

Code: `backend/drona.py`, `frontend/src/components/drona-panel.tsx`, `frontend/src/match/changes.ts`. The fault step-in is built too (`stepIn` in the match page).

- Drona answers in the language the player spoke, not the one on screen. If Saaras is unsure, or it was only one or two English words, he uses the one on screen (`reply_language`).
- Push to talk. Saaras transcribes (mixed language is fine), Sarvam-105B returns a structured action, and Bulbul speaks the reply. All calls go through the backend service.
- Allowed actions: pause, resume, rest, swap exercise, fewer reps, end match, answer a question, add exercise.
- Pain, dizziness or injury: stop the exercise at once. Ask where it hurts and whether it is a little or a lot, unless they said so. A little: offer an exercise that spares that part. A lot, or a back or neck: end the match. Chest, head or breathing: stop at once, no questions. Suggest a doctor if it continues. Never diagnose. These lines are written by hand (`backend/pain.py`, `frontend/src/match/pain.ts`), never by the model.
- Show what was heard and what will change, so a wrong transcription can be corrected. Always have buttons as a fallback.

Drona has his own voice, `DRONA` in `backend/languages.py`: deep, slow and steady, the same man in every language. He speaks demos, corrections and answers. The commentator speaks everything else.

## Workout diary with Sarvam Dictate (built)

Code: `backend/diary.py`, `frontend/src/match/diary.ts`, `frontend/src/match/use-diary.ts`, `frontend/src/components/diary.tsx`, `diary-offer.tsx`. A note shapes only the match right after it.

- After a match, on Scores, the user can say how it went, in up to 30 seconds. Optional, with a skip.
- Sarvam Dictate turns it into a short, tidy note. Show it so the user can correct or delete it. Save it in `localStorage`; never store the audio.
- Drona reads the latest note before choosing the next match. Sarvam-105B may only return fixed choices (easier, same, harder, body part to avoid, exercise to swap); validate them. Show what changed and why.
- Pain, dizziness or injury in a note follows the same safety rule as "Talking to Drona by voice".
- Voice commands during a match stay on Saaras: they must be fast, and Sarvam-105B already works out the meaning.

## Your own plan with Document AI (built)

Code: `backend/plan.py`, `extract` in `backend/sarvam.py`, `frontend/src/match/plan.ts`, `frontend/src/app/plan/page.tsx`. Opened from "Choose a workout".

- A photo of a workout plan becomes sets and reps of the exercises in the library. The player checks it before it is used. Everything else is listed as not counted yet.
- With a plan, a match has only the exercises in it. Without one, every match is squats, jumping jacks, shoulder circles, push-ups, always in that order.
- Drona's change from the diary also applies to a plan. Pain must never leave the painful exercise in.
- Never store the photo. Sarvam keeps Document AI files for about 8 days: keep that note on the screen.

## Dynamic exercises and workouts (built)

Code: `frontend/src/tracking/moves.ts` (every exercise as data), `poses.ts` (their figures), `frontend/src/match/workouts.ts` (ready-made workouts), `use-own.ts`, `frontend/src/components/own-maker.tsx`, `backend/exercise.py`. All on `/plan`, "Choose a workout".

An exercise is data, not code: the movement it follows, start and end thresholds, up to three form checks chosen from a fixed list, default reps. To add one to the library: `exercises.ts`, `moves.ts`, `poses.ts`, `backend/coach.py`, `plan.py`, `exercise.py` and the 11 language files.

- **User adds:** types or says a name. Sarvam-105B picks one fixed choice: an exercise in the library, one of 7 movements, or a timer. Validate it; reject anything else. The name stays on the device as typed, and never goes into a commentary prompt ("own" is sent instead).
- **Teach by doing:** the user performs 2 slow reps and the app sets the thresholds from them.
- **Drona adds or swaps** any library exercise when asked. For pain he still offers only squats or arm raises.
- Push-ups are built in and counted from the side view (elbow angle, body line). The usual match ends with push-ups, unless the player uses their own plan.
- Exercises the camera cannot judge reliably (other floor work, weights, holds) run on a timer, earn no points, and say so on screen.
- The library has 15: the four built-in, seven more the camera counts, and four holds. Custom ones are saved in `localStorage`. Duels use only the four. A match with a custom one is not sent to the tournament.

## Game layer

Points come from clean reps only, never from speed. Screens: `design/Match.dc.html`, `design/Ladder.dc.html`, `design/Share.dc.html`.

- **Combo:** 5 clean reps in a row doubles points (x2) and the commentator gets louder. A bad rep resets it.
- **Gada meter:** clean reps fill it. When full, a 10-second power round counts double.
- **Rival ladder:** three bot rivals in order: Chhotu Chela, Bijli Bai, Rustam. Each has a pace, a personality and short teasing lines. Beating one unlocks the next. Never insult body, weight or appearance.
- **Share card:** image with rival beaten, clean reps and the live link. No camera image, no names. Use the Web Share API, with a download fallback.
- **Ranks:** Chela, Pehelwan (500 points), Ustaad of the Akhada (1500), Hind Kesari (4000).
- **Daily challenge:** one per day, for example 10 clean squats in a row.
- **Unlockable commentator voices:** radio voice, village announcer. Use only speakers listed in the Sarvam docs.
- Save progress in `localStorage`.

**Build order:** combo, rival ladder, share card, then gada meter, ranks, daily challenge, voices.

## Five-day tournament (built)

A board of real players at `/tournament`, alongside the bot rival ladder. Code: `backend/tournament.py`, `backend/names.py`, `frontend/src/match/tournament.ts`.

- Score: points from clean reps, using the combo rules. Each tournament lasts 5 days, India time: the first is 25 to 29 December 2026, then a new one starts every 5 days. Also shows today's scores and the last tournament's top 3. Never show made-up players.
- Names: no accounts. A random wrestler nickname (for example "Toofani Tiger 42") with a reroll button, or a typed one of 3 to 20 letters. Sarvam-105B writes the random ones in batches, with a word list as backup. Prism checks typed ones for abuse.
- Joining is opt-in from the scorecard; later matches then count by themselves. Send only the device id, name, points, reps and exercise. Never video. Leaving deletes everything.
- Storage: MongoDB (Atlas on the live site through `MONGODB_URI`, a local container in Docker Compose). Without it the page says it is not open and matches still work. Keep it that way.
- Cheating: the backend rejects impossible points, matches sent too fast, repeats and more than 40 matches a day. Call it a casual board.
- Any new kind of stored data must be added to `docs/privacy.md`, and to the short Privacy section of the README if it matters to players.

## Stadium: friends watch and cheer (to do, not built)

A crowd for a workout. Friends and family open a watch link, see the player as a moving figure, hear the match in their own language, and cheer by voice. This is the main thing that sets the app apart, so build it before Drona's eye.

**What it does**
- The player turns it on before a match or a duel ("Let friends watch"). Off by default. It makes a watch link to share, with a clear "Watching: 3" and a stop button on the player's screen.
- `/watch/[room]`: no account. The viewer picks a language, sees a drawn figure (two in a duel), the clean reps, the combo and the clock, and hears the commentary in that language.
- **Cheer:** hold to talk, up to 5 seconds. Saaras writes it down, Prism checks it for abuse, Mayura (or Sarvam-105B) puts it in the player's language, and Bulbul says it in the commentator's voice, for example "Dadi says: shabash!". Tap buttons (clap, "One more!", "Shabash!") work without a microphone and make no Sarvam calls.
- The player hears at most one cheer every 10 seconds, between reps, never over Drona or a pain question. The rest show as text.

**How to build it**
- Extend the duel room (`backend/duel.py`, `/api/duel`): viewers are a new kind of seat that can only watch and cheer. Do not write a second room system. At most 20 viewers a room.
- Send joint positions, not video: about 12 points, rounded, 10 times a second, and only while someone is watching. Built for duels: reuse `Pose`, `PoseTrack`, `drawFigure` and `_pass_on` in `duel.py`. Reuse the figure drawing in `frontend/src/tracking/draw.ts` and `frontend/src/components/posed-figure.tsx`. The sample figure (`sample.ts`) can stand in for the player when testing.
- Raise `MAX_MESSAGE` only for the player's position messages. Rate-limit cheers for each viewer and each room.
- Viewers hear prepared lines from `frontend/public/lines/` in their language; a live line is made once for each language in use, not once for each viewer.
- A viewer types a short name, checked by Prism like tournament names. Nothing is stored: positions, cheers and audio are gone when the match ends.
- **Privacy:** only duels send body positions so far. This shows them to more people, so say so on the "Let friends watch" screen and update `docs/privacy.md` and the README before it ships. Never send the camera picture.

**What we found out (27 December 2026)**
- We searched the READMEs of 215 public hackathon entries by keyword. None seems to describe friends watching a workout live and cheering, so steps 1 to 4 matter most.
- A voice cheer costs about ₹0.22: Saaras for 5 seconds ₹0.04, Mayura ₹0.08, Bulbul ₹0.10, Prism almost nothing. One every 10 seconds would be about ₹4 for a 3-minute match, so speak at most 6 in a match and take at most 3 from each viewer. After that, offer only tap cheers.
- Tap cheers can also be spoken for free in a match: record "One more!" and "Shabash!" once in each language with `backend/make_lines.py` (about ₹1 in all).
- For a prepared line, send viewers its key (`clean`, `half`, `fault-depth`), not its text. Each viewer's browser plays that line in its own language from `frontend/public/lines/`, with no Sarvam call. The text of a line differs between languages, so pick any variant.
- A solo match has no room today: its commentary comes from `/api/commentary`, not the duel socket. It needs a room with one player and no race clock. `Room` and `_changed` in `duel.py` assume two players.
- `MAX_MESSAGE` is 500 characters. Twelve points with whole-number x and y from 0 to 999 fit in about 100, so it may not need raising.
- Rooms are in memory on one free Render service: a deploy or restart ends them. Viewers must reconnect by themselves, as duels do.
- Voice cheers need `/api/hear`'s limits, not a new open route, or a shared link could spend the credits.

**Build order** (each step works on its own)
1. Watch link with a live figure, reps and clock.
2. Commentary in each viewer's language.
3. Tap cheers.
4. Voice cheers.
5. Watching a duel.

**Done when** two phones in different languages can watch one match, a spoken cheer reaches the player in their language in about 4 seconds, and losing a viewer never disturbs the match.

## Drona's eye: a trainer's view of every rep (to do, not built)

The camera already measures every joint, but the player only hears "clean" or "not clean". Drona should notice what a trainer notices, and stop a set when the form fades.

- **Ends the set in time:** compare each rep with the player's own first three clean reps. When depth, speed or steadiness drops clearly for two reps in a row, Drona says something like "Form is slipping. Stop at 9, that is a good set." The player can carry on. Not in duels.
- **Notices patterns:** one side lower than the other, a knee drifting in, rushing the way down, depth fading late in the set. Say at most one after a round, with one thing to try.
- **First check (optional):** 5 squats, 5 arm raises and 3 push-ups. Drona then says two strengths and one thing to work on, and offers a plan from the library for it.
- **Progress:** save the average depth and evenness of each session on the device, and show it on Scores ("Your squat is deeper than last week"). Compare only the same exercise and camera view.

**How to build it**
- `Rep` in `frontend/src/tracking/rep-counter.ts` already has `peak`. Add the time down, the time up and the left and right difference. Put the judging in a new `frontend/src/tracking/eye.ts` as plain functions with tests. No model decides this.
- Sarvam-105B only words the result, from numbers and fixed names; the common lines go in the prepared bank.
- A phone camera is not exact. Ignore small differences, need two or more reps before saying anything, and say "it looks like". Never diagnose, never promise to prevent injury, never comment on weight or looks. Pain rules always come first.

**What we found out (27 December 2026)**
- At least one other entry compares rep speed with the first reps to guess effort. Ours should stand out by stopping the set and saying why, in the player's language.
- Phone tracking is off by about 5 to 11 degrees at the hip, knee and trunk (sources in `docs/decisions.md`). A drop in depth must be clearly bigger than that before Drona speaks: start at 15 degrees and tune it on real people.

**Build order:** set stopper, one pattern after a round, progress on Scores, first check.

## Drona's drill (built)

Code: `backend/drill.py`, `frontend/src/match/drill.ts`, `use-drill.ts`, `frontend/src/components/drill-offer.tsx`. Our real use of an open-weight Token Factory model.

- After a match, `/api/drill` sends DeepSeek only numbers and fixed names: how often each mistake was made in the last 3 matches. Never a note's words, a name or video.
- It picks a mistake, one of the exercises listed for it in `HELPS`, and short, medium or long. Anything else is refused, and code takes the most frequent mistake in its own exercise.
- Offered on Scores and Today, and shown after the sample match. The player says yes or no, and can undo it. It is only for the match right after.
- Pain wins: no drill if pain came up in the match (`hurt`) or in the diary note. "Easier", "harder" and "swap" from the diary apply to the drill too, in code.
- When the drill is the exercise with the mistake, Drona says the prepared `fix-` line in its demo. No new voice was recorded.
- A new form check needs an entry in `HELPS`; a test checks this. About ₹0.01 a match.

## How the real thing will work (for later phases)

- **Body tracking:** MediaPipe Pose Landmarker in the browser gives joint positions per frame. Video never leaves the device.
- **Rep counting:** a small state machine per exercise driven by joint angles (for squats: knee angle goes below a depth threshold, then back up).
- **Form checks:** two or three rule-based checks per exercise. Built: squats, jumping jacks, arm raises, push-ups. Started with three exercises that work on both a propped-up phone and a laptop webcam: squats, jumping jacks and overhead arm raises.
- **Commentary engine:** the tracker emits events (rep done, bad rep, slowing down, new record, round over). Each event maps to a commentary line.
    - Pre-generate a bank of lines and audio per event type and per language, and cache them, so common moments play instantly.
    - Generate live with Sarvam-105B and Bulbul only for unusual moments (a record, a comeback, the final rep).
    - Never queue more than one line; drop stale lines so commentary does not lag behind the body.
    - Built: the bank is `frontend/public/lines/`, made by `backend/make_lines.py` and played by `frontend/src/match/bank.ts`, which decides what is prepared and what is live. Form tips in it are the on-screen `advice_` strings, never written by the model. A new exercise or form check needs its lines too: run the generator again and read the new demo. Prepared lines hold no numbers.
- **Talking back:** Saaras transcribes the user, Sarvam-105B decides the change (swap exercise, shorten the round, rest), and the commentator says it.
- **Third umpire:** for a borderline rep, send a text summary of the joint angles to Sarvam Prism for a valid or not-valid decision with a probability, and show it.
- **Sample mode (built):** a drawn figure whose joint positions run through the same pipeline, at `/match?sample=1`, so an evaluator can try everything without a camera. Code: `frontend/src/tracking/sample.ts`. Never save its reps.

## Later work (build only when the user asks)

Check what already exists before starting an item.

1. Game layer: combo, rival ladder, share card.
2. Commentary engine with the cached phrase bank and live lines; Drona coach interventions; voice talk-back.
3. (Built: dynamic exercises, ready-made workouts, sample mode and the workout diary.)
4. (Built: live two-player rooms, ghost mode and the tournament.)
5. (Built: Drona's drill.) **Next:** Stadium (friends watch and cheer), then Drona's eye. Each has its own section above.
6. Third umpire with Prism; streaks and records; polish; demo video; README update; product feedback notes for Sarvam.

## How the project is judged

From the [hackathon page](https://www.sarvam.ai/year-end-hackathon), 27 December 2026. Submissions close at 12 AM on 30 December, India time, so 29 December is the last full day. Keep it for fixes and the final submission.

- Judges review every submission in full: 90% of the result. The leaderboard is the other 10%.
- The leaderboard's project score gives 0 to 10 for each of: does it work, Sarvam depth, usefulness, originality, polish.
- Before building something, ask which of these five it improves. A judge should see it within two minutes, without a second phone if possible: every new feature needs a way to try it in the sample match.

## Working rules

- Commit small and often with clear messages. The leaderboard rewards commits on every day of the hackathon, so make at least one meaningful commit each day the user works.
- Never commit secrets. Check `git status` before each commit.
- Keep `README.md` current whenever a Sarvam product or a language is added. Keep it short: pictures, video and how to try it first. Full detail goes in `docs/` (`features.md`, `decisions.md`, `privacy.md`, `backend.md`).
- Privacy: camera video is processed on the device and is never uploaded or stored. Only short text summaries, the user's voice clips and, in a duel, joint positions go to the server. Say this in the interface next to the camera.
- No personal data: no accounts and no real names in Phase 1.
- Safety: if the user reports pain, dizziness or injury, stop the exercise, suggest rest, and suggest seeing a doctor if it continues. Do not give medical advice or diagnose.
- Commentary can tease but must not insult the user's body, weight or appearance.
- When something in the Sarvam docs conflicts with this file, follow the docs and tell the user what changed.
- When a decision is unclear, pick the simpler option, note it in `docs/decisions.md`, and continue.