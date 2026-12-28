import db from '../config/db';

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
    const { LoomName, LoomType, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter } = loomData;

    const [result]: any = await db.query(
        "INSERT INTO loom_details (LoomName, LoomType, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter) VALUES (?, ?, ?, ? ?, ?,, ?, ?)",
        [LoomName, LoomType, Address, ContactNumber, Count, Number(WageRate) || 0, Number(OpeningBalance), Number(DhotiMeter) || 0]
    );
    return result;
};

export const updateLoom = async (loomData: any) => {
    const { LoomId, LoomType, LoomName, Address, ContactNumber, Count, WageRate, OpeningBalance, DhotiMeter } = loomData;

    const [result]: any = await db.query(
        "UPDATE loom_details SET LoomName = ?, LoomType = ? , Address = ?, ContactNumber = ?, Count = ?, WageRate = ?, OpeningBalance = ?, DhotiMeter = ? WHERE LoomId = ?",
        [LoomName, LoomType, Address, ContactNumber, Count, Number(WageRate) || 0, Number(OpeningBalance) || 0, Number(DhotiMeter), LoomId]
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