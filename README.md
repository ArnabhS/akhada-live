# Akhada Live

A fitness habit app for the Sarvam AI year-end hackathon ("Hit the Gym" track). The phone
camera will track your body and count reps on the device, while an AI commentator calls the
workout live in your language, the way a cricket match is called.

**Live link:** not deployed yet.

## Current state

The project setup and the Sarvam connection code are in place. The Today, Match and Scores
screens come next. Body tracking and rep counting are not built yet.

## Sarvam products used

| Product | Model | Used for | Server route |
| --- | --- | --- | --- |
| Sarvam-105B | `sarvam-105b` | Writing commentary lines | `/api/sarvam/chat` |
| Bulbul | `bulbul:v4-flash` | Speaking the commentary | `/api/sarvam/text-to-speech` |
| Saaras | `saaras:v4` | Understanding what the user says | `/api/sarvam/speech-to-text` |
| Mayura | `mayura:v1` | Translating short text | `/api/sarvam/translate` |

Languages configured: Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam,
Punjabi, Odia and English.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your Sarvam API key
npm run dev
```

Open http://localhost:3000/status and press "Run checks" to test all four products.

## API key and usage limits

The API key is read only on the server. The browser calls our own routes, which cap input
size and allow 20 requests a minute per IP address.

## Decisions

- **Chat uses `/v2/chat/completions`.** The Sarvam docs now mark `/v1` as legacy.
- **The chat route accepts a workout event, not free-form messages,** so a shared link
  cannot easily be used as an open chatbot on our credits.
- **The rate limit is held in memory,** so each server instance counts separately. It slows
  abuse down but is not a hard cap.
- **Plain `fetch` instead of the Sarvam SDK:** four small calls do not need a dependency.
