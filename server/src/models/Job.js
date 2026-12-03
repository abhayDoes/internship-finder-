const mongoose = require('mongoose');

const JOB_STATUSES = ['open', 'closed'];

const jobSchema = new mongoose.Schema(
  {
    crustdataJobId: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: '',
    },
    url: {
      type: String,
      trim: true,
      default: '',
    },
    workplaceType: {
      type: String,
      trim: true,
      default: '',
    },
    employmentType: {
      type: String,
      trim: true,
      default: '',
    },
    source: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    companyId: {
      type: Number,
      default: null,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    companyDomain: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    companyWebsite: {
      type: String,
      trim: true,
      default: '',
    },
    companyHeadcountRange: {
      type: String,
      trim: true,
      default: '',
    },
    companyHeadcountTotal: {
      type: Number,
      default: null,
    },
    companyIndustries: {
      type: [String],
      default: [],
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    locationCity: {
      type: String,
      trim: true,
      default: '',
    },
    locationState: {
      type: String,
      trim: true,
      default: '',
    },
    locationCountry: {
      type: String,
      trim: true,
      default: '',
    },
    postedAt: {
      type: Date,
      default: null,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: 'open',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Text search across job title and hiring company name
jobSchema.index({ title: 'text', companyName: 'text' });

// Fast feed listing of open jobs sorted newest-first
jobSchema.index({ status: 1, postedAt: -1 });

// Location filtering and stale-job closing
jobSchema.index({ location: 1 });
jobSchema.index({ status: 1, lastSeenAt: 1 });

module.exports = {
  Job: mongoose.model('Job', jobSchema),
  JOB_STATUSES,
};
