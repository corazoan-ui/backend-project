const mongoose = require('mongoose');

const CATEGORIES = ['Microphone', 'Cable', 'Stand', 'Speaker', 'Lighting', 'Other'];
const STATUSES = ['available', 'issued', 'missing', 'under_repair'];
const CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged'];

const equipmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
      maxlength: [120, 'Equipment name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: CATEGORIES,
        message: '{VALUE} is not a valid category',
      },
    },
    assetTag: {
      type: String,
      required: [true, 'Unique Asset Tag is required'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [50, 'Asset tag cannot exceed 50 characters'],
    },
    status: {
      type: String,
      enum: {
        values: STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'available',
    },
    condition: {
      type: String,
      enum: {
        values: CONDITIONS,
        message: '{VALUE} is not a valid condition',
      },
      default: 'good',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

equipmentSchema.index({ category: 1, status: 1 });

module.exports = {
  Equipment: mongoose.model('Equipment', equipmentSchema),
  CATEGORIES,
  STATUSES,
  CONDITIONS,
};
