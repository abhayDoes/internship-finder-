const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { Job } = require('../src/models/Job');
const { Application } = require('../src/models/Application');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Jobs Discover API (GET /api/jobs, GET /api/jobs/:id, POST /api/jobs/:id/save)', () => {
  let token;
  let userId;
  let secondToken;
  let now;

  beforeAll(async () => {
    await connectTestDB();
    await Promise.all([Job.syncIndexes(), Application.syncIndexes()]);
  });

  beforeEach(async () => {
    now = new Date();
    const authRes = await request(app).post('/api/auth/register').send({
      name: 'Discover Student',
      email: 'discover@example.com',
      password: 'Password123!',
    });
    token = authRes.body.token;
    userId = authRes.body.user._id;

    const secondAuth = await request(app).post('/api/auth/register').send({
      name: 'Second Student',
      email: 'second@example.com',
      password: 'Password123!',
    });
    secondToken = secondAuth.body.token;

    const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

    await Job.create([
      {
        crustdataJobId: 'job-1',
        title: 'Software Engineer Intern',
        companyName: 'Stripe',
        workplaceType: 'Hybrid',
        companyHeadcountRange: '5001-10000',
        companyHeadcountTotal: 8500,
        location: 'Bengaluru, Karnataka',
        locationCountry: 'India',
        description: 'Work on payments APIs.',
        postedAt: daysAgo(1),
        lastSeenAt: now,
        status: 'open',
      },
      {
        crustdataJobId: 'job-2',
        title: 'Frontend Engineering Intern',
        companyName: 'Figma',
        workplaceType: 'Remote',
        companyHeadcountRange: '1001-5000',
        companyHeadcountTotal: 1500,
        location: 'Mumbai, Maharashtra',
        locationCountry: 'India',
        description: 'Build canvas tools.',
        postedAt: daysAgo(3),
        lastSeenAt: now,
        status: 'open',
      },
      {
        crustdataJobId: 'job-3',
        title: 'Data Science Intern',
        companyName: 'Acme AI',
        workplaceType: 'On-site',
        companyHeadcountRange: '51-200',
        companyHeadcountTotal: 120,
        location: 'Hyderabad, Telangana',
        locationCountry: 'India',
        description: 'Train ML models.',
        postedAt: daysAgo(12),
        lastSeenAt: now,
        status: 'open',
      },
      {
        crustdataJobId: 'job-4',
        title: 'Closed Backend Intern',
        companyName: 'OldCorp',
        workplaceType: 'Remote',
        companyHeadcountRange: '11-50',
        companyHeadcountTotal: 30,
        location: 'Remote',
        locationCountry: 'India',
        description: 'Expired role.',
        postedAt: daysAgo(20),
        lastSeenAt: daysAgo(10),
        status: 'closed',
      },
      {
        crustdataJobId: 'job-us-only',
        title: 'US Only SWE Intern',
        companyName: 'USCorp',
        workplaceType: 'Remote',
        companyHeadcountRange: '5001-10000',
        companyHeadcountTotal: 7000,
        location: 'San Francisco, CA',
        locationCountry: 'United States',
        description: 'Requires US work authorization.',
        postedAt: daysAgo(1),
        lastSeenAt: now,
        status: 'open',
      },
    ]);
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('requires authentication (401)', async () => {
    const res = await request(app).get('/api/jobs');
    expect(res.status).toBe(401);
  });

  it('lists open jobs sorted newest-first by default and omits heavy description from feed', async () => {
    const res = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-1', 'job-2', 'job-3']);
    expect(res.body.jobs[0].description).toBeUndefined();
    expect(res.body.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 3,
      totalPages: 1,
    });
  });

  it('filters by keyword (text index), location, workplaceType, companySize, and posted within N days', async () => {
    const kwRes = await request(app)
      .get('/api/jobs?q=Stripe')
      .set('Authorization', `Bearer ${token}`);
    expect(kwRes.status).toBe(200);
    expect(kwRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-1']);

    // Student abbreviation "swe" expands to match "Software Engineer Intern"
    const sweRes = await request(app)
      .get('/api/jobs?q=swe')
      .set('Authorization', `Bearer ${token}`);
    expect(sweRes.status).toBe(200);
    expect(sweRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-1']);

    const locRes = await request(app)
      .get('/api/jobs?location=mumbai')
      .set('Authorization', `Bearer ${token}`);
    expect(locRes.status).toBe(200);
    expect(locRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-2']);

    const wpRes = await request(app)
      .get('/api/jobs?workplaceType=Remote')
      .set('Authorization', `Bearer ${token}`);
    expect(wpRes.status).toBe(200);
    expect(wpRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-2']);

    const startupRes = await request(app)
      .get('/api/jobs?companySize=startup')
      .set('Authorization', `Bearer ${token}`);
    expect(startupRes.status).toBe(200);
    expect(startupRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-3']);

    const recentRes = await request(app)
      .get('/api/jobs?days=5')
      .set('Authorization', `Bearer ${token}`);
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.jobs.map((j) => j.crustdataJobId)).toEqual(['job-1', 'job-2']);
  });

  it('supports sorting and pagination', async () => {
    const page2Res = await request(app)
      .get('/api/jobs?sort=company&page=2&limit=2')
      .set('Authorization', `Bearer ${token}`);

    expect(page2Res.status).toBe(200);
    // Alphabetical companies: Acme AI, Figma, Stripe -> page 2 has Stripe
    expect(page2Res.body.jobs.map((j) => j.companyName)).toEqual(['Stripe']);
    expect(page2Res.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it('validates query params (400) and handles GET /api/jobs/:id (200, 400, 404)', async () => {
    const badQuery = await request(app)
      .get('/api/jobs?limit=500&workplaceType=Moon')
      .set('Authorization', `Bearer ${token}`);
    expect(badQuery.status).toBe(400);

    const badId = await request(app)
      .get('/api/jobs/not-an-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await request(app)
      .get(`/api/jobs/${missingId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(notFound.status).toBe(404);

    const jobDoc = await Job.findOne({ crustdataJobId: 'job-1' });
    const detail = await request(app)
      .get(`/api/jobs/${jobDoc._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.job.description).toBe('Work on payments APIs.');
    expect(detail.body.job.isSaved).toBe(false);
  });

  describe('POST /api/jobs/:id/save', () => {
    it('requires authentication and validates job ID / existence (401, 400, 404)', async () => {
      const jobDoc = await Job.findOne({ crustdataJobId: 'job-1' });

      const unauthRes = await request(app).post(`/api/jobs/${jobDoc._id}/save`);
      expect(unauthRes.status).toBe(401);

      const badIdRes = await request(app)
        .post('/api/jobs/not-valid/save')
        .set('Authorization', `Bearer ${token}`);
      expect(badIdRes.status).toBe(400);

      const missingId = new mongoose.Types.ObjectId().toString();
      const missingRes = await request(app)
        .post(`/api/jobs/${missingId}/save`)
        .set('Authorization', `Bearer ${token}`);
      expect(missingRes.status).toBe(404);
    });

    it('saves a job as a Saved application scoped to the logged-in user and rejects duplicates (409)', async () => {
      const jobDoc = await Job.findOne({ crustdataJobId: 'job-1' });
      const spoofedUserId = new mongoose.Types.ObjectId().toString();

      const saveRes = await request(app)
        .post(`/api/jobs/${jobDoc._id}/save`)
        .set('Authorization', `Bearer ${token}`)
        .send({ userId: spoofedUserId, status: 'Offer' });

      expect(saveRes.status).toBe(201);
      expect(saveRes.body.application).toMatchObject({
        userId,
        sourceJobId: jobDoc._id.toString(),
        companyName: 'Stripe',
        role: 'Software Engineer Intern',
        status: 'Saved',
        order: 0,
      });

      // Duplicate save by the same user must return 409
      const dupRes = await request(app)
        .post(`/api/jobs/${jobDoc._id}/save`)
        .set('Authorization', `Bearer ${token}`);
      expect(dupRes.status).toBe(409);

      // Feed reflects isSaved: true for user 1, false for user 2
      const user1Feed = await request(app)
        .get('/api/jobs')
        .set('Authorization', `Bearer ${token}`);
      const savedInFeed1 = user1Feed.body.jobs.find((j) => j.crustdataJobId === 'job-1');
      expect(savedInFeed1.isSaved).toBe(true);

      const user2Feed = await request(app)
        .get('/api/jobs')
        .set('Authorization', `Bearer ${secondToken}`);
      const savedInFeed2 = user2Feed.body.jobs.find((j) => j.crustdataJobId === 'job-1');
      expect(savedInFeed2.isSaved).toBe(false);

      // Another user can independently save the same job
      const user2Save = await request(app)
        .post(`/api/jobs/${jobDoc._id}/save`)
        .set('Authorization', `Bearer ${secondToken}`);
      expect(user2Save.status).toBe(201);
    });
  });
});
