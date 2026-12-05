const crustdataClient = require('../src/services/crustdataClient');
const { Job } = require('../src/models/Job');
const {
  isInternshipListing,
  closeStaleJobs,
  syncInternshipJobs,
} = require('../src/services/jobSyncService');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('Job model & jobSyncService (Crustdata mocked)', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  function makeRawJob(overrides = {}) {
    return {
      crustdata_job_id: 9001,
      job_details: {
        title: 'Software Engineer Intern',
        category: 'Engineering',
        url: 'https://stripe.com/jobs/9001',
        workplace_type: 'Hybrid',
        employment_type: 'intern',
        source: 'greenhouse',
        ...(overrides.job_details || {}),
      },
      company: {
        basic_info: {
          crustdata_company_id: 631394,
          name: 'Stripe',
          primary_domain: 'stripe.com',
          website: 'https://stripe.com',
          industries: ['Financial Services'],
          ...(overrides.company?.basic_info || {}),
        },
        headcount: {
          total: 8500,
          range: '5001-10000',
          ...(overrides.company?.headcount || {}),
        },
      },
      location: {
        raw: 'Bengaluru, Karnataka, India',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        ...(overrides.location || {}),
      },
      content: {
        description: 'Build financial infrastructure.',
        ...(overrides.content || {}),
      },
      metadata: {
        date_added: '2026-12-01T12:00:00Z',
        ...(overrides.metadata || {}),
      },
      ...(overrides.crustdata_job_id !== undefined
        ? { crustdata_job_id: overrides.crustdata_job_id }
        : {}),
    };
  }

  it('creates text, status+postedAt, and location indexes on the Job model', async () => {
    await Job.syncIndexes();
    const indexes = await Job.collection.indexes();

    const textIdx = indexes.find((idx) => idx.weights && idx.weights.title && idx.weights.companyName);
    const statusPostedIdx = indexes.find(
      (idx) => idx.key && idx.key.status === 1 && idx.key.postedAt === -1
    );
    const locationIdx = indexes.find((idx) => idx.key && idx.key.location === 1);
    const uniqueIdIdx = indexes.find((idx) => idx.key && idx.key.crustdataJobId === 1);

    expect(textIdx).toBeDefined();
    expect(statusPostedIdx).toBeDefined();
    expect(locationIdx).toBeDefined();
    expect(uniqueIdIdx?.unique).toBe(true);
  });

  it('post-filters whole-word intern titles and structured employment_type while rejecting false positives', () => {
    expect(isInternshipListing(makeRawJob({ job_details: { title: 'SWE Intern', employment_type: null } }))).toBe(true);
    expect(isInternshipListing(makeRawJob({ job_details: { title: 'Summer Internship - ML', employment_type: '' } }))).toBe(true);
    expect(isInternshipListing(makeRawJob({ job_details: { title: 'Engineering Co-op', employment_type: 'full_time' } }))).toBe(true);
    expect(isInternshipListing(makeRawJob({ job_details: { title: 'Summer Analyst', employment_type: 'intern' } }))).toBe(true);

    // Must NOT match substrings inside non-intern words
    expect(
      isInternshipListing(
        makeRawJob({ job_details: { title: 'Internal Tools Engineer', employment_type: 'full_time' } })
      )
    ).toBe(false);
    expect(
      isInternshipListing(
        makeRawJob({ job_details: { title: 'International Tax Associate', employment_type: null } })
      )
    ).toBe(false);
    expect(
      isInternshipListing(
        makeRawJob({ job_details: { title: 'Internet Marketing Lead', employment_type: '' } })
      )
    ).toBe(false);

    // Must exclude non-India jobs when country is India
    expect(
      isInternshipListing(
        makeRawJob({
          job_details: { title: 'Software Engineer Intern', employment_type: 'intern' },
          location: { raw: 'Sydney, Australia', country: 'Australia' },
        })
      )
    ).toBe(false);
  });

  it('syncs paginated results into MongoDB, respects credit budget, and avoids duplicates on re-sync', async () => {
    const postSpy = jest
      .spyOn(crustdataClient, 'post')
      .mockResolvedValueOnce({
        job_listings: [
          makeRawJob({ crustdata_job_id: 1001, job_details: { title: 'Backend Intern', employment_type: 'intern' } }),
          makeRawJob({
            crustdata_job_id: 1002,
            job_details: { title: 'Internal Systems Engineer', employment_type: 'full_time' },
          }),
        ],
        next_cursor: 'cursor-page-2',
      })
      .mockResolvedValueOnce({
        job_listings: [
          makeRawJob({
            crustdata_job_id: 1003,
            job_details: { title: 'Frontend Internship', employment_type: null },
            company: { basic_info: { name: 'Figma', primary_domain: 'figma.com' } },
          }),
        ],
        next_cursor: 'cursor-page-3-ignored-by-budget',
      });

    const summary = await syncInternshipJobs({
      maxRequests: 2,
      pageSize: 2,
      maxResults: 3,
      lookbackDays: 14,
      closeStale: false,
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    // Page 2 must clamp limit to remaining maxResults budget (3 - 2 = 1)
    expect(postSpy.mock.calls[1][1].limit).toBe(1);
    expect(postSpy.mock.calls[1][1].cursor).toBe('cursor-page-2');

    expect(summary).toMatchObject({
      requestsMade: 2,
      resultsFetched: 3,
      estimatedCredits: 0.09,
      matchedCount: 2,
      filteredOutCount: 1,
      upsertedCount: 2,
      modifiedCount: 0,
    });

    const stored = await Job.find({}).sort({ crustdataJobId: 1 }).lean();
    expect(stored).toHaveLength(2);
    expect(stored.map((j) => j.crustdataJobId)).toEqual(['1001', '1003']);

    // Re-sync same job updates without duplicating
    postSpy.mockResolvedValueOnce({
      job_listings: [
        makeRawJob({
          crustdata_job_id: 1001,
          job_details: { title: 'Backend Intern (Updated)', employment_type: 'intern' },
        }),
      ],
      next_cursor: null,
    });

    const secondSummary = await syncInternshipJobs({ maxRequests: 1, pageSize: 10, closeStale: false });
    expect(secondSummary.upsertedCount).toBe(0);
    expect(secondSummary.modifiedCount).toBe(1);
    expect(await Job.countDocuments()).toBe(2);

    const updatedDoc = await Job.findOne({ crustdataJobId: '1001' }).lean();
    expect(updatedDoc.title).toBe('Backend Intern (Updated)');
  });

  it('marks jobs not seen within staleDays as closed while preserving recent jobs', async () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const staleDate = new Date('2026-12-01T00:00:00Z'); // 9 days old
    const freshDate = new Date('2026-12-08T00:00:00Z'); // 2 days old

    await Job.create([
      {
        crustdataJobId: 'stale-1',
        title: 'Old SWE Intern',
        companyName: 'Acme',
        lastSeenAt: staleDate,
        status: 'open',
      },
      {
        crustdataJobId: 'fresh-1',
        title: 'New SWE Intern',
        companyName: 'Stripe',
        lastSeenAt: freshDate,
        status: 'open',
      },
    ]);

    const closedCount = await closeStaleJobs(7, now);
    expect(closedCount).toBe(1);

    const staleJob = await Job.findOne({ crustdataJobId: 'stale-1' }).lean();
    const freshJob = await Job.findOne({ crustdataJobId: 'fresh-1' }).lean();
    expect(staleJob.status).toBe('closed');
    expect(freshJob.status).toBe('open');
  });
});
