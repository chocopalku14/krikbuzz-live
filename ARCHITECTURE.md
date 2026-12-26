# Architecture

## Diagram
Browser (React) --HTTP--> Express API --> MongoDB Atlas
Browser (React) <--WebSocket /ws-- WebSocket hub <-- Ball simulator (every 2.5 s) --> MongoDB
Express API / simulator --> LLM API (commentary, moderation, question classification)

## Data model
- User: email, name, passwordHash, role (fan or admin)
- Ball: matchId, seq (unique per match), gameNo, innings, over, ballInOver, batter, bowler,
  runs, extra, extraRuns, total, legal, wicket, score snapshot, commentary
- Prediction: userId, matchId, gameNo, innings, over, bucket, scored, points
  (unique index on user + match + game + innings + over)
- ChatMessage: matchId, userId, name, text

## Key decisions and trade-offs
- Balls are saved first, then broadcast, then commentary and scoring run in the background,
  so the AI can never slow down or break the live feed.
- Reconnect: the client sends its last seq. The server starts buffering live balls, sends every
  stored ball after that seq in order, then flushes the buffer, skipping duplicates.
- Predictions lock when the first ball of the over exists. A unique index guarantees one per fan per over.
  Scoring: 10 points for the right bucket, 3 for an adjacent bucket.
- AI answers: the LLM only picks a question type. Code queries MongoDB and writes the numbers.
  Unsupported questions are refused.
- Commentary: AI lines are accepted only if every number in them exists in the ball data;
  otherwise a template line built from the ball data is used.
- Chat moderation: a local filter first, then the LLM. If the LLM is down, the filter result applies.
- The demo match is 5 overs per innings, 2 innings, then it loops with a new game number.
- Rate limits are in memory, which is fine on one instance. Redis would be needed for several.

## What breaks first at 100,000 fans
1. One Node process cannot hold that many WebSockets, so it needs many instances behind a load
   balancer, with Redis pub/sub to fan out each ball.
2. A mass reconnect would hit MongoDB with replay queries, so recent balls should be cached in Redis.
3. In-memory rate limits would move to Redis, and the leaderboard would need a cache.