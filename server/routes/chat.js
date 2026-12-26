const express = require('express');
const ChatMessage = require('../models/ChatMessage');
const { requireAuth } = require('../middleware/auth');
const { moderate } = require('../services/moderation');
const events = require('../events');

const router = express.Router();
const MATCH = 'demo';

router.use('/:id', (req, res, next) => {
  if (req.params.id !== MATCH) return res.status(404).json({ error: 'Match not found' });
  next();
});

// rate limit: 5 messages per 10 seconds per user
const hits = new Map();
function retryAfter(userId) {
  const now = Date.now();
  const recent = (hits.get(userId) || []).filter((t) => now - t < 10000);
  if (recent.length >= 5) {
    hits.set(userId, recent);
    return Math.ceil((10000 - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(userId, recent);
  return 0;
}

const show = (m) => ({ id: m._id, name: m.name, text: m.text, createdAt: m.createdAt });

router.post('/:id/chat', requireAuth, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 300) {
    return res.status(400).json({ error: 'text is required and must be 300 characters or less' });
  }
  const wait = retryAfter(String(req.user._id));
  if (wait) {
    res.set('Retry-After', String(wait));
    return res.status(429).json({ error: 'Too many messages: 5 per 10 seconds' });
  }
  const verdict = await moderate(text);
  if (!verdict.allowed) {
    return res.status(422).json({ error: 'Message blocked by moderation' });
  }
  const msg = await ChatMessage.create({
    matchId: MATCH, userId: req.user._id, name: req.user.name, text,
  });
  events.emit(MATCH, { type: 'chat', ...show(msg) });
  res.status(201).json({ message: show(msg) });
});

router.get('/:id/chat', async (req, res) => {
  const msgs = await ChatMessage.find({ matchId: MATCH }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ messages: msgs.reverse().map(show) });
});

module.exports = router;