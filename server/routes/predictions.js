const express = require('express');
const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');
const { requireAuth } = require('../middleware/auth');
const sim = require('../simulator');

const router = express.Router();
const BUCKETS = ['0-5', '6-10', '11+'];
const MATCH = 'demo';

router.use('/:id', (req, res, next) => {
  if (req.params.id !== MATCH) return res.status(404).json({ error: 'Match not found' });
  next();
});

const show = (p) => ({
  innings: p.innings, over: p.over, bucket: p.bucket,
  scored: p.scored, actualRuns: p.actualRuns, points: p.points,
});

router.post('/:id/predictions', requireAuth, async (req, res) => {
  const { innings, over, bucket } = req.body || {};
  if (!Number.isInteger(innings) || !Number.isInteger(over) || !BUCKETS.includes(bucket)) {
    return res.status(400).json({ error: 'innings and over must be whole numbers; bucket must be 0-5, 6-10 or 11+' });
  }
  const st = sim.getState();
  const current = Math.floor(st.legalBalls / 6) + 1;
  if (innings !== st.innings || over < 1 || over > sim.MAX_OVERS || over > current + 1) {
    return res.status(400).json({ error: 'You can only predict an upcoming over of the current innings' });
  }
  const started = () => Ball.exists({ matchId: MATCH, gameNo: st.gameNo, innings, over });
  if (await started()) {
    return res.status(409).json({ error: 'This over has already started: predictions are locked' });
  }
  try {
    const p = await Prediction.create({
      userId: req.user._id, matchId: MATCH, gameNo: st.gameNo, innings, over, bucket,
    });
    // check again: the over may have started while we were saving
    if (await started()) {
      await p.deleteOne();
      return res.status(409).json({ error: 'This over has already started: predictions are locked' });
    }
    res.status(201).json({ prediction: show(p) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'You already predicted this over' });
    throw err;
  }
});

router.get('/:id/predictions', requireAuth, async (req, res) => {
  const st = sim.getState();
  const current = Math.floor(st.legalBalls / 6) + 1;
  const candidates = [current, current + 1].filter((o) => o <= sim.MAX_OVERS);
  const started = await Ball.distinct('over', {
    matchId: MATCH, gameNo: st.gameNo, innings: st.innings, over: { $in: candidates },
  });
  const mine = await Prediction.find({ userId: req.user._id, matchId: MATCH, gameNo: st.gameNo })
    .sort({ innings: 1, over: 1 }).lean();
  res.json({
    gameNo: st.gameNo,
    innings: st.innings,
    openOvers: candidates.filter((o) => !started.includes(o)),
    mine: mine.map(show),
  });
});

router.get('/:id/leaderboard', async (req, res) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId: MATCH, scored: true } },
    { $group: {
        _id: '$userId',
        points: { $sum: '$points' },
        predictions: { $sum: 1 },
        correct: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
    } },
    { $sort: { points: -1, correct: -1 } },
    { $limit: 50 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $project: { _id: 0, userId: '$_id', name: '$user.name', points: 1, predictions: 1, correct: 1 } },
  ]);
  res.json({ leaderboard: rows.map((r, i) => ({ rank: i + 1, ...r })) });
});

module.exports = router;