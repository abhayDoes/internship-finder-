const AppError = require('../utils/AppError');

const CRUSTDATA_BASE_URL = 'https://api.crustdata.com';
const CRUSTDATA_API_VERSION = '2025-11-01';
const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_BASE_DELAY_MS = 1000;
const DEFAULT_MAX_DELAY_MS = 30000;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses Retry-After header (seconds or HTTP-date) or Crustdata metadata.retry_after_seconds.
 * Returns delay in milliseconds, or null if unavailable.
 */
function parseRetryAfterMs(headers, payload) {
  const headerVal = headers?.get?.('retry-after');
  if (headerVal !== null && headerVal !== undefined && String(headerVal).trim() !== '') {
    const asSeconds = Number(headerVal);
    if (Number.isFinite(asSeconds) && asSeconds >= 0) {
      return asSeconds * 1000;
    }
    const asDateMs = Date.parse(headerVal);
    if (Number.isFinite(asDateMs)) {
      return Math.max(0, asDateMs - Date.now());
    }
  }

  const metaSeconds = payload?.error?.metadata?.[0]?.retry_after_seconds;
  if (Number.isFinite(metaSeconds) && metaSeconds >= 0) {
    return metaSeconds * 1000;
  }

  return null;
}

/**
 * Computes 429 retry delay using Retry-After when present, otherwise exponential backoff + jitter.
 */
function computeRetryDelayMs(attempt, headers, payload, { baseDelayMs, maxDelayMs }) {
  const retryAfterMs = parseRetryAfterMs(headers, payload);
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, maxDelayMs);
  }
  const exponential = baseDelayMs * 2 ** attempt;
  const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(baseDelayMs * 0.25)));
  return Math.min(exponential + jitter, maxDelayMs);
}

/**
 * Extracts a safe, user-facing error message from Crustdata JSON responses.
 */
function extractUpstreamMessage(payload) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  return payload.error?.message || payload.message || null;
}

/**
 * Maps Crustdata HTTP status codes into clean AppError instances.
 * Note: Crustdata 401 is mapped to 502 (upstream config error) so the
 * frontend does not mistake it for an expired user JWT (401).
 */
function mapCrustdataHttpError(status, payload, headers) {
  const upstreamMessage = extractUpstreamMessage(payload);

  if (status === 400) {
    return new AppError(
      upstreamMessage || 'Invalid request parameters sent to Crustdata',
      400
    );
  }
  if (status === 401) {
    return new AppError(
      'Crustdata authentication failed. Verify CRUSTDATA_API_KEY on the server.',
      502
    );
  }
  if (status === 402) {
    return new AppError(
      'Crustdata API credits are exhausted.',
      402
    );
  }
  if (status === 403) {
    return new AppError(
      upstreamMessage || 'This Crustdata endpoint is not enabled on the current plan.',
      403
    );
  }
  if (status === 404) {
    return new AppError('No matching data found in Crustdata.', 404);
  }
  if (status === 429) {
    const retryAfter =
      headers?.get?.('retry-after') ||
      payload?.error?.metadata?.[0]?.retry_after_seconds;
    const retryHint = retryAfter ? ` Retry after ${retryAfter}s.` : '';
    return new AppError(
      `Crustdata rate limit reached.${retryHint} Please try again shortly.`,
      429
    );
  }
  if (status >= 500) {
    return new AppError(
      'Crustdata service is temporarily unavailable. Please try again later.',
      status === 503 ? 503 : 502
    );
  }

  return new AppError(upstreamMessage || 'Unexpected error from Crustdata API.', 502);
}

/**
 * Performs an HTTP request against Crustdata using the shared base URL,
 * required version/auth headers, timeout guard, 429 exponential backoff retry,
 * and clean error mapping.
 */
async function request(
  method,
  path,
  {
    params,
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = process.env.NODE_ENV === 'test' ? 0 : 3,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    maxDelayMs = DEFAULT_MAX_DELAY_MS,
    sleepFn = defaultSleep,
  } = {}
) {
  // Always read CRUSTDATA_API_KEY from process.env (validated at startup via env.js in non-test modes).
  const apiKey = (process.env.CRUSTDATA_API_KEY || '').trim();
  if (!apiKey) {
    throw new AppError('CRUSTDATA_API_KEY is not configured on the server.', 503);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${CRUSTDATA_BASE_URL}${normalizedPath}`);

  if (params && typeof params === 'object') {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers = {
    authorization: `Bearer ${apiKey}`,
    'x-api-version': CRUSTDATA_API_VERSION,
    accept: 'application/json',
  };

  let serializedBody;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    serializedBody = JSON.stringify(body);
  }

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const fetchOptions = {
      method: method.toUpperCase(),
      headers,
      signal: controller.signal,
      ...(serializedBody !== undefined ? { body: serializedBody } : {}),
    };

    let response;
    try {
      response = await fetch(url.toString(), fetchOptions);
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new AppError('Crustdata API request timed out. Please try again.', 504);
      }
      throw new AppError('Unable to reach Crustdata API.', 502);
    } finally {
      clearTimeout(timeoutId);
    }

    const contentType = response.headers?.get?.('content-type') || '';
    let payload = null;
    if (contentType.includes('application/json')) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }

    if (response.ok) {
      return payload;
    }

    if (response.status === 429 && attempt < maxRetries) {
      const delayMs = computeRetryDelayMs(attempt, response.headers, payload, {
        baseDelayMs,
        maxDelayMs,
      });
      await sleepFn(delayMs);
      continue;
    }

    throw mapCrustdataHttpError(response.status, payload, response.headers);
  }
}

function get(path, options = {}) {
  return request('GET', path, options);
}

function post(path, body, options = {}) {
  return request('POST', path, { ...options, body });
}

module.exports = {
  CRUSTDATA_BASE_URL,
  CRUSTDATA_API_VERSION,
  DEFAULT_TIMEOUT_MS,
  parseRetryAfterMs,
  computeRetryDelayMs,
  request,
  get,
  post,
};
