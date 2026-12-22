const {
  getLoanTerms: readLoanTerms,
  saveLoanTerms: writeLoanTerms
} = require('../modules/loanTermsModule');

const MAX_CONDITIONS = 40;
const MAX_CONDITION_LENGTH = 1500;

function normalizeConditions(value) {
  if (!Array.isArray(value) || value.length > MAX_CONDITIONS) {
    return { error: `Conditions must be a list of at most ${MAX_CONDITIONS} clauses` };
  }

  const conditions = [];
  for (const [index, condition] of value.entries()) {
    if (!condition || typeof condition !== 'object' || Array.isArray(condition)) {
      return { error: `Condition ${index + 1} is invalid` };
    }

    const english = condition.english;
    const tamil = condition.tamil;
    if (
      typeof english !== 'string'
      || typeof tamil !== 'string'
      || english.length > MAX_CONDITION_LENGTH
      || tamil.length > MAX_CONDITION_LENGTH
    ) {
      return { error: `Condition ${index + 1} must contain English and Tamil text up to ${MAX_CONDITION_LENGTH} characters each` };
    }

    const normalized = { english: english.trim(), tamil: tamil.trim() };
    if (!normalized.english && !normalized.tamil) {
      return { error: `Condition ${index + 1} must contain English or Tamil text` };
    }
    conditions.push(normalized);
  }

  return { conditions };
}

async function getLoanTerms(req, res, next) {
  try {
    return res.json(await readLoanTerms());
  } catch (error) {
    return next(error);
  }
}

async function putLoanTerms(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ message: 'Loan terms are invalid' });
  }

  const { conditions, error } = normalizeConditions(req.body.conditions);
  if (error) return res.status(400).json({ message: error });

  try {
    return res.json(await writeLoanTerms(conditions));
  } catch (saveError) {
    return next(saveError);
  }
}

module.exports = {
  getLoanTerms,
  normalizeConditions,
  putLoanTerms
};
