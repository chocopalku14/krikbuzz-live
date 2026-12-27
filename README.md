# Krikbuzz Live

Real-time cricket match centre: live scoreboard, ball-by-ball feed with reconnect replay,
over predictions, leaderboard, moderated fan chat, AI commentary and "Ask the match".

**Live app:** https://krikbuzz-live-u7td.onrender.com
**Repo:** https://github.com/chocopalku14/krikbuzz-live
**Stack:** React (Vite), Node.js, Express, ws (WebSockets), MongoDB Atlas. LLM through an OpenAI-compatible API (Groq).

## Test logins
| Role | Email | Password |
|---|---|---|
| Admin | admin@krikbuzz.test | Krikbuzz@1240 |
| Fan | create one with the Sign up form | |

The admin can call `POST /api/matches/demo/simulate` (body `{"action":"ball"}` adds a ball, `{"action":"restart"}` starts a new game).

## How it works
- A simulator drives an always-live demo match with id `demo`: one ball every 2.5 seconds, 5 overs per innings, 2 innings, then it loops with a new game number.
- Every ball is stored in MongoDB with an increasing `seq`, then broadcast to all WebSocket clients at `/ws?matchId=demo&since=<seq>`.
- A reconnecting client sends its last `seq` and receives every missed ball in order before live ones.
- Predictions (bucket 0-5, 6-10 or 11+) lock when the over starts; one per fan per over; 10 points for the right bucket, 3 for an adjacent one.
- Chat has a rate limit of 5 messages per 10 seconds and AI moderation (HTTP 422 when blocked).

## API
| Endpoint | Notes |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup`, `POST /api/auth/login` | `{ token, user }`, Bearer token auth |
| `GET /api/matches`, `GET /api/matches/:id` | match list and details |
| `GET /api/matches/:id/balls?since=<seq>` | `{ balls: [...] }` |
| `POST /api/matches/:id/predictions`, `GET /api/matches/:id/predictions` | fans only |
| `GET /api/matches/:id/leaderboard` | public |
| `POST /api/matches/:id/chat`, `GET /api/matches/:id/chat` | 401, 422 or 429 on failure |
| `POST /api/matches/:id/ask` | `{ answer }` |
| `POST /api/matches/:id/simulate` | admin only |

## Run locally
1. `cd server && npm install`, then `cd ../client && npm install && npm run build`
2. Copy `server/.env.example` to `server/.env` and fill it in
3. From the main folder: `node server/index.js`, then open http://localhost:5000

## Tests
Start the server, then `cd server && npm test` (contract tests need the server running; unit tests do not).
Load test with 50 clients: `node tests/load.js` (or pass the live URL as an argument).

## Feature status
| Item | Status |
|---|---|
| M1 Auth and roles | Done |
| M2 Live feed and scoreboard | Done |
| M3 Realtime with reconnect replay | Done |
| M4 Predictions and leaderboard | Done |
| M5 Fan chat, rate limit, moderation | Done |
| M6 AI commentary and Ask the match | Done. The AI writes the commentary for every ball and checks chat messages; if it is slow or rate-limited, a template built from the ball data is used |
| M7 Responsive UI, states, accessibility | Done (basics) |
| G1 Redis, 2 instances | Not done |
| G2 Innings summary | Not done |
| Bonus: voice "Ask the match" | Done (Chrome speech recognition and speech synthesis) |
| Bonus: offline PWA scorecard | Done (service worker caches the app and the last scorecard) |
| Bonus: push notifications for wickets | Not done |

## AI usage log
- Used Claude to plan the architecture and write first drafts of the code.
- I ran and tested every endpoint myself and fixed: a duplicate-key error caused by two servers
  writing to one database, a misnamed route file, files missing on GitHub because I committed before
  pasting them, and PowerShell quoting in test commands.
- AI features: the LLM writes commentary and classifies questions only. All numbers come from
  MongoDB. Commentary containing a number that is not in the ball data is rejected.
- Not used for: scoring, locking, rate limiting, auth.