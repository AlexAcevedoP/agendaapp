import { getDbPool } from "@/lib/db";

let migrated = false;

export async function ensureCortesSchema() {
  if (migrated) return;
  const pool = getDbPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cortes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  const [pcCols]: any = await pool.query(
    `SHOW COLUMNS FROM payments_control LIKE 'corte_id'`
  );
  if (pcCols.length === 0) {
    await pool.query(
      `ALTER TABLE payments_control ADD COLUMN corte_id INT NULL DEFAULT NULL`
    );
  }

  const [ccCols]: any = await pool.query(
    `SHOW COLUMNS FROM app_fd_cuenta_cobro LIKE 'corte_id'`
  );
  if (ccCols.length === 0) {
    await pool.query(
      `ALTER TABLE app_fd_cuenta_cobro ADD COLUMN corte_id INT NULL DEFAULT NULL`
    );
  }

  const [pcIndexes]: any = await pool.query(
    `SHOW INDEX FROM payments_control WHERE Column_name = 'corte_id'`
  );
  if (pcIndexes.length === 0) {
    await pool.query(
      `ALTER TABLE payments_control ADD INDEX idx_corte_id (corte_id)`
    );
  }

  const [ccIndexes]: any = await pool.query(
    `SHOW INDEX FROM app_fd_cuenta_cobro WHERE Column_name = 'corte_id'`
  );
  if (ccIndexes.length === 0) {
    await pool.query(
      `ALTER TABLE app_fd_cuenta_cobro ADD INDEX idx_corte_id (corte_id)`
    );
  }

  migrated = true;
}
