const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { runLoggedJobSync } = require('../src/services/jobSyncService');

/**
 * Manual CLI entrypoint (`npm run sync:jobs`) to sync internship listings
 * from Crustdata /job/search and close stale postings.
 */
async function main() {
  if (!env.CRUSTDATA_API_KEY) {
    console.error('CRUSTDATA_API_KEY is not configured in .env.');
    process.exit(1);
  }

  await connectDB();

  try {
    const result = await runLoggedJobSync({ trigger: 'manual' });
    console.log('\n=== Internship Sync Summary ===');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error(`Manual job sync failed (${err.statusCode || 'error'}): ${err.message}`);
  process.exit(1);
});
