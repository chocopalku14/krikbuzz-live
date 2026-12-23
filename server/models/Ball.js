const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  seq: { type: Number, required: true },
  gameNo: Number,
  innings: Number,
  over: Number,
  ballInOver: Number,
  battingTeam: String,
  batter: String,
  bowler: String,
  runs: Number,
  extra: { type: String, default: null },
  extraRuns: { type: Number, default: 0 },
  total: Number,
  legal: Boolean,
  wicket: Boolean,
  score: {
    runs: Number,
    wickets: Number,
    legalBalls: Number,
    overs: String,
    runRate: Number,
  },
  commentary: { type: String, default: null },
}, { timestamps: { createdAt: true, updatedAt: false } });

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model('Ball', ballSchema);