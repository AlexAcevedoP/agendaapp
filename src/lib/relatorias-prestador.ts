export async function refreshPrestadorForCot(pool: any, cotKeyRaw: string) {
  let cotKey = String(cotKeyRaw).toUpperCase().replace(/\s+/g, '');
  if (!cotKey.startsWith('COT-')) cotKey = `COT-${cotKey}`;
  const [aggRows]: any = await pool.query(
    `SELECT GROUP_CONCAT(c_c_full_name ORDER BY dateCreated SEPARATOR ', ') AS prestadores
       FROM app_fd_temporal
      WHERE UPPER(REPLACE(c_cot_number,' ', '')) = ?
        AND UPPER(c_funcion) LIKE '%ACTA%'`,
    [cotKey]
  );
  const prestadores: string | null = aggRows?.[0]?.prestadores ?? null;

  await pool.query(
    `UPDATE relatorias_actas
        SET prestador = SUBSTRING(?, 1, 128), updated_at = CURRENT_TIMESTAMP
      WHERE UPPER(REPLACE(CASE WHEN UPPER(cot_id) LIKE 'COT-%' THEN cot_id ELSE CONCAT('COT-', cot_id) END, ' ', '')) = ?`,
    [prestadores, cotKey]
  );
}
