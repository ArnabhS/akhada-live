# Akhada Live

Akhada Live is a fitness habit app for the Sarvam AI year-end hackathon, in the "Hit the Gym" track. The phone camera tracks the user's body, counts reps and checks form on the device. An AI commentator calls the workout live in the user's language, the way a cricket match is called, and the user can talk back ("my knee hurts") to change the workout.

The habit loop is the product: a daily "match" chosen for the user, automatic rep counting, live form correction, a scorecard after each match, streaks, and duels with friends. Commentary is what makes it fun; the loop is what makes it useful.

It is built as a mobile-first web app (installable as a PWA) so evaluators can open one link in a browser and try it without signing up.

## Current phase: Phase 1 only

**Build only Phase 1 now. Do not start later phases until the user asks.**

Phase 1 goal: a deployed app with all three screens on mock data, plus a proven connection to the Sarvam APIs. The user needs this to show progress at the hackathon checkpoint.

Phase 1 is done when all of these are true:

1. The project is scaffolded, runs locally with `npm run dev`, and builds with `npm run build`.
2. The three screens in "Screens" below exist and are navigable, using mock data from `src/data/`.
3. The Match screen shows the live camera preview after the user grants permission, with a clear fallback state when permission is denied. Rep count, form chips and joint overlay are mocked in Phase 1.
4. The language picker switches all interface text between the 10 languages listed below.
5. Server routes exist for the four Sarvam calls (chat, text-to-speech, speech-to-text, translate), and the API key never reaches the browser.
6. A `/status` page calls each route once with a tiny test input and shows pass or fail per product, with the error message on failure.
7. One real end-to-end path works from the Match screen: a "Hear a commentary sample" button asks Sarvam-105B for one short commentary line about a mock event (for example "rep 7, good depth, knees caving in") in the chosen language, turns it into audio with Bulbul, shows the text, and plays it.
8. The app is deployed and the live link works on a phone and on a laptop.
9. `README.md` explains what Akhada Live is, which Sarvam products it uses, how to run it, and the live link.

Out of scope for Phase 1: body tracking, real rep counting, form checks, voice input, duels, accounts, saving data to a server.

## Tech stack

- Next.js (App Router) with TypeScript
- Tailwind CSS
- Camera through `getUserMedia`; body tracking later with MediaPipe Pose Landmarker running in the browser
- Progress and settings in `localStorage`, wrapped in try/catch
- Deploy on Vercel
- No database and no login in Phase 1

## Sarvam API

Facts confirmed from docs.sarvam.ai on 25 December 2026:

- Base URL: `https://api.sarvam.ai`
- Auth header: `api-subscription-key: <key>`
- Chat: `POST /v1/chat/completions`, model `sarvam-105b`
- Speech to text: `POST /speech-to-text`, multipart form with `file`, `model` (Saaras) and `mode` (`transcribe`, `translate`, `codemix` and others)
- Text to speech (Bulbul): `POST /text-to-speech`
- Translate (Mayura / Sarvam Translate): `POST /translate`
- There are official Python and JavaScript SDKs, and a docs MCP server at `https://docs.sarvam.ai/_mcp/server`

Rules:

- **Before writing any Sarvam call, read the current docs page for that endpoint** (`https://docs.sarvam.ai/llms.txt` is the index). Do not guess request fields, model version strings, speaker names or language codes. Model versions change often.
- Sarvam Prism has not been checked against the docs yet. Read its docs before Phase 3 and tell the user if it does not fit the "third umpire" use described below.
- The key lives in `SARVAM_API_KEY` in `.env.local` (and in Vercel project settings). Commit a `.env.example`, never the key.
- All Sarvam calls go through server routes under `src/app/api/sarvam/`. The browser never calls `api.sarvam.ai` directly.
- Add a simple per-IP rate limit on these routes so a shared link cannot drain credits.
- Show text first and let audio follow, so the screen never waits silently on speech generation.
- Every Sarvam failure shows a readable message in the interface and falls back to text where possible.

The hackathon's Bulbul v4 Pro early access details are shared on the Sarvam Discord, not in the public docs. Ask the user for them before using v4 Pro.

## Languages

Support these 10 Indian languages from the start (the leaderboard gives points per language, up to 10), with English as an eleventh option:

Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia.

- Keep interface strings in one file per language under `src/i18n/`.
- Confirm each language's Sarvam code and Bulbul support in the docs before wiring it up. If Bulbul does not support one, swap it for a supported language and tell the user.
- Commentary is generated directly in the chosen language by Sarvam-105B, in the style of a local sports commentator, not translated from English.

## Screens

Mobile-first, single column, max width about 480px and centered on desktop. A top bar on every screen has the app name, the language picker and a streak chip. Bottom navigation: Today, Match, Scores, Duel.

1. **Today:** today's match (exercises, rounds, estimated minutes), the streak, the record to beat, and a large "Start match" button.
2. **Match (the main screen):**
   - Match strip: round, exercise name, timer.
   - Camera view with a joint overlay and a large rep counter.
   - Form chips for the current exercise (for squats: depth, back, knees).
   - Commentary card: the current line as text, with audio playing.
   - Actions: "Talk to coach" (mic) and "Pause".
   - Third umpire strip: shows the verdict on a borderline rep.
3. **Scores:** the scorecard after a match (reps, clean-form percentage, comparison with last session) and a short history.

The Duel tab shows a short "coming soon" state in Phase 1.

## How the real thing will work (for later phases)

- **Body tracking:** MediaPipe Pose Landmarker in the browser gives joint positions per frame. Video never leaves the device.
- **Rep counting:** a small state machine per exercise driven by joint angles (for squats: knee angle goes below a depth threshold, then back up).
- **Form checks:** two or three rule-based checks per exercise. Start with three exercises that work on both a propped-up phone and a laptop webcam: squats, jumping jacks and overhead arm raises.
- **Commentary engine:** the tracker emits events (rep done, bad rep, slowing down, new record, round over). Each event maps to a commentary line.
  - Pre-generate a bank of lines and audio per event type and per language, and cache them, so common moments play instantly.
  - Generate live with Sarvam-105B and Bulbul only for unusual moments (a record, a comeback, the final rep).
  - Never queue more than one line; drop stale lines so commentary does not lag behind the body.
- **Talking back:** Saaras transcribes the user, Sarvam-105B decides the change (swap exercise, shorten the round, rest), and the commentator says it.
- **Third umpire:** for a borderline rep, send a text summary of the joint angles to Sarvam Prism for a valid or not-valid decision with a probability, and show it.
- **Sample mode:** a recorded sample clip that runs through the same pipeline, so an evaluator can try everything without turning on a camera.

## Later phases (do not build yet)

- **Phase 2:** body tracking, rep counting and form checks for the three exercises; real scorecard.
- **Phase 3:** commentary engine with the cached phrase bank and live lines; third umpire with Prism; sample mode.
- **Phase 4:** talking to the coach by voice; daily match selection; streaks and records.
- **Phase 5:** duels by share link; polish; demo video; README update; product feedback notes for Sarvam.

## Working rules

- Commit small and often with clear messages. The leaderboard rewards commits on every day of the hackathon, so make at least one meaningful commit each day the user works.
- Never commit secrets. Check `git status` before each commit.
- Keep `README.md` current whenever a Sarvam product or a language is added.
- Privacy: camera video is processed on the device and is never uploaded or stored. Only short text summaries and the user's voice clips go to the server. Say this in the interface next to the camera.
- No personal data: no accounts and no real names in Phase 1.
- Safety: if the user reports pain, dizziness or injury, stop the exercise, suggest rest, and suggest seeing a doctor if it continues. Do not give medical advice or diagnose.
- Commentary can tease but must not insult the user's body, weight or appearance.
- When something in the Sarvam docs conflicts with this file, follow the docs and tell the user what changed.
- When a decision is unclear, pick the simpler option, note it in the README under "Decisions", and continue.
