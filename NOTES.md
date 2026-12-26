# Build notes

## 21 Dec
- Set up Express and React on one server and deployed on Render.
- git push failed at first because of a GitHub login problem. Signed in again and it worked.

## 23 Dec
- Auth with bcrypt and JWT. The admin login test failed because of PowerShell quoting;
  I changed the admin seed so the password always syncs from the environment.
- Built the ball simulator and the WebSocket hub with replay.

## 24 Dec
- Render logged a duplicate-key error because my laptop and Render wrote to the same database.
  Fixed by giving each its own database name.

## 26 Dec
- Added predictions, chat, AI commentary and Ask the match.
- A misnamed route file (prediction.js) crashed startup, and some files were missing on GitHub
  because I committed before pasting their content. Fixed both and redeployed.
- AI use: Claude wrote first drafts. I ran, tested and fixed everything; AI never computes
  scores, locks or statistics.