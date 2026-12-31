import db from '../config/db';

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
    const { whereClause, params } = buildFilterWhere(filter);
    const [rows]: any = await db.query(
        `SELECT COUNT(*) AS count FROM babbin_entries b LEFT JOIN loom_details l ON b.LoomId = l.LoomId ${whereClause}`,
        params
    );
    return rows[0]?.count || 0;
}

export async function getBabbinEntryById(id: number | string) {
    const [rows]: any = await db.query(
        `SELECT b.*, l.LoomName, l.LoomType
         FROM babbin_entries b
         LEFT JOIN loom_details l ON b.LoomId = l.LoomId
         WHERE b.Id = ?`,
        [Number(id)]
    );
    return rows[0] || null;
}

async function getWeavingLoomInfo(loomId: number | null): Promise<{ isLoom: boolean; babbinWastePct: number } | null> {
    if (!loomId) return null;
    const [rows]: any = await db.query(
        'SELECT LoomType, COALESCE(BabbinWastePercentage, 2) AS BabbinWastePercentage FROM loom_details WHERE LoomId = ?',
        [loomId]
    );
    if (String(rows[0]?.LoomType || '').toLowerCase() !== 'loom') return null;
    const pct = rows[0]?.BabbinWastePercentage !== null && rows[0]?.BabbinWastePercentage !== undefined
        ? Number(rows[0].BabbinWastePercentage)
        : 2;
    return { isLoom: true, babbinWastePct: pct };
}

function buildLoomEntryDetails(
    actionType: string,
    babbinState: string | null,
    babbinCount: number,
    color: string | null,
    notes: string | null
) {
    const parts: string[] = [];
    const prefix = actionType === 'return' ? 'Return: ' : '';
    if (babbinState === 'full' && color) {
        parts.push(`${prefix}${color} (${babbinCount} full babbins)`);
    } else {
        parts.push(`${prefix}${babbinCount} empty babbins`);
    }
    if (notes) parts.push(notes);
    return parts.join(' - ');
}

export async function createBabbinEntry(data: any) {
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
    let wasteLoomEntryId: number | null = null;
    const loomInfo = itemType === 'babbin' && (actionType === 'given' || actionType === 'return')
        ? await getWeavingLoomInfo(loomId)
        : null;

    if (loomInfo) {
        const entryType = actionType === 'return' ? 'Babbin Return' : 'Babbin';
        const details = buildLoomEntryDetails(actionType, babbinState, babbinCount, color, notes);
        const [leRes]: any = await db.query(
            `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, ?, ?, ?, ?, ?)`,
            [data.EntryDate, entryType, loomId, details, babbinCount, weight]
        );
        loomEntryId = leRes?.insertId || null;

        if (actionType === 'given' && babbinState === 'full' && weight > 0 && loomInfo.babbinWastePct > 0) {
            const wasteWt = Number(((weight * loomInfo.babbinWastePct) / 100).toFixed(3));
            if (wasteWt > 0) {
                const wasteDetails = `Babbin Waste (${loomInfo.babbinWastePct}%) - ${color || 'Babbin'}`;
                const [wRes]: any = await db.query(
                    `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, 'Wast Percentage', ?, ?, 0, ?)`,
                    [data.EntryDate, loomId, wasteDetails, wasteWt]
                );
                wasteLoomEntryId = wRes?.insertId || null;
            }
        }
    }

    const [result]: any = await db.query(
        `INSERT INTO babbin_entries (EntryDate, LoomId, ItemType, BabbinState, ActionType, BabbinCount, Color, Weight, FromStock, Notes, LoomEntryId, WasteLoomEntryId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [data.EntryDate, loomId, itemType, babbinState, actionType, babbinCount, color, weight, fromStock, notes, loomEntryId, wasteLoomEntryId]
    );
    return { insertId: result.insertId };
}

export async function createBabbinEntriesBatch(entries: any[]) {
    const insertedIds: number[] = [];
    for (const data of entries) {
        const res = await createBabbinEntry(data);
        if (res?.insertId) insertedIds.push(res.insertId);
    }
    return { insertedIds, count: insertedIds.length };
}

export async function updateBabbinEntry(id: number | string, data: any) {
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
    let wasteLoomEntryId: number | null = existing?.WasteLoomEntryId || null;
    const loomInfo = itemType === 'babbin' && (actionType === 'given' || actionType === 'return')
        ? await getWeavingLoomInfo(loomId)
        : null;

    if (loomInfo) {
        const entryType = actionType === 'return' ? 'Babbin Return' : 'Babbin';
        const details = buildLoomEntryDetails(actionType, babbinState, babbinCount, color, notes);
        if (loomEntryId) {
            await db.query(
                `UPDATE loom_entries SET Date = ?, Type = ?, LoomId = ?, Details = ?, BabbinCount = ?, Weight = ? WHERE LoomEntryId = ?`,
                [data.EntryDate, entryType, loomId, details, babbinCount, weight, loomEntryId]
            );
        } else {
            const [leRes]: any = await db.query(
                `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, ?, ?, ?, ?, ?)`,
                [data.EntryDate, entryType, loomId, details, babbinCount, weight]
            );
            loomEntryId = leRes?.insertId || null;
        }

        const shouldSyncWaste = actionType === 'given' && babbinState === 'full' && weight > 0 && loomInfo.babbinWastePct > 0;
        const wasteWt = shouldSyncWaste ? Number(((weight * loomInfo.babbinWastePct) / 100).toFixed(3)) : 0;
        if (shouldSyncWaste && wasteWt > 0) {
            const wasteDetails = `Babbin Waste (${loomInfo.babbinWastePct}%) - ${color || 'Babbin'}`;
            if (wasteLoomEntryId) {
                await db.query(
                    `UPDATE loom_entries SET Date = ?, Type = 'Wast Percentage', LoomId = ?, Details = ?, BabbinCount = 0, Weight = ? WHERE LoomEntryId = ?`,
                    [data.EntryDate, loomId, wasteDetails, wasteWt, wasteLoomEntryId]
                );
            } else {
                const [wRes]: any = await db.query(
                    `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, 'Wast Percentage', ?, ?, 0, ?)`,
                    [data.EntryDate, loomId, wasteDetails, wasteWt]
                );
                wasteLoomEntryId = wRes?.insertId || null;
            }
        } else if (wasteLoomEntryId) {
            await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [wasteLoomEntryId]);
            wasteLoomEntryId = null;
        }
    } else {
        if (loomEntryId) {
            await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [loomEntryId]);
            loomEntryId = null;
        }
        if (wasteLoomEntryId) {
            await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [wasteLoomEntryId]);
            wasteLoomEntryId = null;
        }
    }

    const [result]: any = await db.query(
        `UPDATE babbin_entries
         SET EntryDate = ?, LoomId = ?, ItemType = ?, BabbinState = ?, ActionType = ?, BabbinCount = ?, Color = ?, Weight = ?, FromStock = ?, Notes = ?, LoomEntryId = ?, WasteLoomEntryId = ?
         WHERE Id = ?`,
        [data.EntryDate, loomId, itemType, babbinState, actionType, babbinCount, color, weight, fromStock, notes, loomEntryId, wasteLoomEntryId, Number(id)]
    );
    return { affectedRows: result.affectedRows };
}

export async function deleteBabbinEntry(id: number | string) {
    const existing = await getBabbinEntryById(id);
    if (existing?.LoomEntryId) {
        await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [existing.LoomEntryId]);
    }
    if (existing?.WasteLoomEntryId) {
        await db.query('DELETE FROM loom_entries WHERE LoomEntryId = ?', [existing.WasteLoomEntryId]);
    }
    const [result]: any = await db.query('DELETE FROM babbin_entries WHERE Id = ?', [Number(id)]);
    return { affectedRows: result.affectedRows };
}

/**
 * Returns In-Hand Babbin Stock (Empty count + Full babbins & yarn weight grouped by Color)
 * and Loom-wise Empty/Full Babbins & Color-wise Yarn Balance for all looms.
 */
export async function getBabbinStockAndLoomBalances() {

    const [
        [emptyRows],
        [colorStockRows],
        [inHandStockItemRows],
        [givenStockItemRows],
        [loomRows],
        [loomColorRows],
        [babbinColorRows],
    ]: any = await Promise.all([
        db.query(`
            SELECT ActionType, COALESCE(BabbinCount, 0) AS BabbinCount
            FROM babbin_entries
            WHERE ItemType = 'babbin' AND BabbinState = 'empty'
            ORDER BY EntryDate ASC, Id ASC
        `),
        db.query(`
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
        `),
        db.query(`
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
            ORDER BY b.EntryDate ASC, b.Id ASC
        `),
        db.query(`
            SELECT
                Id,
                EntryDate,
                LOWER(TRIM(Color)) AS ColorKey,
                ItemType,
                COALESCE(BabbinCount, 0) AS BabbinCount,
                COALESCE(Weight, 0) AS YarnWeight
            FROM babbin_entries
            WHERE Color IS NOT NULL
              AND TRIM(Color) <> ''
              AND (
                  (ItemType = 'babbin' AND BabbinState = 'full' AND ActionType = 'given')
                  OR (ItemType = 'yarn' AND ActionType = 'given' AND FromStock = 1)
              )
            ORDER BY EntryDate ASC, Id ASC
        `),
        db.query(`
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
        `),
        db.query(`
            SELECT
                b.LoomId,
                MAX(
                    CASE
                        WHEN LOWER(TRIM(b.Color)) LIKE '% mokku'
                            THEN TRIM(SUBSTRING(TRIM(b.Color), 1, CHAR_LENGTH(TRIM(b.Color)) - 6))
                        ELSE TRIM(b.Color)
                    END
                ) AS Color,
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
            GROUP BY b.LoomId, LOWER(
                CASE
                    WHEN LOWER(TRIM(b.Color)) LIKE '% mokku'
                        THEN TRIM(SUBSTRING(TRIM(b.Color), 1, CHAR_LENGTH(TRIM(b.Color)) - 6))
                    ELSE TRIM(b.Color)
                END
            )
            HAVING FullBabbins <> 0 OR YarnBalance <> 0
            ORDER BY Color ASC
        `),
        db.query(`
            SELECT DISTINCT TRIM(Color) AS Color
            FROM babbin_entries
            WHERE Color IS NOT NULL AND TRIM(Color) <> ''
            ORDER BY Color ASC
        `),
    ]);

    let emptyBabbinsInHand = 0;
    for (const row of emptyRows) {
        if (row.ActionType === 'opening' || row.ActionType === 'return') {
            emptyBabbinsInHand += Number(row.BabbinCount || 0);
        } else if (row.ActionType === 'given') {
            emptyBabbinsInHand = Math.max(0, emptyBabbinsInHand - Number(row.BabbinCount || 0));
        }
    }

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

    const normalizedColorStocks = colorStockRows
        .map((r: any) => ({
            Color: r.Color,
            BabbinCount: Number(r.BabbinCount || 0),
            YarnWeight: Number(Number(r.YarnWeight || 0).toFixed(2)),
        }))
        .filter((c: any) => c.BabbinCount > 0 || c.YarnWeight > 0);

    const stockPool = inHandStockItemRows.map((r: any) => ({
        Id: r.Id,
        EntryDate: r.EntryDate,
        Color: r.Color,
        colorKey: String(r.Color || '').trim().toLowerCase(),
        availCount: Number(r.BabbinCount || 0),
        availWeight: Number(Number(r.YarnWeight || 0).toFixed(2)),
        Notes: r.Notes || '',
        LoomName: r.LoomName || '',
    }));

    for (const g of givenStockItemRows || []) {
        const gKey = String(g.ColorKey || '').trim().toLowerCase();
        let needCount = g.ItemType === 'babbin' ? Number(g.BabbinCount || 0) : 0;
        let needWeight = Number(Number(g.YarnWeight || 0).toFixed(2));

        // 1. Prefer exact match (same color, babbin count, and weight) so consumed entries drop out cleanly
        if (g.ItemType === 'babbin' && (needCount > 0 || needWeight > 0)) {
            const exact = stockPool.find(
                (item: any) =>
                    item.colorKey === gKey &&
                    item.availCount === needCount &&
                    Math.abs(item.availWeight - needWeight) < 0.005
            );
            if (exact) {
                exact.availCount = 0;
                exact.availWeight = 0;
                needCount = 0;
                needWeight = 0;
            }
        }

        // 2. Fallback FIFO deduction for partial/combined gives
        if (needCount > 0 || needWeight > 0) {
            for (const item of stockPool) {
                if (item.colorKey !== gKey) continue;
                if (needCount > 0 && item.availCount > 0) {
                    const takeCount = Math.min(item.availCount, needCount);
                    item.availCount -= takeCount;
                    needCount -= takeCount;
                }
                if (needWeight > 0 && item.availWeight > 0) {
                    const takeWeight = Number(Math.min(item.availWeight, needWeight).toFixed(2));
                    item.availWeight = Number(Math.max(0, item.availWeight - takeWeight).toFixed(2));
                    needWeight = Number(Math.max(0, needWeight - takeWeight).toFixed(2));
                }
                if (needCount <= 0 && needWeight <= 0) break;
            }
        }
    }

    const availableInHandItems: any[] = stockPool
        .filter((item: any) => item.availCount > 0 || item.availWeight > 0)
        .reverse()
        .map((item: any) => ({
            Id: item.Id,
            EntryDate: item.EntryDate,
            Color: item.Color,
            BabbinCount: item.availCount,
            YarnWeight: item.availWeight,
            Notes: item.Notes,
            LoomName: item.LoomName,
        }));

    return {
        emptyBabbinsInHand,
        colorStocks: normalizedColorStocks,
        babbinColors: (babbinColorRows || []).map((r: any) => String(r.Color)).filter(Boolean),
        inHandStockItems: availableInHandItems,
        loomBalances,
    };
}
