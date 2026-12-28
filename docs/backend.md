# Backend routes

[Back to the README](../README.md)

| Backend route | Does |
| --- | --- |
| `POST /api/commentary` | One line for a workout moment |
| `GET /api/speech/{id}` | Audio for a line written above |
| `POST /api/umpire` | A decision on a close rep |
| `POST /api/diary` | A tidy diary note from a voice clip |
| `POST /api/diary/advice` | The one change to offer for the next match |
| `POST /api/drill` | One short round for the mistake that needs it most, from fixed options |
| `WS /api/duel` | A live duel: the room, both scores and the commentary lines |
| `WS /api/duel`, with `show` or `watch` | A match that friends watch: the figure, the score, the commentary in each language, and cheers |
| `POST /api/cheer` | A spoken cheer: heard, checked, translated and passed to the player |
| `GET /api/press` | Whether the reporter can take a call now |
| `WS /api/press/call` | A call with the reporter: sound both ways, the words, and at the end up to three headlines |
| `GET /api/rival` | Whether this rival can call by voice now |
| `WS /api/rival/call` | A call with a rival: sound both ways and the words |
| `POST /api/plan` | The exercises on a photo of a workout plan |
| `POST /api/exercise` | How to count an exercise the player names: one fixed choice, never text |
| `POST /api/tournament` | The board, with the player's own place |
| `POST /api/tournament/name` | A ready-made name |
| `POST /api/tournament/join`, `/leave` | Joins or changes the name; deletes the name and scores |
| `POST /api/tournament/score` | Adds a finished match |
| `GET /api/paper?language=` | The morning paper, or nothing while there is none |
| `POST /api/paper/quote` | Gives a player's own line to the next paper, or takes it back |
| `GET /api/paper/facts`, `POST /api/paper` | Only for the agent that writes the paper, with `X-Paper-Key`: yesterday's results, and one text in one language |
| `POST /api/status` | Tests each Sarvam product, and reuses a full pass for 5 minutes |
