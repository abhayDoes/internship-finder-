const crustdataClient = require('../src/services/crustdataClient');
const { CompanyCache, CACHE_TTL_SECONDS } = require('../src/models/CompanyCache');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/testDb');

describe('crustdataClient & CompanyCache', () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.CRUSTDATA_API_KEY;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(() => {
    process.env.CRUSTDATA_API_KEY = 'test-crustdata-api-key';
    global.fetch = jest.fn();
  });

  afterEach(async () => {
    global.fetch = originalFetch;
    if (originalKey === undefined) {
      delete process.env.CRUSTDATA_API_KEY;
    } else {
      process.env.CRUSTDATA_API_KEY = originalKey;
    }
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  function mockJsonResponse(status, body, headersObj = {}) {
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      headers: {
        get: (name) => {
          const lower = name.toLowerCase();
          if (lower === 'content-type') return 'application/json';
          return headersObj[lower] ?? null;
        },
      },
      json: async () => body,
    });
  }

  it('sends required Crustdata base URL, bearer authorization, and x-api-version headers', async () => {
    global.fetch.mockReturnValueOnce(
      mockJsonResponse(200, { suggestions: [{ value: 'Stripe' }] })
    );

    const data = await crustdataClient.post('/company/search/autocomplete', {
      field: 'basic_info.name',
      query: 'stripe',
    });

    expect(data).toEqual({ suggestions: [{ value: 'Stripe' }] });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const [calledUrl, options] = global.fetch.mock.calls[0];
    expect(calledUrl).toBe('https://api.crustdata.com/company/search/autocomplete');
    expect(options.method).toBe('POST');
    expect(options.headers.authorization).toBe('Bearer test-crustdata-api-key');
    expect(options.headers['x-api-version']).toBe('2025-11-01');
    expect(options.headers['content-type']).toBe('application/json');
  });

  it('maps 404, 429, 5xx, 401, and timeouts to clean AppError responses', async () => {
    global.fetch.mockReturnValueOnce(
      mockJsonResponse(404, { error: { type: 'not_found', message: 'Not found' } })
    );
    await expect(crustdataClient.get('/company/enrich')).rejects.toMatchObject({
      statusCode: 404,
      message: 'No matching data found in Crustdata.',
    });

    global.fetch.mockReturnValueOnce(
      mockJsonResponse(429, { error: { type: 'rate_limit_error' } }, { 'retry-after': '15' })
    );
    await expect(crustdataClient.get('/company/enrich')).rejects.toMatchObject({
      statusCode: 429,
      message: expect.stringContaining('Retry after 15s'),
    });

    global.fetch.mockReturnValueOnce(mockJsonResponse(503, { error: { message: 'down' } }));
    await expect(crustdataClient.get('/company/enrich')).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringContaining('temporarily unavailable'),
    });

    global.fetch.mockReturnValueOnce(mockJsonResponse(401, { message: 'Invalid API key' }));
    await expect(crustdataClient.get('/account/endpoints')).rejects.toMatchObject({
      statusCode: 502,
      message: expect.stringContaining('CRUSTDATA_API_KEY'),
    });

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    global.fetch.mockRejectedValueOnce(abortErr);
    await expect(crustdataClient.get('/account/endpoints')).rejects.toMatchObject({
      statusCode: 504,
      message: expect.stringContaining('timed out'),
    });
  });

  it('fails with 503 when CRUSTDATA_API_KEY is missing without calling fetch', async () => {
    delete process.env.CRUSTDATA_API_KEY;

    await expect(crustdataClient.get('/account/endpoints')).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringContaining('CRUSTDATA_API_KEY'),
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('stores and retrieves cached company payloads with a 7-day TTL index', async () => {
    await CompanyCache.syncIndexes();
    const indexes = await CompanyCache.collection.indexes();
    const ttlIndex = indexes.find((idx) => idx.key && idx.key.fetchedAt === 1);

    expect(ttlIndex).toBeDefined();
    expect(ttlIndex.expireAfterSeconds).toBe(CACHE_TTL_SECONDS);
    expect(CACHE_TTL_SECONDS).toBe(7 * 24 * 60 * 60);

    await CompanyCache.upsertEntry('enrich', 'stripe.com', { name: 'Stripe' }, 'stripe.com');
    const hit = await CompanyCache.getValidEntry('enrich', 'STRIPE.COM');

    expect(hit).not.toBeNull();
    expect(hit.data).toEqual({ name: 'Stripe' });
  });
});
