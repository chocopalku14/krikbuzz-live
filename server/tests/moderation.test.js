const test = require('node:test');
const assert = require('node:assert');
const { localCheck } = require('../services/moderation');

test('local filter blocks obvious abuse, even with symbols', () => {
  assert.equal(localCheck('you are an idiot'), false);
  assert.equal(localCheck('y0u are an 1d10t'), false);
  assert.equal(localCheck('go die'), false);
  assert.equal(localCheck('you are a worthless piece of garbage'), false);
});

test('local filter allows normal cricket talk', () => {
  assert.equal(localCheck('What a brilliant six!'), true);
  assert.equal(localCheck('Terrible bowling, he should be dropped'), true);
  assert.equal(localCheck('Great mishit for four'), true);
});