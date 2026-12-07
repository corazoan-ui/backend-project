const { Equipment } = require('../models/Equipment');
const { Issue } = require('../models/Issue');
const { asyncHandler } = require('../middleware/errorHandler');

// GET /api/dashboard/summary
const getDashboardSummary = asyncHandler(async (req, res) => {
  const now = new Date();

  const [
    totalEquipment,
    availableCount,
    issuedCount,
    missingCount,
    underRepairCount,
    openIssuesCount,
    overdueIssuesCount,
  ] = await Promise.all([
    Equipment.countDocuments(),
    Equipment.countDocuments({ status: 'available' }),
    Equipment.countDocuments({ status: 'issued' }),
    Equipment.countDocuments({ status: 'missing' }),
    Equipment.countDocuments({ status: 'under_repair' }),
    Issue.countDocuments({ status: { $in: ['open', 'partially_returned'] } }),
    Issue.countDocuments({
      status: { $in: ['open', 'partially_returned'] },
      expectedReturnDate: { $lt: now },
    }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      equipment: {
        total: totalEquipment,
        available: availableCount,
        issued: issuedCount,
        missing: missingCount,
        underRepair: underRepairCount,
      },
      issues: {
        open: openIssuesCount,
        overdue: overdueIssuesCount,
      },
    },
  });
});

// GET /api/dashboard/flagged
const getFlaggedItems = asyncHandler(async (req, res) => {
  const now = new Date();

  // Find all issues where items have flags or open issues overdue
  const issues = await Issue.find({
    $or: [
      { 'items.flags.0': { $exists: true } },
      { status: { $in: ['open', 'partially_returned'] }, expectedReturnDate: { $lt: now } },
    ],
  }).populate('items.equipment');

  const flaggedList = [];

  for (const issue of issues) {
    const isIssueOverdue = issue.status !== 'closed' && issue.status !== 'closed_with_issues' && new Date(issue.expectedReturnDate) < now;

    for (const item of issue.items) {
      const flags = new Set(item.flags || []);

      if (isIssueOverdue && !item.returned) {
        flags.add('overdue');
      }

      if (flags.size > 0) {
        flaggedList.push({
          issueId: issue._id,
          eventName: issue.eventName,
          borrowerName: issue.borrowerName,
          expectedReturnDate: issue.expectedReturnDate,
          equipment: item.equipment,
          conditionAtIssue: item.conditionAtIssue,
          conditionAtReturn: item.conditionAtReturn,
          returned: item.returned,
          flags: Array.from(flags),
          returnNotes: item.returnNotes,
        });
      }
    }
  }

  // Also include equipment whose inventory status is 'missing' or 'under_repair' that might need visibility
  res.status(200).json({
    success: true,
    count: flaggedList.length,
    data: flaggedList,
  });
});

module.exports = {
  getDashboardSummary,
  getFlaggedItems,
};
