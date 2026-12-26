const express = require('express');
const ask = require('../services/ask');

const router = express.Router();
const hits = new Map(); // simple limit: 10 questions per minute per IP

router.post('/:id/ask', async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' });
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 300) {
    return res.status(400).json({ error: 'question is required and must be 300 characters or less' });
  }
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 10) return res.status(429).json({ error: 'Too many questions, try again in a minute' });
  recent.push(now);
  hits.set(req.ip, recent);

  res.json({ answer: await ask.answer(question) });
});

module.exports = router;