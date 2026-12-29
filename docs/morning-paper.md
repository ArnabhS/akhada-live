# Akhada Samachar, the morning paper

Each morning an agent on Sarvam Managed Agents reads yesterday's tournament results from our backend, writes a short, funny story in all 11
languages and sends it back. It appears at the top of the tournament page. Without an agent there is no paper, and nothing else changes.

## Set it up

1. Make a long random text and set it as `PAPER_KEY`, in `.env.local` and on the `akhada-live-api` service on Render. Both must be the same.
2. Deploy, because the agent calls the live site.
3. Run these on a computer. They use the same `SARVAM_API_KEY` as the app.

```bash
docker compose exec -T backend python -m backend.make_editor setup    # makes the agent; its schedule stays paused
docker compose exec -T backend python -m backend.make_editor run      # writes one paper now; this uses credits
docker compose exec -T backend python -m backend.make_editor status   # how it went, and the tokens it used
docker compose exec -T backend python -m backend.make_editor on       # every morning at 6, India time
```

`off` pauses it again. The instructions for the agent are in `backend/make_editor.py`; run `setup` after changing them.

## What the agent can and cannot do

- It gets only the board: names, points, clean reps, the number of players and matches, and the favourite exercise. Never a player's quote, a device id or anything about pain.
- Sarvam adds the key to its requests. The model does not see it.
- Our backend checks every text before anyone can read it, and refuses it with a reason:
  the wrong script, a number that is not on the board, a ready-made player name that is not on the board, a leader who is not named, a word that
  guesses a player's gender, a link, or a rude word. Prism then checks it for abuse and mockery.
- These checks cannot catch everything. A false sentence without a number or a ready-made name could still get through.
- One run is one conversation of about 200,000 tokens, most of them read again from the cache: at most about 2.30 rupees at the price of Sarvam-105B.
  Sarvam did not show the real cost of our first run. A run stops at 300,000 tokens.
- At most 80 texts a day are accepted. The latest paper stays up, with its date, until there is a new one, for two weeks at most.

## Quotes

After the press conference, a player who is in the tournament can also give their headline to the next paper. That is a separate question, and
they can take it back. The backend adds the quote under the story in the player's exact words, so the agent cannot change it.
