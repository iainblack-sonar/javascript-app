const request = require('supertest');
const app = require('../app');

describe('Users API', () => {
  test('GET /api/users returns empty array', async () => {
    const res = await request(app).get('/api/users');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('POST /api/users creates a user', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ username: 'alice', email: 'alice@example.com' });
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBeDefined();
  });
});
// search() intentionally NOT tested — creates coverage gap for demo
