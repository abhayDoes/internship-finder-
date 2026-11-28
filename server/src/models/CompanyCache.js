const mongoose = require('mongoose');

const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const CACHE_TYPES = ['autocomplete', 'enrich', 'jobs', 'people'];

const companyCacheSchema = new mongoose.Schema(
  {
    cacheType: {
      type: String,
      enum: CACHE_TYPES,
      required: true,
    },
    cacheKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    query: {
      type: String,
      trim: true,
      default: '',
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    fetchedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate cache documents per (cacheType, cacheKey)
companyCacheSchema.index({ cacheType: 1, cacheKey: 1 }, { unique: true });

// Automatically expire cached records after 7 days to preserve API credits while keeping data fresh
companyCacheSchema.index({ fetchedAt: 1 }, { expireAfterSeconds: CACHE_TTL_SECONDS });

/**
 * Retrieves a non-expired cached payload (defense-in-depth alongside MongoDB's background TTL monitor).
 */
companyCacheSchema.statics.getValidEntry = async function getValidEntry(cacheType, cacheKey) {
  const cutoff = new Date(Date.now() - CACHE_TTL_SECONDS * 1000);
  return this.findOne({
    cacheType,
    cacheKey: String(cacheKey).trim().toLowerCase(),
    fetchedAt: { $gt: cutoff },
  }).lean();
};

/**
 * Upserts a cached response and refreshes its 7-day TTL timestamp.
 */
companyCacheSchema.statics.upsertEntry = async function upsertEntry(
  cacheType,
  cacheKey,
  data,
  query = ''
) {
  const normalizedKey = String(cacheKey).trim().toLowerCase();
  return this.findOneAndUpdate(
    { cacheType, cacheKey: normalizedKey },
    {
      $set: {
        data,
        query,
        fetchedAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
};

module.exports = {
  CompanyCache: mongoose.model('CompanyCache', companyCacheSchema),
  CACHE_TTL_SECONDS,
  CACHE_TYPES,
};
