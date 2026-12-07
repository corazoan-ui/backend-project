const express = require('express');
const router = express.Router();
const {
  getDashboardSummary,
  getFlaggedItems,
} = require('../controllers/dashboardController');

router.get('/summary', getDashboardSummary);
router.get('/flagged', getFlaggedItems);

module.exports = router;
