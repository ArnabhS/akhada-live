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
- Token Factory, as the hackathon page defines it, means open-weight models (GLM, Gemma, DeepSeek, Kimi, Qwen) on one OpenAI-compatible API. The app does not use one yet, so do not list it as used.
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
- Send only rep events (player, rep number, clean or not, time) through our own backend, over a WebSocket at `/api/duel`. Never send video. Rooms are in memory and outlive a dropped connection.
- **Ghost mode:** play against a recorded run (your own best, or a built-in rival), so a lone evaluator can try a battle.
- Start with two players. Add more only if time allows.

**Drona, the coach that steps in**
- One bad rep: a short spoken cue.
- The same fault twice in a row: pause the count, show the correct position against the user's joint outline, explain the fix in one sentence, and ask for one practice rep before resuming.
- The user can ask "why?" by voice.
- In a battle, do not pause; give a short cue, and the bad rep does not score.
- After the match: name the most frequent fault and add a drill for it to the next match.

## Talking to Drona by voice (built)

Code: `backend/drona.py`, `frontend/src/components/drona-panel.tsx`, `frontend/src/match/changes.ts`. The fault step-in is built too (`stepIn` in the match page). Not built: adding a drill for the most common fault to the next match.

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
5. Third umpire with Prism; streaks and records; polish; demo video; README update; product feedback notes for Sarvam.

## Working rules

- Commit small and often with clear messages. The leaderboard rewards commits on every day of the hackathon, so make at least one meaningful commit each day the user works.
- Never commit secrets. Check `git status` before each commit.
- Keep `README.md` current whenever a Sarvam product or a language is added. Keep it short: pictures, video and how to try it first. Full detail goes in `docs/` (`features.md`, `decisions.md`, `privacy.md`, `backend.md`).
- Privacy: camera video is processed on the device and is never uploaded or stored. Only short text summaries and the user's voice clips go to the server. Say this in the interface next to the camera.
- No personal data: no accounts and no real names in Phase 1.
- Safety: if the user reports pain, dizziness or injury, stop the exercise, suggest rest, and suggest seeing a doctor if it continues. Do not give medical advice or diagnose.
- Commentary can tease but must not insult the user's body, weight or appearance.
- When something in the Sarvam docs conflicts with this file, follow the docs and tell the user what changed.
- When a decision is unclear, pick the simpler option, note it in `docs/decisions.md`, and continue.