import db from '../config/db';

let tableInitialized = false;

/**
 * Ensures the babbin_entries table exists before running queries.
 */
export async function ensureBabbinTable() {
    if (tableInitialized) return;
    await db.query(`
        CREATE TABLE IF NOT EXISTS babbin_entries (
            Id INT AUTO_INCREMENT PRIMARY KEY,
            EntryDate DATE NOT NULL,
            LoomId INT NULL,
            ItemType VARCHAR(20) NOT NULL,
            BabbinState VARCHAR(20) NULL,
            ActionType VARCHAR(20) NOT NULL,
            BabbinCount INT NULL DEFAULT 0,
            Color VARCHAR(100) NULL,
            Weight DECIMAL(10, 2) NULL DEFAULT 0,
            FromStock TINYINT(1) NOT NULL DEFAULT 0,
            Notes VARCHAR(255) NULL,
            LoomEntryId INT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    const [cols]: any = await db.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'babbin_entries' AND COLUMN_NAME = 'LoomEntryId'`
    );
    if (!cols || cols.length === 0) {
        await db.query(`ALTER TABLE babbin_entries ADD COLUMN LoomEntryId INT NULL`);
    }
    tableInitialized = true;
}

export interface BabbinEntryFilter {
    query?: string;
    loomId?: string;
    itemType?: string;
    babbinState?: string;
    actionType?: string;
    color?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
}

function buildFilterWhere(filter: BabbinEntryFilter) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filter.query && filter.query.trim() !== '') {
        const q = `%${filter.query.trim().toLowerCase()}%`;
        conditions.push('(LOWER(COALESCE(l.LoomName, \'\')) LIKE ? OR LOWER(COALESCE(b.Color, \'\')) LIKE ? OR LOWER(COALESCE(b.Notes, \'\')) LIKE ?)');
        params.push(q, q, q);
    }
    if (filter.loomId && filter.loomId !== '') {
        if (filter.loomId === 'in_hand') {
            conditions.push('b.LoomId IS NULL');
        } else {
            conditions.push('b.LoomId = ?');
            params.push(Number(filter.loomId));
        }
    }
    if (filter.itemType && filter.itemType !== '') {
        conditions.push('b.ItemType = ?');
        params.push(filter.itemType);
    }
    if (filter.babbinState && filter.babbinState !== '') {
        conditions.push('b.BabbinState = ?');
        params.push(filter.babbinState);
    }
    if (filter.actionType && filter.actionType !== '') {
        conditions.push('b.ActionType = ?');
        params.push(filter.actionType);
    }
    if (filter.color && filter.color.trim() !== '') {
        conditions.push('LOWER(TRIM(COALESCE(b.Color, \'\'))) = ?');
        params.push(filter.color.trim().toLowerCase());
    }
    if (filter.startDate && filter.startDate !== '') {
        conditions.push('b.EntryDate >= ?');
        params.push(filter.startDate);
    }
    if (filter.endDate && filter.endDate !== '') {
        conditions.push('b.EntryDate <= ?');
        params.push(filter.endDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
}

export async function getBabbinEntries(filter: BabbinEntryFilter = {}) {
    await ensureBabbinTable();
    const { whereClause, params } = buildFilterWhere(filter);
    let sql = `
        SELECT b.*, l.LoomName, l.LoomType
        FROM babbin_entries b
        LEFT JOIN loom_details l ON b.LoomId = l.LoomId
        ${whereClause}
        ORDER BY b.EntryDate DESC, b.Id DESC
    `;

    if (filter.page && filter.limit) {
        sql += ' LIMIT ? OFFSET ?';
        params.push(filter.limit, (filter.page - 1) * filter.limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
}

export async function getBabbinEntriesCount(filter: BabbinEntryFilter = {}) {
    await ensureBabbinTable();
    const { whereClause, params } = buildFilterWhere(filter);
    const [rows]: any = await db.query(
        `SELECT COUNT(*) AS count FROM babbin_entries b LEFT JOIN loom_details l ON b.LoomId = l.LoomId ${whereClause}`,
        params
    );
    return rows[0]?.count || 0;
}

export async function getBabbinEntryById(id: number | string) {
    await ensureBabbinTable();
    const [rows]: any = await db.query(
        `SELECT b.*, l.LoomName, l.LoomType
         FROM babbin_entries b
         LEFT JOIN loom_details l ON b.LoomId = l.LoomId
         WHERE b.Id = ?`,
        [Number(id)]
    );
    return rows[0] || null;
}

async function isWeavingLoom(loomId: number | null): Promise<boolean> {
    if (!loomId) return false;
    const [rows]: any = await db.query('SELECT LoomType FROM loom_details WHERE LoomId = ?', [loomId]);
    return String(rows[0]?.LoomType || '').toLowerCase() === 'loom';
}

function buildLoomEntryDetails(babbinState: string | null, babbinCount: number, color: string | null, notes: string | null) {
    const parts: string[] = [];
    if (babbinState === 'full' && color) {
        parts.push(`${color} (${babbinCount} full babbins)`);
    } else {
        parts.push(`${babbinCount} empty babbins`);
    }
    if (notes) parts.push(notes);
    return parts.join(' - ');
}

export async function createBabbinEntry(data: any) {
    await ensureBabbinTable();
    const loomId = data.LoomId && Number(data.LoomId) > 0 ? Number(data.LoomId) : null;
    const itemType = data.ItemType === 'yarn' ? 'yarn' : 'babbin';
    const babbinState = itemType === 'babbin' ? (data.BabbinState === 'full' ? 'full' : 'empty') : null;
    const actionType = data.ActionType === 'opening' ? 'opening' : data.ActionType === 'return' ? 'return' : 'given';
    const babbinCount = itemType === 'babbin' ? (parseInt(data.BabbinCount, 10) || 0) : 0;
    const color = data.Color ? String(data.Color).trim() : null;
    const weight = data.Weight !== undefined && data.Weight !== null && data.Weight !== '' ? Number(data.Weight) : 0;
    const fromStock = data.FromStock ? 1 : 0;
    const notes = data.Notes ? String(data.Notes).trim() : null;

    let loomEntryId: number | null = null;
    if (itemType === 'babbin' && actionType === 'given' && (await isWeavingLoom(loomId))) {
        const details = buildLoomEntryDetails(babbinState, babbinCount, color, notes);
        const [leRes]: any = await db.query(
            `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, 'Babbin', ?, ?, ?, ?)`,
            [data.EntryDate, loomId, details, babbinCount, weight]
        );
        loomEntryId = leRes?.insertId || null;
    }

    const [result]: any = await db.query(
        `INSERT INTO babbin_entries (EntryDate, LoomId, ItemType, BabbinState, ActionType, BabbinCount, Color, Weight, FromStock, Notes, LoomEntryId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [data.EntryDate, loomId, itemType, babbinState, actionType, babbinCount, color, weight, fromStock, notes, loomEntryId]
    );
    return { insertId: result.insertId };
}

export async function createBabbinEntriesBatch(entries: any[]) {
    await ensureBabbinTable();
    const insertedIds: number[] = [];
    for (const data of entries) {
        const res = await createBabbinEntry(data);
        if (res?.insertId) insertedIds.push(res.insertId);
    }
    return { insertedIds, count: insertedIds.length };
}

export async function updateBabbinEntry(id: number | string, data: any) {
    await ensureBabbinTable();
    const existing = await getBabbinEntryById(id);
    const loomId = data.LoomId && Number(data.LoomId) > 0 ? Number(data.LoomId) : null;
    const itemType = data.ItemType === 'yarn' ? 'yarn' : 'babbin';
    const babbinState = itemType === 'babbin' ? (data.BabbinState === 'full' ? 'full' : 'empty') : null;
    const actionType = data.ActionType === 'opening' ? 'opening' : data.ActionType === 'return' ? 'return' : 'given';
    const babbinCount = itemType === 'babbin' ? (parseInt(data.BabbinCount, 10) || 0) : 0;
    const color = data.Color ? String(data.Color).trim() : null;
    const weight = data.Weight !== undefined && data.Weight !== null && data.Weight !== '' ? Number(data.Weight) : 0;
    const fromStock = data.FromStock ? 1 : 0;
    const notes = data.Notes ? String(data.Notes).trim() : null;

    let loomEntryId: number | null = existing?.LoomEntryId || null;
    const shouldSyncLoomEntry = itemType === 'babbin' && actionType === 'given' && (await isWeavingLoom(loomId));

    if (shouldSyncLoomEntry) {
        const details = buildLoomEntryDetails(babbinState, babbinCount, color, notes);
        if (loomEntryId) {
            await db.query(
                `UPDATE loom_entries SET Date = ?, Type = 'Babbin', LoomId = ?, Details = ?, BabbinCount = ?, Weight = ? WHERE LoomEntryId = ?`,
                [data.EntryDate, loomId, details, babbinCount, weight, loomEntryId]
            );
        } else {
            const [leRes]: any = await db.query(
                `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, 'Babbin', ?, ?, ?, ?)`,
                [data.EntryDate, loomId, details, babbinCount, weight]
            );
            loomEntryId = leRes?.insertId || null;
        }
    } else if (loomEntryId) {
        await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [loomEntryId]);
        loomEntryId = null;
    }

    const [result]: any = await db.query(
        `UPDATE babbin_entries
         SET EntryDate = ?, LoomId = ?, ItemType = ?, BabbinState = ?, ActionType = ?, BabbinCount = ?, Color = ?, Weight = ?, FromStock = ?, Notes = ?, LoomEntryId = ?
         WHERE Id = ?`,
        [data.EntryDate, loomId, itemType, babbinState, actionType, babbinCount, color, weight, fromStock, notes, loomEntryId, Number(id)]
    );
    return { affectedRows: result.affectedRows };
}

export async function deleteBabbinEntry(id: number | string) {
    await ensureBabbinTable();
    const existing = await getBabbinEntryById(id);
    if (existing?.LoomEntryId) {
        await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [existing.LoomEntryId]);
    }
    const [result]: any = await db.query('DELETE FROM babbin_entries WHERE Id = ?', [Number(id)]);
    return { affectedRows: result.affectedRows };
}

/**
 * Returns In-Hand Babbin Stock (Empty count + Full babbins & yarn weight grouped by Color)
 * and Loom-wise Empty/Full Babbins & Color-wise Yarn Balance for all looms.
 */
export async function getBabbinStockAndLoomBalances() {
    await ensureBabbinTable();

    const [emptyRows]: any = await db.query(`
        SELECT ActionType, COALESCE(BabbinCount, 0) AS BabbinCount
        FROM babbin_entries
        WHERE ItemType = 'babbin' AND BabbinState = 'empty'
        ORDER BY EntryDate ASC, Id ASC
    `);
    let emptyBabbinsInHand = 0;
    for (const row of emptyRows) {
        if (row.ActionType === 'opening' || row.ActionType === 'return') {
            emptyBabbinsInHand += Number(row.BabbinCount || 0);
        } else if (row.ActionType === 'given') {
            emptyBabbinsInHand = Math.max(0, emptyBabbinsInHand - Number(row.BabbinCount || 0));
        }
    }

    const [colorStockRows]: any = await db.query(`
        SELECT
            MAX(TRIM(Color)) AS Color,
            LOWER(TRIM(Color)) AS ColorKey,
            COALESCE(SUM(
                CASE
                    WHEN ItemType = 'babbin' AND BabbinState = 'full' AND ActionType IN ('opening', 'return') THEN COALESCE(BabbinCount, 0)
                    WHEN ItemType = 'babbin' AND BabbinState = 'full' AND ActionType = 'given' THEN -COALESCE(BabbinCount, 0)
                    ELSE 0
                END
            ), 0) AS BabbinCount,
            COALESCE(SUM(
                CASE
                    WHEN ItemType = 'babbin' AND BabbinState = 'full' AND ActionType IN ('opening', 'return') THEN COALESCE(Weight, 0)
                    WHEN ItemType = 'babbin' AND BabbinState = 'full' AND ActionType = 'given' THEN -COALESCE(Weight, 0)
                    WHEN ItemType = 'yarn' AND ActionType = 'given' AND FromStock = 1 THEN -COALESCE(Weight, 0)
                    ELSE 0
                END
            ), 0) AS YarnWeight
        FROM babbin_entries
        WHERE Color IS NOT NULL AND TRIM(Color) <> ''
        GROUP BY LOWER(TRIM(Color))
        HAVING BabbinCount <> 0 OR YarnWeight <> 0
        ORDER BY Color ASC
    `);

    const [inHandStockItemRows]: any = await db.query(`
        SELECT
            b.Id,
            b.EntryDate,
            TRIM(b.Color) AS Color,
            COALESCE(b.BabbinCount, 0) AS BabbinCount,
            COALESCE(b.Weight, 0) AS YarnWeight,
            b.Notes,
            l.LoomName
        FROM babbin_entries b
        LEFT JOIN loom_details l ON b.LoomId = l.LoomId
        WHERE b.ItemType = 'babbin'
          AND b.BabbinState = 'full'
          AND b.ActionType IN ('opening', 'return')
          AND b.Color IS NOT NULL
          AND TRIM(b.Color) <> ''
        ORDER BY b.EntryDate DESC, b.Id DESC
    `);

    const [loomRows]: any = await db.query(`
        SELECT
            l.LoomId,
            l.LoomName,
            l.LoomType,
            COALESCE(SUM(
                CASE
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'empty' AND b.ActionType = 'given' THEN COALESCE(b.BabbinCount, 0)
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'empty' AND b.ActionType = 'return' THEN -COALESCE(b.BabbinCount, 0)
                    ELSE 0
                END
            ), 0) AS EmptyBabbins,
            COALESCE(SUM(
                CASE
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'full' AND b.ActionType = 'given' THEN COALESCE(b.BabbinCount, 0)
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'full' AND b.ActionType = 'return' THEN -COALESCE(b.BabbinCount, 0)
                    ELSE 0
                END
            ), 0) AS FullBabbins,
            COALESCE(SUM(
                CASE
                    WHEN b.ActionType = 'given' AND (b.ItemType = 'yarn' OR (b.ItemType = 'babbin' AND b.BabbinState = 'full')) THEN COALESCE(b.Weight, 0)
                    WHEN b.ActionType = 'return' AND (b.ItemType = 'yarn' OR (b.ItemType = 'babbin' AND b.BabbinState = 'full')) THEN -COALESCE(b.Weight, 0)
                    ELSE 0
                END
            ), 0) AS TotalYarnBalance
        FROM loom_details l
        LEFT JOIN babbin_entries b ON l.LoomId = b.LoomId
        GROUP BY l.LoomId, l.LoomName, l.LoomType
        ORDER BY l.LoomType ASC, l.LoomName ASC
    `);

    const [loomColorRows]: any = await db.query(`
        SELECT
            b.LoomId,
            MAX(TRIM(b.Color)) AS Color,
            COALESCE(SUM(
                CASE
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'full' AND b.ActionType = 'given' THEN COALESCE(b.BabbinCount, 0)
                    WHEN b.ItemType = 'babbin' AND b.BabbinState = 'full' AND b.ActionType = 'return' THEN -COALESCE(b.BabbinCount, 0)
                    ELSE 0
                END
            ), 0) AS FullBabbins,
            COALESCE(SUM(
                CASE
                    WHEN b.ActionType = 'given' AND (b.ItemType = 'yarn' OR (b.ItemType = 'babbin' AND b.BabbinState = 'full')) THEN COALESCE(b.Weight, 0)
                    WHEN b.ActionType = 'return' AND (b.ItemType = 'yarn' OR (b.ItemType = 'babbin' AND b.BabbinState = 'full')) THEN -COALESCE(b.Weight, 0)
                    ELSE 0
                END
            ), 0) AS YarnBalance
        FROM babbin_entries b
        WHERE b.LoomId IS NOT NULL AND b.Color IS NOT NULL AND TRIM(b.Color) <> ''
        GROUP BY b.LoomId, LOWER(TRIM(b.Color))
        HAVING FullBabbins <> 0 OR YarnBalance <> 0
        ORDER BY Color ASC
    `);

    const colorMap = new Map<number, any[]>();
    for (const row of loomColorRows) {
        const list = colorMap.get(row.LoomId) || [];
        list.push({
            Color: row.Color,
            FullBabbins: Number(row.FullBabbins || 0),
            YarnBalance: Number(Number(row.YarnBalance || 0).toFixed(2)),
        });
        colorMap.set(row.LoomId, list);
    }

    const loomBalances = loomRows.map((l: any) => ({
        LoomId: l.LoomId,
        LoomName: l.LoomName,
        LoomType: l.LoomType,
        EmptyBabbins: Number(l.EmptyBabbins || 0),
        FullBabbins: Number(l.FullBabbins || 0),
        TotalYarnBalance: Number(Number(l.TotalYarnBalance || 0).toFixed(2)),
        ColorBalances: colorMap.get(l.LoomId) || [],
    }));

    return {
        emptyBabbinsInHand,
        colorStocks: colorStockRows.map((r: any) => ({
            Color: r.Color,
            BabbinCount: Number(r.BabbinCount || 0),
            YarnWeight: Number(Number(r.YarnWeight || 0).toFixed(2)),
        })),
        inHandStockItems: inHandStockItemRows.map((r: any) => ({
            Id: r.Id,
            EntryDate: r.EntryDate,
            Color: r.Color,
            BabbinCount: Number(r.BabbinCount || 0),
            YarnWeight: Number(Number(r.YarnWeight || 0).toFixed(2)),
            Notes: r.Notes || '',
            LoomName: r.LoomName || '',
        })),
        loomBalances,
    };
}
