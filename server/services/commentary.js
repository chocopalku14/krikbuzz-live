const Ball = require('../models/Ball');
const llm = require('./llm');

let pausedUntil = 0; // after a rate-limit error, use templates for a short while
let inFlight = 0;
const MAX_IN_FLIGHT = 4;

// fallback built only from the ball data, so it is always correct
function template(b) {
  const who = `${b.bowler} to ${b.batter}`;
  if (b.wicket) return `${who}: OUT! ${b.batter} is dismissed. ${b.score.runs}/${b.score.wickets} after ${b.score.overs} overs.`;
  if (b.extra === 'wide') return `${who}: wide, one extra run. ${b.score.runs}/${b.score.wickets}.`;
  if (b.extra === 'noball') return `${who}: no-ball${b.runs ? ` and ${b.runs} off the bat` : ''}, ${b.total} runs in all.`;
  if (b.runs === 0) return `${who}: dot ball.`;
  if (b.runs === 4) return `${who}: FOUR! Raced away to the boundary.`;
  if (b.runs === 6) return `${who}: SIX! Cleared the ropes.`;
  return `${who}: ${b.runs} run${b.runs > 1 ? 's' : ''}.`;
}

// guardrail: every number in the AI line must exist in the ball data
function numbersOk(line, b) {
  const s = b.score;
  const allowed = new Set(
    [b.runs, b.extraRuns, b.total, b.over, b.ballInOver, s.runs, s.wickets, s.legalBalls, s.runRate, s.overs, ...String(s.overs).split('.')].map(String)
  );
  const nums = line.match(/\d+(\.\d+)?/g) || [];
  return nums.every((n) => allowed.has(n) || allowed.has(String(Number(n))));
}

const SYSTEM = 'You are a cricket commentator. Write ONE short, lively sentence (max 25 words) about this single delivery. Use ONLY the facts in the JSON. Never invent players, numbers, records or earlier events.';

async function generate(ball, emit) {
  let text = template(ball);
  let source = 'template';
  const canUseAI = process.env.LLM_API_KEY && Date.now() >= pausedUntil && inFlight < MAX_IN_FLIGHT;
  if (canUseAI) {
    inFlight += 1;
    try {
      const facts = {
        over: ball.over, ballInOver: ball.ballInOver, bowler: ball.bowler, batter: ball.batter,
        runsOffBat: ball.runs, extra: ball.extra, extraRuns: ball.extraRuns, wicket: ball.wicket,
        totalRuns: ball.total, scoreAfter: `${ball.score.runs}/${ball.score.wickets} after ${ball.score.overs} overs`,
      };
      const out = await llm.chat(
        [{ role: 'system', content: SYSTEM }, { role: 'user', content: JSON.stringify(facts) }],
        { maxTokens: 400, timeoutMs: 6000 }
      );
      const line = out.split('\n')[0].trim();
      if (line && line.length <= 220 && numbersOk(line, ball)) { text = line; source = 'ai'; }
    } catch (err) {
      if (err.status === 429) pausedUntil = Date.now() + 20000;
      console.warn('commentary AI unavailable:', err.message);
    } finally {
      inFlight -= 1;
    }
  }
  await Ball.updateOne({ matchId: ball.matchId, seq: ball.seq }, { commentary: text });
  emit(ball.matchId, { type: 'commentary', seq: ball.seq, text, source });
}

module.exports = { generate, template, numbersOk };