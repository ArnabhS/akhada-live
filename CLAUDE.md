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
    - A bar for how much further the rep has to go, green once the range is enough, and the part that went wrong in red (`drawBar` and `AT_FAULT` in `draw.ts`, `progress` in `rep-counter.ts`). A new check needs its body part in `AT_FAULT`. Duels and ghost races show both on the player's own half; `barPlace` keeps the bar clear of the score and the clock.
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

## Week-long tournament (built)

A board of real players at `/tournament`, alongside the bot rival ladder. Code: `backend/tournament.py`, `backend/names.py`, `frontend/src/match/tournament.ts`.

- Score: points from clean reps, using the combo rules. Each tournament lasts 7 days, India time: the first is 25 to 31 December 2026, then a new one starts every 7 days. Also shows today's scores and the last tournament's top 3. Never show made-up players.
- Names: no accounts. A random wrestler nickname (for example "Toofani Tiger 42") with a reroll button, or a typed one of 3 to 20 letters. Sarvam-105B writes the random ones in batches, with a word list as backup. Prism checks typed ones for abuse.
- Joining is opt-in from the scorecard; later matches then count by themselves. Send only the device id, name, points, reps and exercise. Never video. Leaving deletes everything.
- Storage: MongoDB (Atlas on the live site through `MONGODB_URI`, a local container in Docker Compose). Without it the page says it is not open and matches still work. Keep it that way.
- Cheating: the backend rejects impossible points, matches sent too fast, repeats and more than 40 matches a day. Call it a casual board.
- Any new kind of stored data must be added to `docs/privacy.md`, and to the short Privacy section of the README if it matters to players.

## Stadium: friends watch and cheer (built, except watching a duel)

Code: `backend/stadium.py` (the crowd, a part of the rooms in `duel.py`), `/api/cheer` in `backend/main.py`, `frontend/src/match/use-show.ts` (player), `use-watch.ts` (viewer), `stadium.ts`, `room-socket.ts` (the connection, shared with duels), `frontend/src/components/let-watch.tsx`, `cheers.tsx`, `frontend/src/app/watch/`.

- The player turns on "Let friends watch" before a match, also in the sample match. Off by default. The link is `/watch?room=…`, because the frontend is plain files. Its code can only watch and cheer.
- A viewer picks a language and who they are from a list ("Dadi", "Coach"). Nobody types a name. The words in `NAMES` in `stadium.py` and `who_…` in the language files must match.
- Viewers get joint positions, the state of the match and the key of each prepared line, which their browser plays in their own language. Live lines are written once for each language, for at most 3 languages.
- Drona's answers and anything about pain are never sent to viewers. Only lines from `say()` in `use-commentator.ts` are.
- **Tap cheers** are free. "One more!" and "Shabash!" are recorded (`cheer-…` in the bank) and said between two calls, at most one every 12 seconds. **Voice cheers** (about ₹0.20 each): Saaras, a word list and Prism, Sarvam-105B to translate (Mayura as the backup), Prism again on the translated words, then Bulbul. 3 for each viewer, 6 in a match, one every 10 seconds. The player hears one only when nobody else is talking.
- **Never send the camera picture.** Any change to what viewers see must be added to `docs/privacy.md`.
- **To do, only when the user asks:** watching a duel, where both players must agree.

## Drona's eye: a trainer's view of every rep (built, except the first check)

Code: `frontend/src/tracking/eye.ts` (all the judging, with tests), `rep-counter.ts` (`Trace`: range, times, sides, knee width), `frontend/src/match/progress.ts`, `frontend/src/components/eye-card.tsx`, `SlipCard` in the match page, `backend/eye.py` and `eye.json`.

- **Ends the set in time:** each rep is compared with the player's own first three clean ones. Two in a row that are 15 degrees smaller, 1.6 times slower, or 15 degrees more uneven: Drona says so, and the set ends after 9 seconds. A tap or two more reps means carry on. Once a round, never in a race or duel, never after pain.
- **One pattern after a round:** `PATTERNS` in `eye.ts`. The last round's shows only on the scorecard.
- **Progress:** `measured` in each saved round. Compare only the same exercise and camera view, and call a change under 8 degrees "the same".
- The code decides, never a model. The lines are written by hand, say "it looks like", and are in the language files as `eye_…` and in `backend/eye.json`. A test checks that they match, so change both. They are recorded: after a change, run `backend/make_lines.py` with `ONLY=eye` (about ₹0.25 a line, ask first).
- Never diagnose, never promise to prevent injury, never comment on weight or looks. Pain rules always come first.
- In the sample match, jumping jacks fade after three reps and one arm stays lower in the arm raises, so judges see both.
- **To do, only when the user asks:** tuning the limits on real people, and a first check: 5 squats, 5 arm raises and 3 push-ups, then two strengths, one thing to work on and a plan for it.

## Drona's drill (built)

Code: `backend/drill.py`, `frontend/src/match/drill.ts`, `use-drill.ts`, `frontend/src/components/drill-offer.tsx`. Our real use of an open-weight Token Factory model.

- After a match, `/api/drill` sends DeepSeek only numbers and fixed names: how often each mistake was made in the last 3 matches. Never a note's words, a name or video.
- It picks a mistake, one of the exercises listed for it in `HELPS`, and short, medium or long. Anything else is refused, and code takes the most frequent mistake in its own exercise.
- Offered on Scores and Today, and shown after the sample match. The player says yes or no, and can undo it. It is only for the match right after.
- Pain wins: no drill if pain came up in the match (`hurt`) or in the diary note. "Easier", "harder" and "swap" from the diary apply to the drill too, in code.
- When the drill is the exercise with the mistake, Drona says the prepared `fix-` line in its demo. No new voice was recorded.
- A new form check needs an entry in `HELPS`; a test checks this. About ₹0.01 a match.

## Match Day: the show around the match (next to build, 28 December)

The app already sounds like a sports broadcast. Match Day adds what happens around a big match: **your rival calls, you play, you face the press, and tomorrow's paper prints your quote.** It gives Voice Agents, Content Studio and Cowork a real job each. Build in this order, finish one part before starting the next, and commit each part separately. Nothing here may slow down or break a normal match.

**First: test before building.** The user makes the reporter in the [Voice Agents dashboard](https://platform.sarvam.ai/samvaad) and talks to him in Hindi and one more language. If he is slow, dull or not covered by the credits, stop and tell the user.

### 1. Press conference (Sarvam Voice Agents) (built)

Code: `backend/calls.py` (the relay for every call), `backend/press.py` (facts, limits and headline), `press.json` (the greeting, the same as `pressHello` and `pressHow` in the language files; a test checks it), `frontend/src/match/press.ts`, `live-call.ts` (microphone and sound), `frontend/src/components/press-card.tsx`. The call goes browser, our backend, Sarvam. Tests use a pretend reporter: a real call costs up to ₹7, so ask first. The agent's prompt lives in the Voice Agents dashboard.

- After a match, on Scores, a button: "Face the press". Optional, never automatic, and also after the sample match so that judges can try it.
- A cheeky reporter asks three short questions about this match, one at a time, in the player's language, and picks up on what they said. At most 90 seconds, then he thanks them and ends the call. A clear "End" button at all times.
- He knows only facts from the match, sent as `agent_variables`: exercise, clean reps, total reps, longest run, most frequent mistake, rival and result, whether the player stopped and started again. Never a diary note, a name, or anything about pain. He must not invent numbers.
- Show the words live from `transcriptCallback`, so the player sees what was heard.
- **The headline:** afterwards Sarvam-105B picks the player's best line. Code checks that it is word for word from what the player said, and Prism checks it for abuse. The player can accept it, pick another or drop it. Only an accepted line goes on the share card.
- **Without a microphone, or if the agent fails:** the same three questions as text, with ready answers to tap.

### 2. Your rival calls (Sarvam Voice Agents) (built)

Code: `backend/rivals.py`, `rivals.json` (the first words, the same as `rivalHello`, `…_taunt` and `…_beaten` in the language files; a test checks it), `frontend/src/match/ring.ts` (who calls and when), `use-ring.ts`, `frontend/src/components/rival-call.tsx`. One agent (`AGENT_RIVAL_ID`) plays all three, set up as in `docs/rival-agents.md`; the user chose this, so they share a voice. A rival with their own agent id uses that instead. Without any id they call in writing. A real call costs about ₹3.50, so ask first.

- On Today or the ladder, an incoming call screen inside the app from the next rival (Chhotu Chela, Bijli Bai, Rustam): Accept or Decline. Declining costs nothing. At most once a day, never during a match, never a real phone call.
- The rival teases in character for up to 45 seconds and the player can answer back. The call ends with "Start match" against that rival. After losing, the rival may call once with an excuse.
- Reuse the code from the press conference with another agent or starting state. Do not write a second voice system.

### 3. The demo in every language (Sarvam Content Studio)

- Dub the demo video into the 10 languages with the [dubbing API](https://docs.sarvam.ai/creative/api/dubbing/overview.md), once, from a script in `backend/`. The home page plays the player's language, with subtitles, and English as the backup.
- It costs about ₹40 for each minute and language. Work out the total and ask the user before running it. Use preset voices, not a clone.
- Say on the page that the dub was made with Sarvam Content Studio. If the original changes, dub it again.

### 4. Akhada Samachar (built, first run on 28 December, schedule still paused)

Code: `backend/paper.py` (facts, checks, quotes), `backend/make_editor.py` (sets up the agent), `frontend/src/components/paper.tsx`, `ForThePaper` in `press-card.tsx`. Set up as in `docs/morning-paper.md`. It uses Managed Agents, because Sarvam lists Cowork's schedules under a paid plan; the routes would also work for Cowork. Never call it Cowork in the README or the submission unless a Cowork agent really writes it. A run costs credits, so ask first. The plan was:

- A scheduled Cowork agent reads yesterday's results from our backend each morning, writes a short, funny paper and sends it back. It shows at the top of `/tournament`.
- The user sets up the agent in Cowork. We build two routes: one to read, one to publish, each needing a secret key from `.env`. Check the length, language and words (Prism) before showing anything.
- Use only real results and nicknames from the board, and quotes the player chose to publish, with a separate yes for this. If nothing happened yesterday, say so. Never make up players, scores or quotes.
- Cowork works on its own schedule. The app cannot call it, so never let a screen wait for it.

### Rules for all of Match Day

- **Read the docs first:** [web SDK](https://docs.sarvam.ai/voice-agents/deploy/sdks/web.md), [variables](https://docs.sarvam.ai/voice-agents/build/variables-personalization.md), [pricing](https://docs.sarvam.ai/voice-agents/pricing.md). On 28 December the package was `@sarvam/voice-agents-sdk`. A dropped call cannot be continued, only started again.
- **Voice Agents has its own key** (`AGENT_API_KEY`), its own address (`apps.sarvam.ai`) and the header `X-API-Key`. We do not use the SDK: our backend relays the call, so the ids stay hidden too.
- **The key stays on the server.** With the SDK this would mean: set the SDK's `baseUrl` to our backend and leave its `apiKey` empty. If the signed WebSocket then goes from the browser straight to Sarvam, that is an exception to "All Sarvam calls go through the backend service": note it in `docs/decisions.md` and `docs/privacy.md`.
- **Limit the cost:** about ₹3.50 a minute. Set a time limit in code as well as in the agent, a limit for each IP address, and a daily limit for the whole site. Over the limit, use the written version.
- **Pain comes first.** The reporter and the rivals are told to stop joking and advise rest if the player mentions pain, dizziness or injury. Do not offer either call after a match in which pain came up. Never diagnose.
- **Never tease** about body, weight, looks, gender, religion, caste, region or language. Tease about reps and excuses.
- **Privacy:** say before the first call that the player's voice goes to Sarvam. Never save the audio or the full transcript. A quote is stored only after the player says yes. Check what Sarvam keeps and write it in `docs/privacy.md`.
- Drona keeps his own voice. The reporter and the rivals need different ones.
- After each part, update the README's product table, `docs/features.md` and the status page.

### Ideas for later (do not build now)

- **Corner talk:** between rounds, a 20-second talk with Drona. "Breathing okay? Want to go slower?"
- **Akhada on a phone call:** a number anyone can ring from a basic phone for a gentle seated workout led by Drona. It needs a rented number and KYC, and careful safety rules, because nobody can see the caller.
- **Highlights for the family:** a 20-second replay of the moving figure with the best commentary, dubbed into the viewer's language.
- **Family voice:** a family member records a cheer, heard in their own voice in the player's language. Only with that person's clear consent.
- **Office akhada:** a Cowork agent posts a team's results in Slack each evening.

## How the real thing will work (for later phases)

- **Body tracking:** MediaPipe Pose Landmarker in the browser gives joint positions per frame. Video never leaves the device.
- **Rep counting:** a small state machine per exercise driven by joint angles (for squats: knee angle goes below a depth threshold, then back up).
- **Squat limits (built):** `SQUAT` in `frontend/src/tracking/moves.ts` is the only place for them: knee 95 degrees or less, thigh at most 25 above level, and up to 6 short goes to the umpire. The sample player follows it. They are starting values, to be tuned on a real camera. A knee bend of the player's own does not use them.
- **Form checks:** two or three rule-based checks per exercise. Built: squats, jumping jacks, arm raises, push-ups. Started with three exercises that work on both a propped-up phone and a laptop webcam: squats, jumping jacks and overhead arm raises.
- **Commentary engine:** the tracker emits events (rep done, bad rep, slowing down, new record, round over). Each event maps to a commentary line.
    - Pre-generate a bank of lines and audio per event type and per language, and cache them, so common moments play instantly.
    - Generate live with Sarvam-105B and Bulbul only for unusual moments (a record, a comeback, the final rep).
    - Never queue more than one line; drop stale lines so commentary does not lag behind the body.
    - Built: the bank is `frontend/public/lines/`, made by `backend/make_lines.py` and played by `frontend/src/match/bank.ts`, which decides what is prepared and what is live. Form tips in it are the on-screen `advice_` strings, never written by the model. A new exercise or form check needs its lines too: run the generator again and read the new demo. Prepared lines hold no numbers.
- **Talking back:** Saaras transcribes the user, Sarvam-105B decides the change (swap exercise, shorten the round, rest), and the commentator says it.
- **Third umpire:** for a borderline rep, send a text summary of the joint angles to Sarvam Prism for a valid or not-valid decision with a probability, and show it. He lets at most 2 close calls through for each player in a match or race (`frontend/src/match/umpire.ts`); after that a close miss is not clean. For squats he is told to refuse a miss of more than 3 degrees (`SQUAT_CAMERA` in `backend/coach.py`).
- **Sample mode (built):** a drawn figure whose joint positions run through the same pipeline, at `/match?sample=1`, so an evaluator can try everything without a camera. Code: `frontend/src/tracking/sample.ts`. Never save its reps.

## Later work (build only when the user asks)

Check what already exists before starting an item.

1. Game layer: combo, rival ladder, share card.
2. Commentary engine with the cached phrase bank and live lines; Drona coach interventions; voice talk-back.
3. (Built: dynamic exercises, ready-made workouts, sample mode and the workout diary.)
4. (Built: live two-player rooms, ghost mode and the tournament.)
5. (Built: Drona's drill, Stadium and Drona's eye.) What is left of each is in its own section above.
6. Third umpire with Prism; streaks and records; polish; demo video; README update; product feedback notes for Sarvam.
7. Match Day: press conference, rival calls, dubbed demo and Akhada Samachar. See its own section above.

## How the project is judged

From the [hackathon page](https://www.sarvam.ai/year-end-hackathon), 27 December 2026. Submissions close at 12 AM on 30 December, India time, so 29 December is the last full day. Keep it for fixes and the final submission: no new features after noon on 29 December.

- Judges review every submission in full: 90% of the result. The leaderboard is the other 10%.
- The leaderboard's project score gives 0 to 10 for each of: does it work, Sarvam depth, usefulness, originality, polish.
- Before building something, ask which of these five it improves. A judge should see it within two minutes, without a second phone if possible: every new feature needs a way to try it in the sample match.

## Working rules

- Commit small and often with clear messages. The leaderboard rewards commits on every day of the hackathon, so make at least one meaningful commit each day the user works.
- Never commit secrets. Check `git status` before each commit.
- Keep `README.md` current whenever a Sarvam product or a language is added. Keep it short: pictures, video and how to try it first. Full detail goes in `docs/` (`features.md`, `decisions.md`, `privacy.md`, `backend.md`).
- Privacy: camera video is processed on the device and is never uploaded or stored. Only short text summaries, the user's voice clips and, in a duel or when friends watch, joint positions go to the server. Say this in the interface next to the camera.
- No personal data: no accounts and no real names in Phase 1.
- Safety: if the user reports pain, dizziness or injury, stop the exercise, suggest rest, and suggest seeing a doctor if it continues. Do not give medical advice or diagnose.
- Commentary can tease but must not insult the user's body, weight or appearance.
- When something in the Sarvam docs conflicts with this file, follow the docs and tell the user what changed.
- When a decision is unclear, pick the simpler option, note it in `docs/decisions.md`, and continue.