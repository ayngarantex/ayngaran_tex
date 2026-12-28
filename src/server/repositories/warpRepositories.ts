import db from '../config/db';

let warpWeftSchemaEnsured = false;

const ensureWarpWeftSchema = async () => {
    if (warpWeftSchemaEnsured) return;
    await db.query(`
        CREATE TABLE IF NOT EXISTS warp_summary_meta (
            SizingId INT NOT NULL,
            LoomId INT NOT NULL,
            BabbinRatePer100m DECIMAL(10,2) DEFAULT 1.50,
            BabbinWeight DECIMAL(10,2) DEFAULT 0,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (SizingId, LoomId)
        )
    `);
    try {
        const [cols]: any = await db.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'loom_entries' AND COLUMN_NAME = 'SizingId'`
        );
        if (!cols || cols.length === 0) {
            await db.query(`ALTER TABLE loom_entries ADD COLUMN SizingId INT NULL`);
        }
    } catch (err) {
        console.error('ensureWarpWeftSchema SizingId check error:', err);
    }
    warpWeftSchemaEnsured = true;
};

export const getWarpById = async (id: any) => {
    let query = `
    SELECT SWD.*, L.LoomName
    FROM sizing_warp_details SWD
    LEFT JOIN loom_details L ON SWD.LoomId = L.LoomId
    WHERE SWD.WarpId = ${Number(id)}
  `;

    const [rows]: any = await db.query(query);
    const warp = rows[0];
    if (!warp) return null;

    let detQuery = `
    SELECT WDD.*
    FROM warp_dc_details WDD
    WHERE WDD.WarpId = ${Number(id)}
  `;

    const [details]: any = await db.query(detQuery);

    return {
        ...warp,
        warp_dc_details: details,
    };
};

export const updateWarp = async (warpData: any) => {
    await db.query(
        "UPDATE sizing_warp_details SET StartDate=?, CompletedDate=?, LoomId=?, LoomNumber=? WHERE WarpId=?",
        [warpData?.StartDate || null, warpData?.EndDate || null, Number(warpData?.LoomId) > 0 ? Number(warpData?.LoomId) : null, warpData?.LoomNumber || null, Number(warpData.WarpId)]
    );

    const [getWarpDc]: any = await db.query(
        "SELECT DcId FROM warp_dc_details WHERE WarpId=?",
        [warpData.WarpId]
    );
    const existingDcIds = getWarpDc.map((row: any) => String(row.DcId));

    const newDcIds = warpData.warp_dc_details.map((row: any) => String(row.dcId));
    const dcIdsToDelete = existingDcIds.filter((id: string) => !newDcIds.includes(id));
    if (dcIdsToDelete.length > 0) {
        await db.query(
            "DELETE FROM warp_dc_details WHERE DcId IN (?)",
            [dcIdsToDelete]
        );
    }
    if (warpData.warp_dc_details) {
        for (const detail of warpData.warp_dc_details) {
            if (detail.dcId) {
                await db.query(
                    "UPDATE warp_dc_details SET Dc=?, Color=?, Date=?, Piece=?, Count=?, Weight=? WHERE DcId=?",
                    [detail.dc, detail.color, detail.date, detail.piece, detail.count, detail.weight, detail.dcId]
                );
            } else {
                await db.query(
                    "INSERT INTO warp_dc_details (Dc, Color, Date, Piece, Count, Weight, WarpId) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [detail.dc, detail.color, detail.date, detail.piece, detail.count, detail.weight, warpData.WarpId]
                );
            }
        }
    }
    return "Warp updated successfully";
};

const buildWarpSummaryBaseQuery = (
    search: string | null,
    loomId: any,
    sizingId: any,
    status?: string | null
) => {
    let query = `SELECT         
        S.InvoiceDate,
        S.InvoiceNumber,
        S.SizingId,
        S.Color,
        Sup.Name AS SupplierName,
        COUNT(SWD.WarpId) AS TotalWarps,
        CAST(COALESCE(SUM(CASE WHEN SWD.StartDate IS NOT NULL AND SWD.CompletedDate IS NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS RunningWarps,
        CAST(COALESCE(SUM(CASE WHEN SWD.CompletedDate IS NOT NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS CompletedWarps,
        CAST(COALESCE(SUM(CASE WHEN SWD.StartDate IS NULL AND SWD.CompletedDate IS NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS PendingWarps,
        ROUND(COALESCE(SUM(SWD.Weight), 0), 2) AS TotalWeight,
        ROUND(COALESCE(SUM(SWD.Meters), 0), 2) AS TotalMeters,
        ROUND(COALESCE(SUM(SWD.Shortage), 0), 2) AS TotalShortage,
        ROUND(COALESCE(SUM(SWD.Damage), 0), 2) AS TotalDamage,        
        L.LoomName,
        L.LoomId,
        COALESCE(NULLIF(MAX(SWD.DhotiMeter), 0), MAX(L.DhotiMeter), 0) AS DhotiMeter,
        CAST(COALESCE(SUM(FLOOR(
            COALESCE(SWD.Meters, 0) / NULLIF(COALESCE(
                NULLIF(SWD.DhotiMeter, 0),
                NULLIF(L.DhotiMeter, 0),
                CASE WHEN L.LoomId IN (11, 33) THEN 1.89 ELSE 1.93 END
            ), 0)
        )), 0) AS SIGNED) AS TotalDhotiesToBeReceived,
        MAX(T.ReceivedWeight) AS ReceivedWeight,
        MAX(T.ReceivedDhoties) AS ReceivedDhoties,
        MAX(T.IsCompleted) AS IsCompleted,
        MAX(T.MaxDcId) AS MaxDcId,
        MAX(T.Dc) AS Dc,
        MAX(T.Date) AS Date,
        MAX(T.Piece) AS Piece,
        MAX(T.Count) AS Count,
        MAX(T.Weight) AS Weight
    FROM sizing_warp_details SWD     
    LEFT JOIN loom_details L         
        ON SWD.LoomId = L.LoomId     
    LEFT JOIN sizing S         
        ON SWD.SizingId = S.SizingId     
    LEFT JOIN suppliers Sup         
        ON S.SupplierId = Sup.SupplierId     
    LEFT JOIN (         
        SELECT 
            Totals.SizingId,
            Totals.LoomId,
            Totals.ReceivedWeight,
            Totals.ReceivedDhoties,
            Latest.IsCompleted,
            Latest.MaxDcId,
            Latest.Dc,
            Latest.Date,
            Latest.Piece,
            Latest.Weight,
            Latest.Count
        FROM (
            SELECT SizingId, LoomId, 
                   ROUND(COALESCE(SUM(Weight), 0), 2) AS ReceivedWeight, 
                   ROUND(COALESCE(SUM(Count), 0), 2) AS ReceivedDhoties
            FROM sizing_summary_details
            GROUP BY SizingId, LoomId
        ) Totals
        LEFT JOIN (
            SELECT SSD.SizingId, SSD.LoomId, SSD.DcId AS MaxDcId, SSD.Dc, SSD.Date, SSD.Piece, SSD.Weight, SSD.Count, SSD.IsCompleted
            FROM sizing_summary_details SSD
            JOIN (
                SELECT SizingId, LoomId, MAX(DcId) AS MaxDcId
                FROM sizing_summary_details
                GROUP BY SizingId, LoomId
            ) MaxSSD ON SSD.DcId = MaxSSD.MaxDcId
        ) Latest ON Totals.SizingId = Latest.SizingId AND Totals.LoomId = Latest.LoomId
    ) AS T
        ON S.SizingId = T.SizingId AND L.LoomId = T.LoomId  
        WHERE 1=1
    `;

    if (search) {
        const searchEscaped = search.trim().toLowerCase().replace(/'/g, "''");
        query += ` AND (
            LOWER(Sup.Name) LIKE '%${searchEscaped}%'
            OR LOWER(L.LoomName) LIKE '%${searchEscaped}%'
            OR LOWER(SWD.Color) LIKE '%${searchEscaped}%'
        ) `;
    }

    if (loomId) {
        query += ` AND SWD.LoomId = ${Number(loomId)} `;
    }

    if (sizingId) {
        query += ` AND SWD.SizingId = ${Number(sizingId)} `;
    }

    query += `
    GROUP BY S.SizingId, L.LoomId, S.InvoiceDate, S.InvoiceNumber, S.Color, Sup.Name, L.LoomName
    `;

    const normalizedStatus = (status || '').trim().toLowerCase();
    if (normalizedStatus === 'completed') {
        query += ` HAVING (COALESCE(IsCompleted, 0) = 1 OR (RunningWarps = 0 AND PendingWarps = 0 AND CompletedWarps > 0)) `;
    } else if (normalizedStatus === 'running') {
        query += ` HAVING (COALESCE(IsCompleted, 0) != 1 AND RunningWarps > 0) `;
    } else if (normalizedStatus === 'pending') {
        query += ` HAVING (COALESCE(IsCompleted, 0) != 1 AND RunningWarps = 0 AND PendingWarps > 0) `;
    }

    return query;
};

export const getWarpSummary = async (
    search: string | null,
    loomId: any,
    sizingId: any,
    page: number | null = null,
    limit: number | null = null,
    status: string | null = null,
    sortBy: string | null = null,
    sortOrder: string | null = null
) => {
    let query = buildWarpSummaryBaseQuery(search, loomId, sizingId, status);

    const direction = sortOrder && sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    let orderClause = ` ORDER BY S.InvoiceDate DESC`;
    if (sortBy) {
        switch (sortBy) {
            case 'loomName':
                orderClause = ` ORDER BY COALESCE(L.LoomName, '') ${direction}, S.InvoiceDate DESC`;
                break;
            case 'supplierName':
                orderClause = ` ORDER BY COALESCE(Sup.Name, '') ${direction}, S.InvoiceDate DESC`;
                break;
            case 'color':
                orderClause = ` ORDER BY COALESCE(S.Color, '') ${direction}, S.InvoiceDate DESC`;
                break;
            case 'shortageDamage':
                orderClause = ` ORDER BY (COALESCE(SUM(SWD.Shortage), 0) + COALESCE(SUM(SWD.Damage), 0)) ${direction}, S.InvoiceDate DESC`;
                break;
        }
    }

    query += orderClause;

    if (page && limit) {
        query += ` LIMIT ${limit} OFFSET ${(page - 1) * limit}`;
    }

    const [rows]: any = await db.query(query);
    return rows.map((row: any) => ({
        InvoiceDate: row.InvoiceDate || '',
        InvoiceNumber: row.InvoiceNumber || '',
        SizingId: row.SizingId || '',
        SupplierName: row.SupplierName || '',
        Color: row.Color || '',
        TotalWarps: Number(row.TotalWarps) || 0,
        RunningWarps: Number(row.RunningWarps) || 0,
        CompletedWarps: Number(row.CompletedWarps) || 0,
        PendingWarps: Number(row.PendingWarps) || 0,
        TotalWeight: row.TotalWeight || 0,
        TotalMeters: row.TotalMeters || 0,
        TotalShortage: Number(row.TotalShortage) || 0,
        TotalDamage: Number(row.TotalDamage) || 0,
        LoomId: row.LoomId || '',
        LoomName: row.LoomName || '',
        ReceivedWeight: row.ReceivedWeight || 0,
        ReceivedDhoties: row.ReceivedDhoties || 0,
        IsCompleted: row.IsCompleted || 0,
        MaxDcId: row.MaxDcId || null,
        Dc: row.Dc || '',
        Date: row.Date || '',
        Count: row.Count || 0,
        Weight: row.Weight || 0,
        Piece: row.Piece || 0,
        DhotiMeter: Number(row.DhotiMeter) || 0,
        TotalDhotiesToBeReceived: Number(row.TotalDhotiesToBeReceived) || 0,
    }));
};

export const getWarpSummaryCount = async (
    search: string | null,
    loomId: any,
    sizingId: any,
    status: string | null = null
) => {
    const baseQuery = buildWarpSummaryBaseQuery(search, loomId, sizingId, status);
    const query = `SELECT COUNT(*) AS total FROM (${baseQuery}) AS countTable`;

    const [rows]: any = await db.query(query);
    return rows[0]?.total || 0;
};

export const getWarpSummaryById = async (sizingId: any, loomId: any) => {
    await ensureWarpWeftSchema();
    const sId = Number(sizingId);
    const lId = Number(loomId);
    const escapedSizingStr = String(sizingId || '').replace(/'/g, "''");

    let sizingDetailsQuery = `
        SELECT 
            S.InvoiceDate,
            S.SizingId,
            S.Color,
            COUNT(SWD.WarpId) AS TotalWarps,
            CAST(COALESCE(SUM(CASE WHEN SWD.StartDate IS NOT NULL AND SWD.CompletedDate IS NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS RunningWarps,
            CAST(COALESCE(SUM(CASE WHEN SWD.CompletedDate IS NOT NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS CompletedWarps,
            CAST(COALESCE(SUM(CASE WHEN SWD.StartDate IS NULL AND SWD.CompletedDate IS NULL THEN 1 ELSE 0 END), 0) AS SIGNED) AS PendingWarps,
            ROUND(COALESCE(SUM(SWD.Weight), 0), 2) AS TotalWeight,
            ROUND(COALESCE(SUM(SWD.Meters), 0), 2) AS TotalMeters,
            ROUND(COALESCE(SUM(SWD.Shortage), 0), 2) AS TotalShortage,
            ROUND(COALESCE(SUM(SWD.Damage), 0), 2) AS TotalDamage,
            L.LoomId,
            L.LoomName,
            COALESCE(NULLIF(MAX(SWD.DhotiMeter), 0), MAX(L.DhotiMeter), 0) AS DhotiMeter
        FROM sizing S 
        LEFT JOIN sizing_warp_details SWD ON S.SizingId = SWD.SizingId ${lId > 0 ? `AND SWD.LoomId = ${lId}` : ''}
        LEFT JOIN loom_details L ON SWD.LoomId = L.LoomId
        WHERE (S.SizingId = ${sId || 0} OR S.InvoiceNumber = '${escapedSizingStr}')
        GROUP BY S.SizingId, L.LoomId, S.InvoiceDate, S.Color, L.LoomName
    `;

    const [sizingDetailsResult]: any = await db.query(sizingDetailsQuery);
    const firstRow = sizingDetailsResult && sizingDetailsResult.length > 0 ? sizingDetailsResult[0] : {};
    const actualSizingId = firstRow.SizingId ? Number(firstRow.SizingId) : sId;

    let sizingSummaryQuery = `
        SELECT SSD.Date,
        SSD.Piece,
        SSD.Count,
        SSD.Weight,
        SSD.DcId,
        SSD.Dc,
        SSD.WarpId,
        SSD.IsCompleted
        FROM sizing_summary_details SSD
        WHERE SSD.SizingId = ${actualSizingId} ${lId > 0 ? `AND SSD.LoomId = ${lId}` : ''}
    `;
    const [sizingSummaryResult]: any = await db.query(sizingSummaryQuery);

    let warpDhotieDetailsQuery = `
        SELECT SWD.*
        FROM sizing_warp_details SWD 
        WHERE SWD.SizingId = ${actualSizingId} ${lId > 0 ? `AND SWD.LoomId = ${lId}` : ''}
    `;
    const [warpDhotieDetailsResult]: any = await db.query(warpDhotieDetailsQuery);

    const [shortageRows]: any = await db.query(
        `SELECT ShortageId, WarpId, COALESCE(Type, 'Shortage') AS Type, DATE_FORMAT(ShortageDate, '%Y-%m-%d') AS ShortageDate, Shortage, Note
         FROM warp_shortages
         WHERE SizingId = ? ${lId > 0 ? 'AND LoomId = ?' : ''}
         ORDER BY ShortageDate ASC, ShortageId ASC`,
        lId > 0 ? [actualSizingId, lId] : [actualSizingId]
    );
    const shortagesByWarp: Record<number, any[]> = {};
    for (const sr of shortageRows || []) {
        const wId = Number(sr.WarpId);
        if (!shortagesByWarp[wId]) shortagesByWarp[wId] = [];
        shortagesByWarp[wId].push({
            ShortageId: sr.ShortageId,
            Type: sr.Type || 'Shortage',
            ShortageDate: sr.ShortageDate || '',
            Shortage: Number(sr.Shortage) || 0,
            Note: sr.Note || '',
        });
    }
    const enrichedWarpDetails = (warpDhotieDetailsResult || []).map((w: any) => {
        const list = shortagesByWarp[Number(w.WarpId)] || (Number(w.Shortage) > 0 ? [{ ShortageDate: '', Shortage: Number(w.Shortage), Note: '' }] : []);
        return { ...w, shortages: list };
    });

    const [
        [weftRows],
        [metaRows],
    ]: any = await Promise.all([
        db.query(
            `SELECT LoomEntryId, DATE_FORMAT(Date, '%Y-%m-%d') AS Date, Type, Weight, Details AS Notes
             FROM loom_entries
             WHERE SizingId = ? ${lId > 0 ? 'AND LoomId = ?' : ''}
             ORDER BY Date ASC, LoomEntryId ASC`,
            lId > 0 ? [actualSizingId, lId] : [actualSizingId]
        ),
        lId > 0
            ? db.query(
                `SELECT BabbinRatePer100m, BabbinWeight FROM warp_summary_meta WHERE SizingId = ? AND LoomId = ?`,
                [actualSizingId, lId]
            )
            : Promise.resolve([[]]),
    ]);

    const meta = metaRows && metaRows.length > 0 ? metaRows[0] : null;
    const totalMetersNum = Number(firstRow.TotalMeters) || 0;
    const defaultRate = meta ? Number(meta.BabbinRatePer100m || 0) : 0.015;
    const defaultBabbinWeight = meta
        ? Number(meta.BabbinWeight || 0)
        : Number((totalMetersNum * defaultRate).toFixed(2));

    let data = {
        InvoiceDate: firstRow.InvoiceDate || null,
        SizingId: firstRow.SizingId || sId,
        Color: firstRow.Color || '',
        LoomId: firstRow.LoomId || lId,
        LoomName: firstRow.LoomName || '',
        TotalWarps: Number(firstRow.TotalWarps) || 0,
        RunningWarps: Number(firstRow.RunningWarps) || 0,
        CompletedWarps: Number(firstRow.CompletedWarps) || 0,
        PendingWarps: Number(firstRow.PendingWarps) || 0,
        TotalWeight: firstRow.TotalWeight || 0,
        TotalMeters: firstRow.TotalMeters || 0,
        TotalShortage: Number(firstRow.TotalShortage) || 0,
        TotalDamage: Number(firstRow.TotalDamage) || 0,
        DhotiMeter: Number(firstRow.DhotiMeter) || 0,
        BabbinRatePer100m: defaultRate,
        BabbinWeight: defaultBabbinWeight,
        hasSavedBabbinMeta: !!meta,
        IsCompleted: sizingSummaryResult.length > 0 ? (sizingSummaryResult[0].IsCompleted ? 1 : 0) : 0,
        warp_detail: enrichedWarpDetails,
        warp_summary_details: sizingSummaryResult || [],
        weft_entries: (weftRows || []).map((r: any) => ({
            LoomEntryId: r.LoomEntryId,
            Date: r.Date || '',
            Type: r.Type || 'Weft',
            Weight: Number(r.Weight) || 0,
            Notes: r.Notes || '',
        })),
    };

    return data;
};

export const updateWarpSummary = async (summaryData: any) => {
    await ensureWarpWeftSchema();
    const { SizingId, LoomId, warp_summary_details, IsCompleted } = summaryData;

    // 1. Get existing DcIds for this SizingId and LoomId
    const [existingRows]: any = await db.query(
        "SELECT DcId FROM sizing_summary_details WHERE SizingId = ? AND LoomId = ?",
        [Number(SizingId), Number(LoomId)]
    );
    const existingDcIds = existingRows.map((row: any) => String(row.DcId));

    // 2. Identify DcIds to delete
    const incomingDcIds = warp_summary_details
        .filter((detail: any) => detail.DcId)
        .map((detail: any) => String(detail.DcId));

    const dcIdsToDelete = existingDcIds.filter((id: string) => !incomingDcIds.includes(id));
    if (dcIdsToDelete.length > 0) {
        await db.query(
            "DELETE FROM sizing_summary_details WHERE DcId IN (?)",
            [dcIdsToDelete]
        );
    }

    // Update IsCompleted status for all existing rows for this Sizing and Loom
    await db.query(
        "UPDATE sizing_summary_details SET IsCompleted = ? WHERE SizingId = ? AND LoomId = ?",
        [IsCompleted ? 1 : 0, Number(SizingId), Number(LoomId)]
    );

    // 3. Insert or Update incoming details
    if (warp_summary_details) {
        for (const detail of warp_summary_details) {
            const dcVal = detail.Dc ? Number(detail.Dc) : null;
            const dateVal = detail.Date || null;
            const pieceVal = detail.Piece ? Number(detail.Piece) : null;
            const countVal = detail.Count || null;
            const weightVal = detail.Weight || null;
            const warpIdVal = detail.WarpId ? Number(detail.WarpId) : null;

            if (detail.DcId) {
                await db.query(
                    "UPDATE sizing_summary_details SET Dc=?, Date=?, Piece=?, Count=?, Weight=?, WarpId=? WHERE DcId=?",
                    [dcVal, dateVal, pieceVal, countVal, weightVal, warpIdVal, Number(detail.DcId)]
                );
            } else {
                await db.query(
                    "INSERT INTO sizing_summary_details (SizingId, LoomId, WarpId, Dc, Date, Piece, Count, Weight, IsCompleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [Number(SizingId), Number(LoomId), warpIdVal, dcVal, dateVal, pieceVal, countVal, weightVal, IsCompleted ? 1 : 0]
                );
            }
        }
    }

    // 4. Update CompletedDate, StartDate, and LoomNumber for individual warps if provided
    if (summaryData.warp_detail && Array.isArray(summaryData.warp_detail)) {
        for (const w of summaryData.warp_detail) {
            if (w.WarpId) {
                const compDate = w.CompletedDate ? w.CompletedDate : null;
                const startDate = w.StartDate ? w.StartDate : null;
                const warpIdNum = Number(w.WarpId);
                const loomNo = w.LoomNumber || null;
                let shortageTotal = w.Shortage !== undefined && w.Shortage !== null && w.Shortage !== '' ? Number(w.Shortage) : 0;
                let damageTotal = w.Damage !== undefined && w.Damage !== null && w.Damage !== '' ? Number(w.Damage) : 0;
                if (Array.isArray(w.shortages)) {
                    await db.query("DELETE FROM warp_shortages WHERE WarpId = ?", [warpIdNum]);
                    shortageTotal = 0;
                    damageTotal = 0;
                    for (const s of w.shortages) {
                        const sVal = Number(s.Shortage) || 0;
                        const sType = s.Type === 'Damage' ? 'Damage' : 'Shortage';
                        if (sVal > 0) {
                            if (sType === 'Damage') damageTotal += sVal;
                            else shortageTotal += sVal;
                            await db.query(
                                "INSERT INTO warp_shortages (WarpId, SizingId, LoomId, Type, ShortageDate, Shortage, Note) VALUES (?, ?, ?, ?, ?, ?, ?)",
                                [warpIdNum, Number(SizingId), Number(LoomId), sType, s.ShortageDate || null, sVal, s.Note || null]
                            );
                        }
                    }
                    shortageTotal = Number(shortageTotal.toFixed(2));
                    damageTotal = Number(damageTotal.toFixed(2));
                }
                await db.query(
                    "UPDATE sizing_warp_details SET CompletedDate = ?, StartDate = ?, LoomNumber = ?, Shortage = ?, Damage = ? WHERE WarpId = ?",
                    [compDate, startDate, loomNo, shortageTotal, damageTotal, warpIdNum]
                );
            }
        }
    }

    // 5. Save Babbin meta & sync Weft / Kuri Cone / Return Cone entries to loom_entries
    if (Number(SizingId) > 0 && Number(LoomId) > 0) {
        if (summaryData.BabbinWeight !== undefined || summaryData.BabbinRatePer100m !== undefined) {
            await db.query(
                `INSERT INTO warp_summary_meta (SizingId, LoomId, BabbinRatePer100m, BabbinWeight)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE BabbinRatePer100m = VALUES(BabbinRatePer100m), BabbinWeight = VALUES(BabbinWeight)`,
                [
                    Number(SizingId),
                    Number(LoomId),
                    Number(summaryData.BabbinRatePer100m ?? 0.015),
                    Number(summaryData.BabbinWeight ?? 0),
                ]
            );
        }

        if (Array.isArray(summaryData.weft_entries)) {
            const [existingWeft]: any = await db.query(
                `SELECT LoomEntryId FROM loom_entries WHERE SizingId = ? AND LoomId = ? AND Type IN ('Weft', 'Kuri Cone', 'Return Cone')`,
                [Number(SizingId), Number(LoomId)]
            );
            const existingIds = (existingWeft || []).map((r: any) => String(r.LoomEntryId));
            const incomingIds = summaryData.weft_entries
                .filter((e: any) => e.LoomEntryId)
                .map((e: any) => String(e.LoomEntryId));
            const idsToDelete = existingIds.filter((id: string) => !incomingIds.includes(id));

            if (idsToDelete.length > 0) {
                await db.query(`DELETE FROM loom_entries WHERE LoomEntryId IN (?)`, [idsToDelete]);
            }

            for (const entry of summaryData.weft_entries) {
                const wt = Number(entry.Weight) || 0;
                if (!entry.Date || wt <= 0) continue;
                const entryType = entry.Type || 'Weft';
                const notes = entry.Notes || '';
                if (entry.LoomEntryId) {
                    await db.query(
                        `UPDATE loom_entries SET Date = ?, Type = ?, Weight = ?, Details = ? WHERE LoomEntryId = ?`,
                        [entry.Date, entryType, wt, notes, Number(entry.LoomEntryId)]
                    );
                } else {
                    await db.query(
                        `INSERT INTO loom_entries (Date, Type, LoomId, SizingId, Details, BabbinCount, Weight) VALUES (?, ?, ?, ?, ?, 0, ?)`,
                        [entry.Date, entryType, Number(LoomId), Number(SizingId), notes, wt]
                    );
                }
            }
        }
    }

    return "Warp summary details updated successfully";
};

export const getWarpDetailsBySizingAndLoomRepo = async (sizingId: any, loomId: any) => {
    const sId = Number(sizingId);
    const lId = Number(loomId);
    if (!sId || isNaN(sId)) return [];

    let query = `
        SELECT SWD.*
        FROM sizing_warp_details SWD
        WHERE SWD.SizingId = ${sId}
    `;
    if (lId && !isNaN(lId) && lId > 0) {
        query += ` AND SWD.LoomId = ${lId} `;
    }

    const [rows]: any = await db.query(query);
    return rows || [];
};
