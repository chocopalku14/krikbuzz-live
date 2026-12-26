# Krikbuzz Live

Real-time cricket match centre: live scoreboard, ball-by-ball feed with reconnect replay,
over predictions, leaderboard, moderated fan chat, AI commentary and "Ask the match".

**Live app:** https://krikbuzz-live-u7td.onrender.com
**Stack:** React (Vite), Node.js, Express, ws (WebSockets), MongoDB Atlas. LLM through an OpenAI-compatible API.

## Test logins
| Role | Email | Password |
|---|---|---|
| Admin | admin@krikbuzz.test | Krikbuzz@123 |
| Fan | create one with the Sign up form | |

## Run locally
1. `cd server && npm install`, then `cd ../client && npm install && npm run build`
2. Copy `server/.env.example` to `server/.env` and fill it in
3. From the main folder: `node server/index.js`, then open http://localhost:5000

## Tests
Start the server, then `cd server && npm test`. Load test with 50 clients: `node tests/load.js`.

## Feature status
| Item | Status |
|---|---|
| M1 Auth and roles | Done |
| M2 Live feed and scoreboard | Done |
| M3 Realtime with reconnect replay | Done |
| M4 Predictions and leaderboard | Done |
| M5 Fan chat, rate limit, moderation | Done |
| M6 AI commentary and Ask the match | Done. With an LLM key set the AI writes some commentary and checks chat messages; without one, templates and a local filter are used |
| M7 Responsive UI, states, accessibility | Done (basics) |
| G1 Redis, 2 instances | Not done |
| G2 Innings summary | Not done |
| Bonus | Not done |

## AI usage log
- Used Claude to plan the architecture and write first drafts of the code.
- I ran and tested every endpoint myself and fixed: a duplicate-key error caused by two servers
  writing to one database, a misnamed route file, and PowerShell quoting in test commands.
- AI features: the LLM writes commentary and classifies questions only. All numbers come from
  MongoDB. Commentary containing a number that is not in the ball data is rejected.
- Not used for: scoring, locking, rate limiting, auth.