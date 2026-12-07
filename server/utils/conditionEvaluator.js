// Severity order: higher index means worse condition
const CONDITION_RANK = {
  new: 0,
  good: 1,
  fair: 2,
  poor: 3,
  damaged: 4,
};

/**
 * Compare two conditions. Returns true if conditionAtReturn is worse than conditionAtIssue.
 */
const isConditionDegraded = (conditionAtIssue, conditionAtReturn) => {
  if (!conditionAtIssue || !conditionAtReturn) return false;
  const issueRank = CONDITION_RANK[conditionAtIssue] ?? 1;
  const returnRank = CONDITION_RANK[conditionAtReturn] ?? 1;
  return returnRank > issueRank;
};

/**
 * Compute the updated flags for an item based on its status, return condition, and issue due date.
 */
const evaluateItemFlags = (item, expectedReturnDate, asOfDate = new Date()) => {
  const flags = [];
  const isOverdue = !item.returned && new Date(expectedReturnDate) < asOfDate;

  if (isOverdue) {
    flags.push('overdue');
  }

  if (item.returned) {
    if (item.conditionAtReturn === 'damaged' || isConditionDegraded(item.conditionAtIssue, item.conditionAtReturn)) {
      flags.push('damaged');
    }
  } else if (item.flags && item.flags.includes('missing')) {
    // If explicitly marked missing or part of a missing return report
    flags.push('missing');
  }

  return Array.from(new Set(flags));
};

/**
 * Determine overall issue status based on item states
 */
const evaluateIssueStatus = (items) => {
  const allReturned = items.every((i) => i.returned);
  const anyReturned = items.some((i) => i.returned);
  const hasIssues = items.some((i) => (i.flags && i.flags.length > 0) || (!i.returned && i.flags && i.flags.includes('missing')));

  if (allReturned) {
    return hasIssues ? 'closed_with_issues' : 'closed';
  } else if (anyReturned) {
    return 'partially_returned';
  } else {
    return 'open';
  }
};

module.exports = {
  CONDITION_RANK,
  isConditionDegraded,
  evaluateItemFlags,
  evaluateIssueStatus,
};
