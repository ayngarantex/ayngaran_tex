const ensuredNoteTables = new Set<string>();

/**
 * Ensures the `Note` column exists on a payment details table (once per table per server run).
 */
export async function ensurePaymentNoteColumn(conn: any, tableName: string) {
  if (ensuredNoteTables.has(tableName)) return;
  try {
    const [cols]: any = await conn.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'Note'`,
      [tableName]
    );
    if (!cols || cols.length === 0) {
      await conn.query(`ALTER TABLE ${tableName} ADD COLUMN Note VARCHAR(500) NULL`);
    }
    ensuredNoteTables.add(tableName);
  } catch (err) {
    console.error(`ensurePaymentNoteColumn(${tableName}) Error:`, err);
  }
}
