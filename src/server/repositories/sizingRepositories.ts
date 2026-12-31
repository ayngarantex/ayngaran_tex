import db from '../config/db';
import { ensurePaymentNoteColumn } from './paymentNoteHelper';

const syncWarpWasteToLoomEntries = async (
    conn: any,
    sizingId: number,
    fallbackDate: any,
    invoiceNumber: any
) => {
    const [rows]: any = await conn.query(
        `SELECT
            SWD.LoomId,
            COALESCE(MAX(SWD.DeliveredDate), ?) AS EntryDate,
            ROUND(SUM(COALESCE(SWD.Weight, 0) * COALESCE(NULLIF(SWD.WastePercentage, 0), NULLIF(L.WastePercentage, 0), 2) / 100), 3) AS WasteWeight,
            ROUND(AVG(COALESCE(NULLIF(SWD.WastePercentage, 0), NULLIF(L.WastePercentage, 0), 2)), 2) AS WastePct
         FROM sizing_warp_details SWD
         LEFT JOIN loom_details L ON SWD.LoomId = L.LoomId
         WHERE SWD.SizingId = ?
           AND SWD.LoomId IS NOT NULL
           AND COALESCE(SWD.Weight, 0) > 0
         GROUP BY SWD.LoomId`,
        [fallbackDate || new Date(), sizingId]
    );

    const activeLoomIds = (rows || [])
        .filter((r: any) => Number(r.LoomId) > 0 && (Number(r.WasteWeight) || 0) > 0)
        .map((r: any) => Number(r.LoomId));

    if (activeLoomIds.length > 0) {
        const placeholders = activeLoomIds.map(() => '?').join(',');
        await conn.query(
            `DELETE FROM loom_entries
             WHERE SizingId = ? AND Type = 'Wast Percentage' AND LoomId NOT IN (${placeholders})`,
            [sizingId, ...activeLoomIds]
        );
    } else {
        await conn.query(
            `DELETE FROM loom_entries WHERE SizingId = ? AND Type = 'Wast Percentage'`,
            [sizingId]
        );
    }

    const billPart = invoiceNumber ? ` (Bill #${invoiceNumber})` : '';
    for (const r of rows || []) {
        const lid = Number(r.LoomId);
        const wt = Number(r.WasteWeight) || 0;
        const pct = Number(r.WastePct || 2);
        const entryDate = r.EntryDate || fallbackDate || new Date();
        if (!lid || wt <= 0) continue;

        const details = `Warp Waste (${pct}%)${billPart} - ${sizingId}`;
        const [existing]: any = await conn.query(
            `SELECT LoomEntryId FROM loom_entries WHERE SizingId = ? AND LoomId = ? AND Type = 'Wast Percentage' LIMIT 1`,
            [sizingId, lid]
        );
        if (existing && existing.length > 0) {
            await conn.query(
                `UPDATE loom_entries SET Date = ?, Details = ?, Weight = ? WHERE LoomEntryId = ?`,
                [entryDate, details, wt, existing[0].LoomEntryId]
            );
        } else {
            await conn.query(
                `INSERT INTO loom_entries (Date, Type, LoomId, SizingId, Details, BabbinCount, Weight)
                 VALUES (?, 'Wast Percentage', ?, ?, ?, 0, ?)`,
                [entryDate, lid, sizingId, details, wt]
            );
        }
    }
};

export const getSizings = async (
    search: string | null,
    page: number | null,
    limit: number | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null,
    sortBy: string | null,
    sortOrder: string | null,
) => {
    let sql = `
    SELECT S.*, COALESCE(S.InvoiceAmount, 0) - COALESCE(S.ReceivedAmount, 0) AS BalanceAmount, Sup.Name AS SupplierName, Sup.Name AS SizingName, Sup.GstNumber AS SupplierGstNumber,
           Sup.Agent AS SupplierAgent, Sup.AccountNumber AS SupplierAccountNumber, Sup.Bank AS SupplierBank,
           (SELECT COUNT(*) FROM sizing_warp_details SWD WHERE SWD.SizingId = S.SizingId) AS TotalWarp
    FROM sizing S
    LEFT JOIN suppliers Sup ON S.SupplierId = Sup.SupplierId
    WHERE 1=1
    `;
    let params: any[] = [];

    if (search != null && search !== "") {
        sql += ` AND (
            LOWER(S.InvoiceNumber) LIKE LOWER(?)
            OR LOWER(Sup.Name) LIKE LOWER(?)
            OR LOWER(Sup.GstNumber) LIKE LOWER(?)
        ) `;
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (startDate && endDate) {
        sql += " AND DATE(S.InvoiceDate) BETWEEN ? AND ? ";
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += " AND S.BillType = ? ";
        params.push(billType);
    }

    const direction = (sortOrder && sortOrder.toLowerCase() === 'asc') ? 'ASC' : 'DESC';
    let orderClause = ``;
    if (sortBy) {
        switch (sortBy.toLowerCase()) {
            case 'date':
                orderClause = `ORDER BY S.InvoiceDate ${direction}, S.SizingId DESC`;
                break;
            case 'supplier':
                orderClause = `ORDER BY Sup.Name ${direction}, S.SizingId DESC`;
                break;
            case 'balance':
            case 'status':
                orderClause = `ORDER BY BalanceAmount ${direction}, S.SizingId DESC`;
                break;
        }
    }

    sql += " " + orderClause;

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);

    return rows.map((row: any) => ({
        ...row,
        TotalWarp: Number(row.TotalWarp || 0),
        suppliers: row.SupplierId ? {
            SupplierId: row.SupplierId,
            Name: row.SupplierName,
            GstNumber: row.SupplierGstNumber,
            Adress: row.SupplierAddress,
            State: row.SupplierState,
            Phone: row.SupplierPhone,
            Mobile: row.SupplierMobile,
            Agent: row.SupplierAgent,
            AccountNumber: row.SupplierAccountNumber,
            Bank: row.SupplierBank,
            IfscCode: row.SupplierIfscCode,
            Type: row.SupplierType
        } : null
    }));
};

export const getSizingCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `
    SELECT COUNT(DISTINCT S.SizingId) AS total
    FROM sizing S
    LEFT JOIN suppliers Sup ON S.SupplierId = Sup.SupplierId
    WHERE 1=1
    `;
    const params: any[] = [];

    if (search != null && search !== "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        sql += ` AND (
            LOWER(S.InvoiceNumber) LIKE LOWER(?)
            OR LOWER(Sup.Name) LIKE LOWER(?)
            OR LOWER(Sup.GstNumber) LIKE LOWER(?)
        ) `;
        params.push(searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        sql += " AND DATE(S.InvoiceDate) BETWEEN ? AND ? ";
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += " AND S.BillType = ? ";
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.total ?? 0;
};

export const getSizingTotal = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `
    SELECT SUM(S.InvoiceAmount) AS totalInvoiceAmount, SUM(S.ReceivedAmount) AS totalReceived
    FROM sizing S
    LEFT JOIN suppliers Sup ON S.SupplierId = Sup.SupplierId
    WHERE 1=1
    `;
    const params: any[] = [];

    if (search != null && search !== "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        sql += ` AND (
            LOWER(S.InvoiceNumber) LIKE LOWER(?)
            OR LOWER(Sup.Name) LIKE LOWER(?)
            OR LOWER(Sup.GstNumber) LIKE LOWER(?)
        ) `;
        params.push(searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        sql += " AND DATE(S.InvoiceDate) BETWEEN ? AND ? ";
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += " AND S.BillType = ? ";
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    const totalInvoiceAmount = Number(rows[0]?.totalInvoiceAmount || 0);
    const totalReceived = Number(rows[0]?.totalReceived || 0);
    const balance = totalInvoiceAmount - totalReceived;

    return {
        totalInvoiceAmount,
        totalReceived,
        balance
    };
};

export const getSizingById = async (id: number) => {
    let sql = `
    SELECT S.*, Sup.Name AS SupplierName, Sup.GstNumber AS SupplierGstNumber
    FROM sizing S
    LEFT JOIN suppliers Sup ON S.SupplierId = Sup.SupplierId
    WHERE S.SizingId = ?
    `;
    const [rows]: any = await db.query(sql, [id]);
    if (rows.length === 0) return null;

    const row = rows[0];

    // Fetch payment details
    const [payments]: any = await db.query("SELECT * FROM sizing_payment_details WHERE SizingId = ?", [id]);

    // Fetch warp details
    const [warps]: any = await db.query("SELECT * FROM sizing_warp_details WHERE SizingId = ?", [id]);

    // Fetch yarn details
    const [yarns]: any = await db.query("SELECT * FROM sizing_yarn_details WHERE SizingId = ?", [id]);

    return {
        ...row,
        suppliers: row.SupplierId ? {
            SupplierId: row.SupplierId,
            Name: row.SupplierName,
            GstNumber: row.SupplierGstNumber,
            Adress: row.SupplierAddress,
            State: row.SupplierState,
            Phone: row.SupplierPhone,
            Mobile: row.SupplierMobile,
            Agent: row.SupplierAgent,
            AccountNumber: row.SupplierAccountNumber,
            Bank: row.SupplierBank,
            IfscCode: row.SupplierIfscCode,
            Type: row.SupplierType
        } : null,
        sizing_payment_details: payments,
        sizing_warp_details: warps,
        sizing_yarn_details: yarns,
        TotalWarp: warps.length
    };
};

export const deleteSizing = async (id: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        // await ensureWarpWasteSchema(conn);

        await conn.query(
            "DELETE FROM sizing_yarn_details WHERE SizingId = ?",
            [id]
        );

        await conn.query(
            "DELETE FROM sizing_warp_details WHERE SizingId = ?",
            [id]
        );

        await conn.query(
            "DELETE FROM sizing_payment_details WHERE SizingId = ?",
            [id]
        );

        const [result]: any = await conn.query(
            "DELETE FROM sizing WHERE SizingId = ?",
            [id]
        );

        await conn.commit();
        return result;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const createSizing = async (
    invoiceData: any,
    products: any[],
    payments: any[],
    sizingYarn: any[]
) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        // await ensureWarpWasteSchema(conn);

        // 1. Insert sizing
        const [sizingRes]: any = await conn.query(
            `INSERT INTO sizing (
                SupplierId, InvoiceNumber, InvoiceDate, WarpType, Color, Meters, YarnId,
                YarnSent, YarnUsed, YarnBalance, Price, BeforeTax, TaxPercentage,
                Cgst, Sgst, Igst, AfterTax, RoundOff, InvoiceAmount, ReceivedAmount, BillType
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                Number(invoiceData.SupplierId) > 0 ? Number(invoiceData.SupplierId) : null,
                invoiceData.InvoiceNumber || null,
                invoiceData.InvoiceDate ? new Date(invoiceData.InvoiceDate) : null,
                invoiceData.WarpType || null,
                invoiceData.Color || null,
                invoiceData.Meters || 0,
                invoiceData.YarnId || null,
                invoiceData.YarnSent || 0,
                invoiceData.YarnUsed || 0,
                invoiceData.YarnBalance || 0,
                invoiceData.Price || null,
                invoiceData.BeforeTax || 0,
                invoiceData.TaxPercentage || 0,
                invoiceData.Cgst || 0,
                invoiceData.Sgst || 0,
                invoiceData.Igst || 0,
                invoiceData.AfterTax || 0,
                invoiceData.RoundOff || null,
                invoiceData.InvoiceAmount || 0,
                invoiceData.ReceivedAmount || 0,
                invoiceData.BillType || 0,
            ]
        );

        const sizingId = sizingRes.insertId;

        // 2. Insert products (warp details)
        for (const p of products) {
            const wageVal = (p.wageRate !== undefined && p.wageRate !== null && p.wageRate !== '')
                ? parseFloat(String(p.wageRate))
                : null;
            const dhotiMeterVal = (p.dhotiMeter !== undefined && p.dhotiMeter !== null && p.dhotiMeter !== '')
                ? parseFloat(String(p.dhotiMeter))
                : 0.00;
            const wastePctVal = (p.wastePercentage !== undefined && p.wastePercentage !== null && p.wastePercentage !== '')
                ? parseFloat(String(p.wastePercentage))
                : null;

            await conn.query(
                `INSERT INTO sizing_warp_details (
                    SizingId, Meters, Color, DeliveredDate, Price, Weight, LoomId, WageRate, DhotiMeter, WastePercentage
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    sizingId,
                    p.meters || 0,
                    p.color || null,
                    p.date ? new Date(p.date) : null,
                    p.price ? parseFloat(String(p.price)) : null,
                    p.weight ? parseFloat(String(p.weight)) : null,
                    p.loomId ? parseInt(p.loomId) : null,
                    wageVal,
                    dhotiMeterVal,
                    wastePctVal
                ]
            );

            if (wageVal !== null && wageVal > 0) {
                await conn.query(
                    `INSERT INTO warp_wage_rates (SizingId, WageRate) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE WageRate = VALUES(WageRate)`,
                    [sizingId, wageVal]
                );
            }
        }

        // 3. Insert sizingYarn (yarn details)
        for (const sy of sizingYarn) {
            await conn.query(
                `INSERT INTO sizing_yarn_details (
                    SizingId, Color, YarnSent, YarnUsed, YarnBalance
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    sizingId,
                    sy.color || null,
                    sy.yarnSent || 0,
                    sy.yarnUsed || 0,
                    sy.yarnBalance || 0
                ]
            );
        }

        // 4. Insert payments (payment details)
        for (const pay of payments) {
            await conn.query(
                `INSERT INTO sizing_payment_details (
                    SizingId, Date, Amount, Type, ReceivedBy
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    sizingId,
                    pay.date ? new Date(pay.date) : null,
                    pay.amount || null,
                    pay.type || null,
                    pay.to || null
                ]
            );
        }

        await syncWarpWasteToLoomEntries(conn, sizingId, invoiceData.InvoiceDate, invoiceData.InvoiceNumber);

        await conn.commit();
        return { SizingId: sizingId };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const updateSizing = async (
    invoiceData: any,
    products: any[],
    payments: any[],
    sizingYarn: any[]
) => {
    const conn = await db.getConnection();
    const sizingId = Number(invoiceData.SizingId);
    try {
        await conn.beginTransaction();
        // await ensureWarpWasteSchema(conn);

        // 1. Wipe old yarn and payment details
        await conn.query("DELETE FROM sizing_yarn_details WHERE SizingId = ?", [sizingId]);
        await conn.query("DELETE FROM sizing_payment_details WHERE SizingId = ?", [sizingId]);

        // 2. Fetch existing warp details to find which ones to delete
        const [existingWarps]: any = await conn.query(
            "SELECT WarpId FROM sizing_warp_details WHERE SizingId = ?",
            [sizingId]
        );
        const existingWarpIds = existingWarps.map((w: any) => w.WarpId);
        const incomingWarpIds = products.filter((p: any) => p.warpId).map((p: any) => Number(p.warpId));

        const toRemove = existingWarpIds.filter((id: number) => !incomingWarpIds.includes(id));

        for (const warpId of toRemove) {
            const [used]: any = await conn.query(
                "SELECT DcId FROM warp_dc_details WHERE WarpId = ? LIMIT 1",
                [warpId]
            );
            if (used.length === 0) {
                await conn.query("DELETE FROM sizing_warp_details WHERE WarpId = ?", [warpId]);
            } else {
                console.log(`Warp ${warpId} is used in warp_dc_details, skipping delete`);
            }
        }

        // 3. Update or Insert products (warp details)
        for (const p of products) {
            const wageVal = (p.wageRate !== undefined && p.wageRate !== null && p.wageRate !== '')
                ? parseFloat(String(p.wageRate))
                : null;
            const dhotiMeterVal = (p.dhotiMeter !== undefined && p.dhotiMeter !== null && p.dhotiMeter !== '')
                ? parseFloat(String(p.dhotiMeter))
                : 0.00;
            const wastePctVal = (p.wastePercentage !== undefined && p.wastePercentage !== null && p.wastePercentage !== '')
                ? parseFloat(String(p.wastePercentage))
                : null;

            if (p.warpId) {
                await conn.query(
                    `UPDATE sizing_warp_details SET
                        Meters = ?, Color = ?, DeliveredDate = ?, Price = ?, Weight = ?, LoomId = ?, WageRate = ?, DhotiMeter = ?, WastePercentage = ?
                     WHERE WarpId = ?`,
                    [
                        p.meters || 0,
                        p.color || null,
                        p.date ? new Date(p.date) : null,
                        p.price ? parseFloat(String(p.price)) : null,
                        p.weight ? parseFloat(String(p.weight)) : null,
                        p.loomId ? parseInt(p.loomId) : null,
                        wageVal,
                        dhotiMeterVal,
                        wastePctVal,
                        Number(p.warpId)
                    ]
                );
            } else {
                await conn.query(
                    `INSERT INTO sizing_warp_details (
                        SizingId, Meters, Color, DeliveredDate, Price, Weight, LoomId, WageRate, DhotiMeter, WastePercentage
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        sizingId,
                        p.meters || 0,
                        p.color || null,
                        p.date ? new Date(p.date) : null,
                        p.price ? parseFloat(String(p.price)) : null,
                        p.weight ? parseFloat(String(p.weight)) : null,
                        p.loomId ? parseInt(p.loomId) : null,
                        wageVal,
                        dhotiMeterVal,
                        wastePctVal
                    ]
                );
            }

            if (wageVal !== null && wageVal > 0) {
                await conn.query(
                    `INSERT INTO warp_wage_rates (SizingId, WageRate) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE WageRate = VALUES(WageRate)`,
                    [sizingId, wageVal]
                );
            }
        }

        // 4. Insert new yarn details
        for (const sy of sizingYarn) {
            await conn.query(
                `INSERT INTO sizing_yarn_details (
                    SizingId, Color, YarnSent, YarnUsed, YarnBalance
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    sizingId,
                    sy.color || null,
                    sy.yarnSent || 0,
                    sy.yarnUsed || 0,
                    sy.yarnBalance || 0
                ]
            );
        }

        // 5. Insert new payment details
        for (const pay of payments) {
            await conn.query(
                `INSERT INTO sizing_payment_details (
                    SizingId, Date, Amount, Type, ReceivedBy
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    sizingId,
                    pay.date ? new Date(pay.date) : null,
                    pay.amount || null,
                    pay.type || null,
                    pay.to || null
                ]
            );
        }

        // 6. Update main sizing record
        await conn.query(
            `UPDATE sizing SET
                SupplierId = ?, InvoiceNumber = ?, InvoiceDate = ?, WarpType = ?, Color = ?, Meters = ?, YarnId = ?,
                YarnSent = ?, YarnUsed = ?, YarnBalance = ?, Price = ?, BeforeTax = ?, TaxPercentage = ?,
                Cgst = ?, Sgst = ?, Igst = ?, AfterTax = ?, RoundOff = ?, InvoiceAmount = ?, ReceivedAmount = ?, BillType = ?
             WHERE SizingId = ?`,
            [
                invoiceData.SupplierId || null,
                invoiceData.InvoiceNumber || null,
                invoiceData.InvoiceDate ? new Date(invoiceData.InvoiceDate) : null,
                invoiceData.WarpType || null,
                invoiceData.Color || null,
                invoiceData.Meters || 0,
                invoiceData.YarnId || null,
                invoiceData.YarnSent || 0,
                invoiceData.YarnUsed || 0,
                invoiceData.YarnBalance || 0,
                invoiceData.Price || null,
                invoiceData.BeforeTax || 0,
                invoiceData.TaxPercentage || 0,
                invoiceData.Cgst || 0,
                invoiceData.Sgst || 0,
                invoiceData.Igst || 0,
                invoiceData.AfterTax || 0,
                invoiceData.RoundOff || null,
                invoiceData.InvoiceAmount || 0,
                invoiceData.ReceivedAmount || 0,
                invoiceData.BillType || 0,
                sizingId
            ]
        );

        await syncWarpWasteToLoomEntries(conn, sizingId, invoiceData.InvoiceDate, invoiceData.InvoiceNumber);

        await conn.commit();
        return { SizingId: sizingId };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const updateSizingPaymentsRepo = async (sizingId: any, payments: any[]) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        // await ensureWarpWasteSchema(conn);
        const sId = Number(sizingId);

        await conn.query(
            "DELETE FROM sizing_payment_details WHERE SizingId = ?",
            [sId]
        );

        let totalReceived = 0;
        if (payments && payments.length > 0) {
            for (const item of payments) {
                if (item.date && item.date !== 'date') {
                    const amountNum = Number(item.amount || 0);
                    totalReceived += amountNum;
                    await conn.query(
                        `INSERT INTO sizing_payment_details (SizingId, Date, Amount, Type, ReceivedBy) VALUES (?, ?, ?, ?, ?)`,
                        [sId, item.date ? new Date(item.date) : null, amountNum, item.type || '', item.to || item.ReceivedBy || '']
                    );
                }
            }
        }

        await conn.query(
            "UPDATE sizing SET ReceivedAmount = ? WHERE SizingId = ?",
            [Number(totalReceived.toFixed(2)), sId]
        );

        await conn.commit();
        return true;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const getUnpaidSizings = async (supplierId: number, billType?: string | null) => {
    let query = `
        SELECT S.SizingId, S.InvoiceNumber, S.InvoiceDate, S.InvoiceAmount, S.ReceivedAmount, S.BillType
        FROM sizing S
        WHERE S.SupplierId = ?
          AND (S.InvoiceAmount - S.ReceivedAmount) > 0.01
    `;
    const params: any[] = [Number(supplierId)];

    if (billType) {
        query += ` AND S.BillType = ?`;
        params.push(billType);
    }

    query += ` ORDER BY S.InvoiceDate ASC, S.SizingId ASC`;

    const [rows]: any = await db.query(query, params);

    return (rows || []).map((szg: any) => {
        const invAmount = Number(szg.InvoiceAmount || 0);
        const paidAmount = Number(szg.ReceivedAmount || 0);
        const balanceDue = Number(Math.max(0, invAmount - paidAmount).toFixed(2));
        return {
            BillId: szg.SizingId,
            SizingId: szg.SizingId,
            InvoiceNumber: szg.InvoiceNumber,
            InvoiceDate: szg.InvoiceDate,
            InvoiceAmount: invAmount,
            PaidAmount: paidAmount,
            BalanceDue: balanceDue,
            BillType: szg.BillType,
            Category: 'sizing'
        };
    });
};

export const processSizingLumpSumPaymentRepo = async (data: {
    supplierId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    paymentTo: string;
    billType?: string | null;
    selectedSizingIds?: number[];
    selectedBillIds?: number[];
    note?: string;
}) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        // await ensureWarpWasteSchema(conn);
        await ensurePaymentNoteColumn(conn, 'sizing_payment_details');

        const supId = Number(data.supplierId);
        let lumpSumRemaining = Number(data.amount);
        const pDate = data.paymentDate;
        const pType = data.paymentType || 'Bank';
        const pTo = data.paymentTo || 'Prakash';
        const pNote = data.note?.trim() || null;

        if (isNaN(lumpSumRemaining) || lumpSumRemaining <= 0) {
            throw new Error("Invalid payment amount");
        }

        let query = `
            SELECT S.SizingId, S.InvoiceNumber, S.InvoiceDate, S.InvoiceAmount, S.ReceivedAmount, S.BillType
            FROM sizing S
            WHERE S.SupplierId = ?
              AND (S.InvoiceAmount - S.ReceivedAmount) > 0.01
        `;
        const params: any[] = [supId];

        if (data.billType) {
            query += ` AND S.BillType = ?`;
            params.push(data.billType);
        }

        query += ` ORDER BY S.InvoiceDate ASC, S.SizingId ASC`;

        const [sizings]: any = await conn.query(query, params);

        if (!sizings || sizings.length === 0) {
            await conn.rollback();
            return {
                success: false,
                message: "No pending unpaid sizing bills found for this supplier."
            };
        }

        let targetSizings = sizings;
        const selectedIds = data.selectedSizingIds || data.selectedBillIds;
        if (selectedIds && selectedIds.length > 0) {
            const selectedSet = new Set(selectedIds.map(Number));
            targetSizings = sizings.filter((s: any) => selectedSet.has(Number(s.SizingId)));
            if (targetSizings.length === 0) {
                await conn.rollback();
                return {
                    success: false,
                    message: "None of the selected sizing bills have an outstanding balance."
                };
            }
        }

        const allocatedSizings: any[] = [];
        let totalAllocated = 0;

        for (const siz of targetSizings) {
            if (lumpSumRemaining <= 0.001) break;

            const invAmount = Number(siz.InvoiceAmount || 0);
            const recAmount = Number(siz.ReceivedAmount || 0);
            const pendingBalance = Math.max(0, invAmount - recAmount);

            if (pendingBalance <= 0.001) continue;

            const payForThisSiz = Math.min(lumpSumRemaining, pendingBalance);
            const newRecTotal = Number((recAmount + payForThisSiz).toFixed(2));

            await conn.query(
                `INSERT INTO sizing_payment_details (SizingId, Date, Amount, Type, ReceivedBy, Note) VALUES (?, ?, ?, ?, ?, ?)`,
                [siz.SizingId, pDate ? new Date(pDate) : null, Number(payForThisSiz.toFixed(2)), pType, pTo, pNote]
            );

            await conn.query(
                `UPDATE sizing SET ReceivedAmount = ? WHERE SizingId = ?`,
                [newRecTotal, siz.SizingId]
            );

            lumpSumRemaining = Number((lumpSumRemaining - payForThisSiz).toFixed(2));
            totalAllocated += payForThisSiz;

            allocatedSizings.push({
                SizingId: siz.SizingId,
                InvoiceNumber: siz.InvoiceNumber,
                InvoiceDate: siz.InvoiceDate,
                PaidAmount: Number(payForThisSiz.toFixed(2)),
                RemainingBalance: Number(Math.max(0, invAmount - newRecTotal).toFixed(2))
            });
        }

        await conn.commit();

        return {
            success: true,
            totalAllocated: Number(totalAllocated.toFixed(2)),
            excessRemaining: Number(lumpSumRemaining.toFixed(2)),
            allocatedCount: allocatedSizings.length,
            allocatedInvoices: allocatedSizings
        };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};


