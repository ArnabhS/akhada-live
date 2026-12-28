# Privacy

[Back to the README](../README.md)

Camera video is handled on the device and is never uploaded or saved. About your movement, the backend
receives only numbers and fixed names, such as "squats, rep 7, knees". A live duel, and a match you let friends watch, also send joint positions, as described below.

The microphone is on only while Drona listens, for at most 10 seconds, or while you record a diary note, for at most 30, or the name of an exercise, for at most 6. A friend who watches uses their own microphone, for at most 5. The clip goes through our backend to Sarvam, which turns it
into text. We never save the clip. The text stays in the backend's memory for a while, so a follow-up question makes sense, and is
never written to a database.

If you add your own plan, the photo goes through our backend to Sarvam to be read. We never save it. Sarvam's settings show that it
keeps Document AI files for about 8 days, and we found no way to delete them sooner, so cover names and health details first. The app
makes the photo smaller and removes hidden details such as the location before sending it.

If you make your own exercise, its name goes once through our backend to Sarvam to work out the movement. If you say the name, the clip is
handled like any other voice clip. The name and what the app learned from your 2 reps stay on your device. The commentator is only told
that it is your own exercise.

After a match, your phone sends how often each form mistake was made in your last 3 matches, such as "squats, depth, 3 of 8 reps". Our
backend passes these numbers to Sarvam to plan Drona's drill, and does not store them. The drill is kept in your browser.

The press conference is a live call, and only starts when you tap "Talk to the reporter". Your voice then goes through our backend to Sarvam Voice Agents
until the call ends, after 90 seconds at most. With it go the facts of that match: exercises, reps, longest run, most frequent mistake, rival, result, and whether you
stopped and went on. Never your name, a diary note or anything about pain. **Sarvam records these calls and keeps them** for the period set in our account there.
We keep neither the sound nor the words. What you say is checked for pain, and your best lines for abuse, and then it is gone from our backend's memory.
Each call has a new random id. A headline is saved only if you accept it, in your browser, with that match. Answers you tap are never sent anywhere.

A call from a rival works the same way, and only starts when you tap "Accept". Your voice goes through our backend to Sarvam Voice Agents for 45 seconds at most, and
**Sarvam records it**. With it go the exercises of your next match, the reps to beat, and the result of your last match against that rival. We keep neither the sound nor
the words. Your browser remembers only that the rival has called.

In a live duel, your phone sends the exercise, each rep's number, and whether it was clean. So that your friend can see you move, it also sends where
12 joints and your head are, about 12 times a second, in whole centimetres from the middle of your hips. Video is never sent, and
nothing about your face or room. Our backend passes the positions on and does not keep them. Your friend sees a drawn figure, your
clean reps and a ready-made name. Rooms are kept in the backend's memory only, and are gone soon after the duel.

"Let friends watch" is off until you turn it on for a match. Then anyone who has the link sees the same drawn figure, the exercise, your reps, run and
round, and hears the commentary. Positions are sent only while someone is watching. They never see video, what you say to Drona, or his answers. "Stop" ends it at once.
A viewer picks who they are from a list, such as "Dadi", so no name is typed. A spoken cheer, at most 5 seconds, goes through our backend to Sarvam to be written
down, checked for abuse, translated and spoken. We never save the clip. Its words stay in the backend's memory for a while, like any other line, and are never written to a database.

How far you moved in each exercise, in degrees, is kept with your matches in the browser. When Drona notices something, only its fixed name, such as "smaller", is sent, to have the line spoken.

Matches, best runs, settings, diary notes, your workout and your own exercises are kept in the browser. Each time you save a note, its text goes once through our backend to
Sarvam, which picks the change to offer. If you spoke the note, the words before tidying go with it. We do not save either.
Deleting a note removes it from your device.

The tournament is optional, and nothing is sent to it until you join. Then we store the name you chose,
a scrambled random id for your device, and for each match the points, clean reps, exercises and time. Your
name and scores are public. Typed names are checked by Sarvam. Please do not use your real name.
"Leave the tournament" deletes all of it.

After a press conference, a player in the tournament can give their headline to the next morning paper. Only after that separate yes do we store the line with
their tournament name, for everyone to read. They can take it back, and leaving the tournament deletes it, along with any paper that names them.
The agent that writes the paper runs at Sarvam. It gets the names and scores on the public board, and never the quotes.
