const test = require('node:test');
const assert = require('node:assert');

const BASE = process.env.BASE_URL || 'http://localhost:5000';
const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

const email = `t${Date.now()}@test.com`;
let token;

test('health', async () => {
  const r = await call('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
});

test('signup returns a token and a fan, even if admin is requested', async () => {
  const r = await call('/api/auth/signup', { method: 'POST', body: { email, password: 'secret123', name: 'Tester', role: 'admin' } });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.user.role, 'fan');
});

test('login works and a wrong password gives 401', async () => {
  const ok = await call('/api/auth/login', { method: 'POST', body: { email, password: 'secret123' } });
  assert.equal(ok.status, 200);
  token = ok.body.token;
  const bad = await call('/api/auth/login', { method: 'POST', body: { email, password: 'wrong-password' } });
  assert.equal(bad.status, 401);
});

test('matches list includes demo', async () => {
  const r = await call('/api/matches');
  const list = Array.isArray(r.body) ? r.body : r.body.matches;
  assert.ok(list.some((m) => m.id === 'demo'));
});

test('balls are ordered and respect since', async () => {
  const all = (await call('/api/matches/demo/balls?since=0')).body.balls;
  assert.ok(all.length > 3);
  for (let i = 1; i < all.length; i++) assert.equal(all[i].seq > all[i - 1].seq, true);
  const cut = all[all.length - 3].seq;
  const later = (await call(`/api/matches/demo/balls?since=${cut}`)).body.balls;
  assert.ok(later.every((b) => b.seq > cut));
});

test('simulate is admin only', async () => {
  assert.equal((await call('/api/matches/demo/simulate', { method: 'POST' })).status, 401);
  assert.equal((await call('/api/matches/demo/simulate', { method: 'POST', token })).status, 403);
});

test('prediction validates its input', async () => {
  const r = await call('/api/matches/demo/predictions', { method: 'POST', token, body: { innings: 1, over: 1, bucket: 'abc' } });
  assert.equal(r.status, 400);
});

test('chat needs a login and blocks abuse', async () => {
  assert.equal((await call('/api/matches/demo/chat', { method: 'POST', body: { text: 'hi' } })).status, 401);
  const r = await call('/api/matches/demo/chat', { method: 'POST', token, body: { text: 'you are an idiot' } });
  assert.equal(r.status, 422);
});

test('ask answers from data and refuses the rest', async () => {
  const a = await call('/api/matches/demo/ask', { method: 'POST', body: { question: 'Who is the top scorer?' } });
  assert.equal(a.status, 200);
  assert.ok(a.body.answer.length > 0);
  const b = await call('/api/matches/demo/ask', { method: 'POST', body: { question: 'Who will win the match?' } });
  assert.match(b.body.answer, /can't answer/i);
});