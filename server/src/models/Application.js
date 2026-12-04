const mongoose = require('mongoose');

const APPLICATION_STATUSES = [
  'Saved',
  'Applied',
  'OA',
  'Interview',
  'Offer',
  'Rejected',
];

const contactSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Contact name is required'],
      trim: true,
      maxlength: [120, 'Contact name cannot exceed 120 characters'],
    },
    title: {
      type: String,
      trim: true,
      maxlength: [120, 'Contact title cannot exceed 120 characters'],
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Contact email cannot exceed 160 characters'],
      default: '',
    },
    linkedinUrl: {
      type: String,
      trim: true,
      maxlength: [300, 'LinkedIn URL cannot exceed 300 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Contact notes cannot exceed 1000 characters'],
      default: '',
    },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sourceJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      default: null,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [120, 'Role cannot exceed 120 characters'],
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Saved',
      required: true,
    },
    appliedDate: {
      type: Date,
      default: null,
    },
    jobUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Job URL cannot exceed 500 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [5000, 'Notes cannot exceed 5000 characters'],
      default: '',
    },
    // Position within a Kanban status column (0-based)
    order: {
      type: Number,
      default: 0,
      min: 0,
    },
    contacts: {
      type: [contactSchema],
      default: [],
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

// Supports fast Kanban column queries scoped to a single user
applicationSchema.index({ userId: 1, status: 1, order: 1 });

// Prevent a user from saving the same Discover job more than once (ignores manual apps where sourceJobId is null)
applicationSchema.index(
  { userId: 1, sourceJobId: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceJobId: { $type: 'objectId' } },
  }
);

module.exports = {
  Application: mongoose.model('Application', applicationSchema),
  APPLICATION_STATUSES,
};
