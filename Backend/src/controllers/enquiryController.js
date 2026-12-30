const {
  createEnquiry,
  deleteEnquiry,
  getEnquiry,
  listEnquiries,
  updateEnquiry,
  updateEnquiryStatus
} = require('../modules/enquiryModule');
const { RATE_SPECS, findGoldRateForPurity, getCurrentGoldRates } = require('../modules/goldRateModule');

const ENQUIRY_STATUSES = new Set(['New Enquiry', 'In Progress', 'Quotation Sent', 'Converted', 'Closed', 'Not Interested']);
const ENQUIRY_TYPES = new Set(['Gold Jewellery', 'Gold Coin / Bar', 'Gold Loan', 'Old Gold Exchange', 'Other']);
const PRIORITIES = new Set(['Low', 'Medium', 'High']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_METAL_TYPES = [...new Set(RATE_SPECS.map((spec) => spec.metal_type))];
const GOLD_PURITY_BY_KARAT = {
  '24K': '999',
  '22K': '916',
  '20K': '833',
  '18K': '750',
  '14K': '585'
};

function validId(value) {
  return /^\d+$/.test(String(value)) && BigInt(value) > 0n;
}

function optionalText(value, maxLength, field) {
  if (value == null || value === '') return { value: null };
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    return { error: `${field} must be ${maxLength} characters or fewer` };
  }
  return { value: value.trim() || null };
}

function purityForRate(purity, metalType = 'Gold') {
  const normalizedPurity = String(purity || '').trim();
  return String(metalType || '').trim().toLowerCase() === 'gold'
    ? GOLD_PURITY_BY_KARAT[normalizedPurity.toUpperCase()] || normalizedPurity
    : normalizedPurity;
}

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeEnquiry(body, configuredMetalTypes = DEFAULT_METAL_TYPES) {
  const customerName = optionalText(body.customer_name, 150, 'Customer name');
  const phone = optionalText(body.phone, 32, 'Mobile number');
  const email = optionalText(body.email, 254, 'Email address');
  if (customerName.error || !customerName.value) return { error: customerName.error || 'Customer name is required' };
  if (phone.error || !phone.value) return { error: phone.error || 'Mobile number is required' };
  if (email.error) return { error: email.error };
  if (email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) return { error: 'Enter a valid email address' };
  const type = body.enquiry_type;
  if (!ENQUIRY_TYPES.has(type)) return { error: 'Enquiry type is invalid' };
  const status = body.status || 'New Enquiry';
  const priority = body.priority || 'Medium';
  if (!ENQUIRY_STATUSES.has(status)) return { error: 'Enquiry status is invalid' };
  if (!PRIORITIES.has(priority)) return { error: 'Enquiry priority is invalid' };
  const metalType = optionalText(body.metal_type, 100, 'Metal type');
  if (metalType.error) return { error: metalType.error };
  const configuredMetals = new Map(
    configuredMetalTypes.map((metal) => [String(metal).trim().toLowerCase(), String(metal).trim()])
  );
  const normalizedMetalType = metalType.value
    ? configuredMetals.get(metalType.value.toLowerCase())
    : null;
  if (metalType.value && !normalizedMetalType) return { error: 'Metal type is invalid or not configured' };
  const values = {};
  const textFields = {
    alternate_phone: 32, address: 2000, city: 100, state: 100, pincode: 20,
    product_category: 100, product_name: 200, purity: 20, preferred_design: 100,
    message: 5000, assigned_to: 150, source: 80, follow_up_time: 8
  };
  for (const [field, length] of Object.entries(textFields)) {
    const normalized = optionalText(body[field], length, field.replaceAll('_', ' '));
    if (normalized.error) return { error: normalized.error };
    values[field] = normalized.value;
  }
  if (values.purity && !normalizedMetalType) return { error: 'A metal type is required when purity is provided' };
  if (values.purity) values.purity = purityForRate(values.purity, normalizedMetalType);
  for (const field of ['quantity', 'weight', 'approx_budget']) {
    if (body[field] == null || body[field] === '') {
      values[field] = null;
      continue;
    }
    const number = Number(body[field]);
    if (!Number.isFinite(number) || number < 0) return { error: `${field.replaceAll('_', ' ')} must be a non-negative number` };
    values[field] = number;
  }
  const productId = body.product_id == null || body.product_id === '' ? null : Number(body.product_id);
  if (productId !== null && (!Number.isSafeInteger(productId) || productId < 1)) return { error: 'Product is invalid' };
  const followUpDate = body.follow_up_date || null;
  if (followUpDate && !isValidDateOnly(followUpDate)) {
    return { error: 'Follow up date is invalid' };
  }
  const whatsappConfirmation = body.whatsapp_confirmation ?? false;
  if (typeof whatsappConfirmation !== 'boolean') {
    return { error: 'WhatsApp confirmation must be a boolean value' };
  }
  if (values.follow_up_time && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(values.follow_up_time)) {
    return { error: 'Follow up time is invalid' };
  }
  return {
    enquiry: {
      ...values,
      customer_name: customerName.value,
      phone: phone.value,
      email: email.value,
      enquiry_type: type,
      metal_type: normalizedMetalType,
      daily_rate: null,
      rate_unit: null,
      product_id: productId,
      status,
      priority,
      follow_up_date: followUpDate,
      whatsapp_confirmation: whatsappConfirmation
    }
  };
}

async function normalizeEnquiryWithRate(body, existingEnquiry = null) {
  const currentRates = await getCurrentGoldRates();
  const configuredMetals = currentRates?.rates?.length
    ? [...new Set(currentRates.rates.map((rate) => rate.metal_type))]
    : DEFAULT_METAL_TYPES;
  const result = normalizeEnquiry(body, configuredMetals);
  if (result.error) return result;

  const { enquiry } = result;
  if (enquiry.metal_type && enquiry.purity) {
    const rate = findGoldRateForPurity(currentRates, enquiry.purity, enquiry.metal_type);
    if (rate) {
      enquiry.daily_rate = Number(rate.rate_per_unit ?? rate.rate_per_gram);
      enquiry.rate_unit = rate.rate_unit || 'gram';
    } else if (
      existingEnquiry?.metal_type === enquiry.metal_type
      && existingEnquiry?.purity === enquiry.purity
    ) {
      enquiry.daily_rate = existingEnquiry.daily_rate == null ? null : Number(existingEnquiry.daily_rate);
      enquiry.rate_unit = existingEnquiry.rate_unit || null;
    }
  }
  return result;
}

async function getEnquiries(req, res, next) {
  const status = req.query.status ? String(req.query.status) : '';
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 8);
  const product = typeof req.query.product === 'string' ? req.query.product.trim().slice(0, 100) : '';
  const startDate = req.query.startDate ? String(req.query.startDate) : '';
  const endDate = req.query.endDate ? String(req.query.endDate) : '';
  if (status && !ENQUIRY_STATUSES.has(status)) return res.status(400).json({ message: 'Enquiry status filter is invalid' });
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ message: 'Pagination values are invalid' });
  }
  if ((startDate && !isValidDateOnly(startDate)) || (endDate && !isValidDateOnly(endDate)) || (startDate && endDate && startDate > endDate)) {
    return res.status(400).json({ message: 'Date range is invalid' });
  }
  try {
    return res.json(await listEnquiries({
      search: typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '',
      status, product, startDate, endDate, page, limit
    }));
  } catch (error) {
    return next(error);
  }
}

async function postEnquiry(req, res, next) {
  try {
    const { enquiry, error } = await normalizeEnquiryWithRate(req.body || {});
    if (error) return res.status(400).json({ message: error });
    return res.status(201).json({ enquiry: await createEnquiry(enquiry) });
  } catch (requestError) {
    return next(requestError);
  }
}

async function postPublicEnquiry(req, res, next) {
  try {
    const { enquiry, error } = await normalizeEnquiryWithRate(req.body || {});
    if (error) return res.status(400).json({ message: error });
    await createEnquiry({
      ...enquiry,
      status: 'New Enquiry',
      priority: 'Medium',
      assigned_to: null,
      source: 'Website',
      follow_up_date: null,
      follow_up_time: null
    });
    return res.status(201).json({ message: 'Enquiry submitted successfully' });
  } catch (requestError) {
    return next(requestError);
  }
}

async function getAdminEnquiry(req, res, next) {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Enquiry ID is invalid' });
  try {
    const enquiry = await getEnquiry(req.params.id);
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });
    return res.json({ enquiry });
  } catch (error) {
    return next(error);
  }
}

async function putEnquiry(req, res, next) {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Enquiry ID is invalid' });
  try {
    const existingEnquiry = await getEnquiry(req.params.id);
    if (!existingEnquiry) return res.status(404).json({ message: 'Enquiry not found' });
    const { enquiry, error } = await normalizeEnquiryWithRate(req.body || {}, existingEnquiry);
    if (error) return res.status(400).json({ message: error });
    if (!await updateEnquiry(req.params.id, enquiry)) return res.status(404).json({ message: 'Enquiry not found' });
    return res.json({ message: 'Enquiry updated successfully' });
  } catch (requestError) {
    return next(requestError);
  }
}

async function putEnquiryStatus(req, res, next) {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Enquiry ID is invalid' });
  const status = req.body?.status;
  if (!ENQUIRY_STATUSES.has(status)) return res.status(400).json({ message: 'Enquiry status is invalid' });
  try {
    if (!await updateEnquiryStatus(req.params.id, status)) return res.status(404).json({ message: 'Enquiry not found' });
    return res.json({ message: 'Enquiry status updated' });
  } catch (error) {
    return next(error);
  }
}

async function removeEnquiry(req, res, next) {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Enquiry ID is invalid' });
  try {
    if (!await getEnquiry(req.params.id)) return res.status(404).json({ message: 'Enquiry not found' });
    await deleteEnquiry(req.params.id);
    return res.json({ message: 'Enquiry deleted successfully' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAdminEnquiry,
  getEnquiries,
  normalizeEnquiry,
  postEnquiry,
  postPublicEnquiry,
  purityForRate,
  putEnquiry,
  putEnquiryStatus,
  removeEnquiry
};
