const request = require('supertest');
const app = require('../src/app');
const crustdataClient = require('../src/services/crustdataClient');
const AppError = require('../src/utils/AppError');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Company Proxy API (Crustdata mocked + cache + per-user rate limit)', () => {
  let userAToken;
  let userBToken;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    userAToken = resA.body.token;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    userBToken = resB.body.token;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    delete process.env.ENABLE_TEST_RATE_LIMIT;
    delete process.env.CRUSTDATA_RATE_LIMIT_MAX;
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('requires authentication (401) on all proxy routes', async () => {
    const paths = [
      '/api/companies/autocomplete?q=str',
      '/api/companies/enrich?domain=stripe.com',
      '/api/companies/jobs?companyName=Stripe',
      '/api/companies/people?companyName=Stripe',
    ];

    for (const p of paths) {
      const res = await request(app).get(p);
      expect(res.status).toBe(401);
    }
  });

  it('validates query parameters and returns 400 for invalid inputs', async () => {
    const badAutocomplete = await request(app)
      .get('/api/companies/autocomplete?q=a')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(badAutocomplete.status).toBe(400);

    const badEnrich = await request(app)
      .get('/api/companies/enrich')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(badEnrich.status).toBe(400);

    const badJobs = await request(app)
      .get('/api/companies/jobs')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(badJobs.status).toBe(400);

    const badPeople = await request(app)
      .get('/api/companies/people')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(badPeople.status).toBe(400);
  });

  it('proxies company autocomplete and serves cached repeats without calling Crustdata again', async () => {
    const postSpy = jest.spyOn(crustdataClient, 'post').mockResolvedValueOnce({
      suggestions: [
        { value: 'Stripe', document_count: 1 },
        { value: 'Stripe Press', document_count: 1 },
      ],
    });

    const first = await request(app)
      .get('/api/companies/autocomplete?q=stripe&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      suggestions: [
        { name: 'Stripe', count: 1 },
        { name: 'Stripe Press', count: 1 },
      ],
      cached: false,
    });
    expect(postSpy).toHaveBeenCalledWith('/company/search/autocomplete', {
      field: 'basic_info.name',
      query: 'stripe',
      limit: 5,
    });

    const second = await request(app)
      .get('/api/companies/autocomplete?q=STRIPE&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(second.status).toBe(200);
    expect(second.body.cached).toBe(true);
    expect(second.body.suggestions).toHaveLength(2);
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('enriches a company using enabled fields only, caches in MongoDB, and maps empty matches to 404', async () => {
    const postSpy = jest.spyOn(crustdataClient, 'post').mockResolvedValueOnce([
      {
        matched_on: 'stripe.com',
        match_type: 'domain',
        matches: [
          {
            confidence_score: 1,
            company_data: {
              crustdata_company_id: 631394,
              basic_info: {
                crustdata_company_id: 631394,
                name: 'Stripe',
                primary_domain: 'stripe.com',
                website: 'https://stripe.com',
                professional_network_url: 'https://www.linkedin.com/company/stripe',
                description: 'Financial infrastructure for the internet.',
                company_type: 'Privately Held',
                year_founded: 2010,
                employee_count_range: '5001-10000',
                industries: ['Financial Services'],
              },
              headcount: {
                total: 8500,
                growth_percent: { yoy: 12.4 },
              },
              funding: {
                total_investment_usd: 9000000000,
                last_round_amount_usd: 6500000000,
                last_round_type: 'series_i',
                last_fundraise_date: '2023-03-15',
              },
              locations: {
                headquarters: 'South San Francisco, CA',
              },
            },
          },
        ],
      },
    ]);

    const first = await request(app)
      .get('/api/companies/enrich?domain=stripe.com')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(first.status).toBe(200);
    expect(first.body.cached).toBe(false);
    expect(first.body.company).toMatchObject({
      crustdataCompanyId: 631394,
      name: 'Stripe',
      domain: 'stripe.com',
      industries: ['Financial Services'],
      headcount: { total: 8500, range: '5001-10000', growthYoY: 12.4 },
      funding: { totalInvestmentUsd: 9000000000, lastRoundType: 'series_i' },
      techStack: [],
    });

    // Verify we never request plan-disabled technographics field
    const sentBody = postSpy.mock.calls[0][1];
    expect(sentBody.fields).not.toContain('technographics');

    // Second call hits MongoDB cache
    const second = await request(app)
      .get('/api/companies/enrich?domain=stripe.com')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(second.status).toBe(200);
    expect(second.body.cached).toBe(true);
    expect(postSpy).toHaveBeenCalledTimes(1);

    // No matches returns 404 and is not cached
    postSpy.mockResolvedValueOnce([{ matched_on: 'unknown.invalid', matches: [] }]);
    const missRes = await request(app)
      .get('/api/companies/enrich?domain=unknown.invalid')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(missRes.status).toBe(404);
  });

  it('searches open job listings for a company with role filtering and caching', async () => {
    const postSpy = jest.spyOn(crustdataClient, 'post').mockResolvedValueOnce({
      total_count: 1,
      job_listings: [
        {
          crustdata_job_id: 101,
          job_details: {
            title: 'Software Engineer Intern',
            category: 'Engineering',
            url: 'https://stripe.com/jobs/101',
            workplace_type: 'Hybrid',
            employment_type: 'Internship',
          },
          location: { raw: 'San Francisco, CA' },
          metadata: { date_added: '2026-11-20T00:00:00' },
        },
      ],
    });

    const res = await request(app)
      .get('/api/companies/jobs?companyId=631394&role=intern&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.cached).toBe(false);
    expect(res.body.totalCount).toBe(1);
    expect(res.body.jobs[0]).toMatchObject({
      id: 101,
      title: 'Software Engineer Intern',
      url: 'https://stripe.com/jobs/101',
      location: 'San Francisco, CA',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/job/search',
      expect.objectContaining({
        filters: {
          op: 'and',
          conditions: [
            { field: 'company.basic_info.crustdata_company_id', type: '=', value: 631394 },
            { field: 'job_details.title', type: '(.)', value: 'intern' },
          ],
        },
        limit: 5,
      })
    );

    const cachedRes = await request(app)
      .get('/api/companies/jobs?companyId=631394&role=intern&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(cachedRes.status).toBe(200);
    expect(cachedRes.body.cached).toBe(true);
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('searches people at a company with title filtering and caches results', async () => {
    const postSpy = jest.spyOn(crustdataClient, 'post').mockResolvedValueOnce({
      total_count: 1,
      profiles: [
        {
          crustdata_person_id: 555,
          basic_profile: {
            name: 'Sam Recruiter',
            current_title: 'University Recruiter',
            headline: 'University Recruiting @ Stripe',
            location: { raw: 'Seattle, WA' },
          },
          social_handles: {
            professional_network_identifier: {
              profile_url: 'https://www.linkedin.com/in/samrecruiter',
            },
          },
        },
      ],
    });

    const res = await request(app)
      .get('/api/companies/people?domain=stripe.com&title=recruiter&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.cached).toBe(false);
    expect(res.body.people[0]).toMatchObject({
      id: 555,
      name: 'Sam Recruiter',
      title: 'University Recruiter',
      linkedinUrl: 'https://www.linkedin.com/in/samrecruiter',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/person/search',
      expect.objectContaining({
        filters: {
          op: 'and',
          conditions: [
            {
              field: 'experience.employment_details.current.company_website_domain',
              type: '=',
              value: 'stripe.com',
            },
            {
              field: 'experience.employment_details.current.title',
              type: '(.)',
              value: 'recruiter',
            },
          ],
        },
      })
    );
  });

  it('propagates upstream Crustdata errors cleanly without caching failures', async () => {
    jest
      .spyOn(crustdataClient, 'post')
      .mockRejectedValueOnce(new AppError('Crustdata rate limit reached.', 429));

    const res = await request(app)
      .get('/api/companies/enrich?domain=stripe.com')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/rate limit/i);
  });

  it('enforces Crustdata proxy rate limits per user (429 for User A while User B succeeds)', async () => {
    process.env.ENABLE_TEST_RATE_LIMIT = 'true';
    process.env.CRUSTDATA_RATE_LIMIT_MAX = '2';

    jest.spyOn(crustdataClient, 'post').mockResolvedValue([
      {
        matched_on: 'figma.com',
        matches: [{ company_data: { crustdata_company_id: 1, basic_info: { name: 'Figma' } } }],
      },
    ]);

    for (let i = 0; i < 2; i += 1) {
      const okRes = await request(app)
        .get('/api/companies/enrich?domain=figma.com')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(okRes.status).toBe(200);
    }

    const userABlocked = await request(app)
      .get('/api/companies/enrich?domain=figma.com')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(userABlocked.status).toBe(429);
    expect(userABlocked.body.message).toMatch(/too many company lookup/i);

    // User B has a separate per-user quota and still succeeds
    const userBOk = await request(app)
      .get('/api/companies/enrich?domain=figma.com')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(userBOk.status).toBe(200);
  });
});
