const mongoose = require('mongoose');
const { CONDITIONS } = require('./Equipment');

const ISSUE_STATUSES = ['open', 'partially_returned', 'closed', 'closed_with_issues'];
const ITEM_FLAGS = ['missing', 'damaged', 'overdue'];

const issueItemSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: [true, 'Equipment reference is required'],
  },
  conditionAtIssue: {
    type: String,
    enum: CONDITIONS,
    required: [true, 'Condition at issue is required'],
    default: 'good',
  },
  issueNotes: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300,
  },
  returned: {
    type: Boolean,
    default: false,
  },
  returnedAt: {
    type: Date,
    default: null,
  },
  conditionAtReturn: {
    type: String,
    enum: [...CONDITIONS, null],
    default: null,
  },
  returnNotes: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300,
  },
  flags: [
    {
      type: String,
      enum: ITEM_FLAGS,
    },
  ],
});

const issueSchema = new mongoose.Schema(
  {
    eventName: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      maxlength: [150, 'Event name cannot exceed 150 characters'],
    },
    borrowerName: {
      type: String,
      required: [true, 'Borrower name is required'],
      trim: true,
      maxlength: [100, 'Borrower name cannot exceed 100 characters'],
    },
    borrowerContact: {
      type: String,
      required: [true, 'Borrower contact is required'],
      trim: true,
      maxlength: [100, 'Borrower contact cannot exceed 100 characters'],
    },
    issuedBy: {
      type: String,
      required: [true, 'Issued by name/ID is required'],
      trim: true,
      maxlength: [100, 'Issued By cannot exceed 100 characters'],
    },
    issueDate: {
      type: Date,
      required: [true, 'Issue date is required'],
      default: Date.now,
    },
    expectedReturnDate: {
      type: Date,
      required: [true, 'Expected return date is required'],
    },
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      default: 'open',
    },
    items: {
      type: [issueItemSchema],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length > 0;
        },
        message: 'At least one equipment item must be included in the issue record',
      },
    },
  },
  {
    timestamps: true,
  }
);

issueSchema.index({ status: 1, expectedReturnDate: 1 });
issueSchema.index({ eventName: 1 });

module.exports = {
  Issue: mongoose.model('Issue', issueSchema),
  ISSUE_STATUSES,
  ITEM_FLAGS,
};
