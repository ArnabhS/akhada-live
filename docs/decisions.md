# Decisions, and why

[Back to the README](../README.md)

- **The browser cannot chat with Sarvam.** The backend writes every prompt and only speaks lines it
  wrote. A player can type a short tournament name, which Prism only scores, and a diary note, which can only lead to one of a few fixed changes. In a match, Drona reads only what Saaras heard in a voice clip, so a shared link is not an open chatbot. There are also limits per visitor and
  per day, and on Render the backend refuses calls that did not come through the frontend.
- **`reasoning_effort: "none"` for chat.** The docs say `null`, but on `/v2` that left thinking on
  and returned an empty line.
- **A narrow miss goes to the umpire,** because the camera itself is not exact: up to 12 degrees in most exercises, 6 in
  squats. If the umpire cannot be reached, the rep is not counted as clean.
- **Squats are judged more strictly since 28 December 2026.** In a real duel, a tired player's squats at a knee angle of 106 to 108
  degrees nearly all scored. The limit was 100, and the umpire was told the camera could be 8 degrees wrong, so he let
  them through. Now a clean squat bends the knee to 95 degrees or less, and the thigh may be at most 25 degrees above level
  at the lowest point, which no umpire can overrule. The umpire is asked only about a miss of up to 6 degrees, and is told to
  refuse more than 3. In two filmed sets of good squats, seen at an angle, the thighs went 4 to 12 degrees below level, so
  they still count. The limits are starting values, to be tuned on real people, above all from the front. They are in `SQUAT` in
  `frontend/src/tracking/moves.ts`.
- **The umpire lets at most two close calls through** for each player in a match or a race. After that a close miss is a miss, in
  every exercise, so nobody can score all day on narrow misses. The phone keeps this count, so reloading the page in the
  middle of a duel starts it again. Best runs saved before the change stay as ghosts, even if some of their squats were shallow.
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
- **In a duel you see your friend as a figure, not on video.** Video would show a face and a room to anyone with the link. Joint
  positions are about 120 bytes each, and look smooth because the figure is drawn 0.15 seconds late, moving from one position to the next. A late position is
  dropped, never queued, so reps always go first. The two apps agree first that both can do this, so an older one is not disturbed.
- **Viewers pick who they are, and type nothing.** "Dadi" or "Coach" from a list needs no check, reads well aloud and keeps names private.
- **The watch link is not the player's own key.** Someone who has the link can watch and cheer, but cannot play or stop the match.
- **Sarvam-105B translates cheers, with Mayura as the backup.** In three short tests Mayura turned "Shabash beta, one more!" into "OK, you can do one more thing".
  Sarvam-105B kept the meaning and was faster. If neither works, the cheer is said as it was spoken.
- **Spoken cheers are limited:** 3 for each viewer, 6 in a match and one every 10 seconds, because each uses several Sarvam calls. Taps are free. If the commentator or Drona
  is busy for 15 seconds, a cheer is only shown.
- **Viewers hear the recorded lines in their own language,** at no cost. Special lines are written once for each language in use, for at most 3 languages.
- **Watching a duel is not built.** Both players would have to agree to it.
- **Push-ups are shown one above the other,** because a lying body does not fit in half the width of a phone.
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
- **Plain code decides when form slips; no model does.** The player is compared only with their own first three clean reps. A drop must be 15 degrees or more, or a rep 1.6 times
  slower, twice in a row. The studies above found the camera to be off by 5 to 11 degrees. These limits are tested with drawn figures, not yet tuned on real people.
- **Drona's words about it are written by hand** in all 11 languages, because models have named the wrong direction in form tips. The server keeps the same words and
  accepts only the name of a line, never text.
- **The set ends by itself after 9 seconds,** as the player may be far from the phone. Two more reps count as "carry on". The target becomes the reps done, so stopping in time is not a loss.
- **Only arms are compared left with right,** and only from the front. For legs the phone has to guess the distance, which is not exact enough.
- **Nothing about form is said after pain,** in the match or on Scores.
- **An open-weight model plans the drill, inside fixed limits.** DeepSeek V4.1 Flash on Sarvam's Token Factory gets the mistakes of the
  last 3 matches as numbers and picks a mistake, an exercise from a short list for it, and a length. Anything else is refused, and a
  plain rule takes over: the most frequent mistake, in its own exercise. In our first 8 tries it answered in 0.5 to 1.9 seconds and always
  within the limits. It chose a mistake seen in 18 of 36 reps over one seen in 2 of 2, where the plain rule would take the second. It can
  answer differently for the same numbers.
- **No drill after pain.** If pain came up in the match or in the diary note, Drona offers none. A mistake must also happen at least
  twice, because one can be the camera.
- **Calls with the reporter run through our backend,** not from the browser straight to Sarvam. The key and the ids stay hidden, nobody can change what the reporter is told, and
  our server hangs up after 90 seconds, whatever the browser does. All Sarvam calls still go through the backend. The price is a little extra delay.
- **We use our own small sound code instead of the Voice Agents SDK.** The SDK is made for a browser that knows the ids, and installs packages meant for servers. Our relay speaks the same messages.
- **A call costs 3.50 rupees for each minute begun,** so 7 at most. The limits are 10 a day for the site and 2 for each address. They are counted in memory, so a restart
  starts them again. At 0 everyone gets the questions in writing. The microphone is asked for before the call, so a call nobody can answer never starts.
- **The headline is always the player's own words.** The model only points at a line. Code finds it in what the player said, and Prism checks it. A line it cannot check is not offered.
- **Prism listens for pain during the interview.** The reporter's prompt tells him to stop, but a prompt is not a guarantee, so our server also ends the call. The advice shown then is written by hand.
- **One agent plays all three rivals.** Our server tells it which character to be. In Voice Agents a voice belongs to an agent, so they share one voice. That is less to set up, and a rival
  can still get an agent, and a voice, of their own. Without any agent they call in writing. All calls share one relay, `backend/calls.py`.
- **A rival's call is a banner, not a full screen.** It covers the top of the page and moves nothing, so "Start match" stays where it is. It rings once a day, when Today or the
  ladder is open. The excuse after a loss is one extra call for each win.
- **A rival's call ends after 45 seconds,** inside one billed minute: about 3.50 rupees. The limits are 10 a day for the site and 2 for each address, apart from the reporter's.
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
- **The morning paper is written on Managed Agents, not Cowork.** Sarvam lists scheduled tasks under a paid Cowork plan. Managed Agents has
  schedules too, works with the key we already have, and can be set up from code. The two routes it uses would work for a Cowork agent as well.
- **The paper is checked by code, not by trust in the prompt.** Its numbers and names must be on the board, and players' quotes never pass through the agent.
- **Ready-made names come in batches of 20,** written by Sarvam-105B and checked by Prism, so a player never waits. A
  fixed word list covers for it. Typed names need Prism; if it cannot be reached, only ready-made ones work.
- **A tournament name uses one script,** so nobody can copy a name with look-alike letters.
- **Push-ups are counted from the side.** The camera needs to see one side from head to knees, near the floor. A clean
  rep bends the elbow to 100 degrees or less with the body in one line, and knees on the floor are fine. They come last in a
  match, so the phone moves only once. We tested this on three open-source clips, not yet on many body types or rooms.
- **English is the default language.** The choice is remembered on the device.
- **Interface text was machine-written** and still needs checking by fluent speakers.
- **Body tracking files are served by us,** not a CDN: MediaPipe Pose Landmarker (Apache 2.0).
