const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');

const BUCKETS = ['0-5', '6-10', '11+'];
const bucketOf = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

function pointsFor(predicted, actual) {
  const gap = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actual));
  return gap === 0 ? 10 : gap === 1 ? 3 : 0;
}

async function scoreOver(matchId, gameNo, innings, over) {
  const balls = await Ball.find({ matchId, gameNo, innings, over }).lean();
  const runs = balls.reduce((sum, b) => sum + b.total, 0);
  const actual = bucketOf(runs);
  let scored = 0;
  for (const bucket of BUCKETS) {
    const r = await Prediction.updateMany(
      { matchId, gameNo, innings, over, scored: false, bucket },
      { scored: true, actualRuns: runs, points: pointsFor(bucket, actual) }
    );
    scored += r.modifiedCount;
  }
  return scored;
}

// called after every ball; scores the over once it is finished
async function onBall(ball, emit) {
  const overDone = ball.legal && ball.ballInOver === 6;
  const inningsOver = ball.score.wickets >= 10;
  if (!overDone && !inningsOver) return;
  const n = await scoreOver(ball.matchId, ball.gameNo, ball.innings, ball.over);
  emit(ball.matchId, { type: 'over_scored', innings: ball.innings, over: ball.over, predictions: n });
}

module.exports = { onBall, bucketOf, pointsFor };