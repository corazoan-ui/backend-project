const { validationResult, body, param, query } = require('express-validator');
const mongoose = require('mongoose');
const { CATEGORIES, STATUSES, CONDITIONS } = require('../models/Equipment');

const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map((validation) => validation.run(req)));
    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }
    const extractedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: extractedErrors,
    });
  };
};

const equipmentRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Equipment name is required')
    .isLength({ max: 120 })
    .withMessage('Name cannot exceed 120 characters'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isIn(CATEGORIES)
    .withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
  body('assetTag')
    .trim()
    .notEmpty()
    .withMessage('Asset tag is required')
    .isLength({ max: 50 })
    .withMessage('Asset tag cannot exceed 50 characters')
    .matches(/^[A-Za-z0-9-_]+$/)
    .withMessage('Asset tag can only contain letters, numbers, hyphens, and underscores'),
  body('status')
    .optional()
    .trim()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('condition')
    .optional()
    .trim()
    .isIn(CONDITIONS)
    .withMessage(`Condition must be one of: ${CONDITIONS.join(', ')}`),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

const issueCreateRules = [
  body('eventName')
    .trim()
    .notEmpty()
    .withMessage('Event name is required')
    .isLength({ max: 150 })
    .withMessage('Event name cannot exceed 150 characters'),
  body('borrowerName')
    .trim()
    .notEmpty()
    .withMessage('Borrower name is required')
    .isLength({ max: 100 })
    .withMessage('Borrower name cannot exceed 100 characters'),
  body('borrowerContact')
    .trim()
    .notEmpty()
    .withMessage('Borrower contact (phone or email) is required')
    .custom((val) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const phoneRegex = /^[0-9+()\-.\s]{7,25}$/;
      if (!emailRegex.test(val) && !phoneRegex.test(val)) {
        throw new Error('Borrower contact must be a valid email address or phone number');
      }
      return true;
    }),
  body('issuedBy')
    .trim()
    .notEmpty()
    .withMessage('Issued by is required')
    .isLength({ max: 100 }),
  body('issueDate')
    .optional()
    .isISO8601()
    .withMessage('issueDate must be a valid ISO8601 date'),
  body('expectedReturnDate')
    .notEmpty()
    .withMessage('Expected return date is required')
    .isISO8601()
    .withMessage('expectedReturnDate must be a valid ISO8601 date')
    .custom((val, { req }) => {
      const issueDate = req.body.issueDate ? new Date(req.body.issueDate) : new Date();
      if (new Date(val) < issueDate) {
        throw new Error('Expected return date must be on or after the issue date');
      }
      return true;
    }),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one equipment item must be selected'),
  body('items.*.equipment')
    .notEmpty()
    .withMessage('Equipment ID is required')
    .custom((val) => mongoose.Types.ObjectId.isValid(val))
    .withMessage('Invalid equipment ObjectId'),
  body('items.*.conditionAtIssue')
    .trim()
    .notEmpty()
    .withMessage('Condition at issue is required')
    .isIn(CONDITIONS)
    .withMessage(`Condition must be one of: ${CONDITIONS.join(', ')}`),
  body('items.*.issueNotes')
    .optional()
    .trim()
    .isLength({ max: 300 }),
];

const returnProcessRules = [
  param('id')
    .custom((val) => mongoose.Types.ObjectId.isValid(val))
    .withMessage('Invalid issue ID'),
  body('returns')
    .isArray({ min: 1 })
    .withMessage('Must provide an array of item return entries'),
  body('returns.*.equipmentId')
    .notEmpty()
    .withMessage('equipmentId is required')
    .custom((val) => mongoose.Types.ObjectId.isValid(val))
    .withMessage('Invalid equipmentId'),
  body('returns.*.returned')
    .isBoolean()
    .withMessage('returned must be a boolean (true = returned, false = missing)'),
  body('returns.*.conditionAtReturn')
    .custom((val, { req, path }) => {
      // Find matching item index in array
      const match = path.match(/returns\[(\d+)\]/);
      const idx = match ? parseInt(match[1], 10) : 0;
      const entry = req.body.returns[idx];
      if (entry && entry.returned === true) {
        if (!val || !CONDITIONS.includes(val)) {
          throw new Error(`Condition at return is required when returned is true, and must be one of: ${CONDITIONS.join(', ')}`);
        }
      }
      return true;
    }),
  body('returns.*.returnNotes')
    .optional()
    .trim()
    .isLength({ max: 300 }),
];

module.exports = {
  validate,
  equipmentRules,
  issueCreateRules,
  returnProcessRules,
};
