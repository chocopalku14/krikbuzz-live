const test = require('node:test');
const assert = require('node:assert');
const { bucketOf, pointsFor } = require('../services/predictions');

test('bucketOf puts runs in the right bucket', () => {
  assert.equal(bucketOf(0), '0-5');
  assert.equal(bucketOf(5), '0-5');
  assert.equal(bucketOf(6), '6-10');
  assert.equal(bucketOf(10), '6-10');
  assert.equal(bucketOf(11), '11+');
});

test('pointsFor gives 10 for exact, 3 for adjacent, 0 otherwise', () => {
  assert.equal(pointsFor('6-10', '6-10'), 10);
  assert.equal(pointsFor('0-5', '6-10'), 3);
  assert.equal(pointsFor('11+', '6-10'), 3);
  assert.equal(pointsFor('0-5', '11+'), 0);
});