import { getDbPool } from "@/lib/db";

export async function ensureLogTable(pool: any) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_fd_plantilla_cotizacion_log (
      id VARCHAR(36) PRIMARY KEY,
      item_id VARCHAR(255) NOT NULL,
      action VARCHAR(50) NOT NULL,
      field_changed VARCHAR(100),
      old_value TEXT,
      new_value TEXT,
      modified_by VARCHAR(255) NOT NULL,
      modified_by_name VARCHAR(255) NOT NULL,
      created_at DATETIME DEFAULT NOW(),
      INDEX idx_item_id (item_id),
      INDEX idx_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function insertLog(
  pool: any,
  itemId: string,
  action: string,
  fieldChanged: string | null,
  oldValue: string | null,
  newValue: string | null,
  modifiedBy: string,
  modifiedByName: string
) {
  const logId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO app_fd_plantilla_cotizacion_log
     (id, item_id, action, field_changed, old_value, new_value, modified_by, modified_by_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [logId, itemId, action, fieldChanged, oldValue, newValue, modifiedBy, modifiedByName]
  );
}
