const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Applications API (CRUD & Ownership)', () => {
  let userAToken;
  let userAId;
  let userBToken;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@example.com',
      password: 'Password123!',
    });
    userAToken = resA.body.token;
    userAId = resA.body.user._id;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@example.com',
      password: 'Password123!',
    });
    userBToken = resB.body.token;
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('returns 401 when accessing applications without authentication', async () => {
    const res = await request(app).get('/api/applications');
    expect(res.status).toBe(401);
  });

  it('creates applications scoped to the logged-in user and auto-increments order per column', async () => {
    const fakeOwnerId = new mongoose.Types.ObjectId().toString();

    const first = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        userId: fakeOwnerId, // Attempted spoofing must be ignored
        companyName: 'Stripe',
        role: 'SWE Intern',
        status: 'Applied',
        jobUrl: 'https://stripe.com/jobs/1',
      });

    expect(first.status).toBe(201);
    expect(first.body.application.userId).toBe(userAId);
    expect(first.body.application.order).toBe(0);

    const second = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        companyName: 'Vercel',
        role: 'Frontend Intern',
        status: 'Applied',
      });

    expect(second.status).toBe(201);
    expect(second.body.application.order).toBe(1);
  });

  it('returns 400 for invalid application payloads', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        companyName: '',
        role: 'SWE Intern',
        status: 'InvalidStatus',
        jobUrl: 'not-a-url',
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('lists only the logged-in user applications sorted by order and filters by status', async () => {
    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Stripe', role: 'SWE Intern', status: 'Saved', order: 1 });

    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Figma', role: 'Product Intern', status: 'Saved', order: 0 });

    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Linear', role: 'SWE Intern', status: 'OA' });

    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ companyName: 'Secret Corp', role: 'SWE Intern', status: 'Saved' });

    const listAll = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(listAll.status).toBe(200);
    expect(listAll.body.applications).toHaveLength(3);
    expect(listAll.body.applications.map((a) => a.companyName)).not.toContain('Secret Corp');

    const savedOnly = await request(app)
      .get('/api/applications?status=Saved')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(savedOnly.status).toBe(200);
    expect(savedOnly.body.applications.map((a) => a.companyName)).toEqual(['Figma', 'Stripe']);
  });

  it('returns 400 for invalid URLs (non-http/https or malformed)', async () => {
    const invalidUrls = ['javascript:alert(1)', 'ftp://files.example.com/job', 'https://'];

    for (const jobUrl of invalidUrls) {
      const res = await request(app)
        .post('/api/applications')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          companyName: 'Stripe',
          role: 'SWE Intern',
          jobUrl,
        });

      expect(res.status).toBe(400);
    }
  });

  it('returns 400 for invalid ObjectId, 404 for missing ID, and 404 for another user application (IDOR)', async () => {
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Datadog', role: 'Backend Intern' });

    const appId = created.body.application._id;
    const missingId = new mongoose.Types.ObjectId().toString();

    const invalidIdRes = await request(app)
      .get('/api/applications/not-a-valid-id')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(invalidIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .get(`/api/applications/${missingId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(notFoundRes.status).toBe(404);

    // User B tries to read, update, and delete User A's application -> all must return 404
    const getOther = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(getOther.status).toBe(404);

    const patchOther = await request(app)
      .patch(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ status: 'Offer' });
    expect(patchOther.status).toBe(404);

    const deleteOther = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(deleteOther.status).toBe(404);
  });

  it('updates and deletes an owned application while enforcing PATCH field whitelist', async () => {
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Notion', role: 'SWE Intern' });

    const appId = created.body.application._id;
    const spoofedUserId = new mongoose.Types.ObjectId().toString();

    const updated = await request(app)
      .patch(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        userId: spoofedUserId,
        status: 'Interview',
        appliedDate: '2026-11-15',
        notes: 'Phone screen scheduled',
      });

    expect(updated.status).toBe(200);
    expect(updated.body.application.userId).toBe(userAId);
    expect(updated.body.application.status).toBe('Interview');
    expect(updated.body.application.notes).toBe('Phone screen scheduled');

    const deleted = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(deleted.status).toBe(200);

    const afterDelete = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(afterDelete.status).toBe(404);
  });

  it('reorders owned applications across columns and blocks cross-user reorder with 404', async () => {
    const app1 = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Stripe', role: 'SWE Intern', status: 'Saved' });
    const app2 = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Vercel', role: 'SWE Intern', status: 'Saved' });
    const otherApp = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ companyName: 'Anthropic', role: 'SWE Intern', status: 'Saved' });

    const reorderRes = await request(app)
      .patch('/api/applications/reorder')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        items: [
          { id: app1.body.application._id, status: 'Applied', order: 0 },
          { id: app2.body.application._id, status: 'Saved', order: 0 },
        ],
      });

    expect(reorderRes.status).toBe(200);
    const updatedStripe = reorderRes.body.applications.find(
      (a) => a._id === app1.body.application._id
    );
    expect(updatedStripe.status).toBe('Applied');
    expect(updatedStripe.order).toBe(0);

    const forbiddenReorder = await request(app)
      .patch('/api/applications/reorder')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        items: [{ id: otherApp.body.application._id, status: 'Rejected', order: 0 }],
      });
    expect(forbiddenReorder.status).toBe(404);
  });

  it('adds and removes saved contacts on an owned application and enforces ownership with 404', async () => {
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ companyName: 'Cloudflare', role: 'Systems Intern' });

    const appId = created.body.application._id;

    const forbiddenAdd = await request(app)
      .post(`/api/applications/${appId}/contacts`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ name: 'Jane Recruiter', title: 'University Recruiter' });
    expect(forbiddenAdd.status).toBe(404);

    const addRes = await request(app)
      .post(`/api/applications/${appId}/contacts`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Jane Recruiter',
        title: 'University Recruiter',
        email: 'jane@cloudflare.com',
        linkedinUrl: 'https://linkedin.com/in/janerecruiter',
      });

    expect(addRes.status).toBe(201);
    expect(addRes.body.application.contacts).toHaveLength(1);
    const contactId = addRes.body.contact._id;

    const removeRes = await request(app)
      .delete(`/api/applications/${appId}/contacts/${contactId}`)
      .set('Authorization', `Bearer ${userAToken}`);

    expect(removeRes.status).toBe(200);
    expect(removeRes.body.application.contacts).toHaveLength(0);
  });
});
