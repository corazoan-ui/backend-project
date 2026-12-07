const express = require('express');
const router = express.Router();
const {
  getIssues,
  getIssueById,
  createIssue,
  processReturn,
} = require('../controllers/issueController');
const {
  validate,
  issueCreateRules,
  returnProcessRules,
} = require('../validators/apiValidators');

router.route('/')
  .get(getIssues)
  .post(validate(issueCreateRules), createIssue);

router.route('/:id')
  .get(getIssueById);

router.patch('/:id/return', validate(returnProcessRules), processReturn);

module.exports = router;
