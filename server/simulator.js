const Ball = require('./models/Ball');

const MATCH_ID = 'demo';
const TEAMS = ['Krik XI', 'Buzz XI'];
const MAX_OVERS = 5;
const MAX_WICKETS = 10;
const INTERVAL_MS = 2500;

const SQUADS = {
  'Krik XI': ['A. Verma', 'B. Nair', 'C. Iyer', 'D. Rao', 'E. Singh', 'F. Khan', 'G. Das', 'H. Menon', 'I. Joshi', 'J. Patel', 'K. Reddy'],
  'Buzz XI': ['L. Bose', 'M. Shah', 'N. Gill', 'O. Pillai', 'P. Jain', 'Q. Sen', 'R. Ahuja', 'S. Kohli', 'T. Mehta', 'U. Dutta', 'V. Rane'],
};

let seq = 0;
let state = null;
let broadcast = () => {};
let busy = false;

function newGame(gameNo) {
  return { gameNo, innings: 1, runs: 0, wickets: 0, legalBalls: 0, striker: 0, nonStriker: 1 };
}

function randomOutcome() {
  const r = Math.random() * 100;
  if (r < 30) return { runs: 0 };
  if (r < 58) return { runs: 1 };
  if (r < 66) return { runs: 2 };
  if (r < 67) return { runs: 3 };
  if (r < 79) return { runs: 4 };
  if (r < 85) return { runs: 6 };
  if (r < 91) return { runs: 0, wicket: true };
  if (r < 95) return { runs: 0, extra: 'wide' };
  return { runs: [0, 1, 4][Math.floor(Math.random() * 3)], extra: 'noball' };
}

const oversText = (lb) => `${Math.floor(lb / 6)}.${lb % 6}`;

async function emitBall() {
  const s = state;
  const battingTeam = TEAMS[s.innings - 1];
  const bowlingTeam = TEAMS[s.innings === 1 ? 1 : 0];
  const o = randomOutcome();
  const legal = !o.extra; // wides and no-balls are not legal balls
  const over = Math.floor(s.legalBalls / 6) + 1;
  const extraRuns = o.extra ? 1 : 0;
  const total = o.runs + extraRuns;
  const batter = SQUADS[battingTeam][s.striker];
  const bowler = SQUADS[bowlingTeam][6 + ((over - 1) % 5)];

  s.runs += total;
  if (o.wicket) s.wickets += 1;
  if (legal) s.legalBalls += 1;

  const ballInOver = legal ? ((s.legalBalls - 1) % 6) + 1 : s.legalBalls % 6;
  seq += 1;

  const doc = await Ball.create({
    matchId: MATCH_ID,
    seq,
    gameNo: s.gameNo,
    innings: s.innings,
    over,
    ballInOver,
    battingTeam,
    batter,
    bowler,
    runs: o.runs,
    extra: o.extra || null,
    extraRuns,
    total,
    legal,
    wicket: !!o.wicket,
    score: {
      runs: s.runs,
      wickets: s.wickets,
      legalBalls: s.legalBalls,
      overs: oversText(s.legalBalls),
      runRate: s.legalBalls ? Math.round((s.runs * 6 / s.legalBalls) * 100) / 100 : 0,
    },
  });

  // batters change ends / new batter comes in
  if (o.wicket) s.striker = Math.max(s.striker, s.nonStriker) + 1;
  else if (o.runs % 2 === 1) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  if (legal && s.legalBalls % 6 === 0) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];

  // innings over?
  if (s.legalBalls >= MAX_OVERS * 6 || s.wickets >= MAX_WICKETS) {
    state = s.innings === 1 ? { ...newGame(s.gameNo), innings: 2 } : newGame(s.gameNo + 1);
  }

  const { _id, __v, ...ball } = doc.toObject();
  return ball;
}

async function tick() {
  if (busy) return null;
  busy = true;
  try {
    const ball = await emitBall();
    broadcast(MATCH_ID, ball);
    return ball;
  } finally {
    busy = false;
  }
}

async function start(broadcastFn) {
  broadcast = broadcastFn;
  const last = await Ball.findOne({ matchId: MATCH_ID }).sort({ seq: -1 }).lean();
  seq = last ? last.seq : 0; // seq keeps increasing across restarts
  state = newGame(last ? last.gameNo + 1 : 1);
  setInterval(() => tick().catch((e) => console.error('tick error:', e.message)), INTERVAL_MS);
  console.log('Simulator started');
}

function restart() {
  state = newGame(state.gameNo + 1);
}

module.exports = { start, tick, restart, MATCH_ID, TEAMS, MAX_OVERS };