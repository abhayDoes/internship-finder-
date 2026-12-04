const mongoose = require('mongoose');

const SYNC_TRIGGERS = ['cron', 'manual'];
const SYNC_STATUSES = ['running', 'success', 'failed'];

const syncLogSchema = new mongoose.Schema(
  {
    trigger: {
      type: String,
      enum: SYNC_TRIGGERS,
      required: true,
    },
    status: {
      type: String,
      enum: SYNC_STATUSES,
      default: 'running',
      required: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    finishedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    requestsMade: {
      type: Number,
      default: 0,
    },
    resultsFetched: {
      type: Number,
      default: 0,
    },
    estimatedCredits: {
      type: Number,
      default: 0,
    },
    matchedCount: {
      type: Number,
      default: 0,
    },
    filteredOutCount: {
      type: Number,
      default: 0,
    },
    upsertedCount: {
      type: Number,
      default: 0,
    },
    modifiedCount: {
      type: Number,
      default: 0,
    },
    closedStaleCount: {
      type: Number,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: '',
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

syncLogSchema.index({ startedAt: -1 });

module.exports = {
  SyncLog: mongoose.model('SyncLog', syncLogSchema),
  SYNC_TRIGGERS,
  SYNC_STATUSES,
};
