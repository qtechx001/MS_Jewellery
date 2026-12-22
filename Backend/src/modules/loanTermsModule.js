const { pool } = require('../config/db');

async function initializeLoanTermsModule() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS loan_terms_settings (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      conditions_json LONGTEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
}

async function getLoanTerms() {
  const [rows] = await pool.execute(
    'SELECT conditions_json FROM loan_terms_settings WHERE id = 1'
  );
  if (!rows[0]) return { conditions: [] };

  const conditions = typeof rows[0].conditions_json === 'string'
    ? JSON.parse(rows[0].conditions_json)
    : rows[0].conditions_json;
  return { conditions };
}

async function saveLoanTerms(conditions) {
  await pool.execute(
    `INSERT INTO loan_terms_settings (id, conditions_json) VALUES (1, ?)
     ON DUPLICATE KEY UPDATE conditions_json = VALUES(conditions_json)`,
    [JSON.stringify(conditions)]
  );
  return { conditions };
}

module.exports = {
  getLoanTerms,
  initializeLoanTermsModule,
  saveLoanTerms
};
