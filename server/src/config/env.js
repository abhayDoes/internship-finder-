const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

// Load .env only outside test runs so automated tests stay isolated from local secrets.
if (process.env.NODE_ENV !== 'test') {
  const serverEnvPath = path.resolve(__dirname, '../../.env');
  const rootEnvPath = path.resolve(__dirname, '../../../.env');

  if (fs.existsSync(serverEnvPath)) {
    dotenv.config({ path: serverEnvPath });
  } else if (fs.existsSync(rootEnvPath)) {
    dotenv.config({ path: rootEnvPath });
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  CLIENT_ORIGIN: z
    .string()
    .trim()
    .default('http://localhost:5173')
    .refine(
      (val) =>
        val
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .every((origin) => {
            try {
              const parsed = new URL(origin);
              return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
              return false;
            }
          }),
      'CLIENT_ORIGIN must contain valid http(s) URL(s)'
    ),
  // Optional until Crustdata integration in Step 4; trimmed so empty strings become undefined.
  CRUSTDATA_API_KEY: z
    .string()
    .optional()
    .transform((val) => (val && val.trim() !== '' ? val.trim() : undefined)),
  // Scheduled Crustdata /job/search sync configuration
  SYNC_MAX_REQUESTS: z.coerce.number().int().min(1).max(100).default(5),
  SYNC_PAGE_SIZE: z.coerce.number().int().min(1).max(100).default(25),
  SYNC_LOOKBACK_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  SYNC_STALE_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  SYNC_COUNTRY: z.string().trim().default('India'),
  SYNC_CATEGORIES: z
    .string()
    .trim()
    .default('Engineering,Engineering and Information Technology,Product,Design')
    .transform((val) =>
      val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  SYNC_CRON_SCHEDULE: z.string().min(1).default('0 */6 * * *'),
  SYNC_CRON_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((val) => val === 'true'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formattedErrors = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');

  console.error(`Invalid environment configuration:\n${formattedErrors}`);
  process.exit(1);
}

module.exports = parsed.data;
