const express = require('express');
const Ball = require('../models/Ball');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const sim = require('../simulator');

const router = express.Router();

const MATCHES = {
  demo: { id: 'demo', name: 'Krik XI vs Buzz XI (Demo)', teams: sim.TEAMS, maxOvers: sim.MAX_OVERS },
};

const strip = (b) => { const { _id, __v, ...rest } = b; return rest; };

function findMatch(req, res, next) {
  const match = MATCHES[req.params.id];
  if (!match) return res.status(404).json({ error: 'Match not found' });
  req.match = match;
  next();
}

router.get('/', async (req, res) => {
  const list = await Promise.all(Object.values(MATCHES).map(async (m) => {
    const last = await Ball.findOne({ matchId: m.id }).sort({ seq: -1 }).lean();
    return { ...m, status: 'live', innings: last ? last.innings : null, score: last ? last.score : null };
  }));
  res.json(list);
});

router.get('/:id', findMatch, async (req, res) => {
  const last = await Ball.findOne({ matchId: req.match.id }).sort({ seq: -1 }).lean();
  const recent = await Ball.find({ matchId: req.match.id }).sort({ seq: -1 }).limit(30).lean();
  res.json({
    ...req.match,
    status: 'live',
    gameNo: last ? last.gameNo : null,
    innings: last ? last.innings : null,
    score: last ? last.score : null,
    recent: recent.reverse().map(strip),
  });
});

router.get('/:id/balls', findMatch, async (req, res) => {
  const since = req.query.since === undefined ? 0 : Number(req.query.since);
  if (!Number.isInteger(since) || since < 0) {
    return res.status(400).json({ error: 'since must be a whole number, 0 or more' });
  }
  const balls = await Ball.find({ matchId: req.match.id, seq: { $gt: since } }).sort({ seq: 1 }).lean();
  res.json({ balls: balls.map(strip) });
});

// admin only: { "action": "ball" } adds a ball now, { "action": "restart" } starts a new game
router.post('/:id/simulate', requireAuth, requireAdmin, findMatch, async (req, res) => {
  const action = (req.body && req.body.action) || 'ball';
  if (action === 'restart') {
    sim.restart();
    return res.json({ ok: true, action });
  }
  const ball = await sim.tick();
  res.json({ ok: true, action: 'ball', ball });
});

module.exports = router;