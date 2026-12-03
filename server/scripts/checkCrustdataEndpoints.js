const env = require('../src/config/env');
const crustdataClient = require('../src/services/crustdataClient');

/**
 * Inspects available Crustdata endpoints, access status, rate limits, and credit pricing
 * for the configured API key using the free GET /account/endpoints endpoint.
 */
async function main() {
  if (!env.CRUSTDATA_API_KEY) {
    console.error('CRUSTDATA_API_KEY is not set in .env. Add it locally before running this check.');
    process.exit(1);
  }

  const [endpointsData, creditsData] = await Promise.all([
    crustdataClient.get('/account/endpoints'),
    crustdataClient.get('/account/credits').catch(() => null),
  ]);

  if (creditsData) {
    console.log('\n=== Crustdata Account Credits ===');
    console.log(JSON.stringify(creditsData, null, 2));
  }

  const endpoints = Array.isArray(endpointsData?.endpoints) ? endpointsData.endpoints : [];
  console.log(`\n=== Crustdata Endpoints (API version: ${endpointsData?.api_version || 'unknown'}) ===`);
  console.log(`Token limit RPM: ${endpointsData?.token_limit_rpm ?? 'default'}\n`);

  const summary = endpoints.map((ep) => ({
    path: ep.path,
    category: ep.category,
    status: ep.status,
    rpm: ep.effective_rate_limit_rpm ?? '-',
    baseCredits: ep.base_credits ?? '-',
    enabledFields: ep.fields?.enabled?.length ?? 0,
    disabledFields: ep.fields?.disabled?.length ?? 0,
  }));

  console.table(summary);

  const enabledPaths = endpoints
    .filter((ep) => ep.status === 'enabled')
    .map((ep) => `${ep.path} (base_credits: ${ep.base_credits ?? 'n/a'}, rpm: ${ep.effective_rate_limit_rpm ?? 'n/a'})`);

  console.log('\nEnabled endpoints:');
  for (const line of enabledPaths) {
    console.log(`  - ${line}`);
  }

  const jobSearchEndpoint = endpoints.find((ep) => ep.path === '/job/search');
  if (jobSearchEndpoint) {
    console.log('\n=== /job/search Plan Details ===');
    console.log({
      status: jobSearchEndpoint.status,
      rateLimitRpm: jobSearchEndpoint.effective_rate_limit_rpm,
      creditsPerResult: jobSearchEndpoint.base_credits,
      enabledFieldCount: jobSearchEndpoint.fields?.enabled?.length ?? 0,
      disabledFieldCount: jobSearchEndpoint.fields?.disabled?.length ?? 0,
    });
  }
}

main().catch((err) => {
  console.error(`Crustdata check failed (${err.statusCode || 'error'}): ${err.message}`);
  process.exit(1);
});
