const request = require('supertest');
const assert = require('assert');
const app = require('./app');

describe('LifeFlow API', () => {
  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
  });
  it('GET /todo returns the HTML page', async () => {
    const res = await request(app).get('/todo');
    assert.strictEqual(res.status, 200);
    assert.match(res.text, /LifeFlow/);
  });
  it('POST /api/tasks creates a task, then DELETE removes it', async () => {
    const created = await request(app).post('/api/tasks')
      .send({ title: 'Test task — drink water', category: 'health', priority: 'high', due: '2026-12-06' });
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.body.title, 'Test task — drink water');
    const deleted = await request(app).delete(`/api/tasks/${created.body.id}`);
    assert.strictEqual(deleted.status, 204);
  });
  it('POST /api/tasks without a title is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '' });
    assert.strictEqual(res.status, 400);
  });
});
