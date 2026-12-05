const crustdataClient = require('../src/services/crustdataClient');
const { Job } = require('../src/models/Job');
const { SyncLog } = require('../src/models/SyncLog');
const { runLoggedJobSync } = require('../src/services/jobSyncService');
const {
  startJobSyncScheduler,
  stopJobSyncScheduler,
} = require('../src/jobs/jobSyncScheduler');
const AppError = require('../src/utils/AppError');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('SyncLog, runLoggedJobSync & Cron Scheduler', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    stopJobSyncScheduler();
    jest.restoreAllMocks();
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('persists a success SyncLog and closes stale jobs during runLoggedJobSync', async () => {
    const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await Job.create({
      crustdataJobId: 'stale-99',
      title: 'Old Intern',
      companyName: 'LegacyCo',
      lastSeenAt: oldDate,
      status: 'open',
    });

    jest.spyOn(crustdataClient, 'post').mockResolvedValueOnce({
      job_listings: [
        {
          crustdata_job_id: 777,
          job_details: {
            title: 'Platform Engineering Intern',
            employment_type: 'intern',
            url: 'https://vercel.com/jobs/777',
          },
          company: { basic_info: { name: 'Vercel', primary_domain: 'vercel.com' } },
          location: { raw: 'Bengaluru, India', country: 'India' },
          metadata: { date_added: new Date().toISOString() },
        },
      ],
      next_cursor: null,
    });

    const summary = await runLoggedJobSync({
      trigger: 'manual',
      maxRequests: 1,
      pageSize: 10,
      staleDays: 7,
    });

    expect(summary.skipped).toBe(false);
    expect(summary.upsertedCount).toBe(1);
    expect(summary.closedStaleCount).toBe(1);

    const log = await SyncLog.findById(summary.logId).lean();
    expect(log).toMatchObject({
      trigger: 'manual',
      status: 'success',
      requestsMade: 1,
      resultsFetched: 1,
      estimatedCredits: 0.03,
      upsertedCount: 1,
      closedStaleCount: 1,
    });

    const closedJob = await Job.findOne({ crustdataJobId: 'stale-99' }).lean();
    expect(closedJob.status).toBe('closed');
  });

  it('records a failed SyncLog when Crustdata rejects', async () => {
    jest
      .spyOn(crustdataClient, 'post')
      .mockRejectedValueOnce(new AppError('Crustdata service is temporarily unavailable.', 503));

    await expect(runLoggedJobSync({ trigger: 'cron', maxRequests: 1 })).rejects.toMatchObject({
      statusCode: 503,
    });

    const logs = await SyncLog.find({}).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0].trigger).toBe('cron');
    expect(logs[0].status).toBe('failed');
    expect(logs[0].errorMessage).toContain('temporarily unavailable');
  });

  it('skips overlapping sync runs while one is in flight', async () => {
    let resolveFetch;
    const pendingPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });

    jest.spyOn(crustdataClient, 'post').mockReturnValueOnce(pendingPromise);

    const firstRun = runLoggedJobSync({ trigger: 'cron', maxRequests: 1 });
    // Yield a microtask so firstRun sets syncInFlight and awaits post()
    await new Promise((r) => setTimeout(r, 10));

    const secondRun = await runLoggedJobSync({ trigger: 'manual', maxRequests: 1 });
    expect(secondRun).toEqual({
      skipped: true,
      reason: 'Sync already in progress',
    });

    resolveFetch({ job_listings: [], next_cursor: null });
    const firstResult = await firstRun;
    expect(firstResult.skipped).toBe(false);
  });

  it('validates cron expressions and starts/stops the scheduler cleanly', () => {
    expect(startJobSyncScheduler({ enabled: false })).toBeNull();

    expect(() =>
      startJobSyncScheduler({ enabled: true, force: true, schedule: 'not a cron' })
    ).toThrow(/Invalid SYNC_CRON_SCHEDULE/);

    const task = startJobSyncScheduler({
      enabled: true,
      force: true,
      schedule: '0 */6 * * *',
    });
    expect(task).not.toBeNull();
    stopJobSyncScheduler();
  });
});
