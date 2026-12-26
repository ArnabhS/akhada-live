# Akhada Live

A home workout, called live like a cricket match, in your language. Prop up your phone, and
the camera counts your reps and checks your form while an AI commentator calls the action.

Built for the Sarvam AI year-end hackathon, "Hit the Gym" track.

**Live link:** https://akhada-live.onrender.com

Open it on a phone or laptop, allow the camera, and stand where your whole body is in view. There
is nothing to install and no account to create.

## What works

- **Rep counting and form checks** from the camera. The usual match goes squats, jumping jacks, shoulder circles, then push-ups. For push-ups, put the phone low, at your side.
- **A demo before every exercise.** The figure shows the move while Drona, the coach, explains it.
  Then you practise with it: Continue unlocks once a rep has the right form, and a wrong rep tells
  you what to fix. Practice reps are not counted. Skip any demo, or turn them off before a match.
- **Commentary with no wait,** in 10 Indian languages and English. The common calls, such as a clean rep, a mistake, double points
  or one rep to go, were written and recorded beforehand, so they play at once. Sarvam still writes and speaks the special ones as
  they happen: the race with a rival, a run of ten clean reps, and the end of the match.
- **Third umpire** for reps too close to call.
- **Talk to Drona, the coach.** Tap "Ask Drona" and speak in your own language, or mix two: "I'm tired", "fewer reps",
  "another exercise", "how low should I go?". Drona shows what was heard and what will change, answers aloud, and then does
  it. You can answer back. Every important choice also has a button.
- **Drona answers in the language you speak.** Say it in Bengali and he replies in Bengali, even if the screen is in English.
- **Drona asks about pain before he decides.** Say "my knee hurts" and he stops the exercise and asks whether it is a little or
  a lot, and where, if you did not say. You can speak or tap the answer. A little: he offers a move that spares that part, such as
  arm raises for a sore knee. A lot: he ends the match. For a sore back or neck he only tells you to rest. Chest pain, dizziness or
  trouble breathing stops everything at once, with no questions. If it does not get better, he tells you to see a doctor.
- **Drona steps in.** The same mistake twice in a row stops the count, shows the right position and asks for one
  practice rep. Not in a race with a rival, where the bad rep just does not score.
- **Workout diary.** After a match, say how it went in up to 30 seconds, or type it. Sarvam Dictate writes a tidy note
  that you can edit or delete. Drona reads it and offers one change to the next match: easier, harder, another exercise
  instead of one you disliked, or only what is safe if something hurt. You say yes or no, and can undo it.
- **Ready-made workouts.** Six short ones on the "Choose a workout" page: Akhada classics, Easy start, Strong legs, Desk break, Quick
  sweat, and Arms and core. Change the sets and reps, or put one together yourself from 15 exercises. The camera also counts arm raises, lunges,
  knee raises, side leg raises, toe touches, side bends and arm curls. Plank, wall sit, glute bridge and tree pose run on a timer
  and earn no points, because the camera cannot judge them well.
- **Your own exercise.** Type or say its name. Sarvam-105B works out which movement the camera should count. Then teach it
  with 2 slow reps, and later reps are checked against yours. If the camera cannot count it, it runs on a timer.
- **Your own plan.** Take a photo of a coach's sheet, a notebook page or a printout. Sarvam Document AI reads the
  exercises, sets and reps, in English or an Indian language. You check and change them, pick a day if it is a weekly plan,
  and then play it. It lists what the app does not know yet.
- **Dangal, live duels with a friend.** Pick an exercise and send the link. Once you both stand in view, a 60-second race
  starts by itself. Only clean reps score, and one commentator calls both of you, each in your own language. If a phone loses
  its connection, it joins again and no rep is lost. Ask for a rematch at the end.
- **Ghost mode.** No friend around? Race your own best 60 seconds: the ghost scores exactly when you did. Until you have a
  run of your own, you race the bot rival Chhotu Chela.
- **Sample match, no camera needed.** "Watch a sample match" on Today plays a short match with a drawn figure. Its joint
  positions go to the real rep counter, so the counting, form checks, umpire, Drona's correction, commentary and scorecard are
  all live. Only finding a body in the picture is skipped. Nothing is saved.
- **Combo.** A clean rep is worth 10 points. From the fifth in a row it is worth 20 and the
  commentator gets louder. A bad rep ends the run.
- **Rival ladder.** Beat Chhotu Chela, Bijli Bai and Rustam in order. They are bots, and each beaten
  one opens the next. Points also raise your rank, from Chela to Hind Kesari.
- **Five-day tournament.** Join from the scorecard with a ready-made wrestler name such as "Toofani Tiger 42",
  or type your own. See the top 10 and your place, for all five days and for today. The first one runs from 25 to
  29 December, India time. A new one starts every five days, and the last top 3 stay on show.
- **Share card.** A picture with the rival you beat, your clean reps and the live link. It is made on
  the device from words and numbers only, never from the camera.
- **Scorecard, streak and record** from your own matches, saved on your device. Targets rise
  when a round goes well.

## Coming soon

None of this is built yet. Where the app already has a place for it, it says "Coming soon" or shows
sample numbers and says so.

- **More game.** A gada (mace) meter that fills with clean reps and starts a power round, a daily
  challenge, and new commentator voices to unlock.

## Sarvam products used

| Product | Model | Used for |
| --- | --- | --- |
| Sarvam-105B | `sarvam-105b` | Writes the commentary: common lines beforehand, special moments and live duels as they happen. Works out what the player asks Drona for, and where and how much something hurts, picks one allowed change and writes the answer. Picks the change to offer from a diary note. Works out which exercise a name in a photographed plan means, and how to count an exercise the player names. Also invents the tournament names |
| Bulbul | `bulbul:v4-flash` | Speaks for both, in prepared lines and live ones. The commentator has a lively voice for each language. Drona has one deep, slower voice in all of them |
| Sarvam Prism | `sarvam-prism` | Third umpire: is a borderline rep clean, and how sure. Checks what the player tells Drona, and each diary note, for pain or dizziness. It also checks tournament names for abuse |
| Saaras | `saaras:v4` | Hears the player talk to Drona, in mixed language too ("my knee hurts", "make it shorter"), and say the name of their own exercise. Also tells which language they spoke, so Drona can answer in it |
| Sarvam Dictate | `dictate-v1` | Turns what the player says after a match into a tidy diary note, in the language they spoke |
| Document AI | `sarvam-vision-v1` | Reads the exercises, sets and reps from a photo of the player's own workout plan |
| Token Factory | `/v2` API | Serves Sarvam-105B and Sarvam Prism: every live commentary line, Drona's decisions and the third umpire run through it |
| Mayura | `mayura:v1` | Backup commentator: if Sarvam-105B fails or takes over 6 seconds, Mayura puts a plain English line into the player's language, in all 10 Indian languages |

Languages: Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia
and English.

## Run it

```bash
cp .env.example .env     # then add your Sarvam API key
docker compose up --build
```

Open http://localhost:3000. The page http://localhost:3000/status tests every Sarvam product.
Rep counting works without a key; only the commentary, umpire and typed tournament names need one.
The tournament uses a local MongoDB that Docker starts for you.

A phone needs an `https` link to allow the camera, so use the
[live link](https://akhada-live.onrender.com) there. Its
[status page](https://akhada-live.onrender.com/status) shows whether each Sarvam product is working.

## How it is built

```
frontend/   Next.js, exported to plain files and served by nginx. Body tracking runs here.
backend/    FastAPI. The only part that knows the Sarvam key and the database.
MongoDB     Tournament names and scores. Atlas on the live site.
```

nginx forwards `/api` to the backend, so the browser sees one address.

| Backend route | Does |
| --- | --- |
| `POST /api/commentary` | One line for a workout moment |
| `GET /api/speech/{id}` | Audio for a line written above |
| `POST /api/umpire` | A decision on a close rep |
| `POST /api/diary` | A tidy diary note from a voice clip |
| `POST /api/diary/advice` | The one change to offer for the next match |
| `WS /api/duel` | A live duel: the room, both scores and the commentary lines |
| `POST /api/plan` | The exercises on a photo of a workout plan |
| `POST /api/exercise` | How to count an exercise the player names: one fixed choice, never text |
| `POST /api/tournament` | The board, with the player's own place |
| `POST /api/tournament/name` | A ready-made name |
| `POST /api/tournament/join`, `/leave` | Joins or changes the name; deletes the name and scores |
| `POST /api/tournament/score` | Adds a finished match |
| `POST /api/status` | Tests each Sarvam product, and reuses a full pass for 5 minutes |

To work on the code without rebuilding: `docker compose up backend`, then `npm install && npm run dev` in `frontend/`.

**Tests**

```bash
(cd frontend && npm test)
docker compose run --rm backend python -m pytest backend/tests
```

To change the prepared commentary, edit a line in `frontend/public/lines/` or delete it, then follow the steps at the top of
`backend/make_lines.py`. It makes only what is missing.

## Deploy on Render

Render cannot run a Docker Compose file, so `render.yaml` describes the same two services.
Choose New > Blueprint, pick this repo, and enter `SARVAM_API_KEY` when asked.

The tournament needs a database, because Render's free disk is wiped on every restart. Create a free
cluster on MongoDB Atlas, allow access from anywhere (Render's address can change), and set its connection
string as `MONGODB_URI` on the `akhada-live-api` service. Without it the tournament page says it is not
open, and everything else works.

On the free plan each service sleeps after 15 minutes without visits and takes about a minute to
wake. The first commentary line after a sleep can be late.

## Design

The look is the Mitti (akhada clay) theme. The screens it follows and its colours are in `design/`.

## Privacy

Camera video is handled on the device and is never uploaded or saved. About your movement, the backend
receives only numbers and fixed names, such as "squats, rep 7, knees".

The microphone is on only while Drona listens, for at most 10 seconds, or while you record a diary note, for at most 30, or the name of an exercise, for at most 6. The clip goes through our backend to Sarvam, which turns it
into text. We never save the clip. The text stays in the backend's memory for a while, so a follow-up question makes sense, and is
never written to a database.

If you add your own plan, the photo goes through our backend to Sarvam to be read. We never save it. Sarvam's settings show that it
keeps Document AI files for about 8 days, and we found no way to delete them sooner, so cover names and health details first. The app
makes the photo smaller and removes hidden details such as the location before sending it.

If you make your own exercise, its name goes once through our backend to Sarvam to work out the movement. If you say the name, the clip is
handled like any other voice clip. The name and what the app learned from your 2 reps stay on your device. The commentator is only told
that it is your own exercise.

In a live duel, your phone sends the exercise, each rep's number, and whether it was clean. Video is never sent. Your friend sees your
clean reps and a ready-made name. Rooms are kept in the backend's memory only, and are gone soon after the duel.

Matches, best runs, settings, diary notes, your workout and your own exercises are kept in the browser. Each time you save a note, its text goes once through our backend to
Sarvam, which picks the change to offer. If you spoke the note, the words before tidying go with it. We do not save either.
Deleting a note removes it from your device.

The tournament is optional, and nothing is sent to it until you join. Then we store the name you chose,
a scrambled random id for your device, and for each match the points, clean reps, exercises and time. Your
name and scores are public. Typed names are checked by Sarvam. Please do not use your real name.
"Leave the tournament" deletes all of it.

## Decisions

- **The browser cannot chat with Sarvam.** The backend writes every prompt and only speaks lines it
  wrote. A player can type a short tournament name, which Prism only scores, and a diary note, which can only lead to one of a few fixed changes. In a match, Drona reads only what Saaras heard in a voice clip, so a shared link is not an open chatbot. There are also limits per visitor and
  per day, and on Render the backend refuses calls that did not come through the frontend.
- **`reasoning_effort: "none"` for chat.** The docs say `null`, but on `/v2` that left thinking on
  and returned an empty line.
- **A miss of up to 12 degrees goes to the umpire,** because the camera itself is not exact. If the
  umpire cannot be reached, the rep is not counted as clean.
- **Common lines are prepared, special ones are live.** 97 lines in each language, written by Sarvam-105B and spoken by Bulbul,
  ship with the web page (`frontend/public/lines/`). They cost nothing per match and work while the free backend is asleep. If one is
  missing, that line is written live. They hold no numbers, since the same line fits any point of a match.
- **Prepared form tips are not written by the model.** When it wrote them, a few named the wrong direction, such as "bend forward" for a
  side bend. They are the advice shown on the screen, after a short opener. We read every demo and corrected some by hand; for
  example, six languages had left out "not on the knee" for tree pose. Fluent speakers have not checked them yet.
- **Mayura backs up the commentary; it does not write it.** We tried it on real lines. Translating from
  English was about three times slower and mixed in English words, and subtitles in English sometimes
  reversed a form tip ("keep them in" for "keep them out"). Short, plain English lines translate well.
- **Tips about elbows get extra care.** In testing, Sarvam-105B wrote "knees" for "elbows" in Tamil, and Mayura did in
  Punjabi. The prompt now carries the right words, a line that never says elbow is thrown away, and the backup is a fixed line.
- **When Drona keeps the screen's language.** If Saaras is less than 98% sure of the language, or the player said only one or two
  English words such as "stop", which people say in any language. In our tests full sentences were always recognised, but single
  words were sometimes taken for another language. A reply that mixes two scripts is thrown away and asked for again.
- **Drona's words about pain are written by hand** in all 11 languages. Sarvam-105B only works out where it hurts and how much. He
  never diagnoses, asks each thing only once, and remembers the pain in the next turn, so "fewer reps" cannot bring the sore part back.
- **Two checks for pain.** Sarvam-105B picks the change and Prism separately scores whether something is wrong. If one
  fails, the other still stops the exercise. The advice is a fixed line in each language, never written by a model.
- **The diary checks for pain in the words before tidying too,** in case tidying drops them. If something hurt, the offer is only
  exercises that spare it, or a rest. A sentence like "it was very hard" can be taken for pain in some languages. We
  prefer that mistake to the opposite one, and the player can say no.
- **Live duels run through our own backend,** over a WebSocket, not a separate realtime service. It is one less account, and the
  backend can keep the score and the clock. Rooms are in memory, so a new version of the backend ends the duels being played.
- **The backend decides the score of a duel.** It ignores repeated reps and ones faster than a person can move, and waits 4 seconds
  at the end for close calls. The app counts the reps, so this is for friends, and duels do not count for the tournament.
- **The sample player is a drawn figure, not a video.** It covers four exercises, makes its mistakes on purpose, shows nobody's
  face and needs no download. The screen says that it stands in for the camera.
- **A ghost race runs on the phone.** Only the facts for the commentary are sent. Your best run in a live duel becomes your
  ghost too.
- **A duel never stops for a mistake.** The bad rep does not score, and a short tip shows on the screen.
- **A plan is checked by the player before it is used.** Reading a photo can go wrong, so nothing changes until they tap "Play this
  plan". A match holds up to 8 sets of 3 to 25 reps, or holds of 10 to 60 seconds. Floor exercises come last, so the phone moves only once.
- **The camera counts only big, simple movements.** Studies of phone body tracking found errors of about
  [5 to 11 degrees](https://www.researchsquare.com/article/rs-11822923/v1) at the hip, knee and trunk, and more when
  [part of the body is hidden or the pose is unusual](https://www.mdpi.com/1424-8220/24/1/206/html). So holds and
  most floor moves run on a timer. Form tips for the [lunge](https://www.acefitness.org/resources/everyone/exercise-library/94/forward-lunge/) and
  [glute bridge](https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/) follow the American Council on Exercise.
- **The new exercises are not yet tested on people.** Each is tested with a figure that moves the right way and the wrong way.
  The limits may need changing after real use.
- **An own exercise must match one of 7 movements,** such as bending the knees or lifting the arms. Sarvam-105B only picks from that
  list, and the player sees the choice and can change it. The full range comes from the player's 2 reps, less 8% for a tired rep. Its name is not
  translated: it stays as the player wrote it. The only form check is whether the rep goes far enough.
- **A match with an own exercise does not count for the tournament,** because the player sets how hard it is. Holds are left out of the
  score. Duels keep the four original exercises.
- **Drona sounds like a coach, not a commentator.** His voice was picked by measuring 40 recordings, not by ear. He speaks at about
  90 Hz, where most of the commentators are between 115 and 280, slower and with a steadier tone. He explains each move, corrects
  form and answers questions; the commentator calls the reps. The voice is a Hindi one, so his accent in other languages still needs a listen.
- **Shoulder circles are counted by how high the elbows go,** with the hands on the shoulders, once for each circle. The camera cannot
  tell a circle from lifting the elbows straight up and down.
- **Exercise names are matched one at a time.** Given a whole list, Sarvam-105B lost its place and gave answers to the wrong names.
  Common names, such as baithak and dand, come from a fixed list.
- **A diary note shapes only the next match.** After that, a new note is needed.
- **Changes happen by themselves after 5 seconds,** because the player may be far from the phone. Ending the match and
  anything about pain wait for a tap.
- **Commentary drops lines it cannot keep up with,** so the voice never falls behind the body.
- **Practice needs one rep with the right form.** The round then starts by itself after 5 seconds,
  because the player may be too far from the phone to tap Continue. A rep too close to call passes,
  since the camera is not exact and practice scores nothing.
- **A rival's final score is fixed by the length of the match,** at 50%, 70% or 85% clean reps. Their
  pace only shapes the race on screen, so rushing never wins. A draw is not a win.
- **The tournament is a casual board.** The app counts the reps, so a determined cheat could still send a made-up
  score. The backend refuses impossible ones: points that do not fit the reps, matches sent too fast, the
  same match twice, and more than 40 matches a day.
- **Ready-made names come in batches of 20,** written by Sarvam-105B and checked by Prism, so a player never waits. A
  fixed word list covers for it. Typed names need Prism; if it cannot be reached, only ready-made ones work.
- **A tournament name uses one script,** so nobody can copy a name with look-alike letters.
- **Push-ups are counted from the side.** The camera needs to see one side from head to knees, near the floor. A clean
  rep bends the elbow to 100 degrees or less with the body in one line, and knees on the floor are fine. They come last in a
  match, so the phone moves only once. We tested this on three open-source clips, not yet on many body types or rooms.
- **English is the default language.** The choice is remembered on the device.
- **Interface text was machine-written** and still needs checking by fluent speakers.
- **Body tracking files are served by us,** not a CDN: MediaPipe Pose Landmarker (Apache 2.0).
