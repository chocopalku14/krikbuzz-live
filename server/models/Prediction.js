const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  matchId: { type: String, required: true },
  gameNo: { type: Number, required: true },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
  scored: { type: Boolean, default: false },
  actualRuns: { type: Number, default: null },
  points: { type: Number, default: 0 },
}, { timestamps: true });

// the database itself stops a second prediction for the same over
predictionSchema.index(
  { userId: 1, matchId: 1, gameNo: 1, innings: 1, over: 1 },
  { unique: true }
);

module.exports = mongoose.model('Prediction', predictionSchema);