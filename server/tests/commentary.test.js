const test = require('node:test');
const assert = require('node:assert');
const { template, numbersOk } = require('../services/commentary');

const ball = {
  over: 3, ballInOver: 2, bowler: 'U. Dutta', batter: 'B. Nair', runs: 4, extra: null,
  extraRuns: 0, total: 4, wicket: false,
  score: { runs: 25, wickets: 1, legalBalls: 14, overs: '2.2', runRate: 10.71 },
};

test('template only uses facts from the ball', () => {
  assert.match(template(ball), /FOUR/);
  assert.match(template({ ...ball, runs: 0, total: 0 }), /dot ball/);
  assert.match(template({ ...ball, wicket: true, runs: 0, total: 0 }), /OUT/);
});

test('numbersOk accepts real numbers and rejects invented ones', () => {
  assert.equal(numbersOk('Four runs, taking it to 25/1', ball), true);
  assert.equal(numbersOk('That brings up his fifty with 52 runs', ball), false);
});