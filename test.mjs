// Server ishlab turganda: npm test
import assert from 'node:assert';
const base = 'http://localhost:4000/api/';
const call = async (path, method, body, token) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};
const user = () => call('auth/register', 'POST', { email: `t${Math.random().toString(36).slice(2)}@test.uz`, password: 'password123' });
const a = (await user()).data, b = (await user()).data;
const task = await call('tasks', 'POST', { title: 'Test', date: '2026-12-26' }, a.accessToken);
assert.equal(task.status, 201);
assert.equal((await call('tasks/' + task.data.id, 'PATCH', { done: true }, b.accessToken)).status, 404);
assert.equal((await call('week', 'GET', undefined, b.accessToken)).data.tasks.length, 0);
assert.equal((await call('tasks', 'POST', { title: '', date: 'x' }, a.accessToken)).status, 400);
assert.equal((await call('week', 'GET', undefined, 'bad')).status, 401);
assert.equal((await call('auth/refresh', 'POST', { refreshToken: a.refreshToken })).status, 201);
assert.equal((await call('auth/refresh', 'POST', { refreshToken: a.refreshToken })).status, 401);
console.log('Barcha testlar o‘tdi');
