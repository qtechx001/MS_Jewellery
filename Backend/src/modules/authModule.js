const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { addDateRangeCondition } = require('../utils/dateRange');

const USER_COLUMNS = `
  user_id,
  username,
  name,
  email,
  phone,
  role,
  status,
  created_at
`;

async function initializeAuthModule() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(150) NOT NULL,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE,
      phone VARCHAR(32) NULL UNIQUE,
      alternate_phone VARCHAR(32) NULL,
      password_hash VARCHAR(255) NOT NULL,
      address TEXT NULL,
      profile_image VARCHAR(255) NULL,
      notification_preferences TEXT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'user',
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      session_version INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  const [nameColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'name'");
  const nameLength = Number(String(nameColumns[0]?.Type || '').match(/^varchar\((\d+)\)$/i)?.[1] || 0);
  if (nameLength < 150) {
    await pool.query('ALTER TABLE users MODIFY COLUMN name VARCHAR(150) NOT NULL');
  }
  const [usernameColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'username'");
  const usernameLength = Number(String(usernameColumns[0]?.Type || '').match(/^varchar\((\d+)\)$/i)?.[1] || 0);
  if (usernameLength < 150) {
    await pool.query('ALTER TABLE users MODIFY COLUMN username VARCHAR(150) NOT NULL');
  }
  const [emailColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'email'");
  if (emailColumns[0]?.Null === 'NO') {
    await pool.query('ALTER TABLE users MODIFY COLUMN email VARCHAR(254) NULL');
  }
  for (const column of ['address', 'profile_image', 'notification_preferences']) {
    const [columns] = await pool.query(`SHOW COLUMNS FROM users LIKE '${column}'`);
    if (!columns.length) {
      await pool.query(`ALTER TABLE users ADD COLUMN ${column} TEXT NULL`);
    }
  }
  const [alternatePhoneColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'alternate_phone'");
  if (!alternatePhoneColumns.length) {
    await pool.query('ALTER TABLE users ADD COLUMN alternate_phone VARCHAR(32) NULL AFTER phone');
  }
  const [sessionVersionColumns] = await pool.query("SHOW COLUMNS FROM users LIKE 'session_version'");
  if (!sessionVersionColumns.length) {
    await pool.query(
      'ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0'
    );
  }
}

async function insertUser(connection, { username, name = username, email, phone, password, status, role = 'user' }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await connection.execute(
    `INSERT INTO users (username, name, email, phone, password_hash, role, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [username, name, email, phone || null, passwordHash, role, status]
  );
  return result.insertId;
}

async function createUser({ username, name = username, email, phone, password, status, role = 'user' }) {
  const connection = await pool.getConnection();
  let userId;
  try {
    await connection.beginTransaction();
    userId = await insertUser(connection, { username, name, email, phone, password, status, role });
    if (role === 'user' && email && phone) {
      const normalizedPhone = String(phone).replace(/[\s()-]/g, '');
      await connection.execute(
        `UPDATE loan_customers
         SET user_id = ?
         WHERE user_id IS NULL
           AND LOWER(TRIM(email)) = ?
           AND REPLACE(REPLACE(REPLACE(REPLACE(TRIM(mobile), ' ', ''), '-', ''), '(', ''), ')', '') = ?`,
        [userId, email.trim().toLowerCase(), normalizedPhone]
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return getUserById(userId);
}

async function getUserById(userId, includeSessionVersion = false) {
  const [users] = await pool.execute(
    `SELECT ${USER_COLUMNS}${includeSessionVersion ? ', session_version' : ''} FROM users WHERE user_id = ?`,
    [userId]
  );
  return users[0] || null;
}

function billingPhoneCandidates(phone) {
  const rawPhone = String(phone || '').trim();
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 32) return [];

  let localDigits = digits;
  if (digits.length === 12 && digits.startsWith('91')) localDigits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) localDigits = digits.slice(1);

  const candidates = [rawPhone, digits, localDigits];
  if (localDigits.length === 10) {
    candidates.push(`91${localDigits}`, `+91${localDigits}`, `0${localDigits}`);
  }
  return [...new Set(candidates.filter(Boolean))];
}

async function findBillingCustomerByPhone(phone, connection = pool) {
  const candidates = billingPhoneCandidates(phone);
  if (!candidates.length) return null;

  const placeholders = candidates.map(() => '?').join(', ');
  const [users] = await connection.execute(
    `SELECT user_id, name, phone, alternate_phone, email, address, role, status
     FROM users
     WHERE phone IN (${placeholders})
     ORDER BY status = 'Active' DESC, user_id DESC
     LIMIT 1`,
    candidates
  );
  return users[0] || null;
}

async function saveBillingCustomersToUsers(connection, customers) {
  if (!Array.isArray(customers)) return [];
  const results = [];

  for (const customer of customers) {
    const name = typeof customer?.name === 'string' ? customer.name.trim() : '';
    const phone = typeof customer?.phone === 'string' ? customer.phone.trim() : '';
    const phoneDigits = phone.replace(/\D/g, '');
    if (!name || !billingPhoneCandidates(phone).length) {
      results.push({ status: 'skipped', emailOmitted: false });
      continue;
    }

    const existing = await findBillingCustomerByPhone(phone, connection);
    if (existing && (existing.role !== 'user' || existing.status !== 'Inactive')) {
      results.push({ status: 'skipped', emailOmitted: false });
      continue;
    }
    const requestedEmail = typeof customer.email === 'string'
      ? customer.email.trim().toLowerCase()
      : '';
    const alternatePhone = typeof customer.alternate_phone === 'string'
      ? customer.alternate_phone.trim()
      : '';
    const address = typeof customer.address === 'string' ? customer.address.trim() : '';

    if (existing) {
      let email = existing.email || null;
      let emailOmitted = false;
      if (requestedEmail && requestedEmail !== existing.email) {
        const [emailOwners] = await connection.execute(
          'SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1',
          [requestedEmail, existing.user_id]
        );
        if (!emailOwners.length) email = requestedEmail;
        else emailOmitted = true;
      }
      await connection.execute(
        'UPDATE users SET name = ?, alternate_phone = ?, email = ?, address = ? WHERE user_id = ?',
        [name, alternatePhone || existing.alternate_phone || null, email, address || existing.address || null, existing.user_id]
      );
      results.push({ status: 'updated', emailOmitted });
      continue;
    }

    let email = requestedEmail || null;
    let emailOmitted = false;
    if (email) {
      const [emailOwners] = await connection.execute(
        'SELECT user_id FROM users WHERE email = ? LIMIT 1',
        [email]
      );
      if (emailOwners.length) {
        email = null;
        emailOmitted = true;
      }
    }

    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
    await connection.execute(
      `INSERT INTO users (username, name, email, phone, alternate_phone, password_hash, address, role, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'user', 'Inactive')`,
      [`billing-${phoneDigits}`, name, email, phoneDigits, alternatePhone || null, passwordHash, address || null]
    );
    results.push({ status: 'created', emailOmitted });
  }
  return results;
}

async function listBillingCustomers() {
  const [customers] = await pool.execute(
    `SELECT name, phone, alternate_phone, email, address
     FROM users
     WHERE role = 'user' AND phone IS NOT NULL AND TRIM(phone) <> ''
     ORDER BY name, user_id`
  );
  return customers;
}

async function importBillingCustomers(customers) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const results = await saveBillingCustomersToUsers(connection, customers);
    await connection.commit();
    return results;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getOwnProfile(userId) {
  const [users] = await pool.execute(
    `SELECT user_id, username, name, email, phone, address, profile_image, notification_preferences,
            role, status, created_at, updated_at
     FROM users WHERE user_id = ?`,
    [userId]
  );
  const user = users[0];
  if (!user) return null;
  let notificationPreferences = { email: true, orders: true };
  if (user.notification_preferences) {
    try {
      notificationPreferences = {
        ...notificationPreferences,
        ...JSON.parse(user.notification_preferences)
      };
    } catch (error) {
      console.error(`Invalid notification preferences for user ${userId}:`, error);
    }
  }
  const { notification_preferences: storedPreferences, ...profile } = user;
  return { ...profile, notification_preferences: notificationPreferences };
}

async function updateOwnProfile(userId, { username, name, email, phone, address }) {
  await pool.execute(
    `UPDATE users SET username = ?, name = ?, email = ?, phone = ?, address = ?
     WHERE user_id = ?`,
    [username, name, email, phone || null, address || null, userId]
  );
  return getOwnProfile(userId);
}

async function updateOwnProfileImage(userId, imageUrl) {
  await pool.execute(
    'UPDATE users SET profile_image = ? WHERE user_id = ?',
    [imageUrl, userId]
  );
  return getOwnProfile(userId);
}

async function getPasswordHash(userId) {
  const [users] = await pool.execute(
    'SELECT password_hash FROM users WHERE user_id = ?',
    [userId]
  );
  return users[0]?.password_hash || null;
}

async function updatePasswordHash(userId, passwordHash) {
  await pool.execute(
    'UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE user_id = ?',
    [passwordHash, userId]
  );
}

async function invalidateUserSessions(userId) {
  const [result] = await pool.execute(
    'UPDATE users SET session_version = session_version + 1 WHERE user_id = ?',
    [userId]
  );
  return result.affectedRows > 0;
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function updateNotificationPreferences(userId, preferences) {
  await pool.execute(
    'UPDATE users SET notification_preferences = ? WHERE user_id = ?',
    [JSON.stringify(preferences), userId]
  );
  return getOwnProfile(userId);
}

async function listUsers(dateRange = {}) {
  const conditions = [];
  const values = [];
  addDateRangeCondition(conditions, values, 'created_at', dateRange);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [users] = await pool.execute(
    `SELECT ${USER_COLUMNS} FROM users ${where} ORDER BY created_at DESC, user_id DESC`,
    values
  );
  return users;
}

async function updateUser(userId, { username, name, email, phone, role }) {
  await pool.execute(
    `UPDATE users
     SET username = ?, name = ?, email = ?, phone = ?, role = ?
     WHERE user_id = ?`,
    [username, name, email, phone || null, role, userId]
  );
  return getUserById(userId);
}

async function updateUserStatus(userId, status) {
  await pool.execute(
    'UPDATE users SET status = ? WHERE user_id = ?',
    [status, userId]
  );
  return getUserById(userId);
}

async function deleteUser(userId) {
  const [result] = await pool.execute(
    'DELETE FROM users WHERE user_id = ?',
    [userId]
  );
  return result.affectedRows > 0;
}

async function findUserForLogin(identifier) {
  const [users] = await pool.execute(
    `SELECT ${USER_COLUMNS}, password_hash, session_version
     FROM users
     WHERE email = ? OR phone = ? OR username = ?
     LIMIT 1`,
    [identifier, identifier, identifier]
  );
  return users[0] || null;
}

async function findUserByEmail(email) {
  const [users] = await pool.execute(
    `SELECT ${USER_COLUMNS}, password_hash, session_version
     FROM users
     WHERE LOWER(email) = ?
     LIMIT 1`,
    [String(email || '').trim().toLowerCase()]
  );
  return users[0] || null;
}

async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

function createAccessToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required to issue login tokens');

  return jwt.sign(
    {
      user_id: user.user_id,
      role: user.role,
      session_version: Number(user.session_version) || 0
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '9d' }
  );
}

function hasCurrentSessionVersion(claims, user) {
  const currentVersion = Number(user?.session_version);
  return Number.isSafeInteger(claims?.session_version)
    && Number.isSafeInteger(currentVersion)
    && claims.session_version === currentVersion;
}

module.exports = {
  createAccessToken,
  createUser,
  deleteUser,
  billingPhoneCandidates,
  findBillingCustomerByPhone,
  findUserByEmail,
  findUserForLogin,
  getOwnProfile,
  getPasswordHash,
  getUserById,
  hasCurrentSessionVersion,
  invalidateUserSessions,
  hashPassword,
  initializeAuthModule,
  insertUser,
  importBillingCustomers,
  listBillingCustomers,
  listUsers,
  saveBillingCustomersToUsers,
  updateUser,
  updateUserStatus,
  updateOwnProfile,
  updateOwnProfileImage,
  updatePasswordHash,
  updateNotificationPreferences,
  verifyPassword
};
