import db from '../config/db';

let loomWasteSchemaEnsured = false;
const backfilledBabbinLoomIds = new Set<number>();
const babbinBackfillPromises: Record<number, Promise<void> | undefined> = {};

export const ensureBabbinWasteBackfill = async (loomId: number) => {
    const lid = Number(loomId);
    if (!lid || lid <= 0) return;
    if (backfilledBabbinLoomIds.has(lid)) return;
    if (babbinBackfillPromises[lid]) return babbinBackfillPromises[lid];

    babbinBackfillPromises[lid] = (async () => {
        await ensureWarpWasteSchema();
        try {
            // Only apply to LoomType = 'loom'
            const [loomRows]: any = await db.query(
                `SELECT LoomType, COALESCE(NULLIF(BabbinWastePercentage, 0), 2) AS WastePct FROM loom_details WHERE LoomId = ?`,
                [lid]
            );
            if (String(loomRows?.[0]?.LoomType || '').toLowerCase() !== 'loom') {
                backfilledBabbinLoomIds.add(lid);
                return;
            }
            const pct = Number(loomRows[0].WastePct || 2);

            // 1. Backfill 2% Babbin Waste for babbin_entries (WasteLoomEntryId IS NULL)
            const [babbinRows]: any = await db.query(
                `SELECT Id, DATE_FORMAT(EntryDate, '%Y-%m-%d') AS EntryDate, Color, Weight
                 FROM babbin_entries
                 WHERE LoomId = ?
                   AND ItemType = 'babbin'
                   AND ActionType = 'given'
                   AND BabbinState = 'full'
                   AND COALESCE(Weight, 0) > 0
                   AND WasteLoomEntryId IS NULL
                 ORDER BY EntryDate ASC, Id ASC`,
                [lid]
            );

            for (const b of babbinRows || []) {
                const wasteWt = Number(((Number(b.Weight) * pct) / 100).toFixed(3));
                if (wasteWt <= 0 || !b.EntryDate) continue;
                const wasteDetails = `Babbin Waste (${pct}%) - ${b.Color || 'Babbin'}`;
                const [insRes]: any = await db.query(
                    `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight)
                     VALUES (?, 'Wast Percentage', ?, ?, 0, ?)`,
                    [b.EntryDate, lid, wasteDetails, wasteWt]
                );
                if (insRes?.insertId) {
                    await db.query(`UPDATE babbin_entries SET WasteLoomEntryId = ? WHERE Id = ?`, [insRes.insertId, b.Id]);
                }
            }

            // 2. Backfill 2% Babbin Waste for legacy direct loom_entries (Type = 'Babbin') not linked to babbin_entries
            const [legacyRows]: any = await db.query(
                `SELECT LoomEntryId, DATE_FORMAT(Date, '%Y-%m-%d') AS EntryDate, Details, Weight
                 FROM loom_entries
                 WHERE LoomId = ?
                   AND Type = 'Babbin'
                   AND COALESCE(Weight, 0) > 0
                   AND NOT EXISTS (SELECT 1 FROM babbin_entries BE WHERE BE.LoomEntryId = loom_entries.LoomEntryId)
                 ORDER BY Date ASC, LoomEntryId ASC`,
                [lid]
            );

            for (const le of legacyRows || []) {
                const wasteWt = Number(((Number(le.Weight) * pct) / 100).toFixed(3));
                if (wasteWt <= 0 || !le.EntryDate) continue;
                const refTag = `[Babbin #${le.LoomEntryId}]`;
                const [already]: any = await db.query(
                    `SELECT LoomEntryId FROM loom_entries WHERE LoomId = ? AND Type = 'Wast Percentage' AND Details LIKE ? LIMIT 1`,
                    [lid, `%${refTag}%`]
                );
                if (!already || already.length === 0) {
                    const label = le.Details ? `${le.Details} ${refTag}` : `Babbin ${refTag}`;
                    await db.query(
                        `INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight)
                         VALUES (?, 'Wast Percentage', ?, ?, 0, ?)`,
                        [le.EntryDate, lid, `Babbin Waste (${pct}%) - ${label}`, wasteWt]
                    );
                }
            }

            backfilledBabbinLoomIds.add(lid);
        } catch (err) {
            console.error('ensureBabbinWasteBackfill Error:', err);
        } finally {
            delete babbinBackfillPromises[lid];
        }
    })();

    return babbinBackfillPromises[lid];
};
const backfilledLoomIds = new Set<number>();
const loomBackfillPromises: Record<number, Promise<void> | undefined> = {};

export const ensureLoomWarpWasteBackfill = async (loomId: number) => {
    const lid = Number(loomId);
    if (!lid || lid <= 0) return;
    if (backfilledLoomIds.has(lid)) return;
    if (loomBackfillPromises[lid]) return loomBackfillPromises[lid];

    loomBackfillPromises[lid] = (async () => {
        await ensureWarpWasteSchema();
        try {
            const [rows]: any = await db.query(
                `SELECT
                    SWD.SizingId,
                    COALESCE(MAX(SWD.DeliveredDate), MAX(S.InvoiceDate)) AS EntryDate,
                    MAX(S.InvoiceNumber) AS InvoiceNumber,
                    ROUND(SUM(COALESCE(SWD.Weight, 0) * COALESCE(NULLIF(SWD.WastePercentage, 0), NULLIF(L.WastePercentage, 0), 2) / 100), 3) AS WasteWeight,
                    ROUND(AVG(COALESCE(NULLIF(SWD.WastePercentage, 0), NULLIF(L.WastePercentage, 0), 2)), 2) AS WastePct
                 FROM sizing_warp_details SWD
                 JOIN sizing S ON SWD.SizingId = S.SizingId
                 LEFT JOIN loom_details L ON SWD.LoomId = L.LoomId
                 WHERE SWD.LoomId = ?
                   AND COALESCE(SWD.Weight, 0) > 0
                 GROUP BY SWD.SizingId
                 ORDER BY EntryDate ASC, SWD.SizingId ASC`,
                [lid]
            );

            for (const r of rows || []) {
                const sid = Number(r.SizingId);
                const wt = Number(r.WasteWeight) || 0;
                if (!sid || wt <= 0 || !r.EntryDate) continue;

                const billPart = r.InvoiceNumber ? ` (Bill #${r.InvoiceNumber})` : '';
                const details = `Warp Waste (${Number(r.WastePct || 2)}%)${billPart}`;

                const [existing]: any = await db.query(
                    `SELECT LoomEntryId FROM loom_entries WHERE LoomId = ? AND SizingId = ? AND Type = 'Wast Percentage' LIMIT 1`,
                    [lid, sid]
                );
                if (!existing || existing.length === 0) {
                    await db.query(
                        `INSERT INTO loom_entries (Date, Type, LoomId, SizingId, Details, BabbinCount, Weight)
                         VALUES (?, 'Wast Percentage', ?, ?, ?, 0, ?)`,
                        [r.EntryDate, lid, sid, details, wt]
                    );
                }
            }
            backfilledLoomIds.add(lid);
        } catch (err) {
            console.error('ensureLoomWarpWasteBackfill Error:', err);
        } finally {
            delete loomBackfillPromises[lid];
        }
    })();

    return loomBackfillPromises[lid];
};

export const ensureWarpWasteSchema = async (connOrDb: any = db) => {
    if (loomWasteSchemaEnsured) return;
    try {
        const [loomCols]: any = await connOrDb.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'loom_details' AND COLUMN_NAME IN ('WastePercentage', 'BabbinWastePercentage')`
        );
        const colNames = new Set((loomCols || []).map((c: any) => c.COLUMN_NAME));
        if (!colNames.has('WastePercentage')) {
            await connOrDb.query(`ALTER TABLE loom_details ADD COLUMN WastePercentage DECIMAL(5,2) NULL DEFAULT 2.00`);
        }
        if (!colNames.has('BabbinWastePercentage')) {
            await connOrDb.query(`ALTER TABLE loom_details ADD COLUMN BabbinWastePercentage DECIMAL(5,2) NULL DEFAULT 2.00`);
        }

        const [warpCols]: any = await connOrDb.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sizing_warp_details' AND COLUMN_NAME = 'WastePercentage'`
        );
        if (!warpCols || warpCols.length === 0) {
            await connOrDb.query(`ALTER TABLE sizing_warp_details ADD COLUMN WastePercentage DECIMAL(5,2) NULL`);
        }

        const [entryCols]: any = await connOrDb.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'loom_entries' AND COLUMN_NAME = 'SizingId'`
        );
        if (!entryCols || entryCols.length === 0) {
            await connOrDb.query(`ALTER TABLE loom_entries ADD COLUMN SizingId INT NULL`);
        }

        const [beCols]: any = await connOrDb.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'babbin_entries' AND COLUMN_NAME = 'WasteLoomEntryId'`
        );
        if (!beCols || beCols.length === 0) {
            await connOrDb.query(`ALTER TABLE babbin_entries ADD COLUMN WasteLoomEntryId INT NULL`);
        }
    } catch (err) {
        console.error('ensureWarpWasteSchema Error:', err);
    }
    loomWasteSchemaEnsured = true;
};

export const getLooms = async (search: string | null, page: number | null, limit: number | null) => {
    let sql = "SELECT * FROM loom_details";
    let params: any[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        sql += " WHERE LOWER(LoomName) LIKE LOWER(?) OR LOWER(LoomType) LIKE LOWER(?)";
        params.push(searchLower, searchLower);
    }

    if (page != null && limit != null) {
        sql += " LIMIT ? OFFSET ?";
        params.push(limit, (page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getLoomCount = async (search: string | null) => {
    let sql = "SELECT COUNT(*) as count FROM loom_details";
    let params: any[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        sql += " WHERE LOWER(LoomName) LIKE LOWER(?)";
        params.push(searchLower);
    }

    const [rows]: any = await db.query(sql, params);
    return rows[0].count;
};

export const getLoomById = async (Id: any) => {
    const [rows]: any = await db.query("SELECT * FROM loom_details WHERE LoomId = ?", [Id]);
    return rows[0];
};

export const createLoom = async (loomData: any) => {
    const { LoomName, LoomType, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter, WastePercentage, BabbinWastePercentage } = loomData;
    const wastePct = WastePercentage !== undefined && WastePercentage !== '' ? Number(WastePercentage) : 2;
    const babbinWastePct = BabbinWastePercentage !== undefined && BabbinWastePercentage !== '' ? Number(BabbinWastePercentage) : 2;

    const [result]: any = await db.query(
        "INSERT INTO loom_details (LoomName, LoomType, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter, WastePercentage, BabbinWastePercentage) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [LoomName, LoomType, Address, ContactNumber, Count, Number(WageRate) || 0, Number(OpeningBalance) || 0, Number(DhotiMeter) || 0, wastePct, babbinWastePct]
    );
    return result;
};

export const updateLoom = async (loomData: any) => {
    const { LoomId, LoomType, LoomName, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter, WastePercentage, BabbinWastePercentage } = loomData;
    const wastePct = WastePercentage !== undefined && WastePercentage !== '' ? Number(WastePercentage) : 2;
    const babbinWastePct = BabbinWastePercentage !== undefined && BabbinWastePercentage !== '' ? Number(BabbinWastePercentage) : 2;

    const [result]: any = await db.query(
        "UPDATE loom_details SET LoomName = ?, LoomType = ? , Address = ?, ContactNumber = ?, Count = ?, WageRate = ?, OpeningBalance = ?, DhotiMeter = ?, WastePercentage = ?, BabbinWastePercentage = ? WHERE LoomId = ?",
        [LoomName, LoomType, Address, ContactNumber, Count, Number(WageRate) || 0, Number(OpeningBalance) || 0, Number(DhotiMeter) || 0, wastePct, babbinWastePct, LoomId]
    );
    return result.affectedRows;
};

export const deleteLoom = async (Id: any) => {
    const [result]: any = await db.query("DELETE FROM loom_details WHERE LoomId = ?", [Id]);
    return result.affectedRows;
};

export const getEntryById = async (Id: any) => {
    const [rows]: any = await db.query("SELECT * FROM loom_entries WHERE LoomEntryId = ?", [Id]);
    return rows[0];
}

export const createEntry = async (entryData: any) => {
    if (entryData && entryData.length > 0) {
        for (const item of entryData) {
            const loomId = Number(item.LoomId) > 0 ? Number(item.LoomId) : null;
            await db.query(
                "INSERT INTO loom_entries (Date, Type, LoomId, Details, BabbinCount, Weight) VALUES (?, ?, ?, ?, ?, ?)",
                [item.Date, item.Type, loomId, item.Details, item.BabbinCount, item.Weight]
            );
        }
        return "Created";
    }
    return "Error";
}

export const updateEntry = async (entryData: any) => {
    const { LoomEntryId, Date, Type, LoomId, Details, BabbinCount, Weight } = entryData;
    const loomId = Number(LoomId) > 0 ? Number(LoomId) : null;

    const [result]: any = await db.query(
        "UPDATE loom_entries SET Date = ?, Type = ?, LoomId = ?, Details = ?, BabbinCount = ?, Weight = ? WHERE LoomEntryId = ?",
        [Date, Type, loomId, Details, BabbinCount, Weight, LoomEntryId]
    );
    return result.affectedRows;
}

export const deleteEntry = async (Id: any) => {
    const [result]: any = await db.query("DELETE FROM loom_entries WHERE LoomEntryId = ?", [Id]);
    return result.affectedRows;
};

export const getLoomEntriesByLoomId = async (loomId: any) => {
    await ensureWarpWasteSchema();
    await Promise.all([
        ensureBabbinWasteBackfill(Number(loomId)),
        ensureLoomWarpWasteBackfill(Number(loomId)),
    ]);
    const [rows]: any = await db.query(
        "SELECT * FROM loom_entries WHERE LoomId = ? ORDER BY Date DESC",
        [Number(loomId)]
    );
    return rows;
};

export const getSizingWarpDetailsByLoomId = async (loomId: any) => {
    const [rows]: any = await db.query(
        `SELECT SizingId, DeliveredDate, Color, SUM(Weight) as sumWeight, SUM(Meters) as sumMeters, COUNT(*) as count 
         FROM sizing_warp_details 
         WHERE LoomId = ? AND SizingId IS NOT NULL 
         GROUP BY SizingId, DeliveredDate, Color`,
        [Number(loomId)]
    );

    const formattedData = rows.map((group: any) => {
        const sumWeight = parseFloat(group.sumWeight) || 0;
        const sumMeters = parseFloat(group.sumMeters) || 0;
        const count = parseInt(group.count) || 0;
        const Color = group.Color || '';
        const SizingId = group.SizingId;
        const dateObj = group.DeliveredDate ? new Date(group.DeliveredDate) : null;

        return {
            sizingId: SizingId,
            id: `sizing-${SizingId}-${dateObj ? dateObj.getTime() : 'nodate'}`,
            Type: 'Warp',
            LoomId: Number(loomId),
            Date: group.DeliveredDate || null,
            Details: `Meters: ${sumMeters}, Count: ${count} (Sizing #${SizingId}), Color: ${Color}`,
            Weight: sumWeight,
            isSizingGroup: true,
        };
    });

    return formattedData;
};

export const getWarpSummaryEntriesByLoomId = async (loomId: any) => {
    const [rows]: any = await db.query(
        `SELECT 
            SSD.Date,
            SSD.Dc,
            SSD.SizingId,
            S.Color as SizingColor,
            ROUND(SUM(COALESCE(CAST(SSD.Weight AS DECIMAL(10,2)), 0)), 2) as totalWeight,
            SUM(COALESCE(CAST(SSD.Count AS UNSIGNED), 0)) as totalCount,
            MIN(SSD.DcId) as minDcId
         FROM sizing_summary_details SSD
         LEFT JOIN sizing S ON SSD.SizingId = S.SizingId
         WHERE SSD.LoomId = ? AND SSD.Date >= '2026-07-20' AND SSD.Weight IS NOT NULL
         GROUP BY SSD.Date, SSD.Dc, SSD.SizingId, S.Color
         ORDER BY SSD.Date DESC`,
        [Number(loomId)]
    );

    return rows.map((row: any) => ({
        id: `summary-${row.minDcId}`,
        Type: 'Vesti (Warp Summary)',
        LoomId: Number(loomId),
        Date: row.Date || null,
        Details: `DC: ${row.Dc}, Count: ${row.totalCount} Color: ${row.SizingColor || ''} (Sizing #${row.SizingId})`,
        Weight: parseFloat(row.totalWeight) || 0,
        isSizingGroup: false,
        isWarpSummary: true,
        sizingId: row.SizingId,
    }));
};