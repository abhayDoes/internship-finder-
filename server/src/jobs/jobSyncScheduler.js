const cron = require('node-cron');
const env = require('../config/env');
const { runLoggedJobSync } = require('../services/jobSyncService');

let scheduledTask = null;

/**
 * Starts the recurring internship sync cron job when enabled.
 * Validates the cron expression upfront and guards against uncaught tick errors.
 */
function startJobSyncScheduler({
  schedule = env.SYNC_CRON_SCHEDULE,
  enabled = env.SYNC_CRON_ENABLED,
  force = false,
} = {}) {
  if (scheduledTask) {
    return scheduledTask;
  }

  if (!enabled || (env.NODE_ENV === 'test' && !force)) {
    return null;
  }

  if (!cron.validate(schedule)) {
    throw new Error(`Invalid SYNC_CRON_SCHEDULE expression: "${schedule}"`);
  }

  scheduledTask = cron.schedule(schedule, async () => {
    try {
      const result = await runLoggedJobSync({ trigger: 'cron' });
      if (result.skipped) {
        console.log('[jobSync] Skipped scheduled tick:', result.reason);
      } else {
        console.log(
          `[jobSync] Cron sync complete: +${result.upsertedCount} new, ${result.modifiedCount} updated, ${result.closedStaleCount} closed (${result.estimatedCredits} credits)`
        );
      }
    } catch (err) {
      console.error(`[jobSync] Cron sync failed: ${err.message}`);
    }
  });

  if (env.NODE_ENV !== 'test') {
    console.log(`[jobSync] Scheduler active (${schedule})`);
  }

  return scheduledTask;
}

/**
 * Stops the scheduled cron task cleanly during graceful shutdown.
 */
function stopJobSyncScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startJobSyncScheduler,
  stopJobSyncScheduler,
};
