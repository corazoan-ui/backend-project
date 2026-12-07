const { Issue } = require('../models/Issue');
const { Equipment } = require('../models/Equipment');
const { asyncHandler } = require('../middleware/errorHandler');
const {
  isConditionDegraded,
  evaluateItemFlags,
  evaluateIssueStatus,
} = require('../utils/conditionEvaluator');

// GET /api/issues
const getIssues = asyncHandler(async (req, res) => {
  const { status, eventName, fromDate, toDate, page = 1, limit = 20 } = req.query;
  const query = {};

  if (status) {
    query.status = status;
  }
  if (eventName) {
    query.eventName = { $regex: eventName, $options: 'i' };
  }
  if (fromDate || toDate) {
    query.issueDate = {};
    if (fromDate) query.issueDate.$gte = new Date(fromDate);
    if (toDate) query.issueDate.$lte = new Date(toDate);
  }

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const [issues, total] = await Promise.all([
    Issue.find(query)
      .populate('items.equipment')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Issue.countDocuments(query),
  ]);

  // Recalculate overdue flags dynamically for display accuracy
  const now = new Date();
  issues.forEach((issue) => {
    let changed = false;
    issue.items.forEach((item) => {
      if (!item.returned && new Date(issue.expectedReturnDate) < now) {
        if (!item.flags.includes('overdue')) {
          item.flags.push('overdue');
          changed = true;
        }
      }
    });
  });

  res.status(200).json({
    success: true,
    data: issues,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

// GET /api/issues/:id
const getIssueById = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id).populate('items.equipment');
  if (!issue) {
    return res.status(404).json({ success: false, message: 'Issue record not found' });
  }

  // Update overdue flags in-memory
  const now = new Date();
  issue.items.forEach((item) => {
    if (!item.returned && new Date(issue.expectedReturnDate) < now) {
      if (!item.flags.includes('overdue')) {
        item.flags.push('overdue');
      }
    }
  });

  res.status(200).json({ success: true, data: issue });
});

// POST /api/issues
const createIssue = asyncHandler(async (req, res) => {
  const {
    eventName,
    borrowerName,
    borrowerContact,
    issuedBy,
    issueDate,
    expectedReturnDate,
    items,
  } = req.body;

  // Extract equipment IDs
  const requestedEquipmentIds = items.map((i) => i.equipment.toString());

  // Check for duplicate equipment IDs in payload
  const uniqueIds = new Set(requestedEquipmentIds);
  if (uniqueIds.size !== requestedEquipmentIds.length) {
    return res.status(400).json({
      success: false,
      message: 'Duplicate equipment selected in same issue request',
    });
  }

  // Verify that all items exist and are currently "available"
  const equipmentDocs = await Equipment.find({ _id: { $in: requestedEquipmentIds } });

  if (equipmentDocs.length !== requestedEquipmentIds.length) {
    return res.status(404).json({
      success: false,
      message: 'One or more equipment items were not found in inventory',
    });
  }

  const unavailableItems = equipmentDocs.filter((eq) => eq.status !== 'available');
  if (unavailableItems.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Equipment unavailable: ${unavailableItems
        .map((eq) => `${eq.name} (${eq.assetTag}) [${eq.status}]`)
        .join(', ')}`,
      errors: unavailableItems.map((eq) => ({
        field: 'items',
        message: `${eq.assetTag} is currently ${eq.status}`,
      })),
    });
  }

  // Create issue items structure
  const formattedItems = items.map((reqItem) => {
    const eqDoc = equipmentDocs.find((eq) => eq._id.toString() === reqItem.equipment.toString());
    const condition = reqItem.conditionAtIssue || eqDoc.condition || 'good';
    return {
      equipment: eqDoc._id,
      conditionAtIssue: condition,
      issueNotes: reqItem.issueNotes ? reqItem.issueNotes.trim() : '',
      returned: false,
      returnedAt: null,
      conditionAtReturn: null,
      returnNotes: '',
      flags: [],
    };
  });

  const newIssue = await Issue.create({
    eventName: eventName.trim(),
    borrowerName: borrowerName.trim(),
    borrowerContact: borrowerContact.trim(),
    issuedBy: issuedBy.trim(),
    issueDate: issueDate ? new Date(issueDate) : new Date(),
    expectedReturnDate: new Date(expectedReturnDate),
    status: 'open',
    items: formattedItems,
  });

  // Mark all equipment as 'issued' in inventory and update condition to conditionAtIssue
  await Promise.all(
    formattedItems.map((item) =>
      Equipment.findByIdAndUpdate(item.equipment, {
        status: 'issued',
        condition: item.conditionAtIssue,
      })
    )
  );

  const populatedIssue = await Issue.findById(newIssue._id).populate('items.equipment');
  res.status(201).json({ success: true, data: populatedIssue });
});

// PATCH /api/issues/:id/return
const processReturn = asyncHandler(async (req, res) => {
  const { returns } = req.body;
  const issue = await Issue.findById(req.params.id);

  if (!issue) {
    return res.status(404).json({ success: false, message: 'Issue record not found' });
  }

  if (issue.status === 'closed' || issue.status === 'closed_with_issues') {
    return res.status(400).json({
      success: false,
      message: 'This issue is already completely closed',
    });
  }

  const now = new Date();
  const isOverdue = now > new Date(issue.expectedReturnDate);

  // Validate that all returned items belong to this issue
  for (const ret of returns) {
    const existingItem = issue.items.find(
      (i) => i.equipment.toString() === ret.equipmentId.toString()
    );
    if (!existingItem) {
      return res.status(400).json({
        success: false,
        message: `Equipment ID ${ret.equipmentId} is not part of this issue`,
      });
    }
  }

  // Process updates
  for (const ret of returns) {
    const item = issue.items.find(
      (i) => i.equipment.toString() === ret.equipmentId.toString()
    );

    const flags = [];

    if (ret.returned) {
      item.returned = true;
      item.returnedAt = now;
      item.conditionAtReturn = ret.conditionAtReturn;
      item.returnNotes = ret.returnNotes ? ret.returnNotes.trim() : '';

      // Check damage / degradation
      const degraded = isConditionDegraded(item.conditionAtIssue, ret.conditionAtReturn);
      const isDamaged = ret.conditionAtReturn === 'damaged' || degraded;

      if (isDamaged) {
        flags.push('damaged');
      }
      if (isOverdue) {
        flags.push('overdue');
      }
      item.flags = flags;

      // Update Equipment inventory status and condition
      const newStatus = ret.conditionAtReturn === 'damaged' ? 'under_repair' : 'available';
      await Equipment.findByIdAndUpdate(item.equipment, {
        status: newStatus,
        condition: ret.conditionAtReturn,
      });
    } else {
      // Marked as missing / not returned
      item.returned = false;
      item.returnedAt = null;
      item.conditionAtReturn = null;
      item.returnNotes = ret.returnNotes ? ret.returnNotes.trim() : '';

      flags.push('missing');
      if (isOverdue) {
        flags.push('overdue');
      }
      item.flags = flags;

      // Update inventory to missing
      await Equipment.findByIdAndUpdate(item.equipment, {
        status: 'missing',
      });
    }
  }

  // Update issue overall status
  issue.status = evaluateIssueStatus(issue.items);
  await issue.save();

  const updatedIssue = await Issue.findById(issue._id).populate('items.equipment');
  res.status(200).json({
    success: true,
    message: 'Return processed successfully',
    data: updatedIssue,
  });
});

module.exports = {
  getIssues,
  getIssueById,
  createIssue,
  processReturn,
};
