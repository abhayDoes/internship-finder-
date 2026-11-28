const request = require('supertest');
const app = require('../src/app');

describe('Health & 404 routes', () => {
  it('GET /api/health returns 200 with ok status and timestamp', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.environment).toBe('test');
    expect(res.body.timestamp).toEqual(expect.any(String));
  });

  it('returns 404 with { message } for unknown routes', async () => {
    const res = await request(app).get('/api/nonexistent-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      message: 'Route not found: GET /api/nonexistent-route',
    });
  });
});
