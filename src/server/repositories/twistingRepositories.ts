import db from '../config/db';

let schemaEnsured = false;

export const ensureTwistingSchema = async () => {
    if (schemaEnsured) return;

    await db.query(`
        CREATE TABLE IF NOT EXISTS twisting_lots (
            LotId INT AUTO_INCREMENT PRIMARY KEY,
            SupplierId INT NOT NULL,
            LotName VARCHAR(100) NOT NULL,
            YarnCount VARCHAR(100) NULL,
            Status VARCHAR(20) NOT NULL DEFAULT 'Active',
            StartDate DATE NULL,
            EndDate DATE NULL,
            Note TEXT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS twisting_inward (
            TwistingId INT AUTO_INCREMENT PRIMARY KEY,
            SupplierId INT NOT NULL,
            LotId INT NULL DEFAULT NULL,
            InwardDate DATE NOT NULL,
            DcNumber VARCHAR(100) NULL,
            YarnType VARCHAR(255) NULL,
            Bags DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
            Weight DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
            WastagePercentage DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
            Note TEXT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS twisting_penalties (
            PenaltyId INT AUTO_INCREMENT PRIMARY KEY,
            SupplierId INT NOT NULL,
            LotId INT NULL DEFAULT NULL,
            PenaltyDate DATE NOT NULL,
            ShortageKg DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
            RatePerKg DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
            PenaltyAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
            Note TEXT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    try {
        const [lotCols]: any = await db.query(`SHOW COLUMNS FROM twisting_inward LIKE 'LotId'`);
        if (lotCols.length === 0) {
            await db.query(`ALTER TABLE twisting_inward ADD COLUMN LotId INT NULL DEFAULT NULL`);
        }
    } catch (e) { }

    try {
        const [invLotCols]: any = await db.query(`SHOW COLUMNS FROM invoice LIKE 'TwistingLotId'`);
        if (invLotCols.length === 0) {
            await db.query(`ALTER TABLE invoice ADD COLUMN TwistingLotId INT NULL DEFAULT NULL`);
        }
    } catch (e) { }

    try {
        const [bagsCols]: any = await db.query(`SHOW COLUMNS FROM twisting_inward LIKE 'Bags'`);
        if (bagsCols.length > 0 && String(bagsCols[0].Type || '').toLowerCase().startsWith('int')) {
            await db.query(`ALTER TABLE twisting_inward MODIFY COLUMN Bags DECIMAL(12, 2) NOT NULL DEFAULT 0.00`);
        }
    } catch (e) { }

    try {
        const [linkedCols]: any = await db.query(`SHOW COLUMNS FROM suppliers LIKE 'LinkedCustomerId'`);
        if (linkedCols.length === 0) {
            await db.query(`ALTER TABLE suppliers ADD COLUMN LinkedCustomerId INT NULL DEFAULT NULL`);
        }
    } catch (e) { }

    try {
        const [openingCols]: any = await db.query(`SHOW COLUMNS FROM suppliers LIKE 'TwistingOpeningKg'`);
        if (openingCols.length === 0) {
            await db.query(`ALTER TABLE suppliers ADD COLUMN TwistingOpeningKg DECIMAL(12, 2) NOT NULL DEFAULT 0.00`);
        }
    } catch (e) { }

    schemaEnsured = true;
};

export const getTwistingLots = async (supplierId: number | null = null) => {
    await ensureTwistingSchema();
    let sql = `
        SELECT
            L.LotId,
            L.SupplierId,
            L.LotName,
            L.YarnCount,
            L.Status,
            DATE_FORMAT(L.StartDate, '%Y-%m-%d') AS StartDate,
            DATE_FORMAT(L.EndDate, '%Y-%m-%d') AS EndDate,
            L.Note,
            (SELECT COUNT(*) FROM twisting_inward TI WHERE TI.LotId = L.LotId) AS InwardCount
        FROM twisting_lots L
    `;
    const params: any[] = [];
    if (supplierId) {
        sql += ` WHERE L.SupplierId = ?`;
        params.push(Number(supplierId));
    }
    sql += ` ORDER BY CASE WHEN L.Status = 'Active' THEN 0 ELSE 1 END, L.LotId DESC`;
    const [rows]: any = await db.query(sql, params);
    return (rows || []).map((r: any) => ({
        ...r,
        InwardCount: Number(r.InwardCount) || 0,
    }));
};

export const getTwistingLotsByCustomerId = async (customerId: number) => {
    await ensureTwistingSchema();
    if (!customerId) return [];
    const [rows]: any = await db.query(
        `SELECT
            L.LotId,
            L.SupplierId,
            S.Name AS SupplierName,
            L.LotName,
            L.YarnCount,
            L.Status,
            DATE_FORMAT(L.StartDate, '%Y-%m-%d') AS StartDate,
            DATE_FORMAT(L.EndDate, '%Y-%m-%d') AS EndDate
         FROM twisting_lots L
         JOIN suppliers S ON L.SupplierId = S.SupplierId
         WHERE S.LinkedCustomerId = ?
         ORDER BY CASE WHEN L.Status = 'Active' THEN 0 ELSE 1 END, L.LotId DESC`,
        [Number(customerId)]
    );
    return rows || [];
};

export const createTwistingLot = async (data: {
    SupplierId: number;
    LotName: string;
    YarnCount?: string;
    StartDate?: string;
    Note?: string;
}) => {
    await ensureTwistingSchema();
    const [result]: any = await db.query(
        `INSERT INTO twisting_lots (SupplierId, LotName, YarnCount, Status, StartDate, Note)
         VALUES (?, ?, ?, 'Active', ?, ?)`,
        [
            Number(data.SupplierId),
            data.LotName.trim(),
            data.YarnCount?.trim() || null,
            data.StartDate || null,
            data.Note?.trim() || null,
        ]
    );
    return {
        LotId: result.insertId,
        SupplierId: Number(data.SupplierId),
        LotName: data.LotName.trim(),
        YarnCount: data.YarnCount?.trim() || null,
        Status: 'Active',
        StartDate: data.StartDate || null,
        EndDate: null,
        Note: data.Note?.trim() || null,
    };
};

export const updateTwistingLotStatus = async (
    lotId: number,
    status: 'Active' | 'Completed',
    endDate: string | null = null
) => {
    await ensureTwistingSchema();
    await db.query(
        `UPDATE twisting_lots SET Status = ?, EndDate = ? WHERE LotId = ?`,
        [status, status === 'Completed' ? (endDate || new Date().toISOString().split('T')[0]) : null, Number(lotId)]
    );
    return true;
};

export const updateTwistingLot = async (
    lotId: number,
    data: { LotName: string; YarnCount?: string; Note?: string }
) => {
    await ensureTwistingSchema();
    await db.query(
        `UPDATE twisting_lots SET LotName = ?, YarnCount = ?, Note = ? WHERE LotId = ?`,
        [data.LotName.trim(), data.YarnCount?.trim() || null, data.Note?.trim() || null, Number(lotId)]
    );
    return true;
};

export const deleteTwistingLot = async (lotId: number) => {
    await ensureTwistingSchema();
    const [cntRows]: any = await db.query(
        `SELECT COUNT(*) AS cnt FROM twisting_inward WHERE LotId = ?`,
        [Number(lotId)]
    );
    const cnt = Number(cntRows?.[0]?.cnt || 0);
    if (cnt > 0) {
        throw new Error('Cannot delete lot because it is already assigned to twisting inward entries.');
    }
    const [result]: any = await db.query(
        `DELETE FROM twisting_lots WHERE LotId = ?`,
        [Number(lotId)]
    );
    return result.affectedRows;
};

export const getTwistingInwards = async (
    search: string | null = null,
    supplierId: number | null = null,
    startDate: string | null = null,
    endDate: string | null = null,
    lotId: number | null = null
) => {
    await ensureTwistingSchema();

    let sql = `
        SELECT 
            T.TwistingId,
            T.SupplierId,
            T.LotId,
            L.LotName,
            L.YarnCount AS LotYarnCount,
            L.Status AS LotStatus,
            S.Name AS SupplierName,
            S.LinkedCustomerId,
            DATE_FORMAT(T.InwardDate, '%Y-%m-%d') AS InwardDate,
            T.DcNumber,
            T.YarnType,
            T.Bags,
            ROUND(COALESCE(T.Weight, 0), 2) AS Weight,
            ROUND(COALESCE(T.WastagePercentage, 0), 2) AS WastagePercentage,
            T.Note,
            T.CreatedAt
        FROM twisting_inward T
        LEFT JOIN suppliers S ON T.SupplierId = S.SupplierId
        LEFT JOIN twisting_lots L ON T.LotId = L.LotId
        WHERE 1=1
    `;
    const params: any[] = [];

    if (supplierId) {
        sql += ` AND T.SupplierId = ?`;
        params.push(Number(supplierId));
    }

    if (lotId) {
        sql += ` AND T.LotId = ?`;
        params.push(Number(lotId));
    }

    if (startDate && endDate) {
        sql += ` AND DATE(T.InwardDate) BETWEEN ? AND ?`;
        params.push(startDate, endDate);
    }

    if (search && search.trim() !== '') {
        const q = `%${search.trim().toLowerCase()}%`;
        sql += ` AND (LOWER(COALESCE(S.Name, '')) LIKE ? OR LOWER(COALESCE(L.LotName, '')) LIKE ? OR LOWER(COALESCE(L.YarnCount, '')) LIKE ? OR LOWER(COALESCE(T.DcNumber, '')) LIKE ? OR LOWER(COALESCE(T.YarnType, '')) LIKE ? OR LOWER(COALESCE(T.Note, '')) LIKE ?)`;
        params.push(q, q, q, q, q, q);
    }

    sql += ` ORDER BY T.InwardDate DESC, T.TwistingId DESC`;

    const [rows]: any = await db.query(sql, params);
    return (rows || []).map((r: any) => ({
        ...r,
        Bags: Number(r.Bags) || 0,
        Weight: Number(r.Weight) || 0,
        WastagePercentage: Number(r.WastagePercentage) || 0,
    }));
};

export const getTwistingListSummary = async (
    search: string | null = null,
    supplierId: number | null = null,
    startDate: string | null = null,
    endDate: string | null = null,
    lotId: number | null = null
) => {
    await ensureTwistingSchema();

    const inwards = await getTwistingInwards(search, supplierId, startDate, endDate, lotId);
    const totalReceivedKg = inwards.reduce((sum: number, r: any) => sum + (Number(r.Weight) || 0), 0);
    const totalWastageKg = inwards.reduce((sum: number, r: any) => {
        const wt = Number(r.Weight) || 0;
        const pct = Number(r.WastagePercentage) || 0;
        return sum + (wt * pct) / 100;
    }, 0);

    // Determine relevant suppliers & lots for returned/penalty calculations
    const supplierIds = new Set<number>();
    if (supplierId) {
        supplierIds.add(Number(supplierId));
    } else {
        for (const r of inwards) {
            if (r.SupplierId) supplierIds.add(Number(r.SupplierId));
        }
    }

    let totalOpeningKg = 0;
    let totalReturnedKg = 0;
    let totalPenaltyKg = 0;

    if (supplierIds.size > 0) {
        const supArr = Array.from(supplierIds);
        const placeholders = supArr.map(() => '?').join(',');

        const [supRows]: any = await db.query(
            `SELECT SupplierId, LinkedCustomerId, COALESCE(TwistingOpeningKg, 0) AS TwistingOpeningKg
             FROM suppliers
             WHERE SupplierId IN (${placeholders})`,
            supArr
        );

        if (!lotId && !(startDate && endDate)) {
            totalOpeningKg = (supRows || []).reduce(
                (sum: number, s: any) => sum + (Number(s.TwistingOpeningKg) || 0),
                0
            );
        }

        const linkedCustIds = (supRows || [])
            .map((s: any) => (s.LinkedCustomerId ? Number(s.LinkedCustomerId) : 0))
            .filter((id: number) => id > 0);

        if (linkedCustIds.length > 0) {
            const custPlaceholders = linkedCustIds.map(() => '?').join(',');
            let invSql = `
                SELECT COALESCE(SUM(COALESCE(ID.Quantity, 0)), 0) AS ReturnedKg
                FROM invoice I
                JOIN invoice_details ID ON I.InvoiceId = ID.InvoiceId
                WHERE I.CustomerId IN (${custPlaceholders})
                  AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) = 'job work'
                  AND COALESCE(I.IsCancel, 0) = 0
            `;
            const invParams: any[] = [...linkedCustIds];
            if (lotId) {
                invSql += ` AND I.TwistingLotId = ?`;
                invParams.push(Number(lotId));
            }
            if (startDate && endDate) {
                invSql += ` AND DATE(I.InvoiceDate) BETWEEN ? AND ?`;
                invParams.push(startDate, endDate);
            }
            const [invRes]: any = await db.query(invSql, invParams);
            totalReturnedKg = Number(invRes?.[0]?.ReturnedKg) || 0;
        }

        let penSql = `
            SELECT COALESCE(SUM(COALESCE(ShortageKg, 0)), 0) AS PenaltyKg
            FROM twisting_penalties
            WHERE SupplierId IN (${placeholders})
        `;
        const penParams: any[] = [...supArr];
        if (lotId) {
            penSql += ` AND LotId = ?`;
            penParams.push(Number(lotId));
        }
        if (startDate && endDate) {
            penSql += ` AND DATE(PenaltyDate) BETWEEN ? AND ?`;
            penParams.push(startDate, endDate);
        }
        const [penRes]: any = await db.query(penSql, penParams);
        totalPenaltyKg = Number(penRes?.[0]?.PenaltyKg) || 0;
    }

    const totalPendingKg = totalOpeningKg + totalReceivedKg - totalWastageKg - totalReturnedKg - totalPenaltyKg;

    return {
        totalReceivedKg: Number(totalReceivedKg.toFixed(2)),
        totalWastageKg: Number(totalWastageKg.toFixed(2)),
        totalReturnedKg: Number(totalReturnedKg.toFixed(2)),
        totalPenaltyKg: Number(totalPenaltyKg.toFixed(2)),
        totalPendingKg: Number(totalPendingKg.toFixed(2)),
    };
};

export const createTwistingInward = async (data: {
    SupplierId: number;
    LotId?: number | null;
    InwardDate: string;
    DcNumber?: string;
    YarnType?: string;
    Bags?: number;
    Weight: number;
    WastagePercentage?: number;
    Note?: string;
}) => {
    await ensureTwistingSchema();

    const [result]: any = await db.query(
        `INSERT INTO twisting_inward
         (SupplierId, LotId, InwardDate, DcNumber, YarnType, Bags, Weight, WastagePercentage, Note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            Number(data.SupplierId),
            data.LotId ? Number(data.LotId) : null,
            data.InwardDate,
            data.DcNumber?.trim() || null,
            data.YarnType?.trim() || null,
            Number(data.Bags) || 0,
            Number(data.Weight) || 0,
            Number(data.WastagePercentage) || 0,
            data.Note?.trim() || null,
        ]
    );
    return { TwistingId: result.insertId, ...data };
};

export const updateTwistingInward = async (
    twistingId: number,
    data: {
        SupplierId: number;
        LotId?: number | null;
        InwardDate: string;
        DcNumber?: string;
        YarnType?: string;
        Bags?: number;
        Weight: number;
        WastagePercentage?: number;
        Note?: string;
    }
) => {
    await ensureTwistingSchema();

    await db.query(
        `UPDATE twisting_inward SET
            SupplierId = ?,
            LotId = ?,
            InwardDate = ?,
            DcNumber = ?,
            YarnType = ?,
            Bags = ?,
            Weight = ?,
            WastagePercentage = ?,
            Note = ?
         WHERE TwistingId = ?`,
        [
            Number(data.SupplierId),
            data.LotId ? Number(data.LotId) : null,
            data.InwardDate,
            data.DcNumber?.trim() || null,
            data.YarnType?.trim() || null,
            Number(data.Bags) || 0,
            Number(data.Weight) || 0,
            Number(data.WastagePercentage) || 0,
            data.Note?.trim() || null,
            Number(twistingId),
        ]
    );
    return { TwistingId: twistingId, ...data };
};

export const deleteTwistingInward = async (twistingId: number) => {
    await ensureTwistingSchema();
    const [result]: any = await db.query(
        `DELETE FROM twisting_inward WHERE TwistingId = ?`,
        [Number(twistingId)]
    );
    return result.affectedRows;
};

export const createTwistingPenalty = async (data: {
    SupplierId: number;
    LotId?: number | null;
    PenaltyDate: string;
    ShortageKg?: number;
    RatePerKg?: number;
    PenaltyAmount: number;
    Note?: string;
}) => {
    await ensureTwistingSchema();
    const [result]: any = await db.query(
        `INSERT INTO twisting_penalties
         (SupplierId, LotId, PenaltyDate, ShortageKg, RatePerKg, PenaltyAmount, Note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            Number(data.SupplierId),
            data.LotId ? Number(data.LotId) : null,
            data.PenaltyDate,
            Number(data.ShortageKg) || 0,
            Number(data.RatePerKg) || 0,
            Number(data.PenaltyAmount) || 0,
            data.Note?.trim() || null,
        ]
    );
    return { PenaltyId: result.insertId, ...data };
};

export const deleteTwistingPenalty = async (penaltyId: number) => {
    await ensureTwistingSchema();
    const [result]: any = await db.query(
        `DELETE FROM twisting_penalties WHERE PenaltyId = ?`,
        [Number(penaltyId)]
    );
    return result.affectedRows;
};

export const assignInvoiceToTwistingLot = async (invoiceId: number, lotId: number | null) => {
    await ensureTwistingSchema();
    await db.query(
        `UPDATE invoice SET TwistingLotId = ? WHERE InvoiceId = ?`,
        [lotId ? Number(lotId) : null, Number(invoiceId)]
    );
    return true;
};

export const updateSupplierTwistingConfig = async (
    supplierId: number,
    linkedCustomerId: number | null,
    twistingOpeningKg: number
) => {
    await ensureTwistingSchema();
    await db.query(
        `UPDATE suppliers SET LinkedCustomerId = ?, TwistingOpeningKg = ? WHERE SupplierId = ?`,
        [linkedCustomerId ? Number(linkedCustomerId) : null, Number(twistingOpeningKg) || 0, Number(supplierId)]
    );
    return true;
};

export const createAndLinkCustomerForSupplier = async (supplierId: number) => {
    await ensureTwistingSchema();
    const [supRows]: any = await db.query(`SELECT * FROM suppliers WHERE SupplierId = ?`, [Number(supplierId)]);
    const supplier = supRows[0];
    if (!supplier) {
        throw new Error('Supplier not found');
    }

    if (supplier.LinkedCustomerId) {
        return Number(supplier.LinkedCustomerId);
    }

    const [custResult]: any = await db.query(
        `INSERT INTO customers (CustomerName, GstNumber, State, Phone, Mobile, Address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            supplier.Name || 'Twisting Party',
            supplier.GstNumber || '',
            supplier.State || 'TamilNadu',
            supplier.Phone || '',
            supplier.Mobile || '',
            supplier.Address || '',
        ]
    );
    const newCustomerId = custResult.insertId;

    await db.query(
        `UPDATE suppliers SET LinkedCustomerId = ? WHERE SupplierId = ?`,
        [newCustomerId, Number(supplierId)]
    );

    return newCustomerId;
};

export const getTwistingLedger = async (
    supplierId: number,
    startDate: string | null = null,
    endDate: string | null = null,
    lotId: number | null = null
) => {
    await ensureTwistingSchema();

    const [supRows]: any = await db.query(
        `SELECT S.*, C.CustomerName AS LinkedCustomerName
         FROM suppliers S
         LEFT JOIN customers C ON S.LinkedCustomerId = C.CustomerId
         WHERE S.SupplierId = ?`,
        [Number(supplierId)]
    );
    const supplier = supRows[0] || null;
    if (!supplier) return null;

    const lots = await getTwistingLots(Number(supplierId));
    const linkedCustomerId = supplier.LinkedCustomerId ? Number(supplier.LinkedCustomerId) : null;
    const baseOpeningKg = lotId ? 0 : (Number(supplier.TwistingOpeningKg) || 0);

    // 1. Fetch all twisting inwards for this supplier (optionally filtered by LotId)
    let inwSql = `SELECT 
            TwistingId,
            SupplierId,
            LotId,
            DATE_FORMAT(InwardDate, '%Y-%m-%d') AS InwardDate,
            DcNumber,
            YarnType,
            Bags,
            ROUND(COALESCE(Weight, 0), 2) AS Weight,
            ROUND(COALESCE(WastagePercentage, 0), 2) AS WastagePercentage,
            Note
         FROM twisting_inward
         WHERE SupplierId = ?`;
    const inwParams: any[] = [Number(supplierId)];
    if (lotId) {
        inwSql += ` AND LotId = ?`;
        inwParams.push(Number(lotId));
    }
    inwSql += ` ORDER BY InwardDate ASC, TwistingId ASC`;
    const [allInwards]: any = await db.query(inwSql, inwParams);

    // 2. Fetch all Job Work / Twisting-tagged invoices & payments for the linked customer
    let allJobWorkInvoices: any[] = [];
    let allJobWorkPayments: any[] = [];
    let unlinkedInvoices: any[] = [];

    if (linkedCustomerId) {
        let invSql = `SELECT 
                I.InvoiceId,
                I.InvoiceNumber,
                I.TwistingLotId,
                DATE_FORMAT(I.InvoiceDate, '%Y-%m-%d') AS InvoiceDate,
                I.InvoiceType,
                I.BillType,
                ROUND(COALESCE(I.InvoiceAmount, 0), 2) AS InvoiceAmount,
                ROUND(COALESCE(I.Tds, 0), 2) AS Tds,
                ROUND(COALESCE(I.ReceivedAmount, 0), 2) AS ReceivedAmount,
                COALESCE((
                    SELECT SUM(COALESCE(ID.Quantity, 0))
                    FROM invoice_details ID
                    WHERE ID.InvoiceId = I.InvoiceId
                ), 0) AS DeliveredKg
             FROM invoice I
             WHERE I.CustomerId = ?
               AND (LOWER(TRIM(COALESCE(I.InvoiceType, ''))) = 'job work' OR I.TwistingLotId IS NOT NULL)
               AND COALESCE(I.IsCancel, 0) = 0`;
        const invParams: any[] = [linkedCustomerId];
        if (lotId) {
            invSql += ` AND I.TwistingLotId = ?`;
            invParams.push(Number(lotId));
        }
        invSql += ` ORDER BY I.InvoiceDate ASC, I.InvoiceId ASC`;
        const [invRows]: any = await db.query(invSql, invParams);
        allJobWorkInvoices = invRows || [];

        let paySql = `SELECT 
                PD.InvoiceId,
                I.InvoiceNumber,
                I.BillType,
                DATE_FORMAT(PD.Date, '%Y-%m-%d') AS PaymentDate,
                ROUND(COALESCE(PD.Amount, 0), 2) AS Amount,
                PD.Type AS PaymentType,
                PD.ReceivedBy
             FROM payment_details PD
             JOIN invoice I ON PD.InvoiceId = I.InvoiceId
             WHERE I.CustomerId = ?
               AND (LOWER(TRIM(COALESCE(I.InvoiceType, ''))) = 'job work' OR I.TwistingLotId IS NOT NULL)
               AND COALESCE(I.IsCancel, 0) = 0`;
        const payParams: any[] = [linkedCustomerId];
        if (lotId) {
            paySql += ` AND I.TwistingLotId = ?`;
            payParams.push(Number(lotId));
        }
        paySql += ` ORDER BY PD.Date ASC, PD.InvoiceId ASC`;
        const [payRows]: any = await db.query(paySql, payParams);
        allJobWorkPayments = payRows || [];

        const [unlinkedRows]: any = await db.query(
            `SELECT
                I.InvoiceId,
                I.InvoiceNumber,
                DATE_FORMAT(I.InvoiceDate, '%Y-%m-%d') AS InvoiceDate,
                I.InvoiceType,
                I.BillType,
                ROUND(COALESCE(I.InvoiceAmount, 0), 2) AS InvoiceAmount,
                COALESCE((
                    SELECT SUM(COALESCE(ID.Quantity, 0))
                    FROM invoice_details ID
                    WHERE ID.InvoiceId = I.InvoiceId
                ), 0) AS DeliveredKg
             FROM invoice I
             WHERE I.CustomerId = ?
               AND I.TwistingLotId IS NULL
               AND COALESCE(I.IsCancel, 0) = 0
             ORDER BY I.InvoiceDate DESC, I.InvoiceId DESC`,
            [linkedCustomerId]
        );
        unlinkedInvoices = unlinkedRows || [];
    }

    // 3. Fetch all Shortage Penalties for this supplier (optionally filtered by LotId)
    let penSql = `SELECT
            PenaltyId,
            SupplierId,
            LotId,
            DATE_FORMAT(PenaltyDate, '%Y-%m-%d') AS PenaltyDate,
            ROUND(COALESCE(ShortageKg, 0), 2) AS ShortageKg,
            ROUND(COALESCE(RatePerKg, 0), 2) AS RatePerKg,
            ROUND(COALESCE(PenaltyAmount, 0), 2) AS PenaltyAmount,
            Note
         FROM twisting_penalties
         WHERE SupplierId = ?`;
    const penParams: any[] = [Number(supplierId)];
    if (lotId) {
        penSql += ` AND LotId = ?`;
        penParams.push(Number(lotId));
    }
    penSql += ` ORDER BY PenaltyDate ASC, PenaltyId ASC`;
    const [penRows]: any = await db.query(penSql, penParams);
    const allPenalties = penRows || [];

    const hasDateFilter = Boolean(startDate && endDate);

    // Calculate Opening Kg & Opening Financial Balance (anything before startDate)
    let openingKg = baseOpeningKg;
    let openingInvoiceBalance = 0;

    if (hasDateFilter && startDate) {
        for (const inw of allInwards) {
            if (inw.InwardDate < startDate) {
                const wt = Number(inw.Weight) || 0;
                const pct = Number(inw.WastagePercentage) || 0;
                const wastageWt = Number(((wt * pct) / 100).toFixed(2));
                openingKg += wt - wastageWt;
            }
        }
        for (const inv of allJobWorkInvoices) {
            if (inv.InvoiceDate < startDate) {
                openingKg -= Number(inv.DeliveredKg) || 0;
                openingInvoiceBalance += (Number(inv.InvoiceAmount) || 0) - (Number(inv.Tds) || 0);
            }
        }
        for (const pay of allJobWorkPayments) {
            if (pay.PaymentDate < startDate) {
                openingInvoiceBalance -= Number(pay.Amount) || 0;
            }
        }
        for (const pen of allPenalties) {
            if (pen.PenaltyDate < startDate) {
                openingKg -= Number(pen.ShortageKg) || 0;
                openingInvoiceBalance -= Number(pen.PenaltyAmount) || 0;
            }
        }
    }

    openingKg = Number(openingKg.toFixed(2));
    openingInvoiceBalance = Number(openingInvoiceBalance.toFixed(2));

    // Filter period entries
    const periodInwards = allInwards
        .filter((inw: any) => !hasDateFilter || (inw.InwardDate >= startDate! && inw.InwardDate <= endDate!))
        .map((inw: any) => {
            const wt = Number(inw.Weight) || 0;
            const pct = Number(inw.WastagePercentage) || 0;
            const wastageWt = Number(((wt * pct) / 100).toFixed(2));
            return {
                ...inw,
                Bags: Number(inw.Bags) || 0,
                Weight: wt,
                WastagePercentage: pct,
                WastageWeight: wastageWt,
            };
        });

    const periodInvoices = allJobWorkInvoices
        .filter((inv: any) => !hasDateFilter || (inv.InvoiceDate >= startDate! && inv.InvoiceDate <= endDate!))
        .map((inv: any) => ({
            ...inv,
            InvoiceAmount: Number(inv.InvoiceAmount) || 0,
            Tds: Number(inv.Tds) || 0,
            NetInvoiceAmount: Number(((Number(inv.InvoiceAmount) || 0) - (Number(inv.Tds) || 0)).toFixed(2)),
            ReceivedAmount: Number(inv.ReceivedAmount) || 0,
            DeliveredKg: Number(inv.DeliveredKg) || 0,
        }));

    const periodPayments = allJobWorkPayments
        .filter((pay: any) => !hasDateFilter || (pay.PaymentDate >= startDate! && pay.PaymentDate <= endDate!))
        .map((pay: any) => ({
            ...pay,
            Amount: Number(pay.Amount) || 0,
        }));

    const periodPenalties = allPenalties
        .filter((pen: any) => !hasDateFilter || (pen.PenaltyDate >= startDate! && pen.PenaltyDate <= endDate!))
        .map((pen: any) => ({
            ...pen,
            ShortageKg: Number(pen.ShortageKg) || 0,
            RatePerKg: Number(pen.RatePerKg) || 0,
            PenaltyAmount: Number(pen.PenaltyAmount) || 0,
        }));

    // Build chronological Weight Ledger rows (Inward, Separate Wastage Row, Delivered Row)
    const weightEntries: any[] = [];
    for (const inw of periodInwards) {
        weightEntries.push({
            id: `inw-${inw.TwistingId}`,
            sortOrder: 1,
            date: inw.InwardDate,
            type: 'INWARD',
            reference: inw.DcNumber ? `DC #${inw.DcNumber}` : 'Inward',
            description: inw.YarnType || 'Yarn Received for Twisting',
            bags: inw.Bags,
            receivedKg: inw.Weight,
            wastagePercentage: inw.WastagePercentage,
            wastageKg: 0,
            deliveredKg: 0,
        });

        if (inw.WastagePercentage > 0 || inw.WastageWeight > 0) {
            weightEntries.push({
                id: `wast-${inw.TwistingId}`,
                sortOrder: 2,
                date: inw.InwardDate,
                type: 'WASTAGE',
                reference: inw.DcNumber ? `DC #${inw.DcNumber}` : 'Wastage',
                description: `Wastage (${inw.WastagePercentage}%)`,
                bags: 0,
                receivedKg: 0,
                wastagePercentage: inw.WastagePercentage,
                wastageKg: inw.WastageWeight,
                deliveredKg: 0,
            });
        }
    }

    for (const inv of periodInvoices) {
        if (inv.DeliveredKg > 0) {
            weightEntries.push({
                id: `del-${inv.InvoiceId}`,
                sortOrder: 3,
                date: inv.InvoiceDate,
                type: 'DELIVERED',
                reference: `Inv #${inv.InvoiceNumber}`,
                description: `Twisted Yarn Delivered (${(inv.BillType || '').toUpperCase()})`,
                bags: 0,
                receivedKg: 0,
                wastagePercentage: 0,
                wastageKg: 0,
                deliveredKg: inv.DeliveredKg,
                penaltyKg: 0,
                invoiceId: inv.InvoiceId,
            });
        }
    }

    for (const pen of periodPenalties) {
        if (pen.ShortageKg > 0) {
            weightEntries.push({
                id: `pen-wt-${pen.PenaltyId}`,
                sortOrder: 4,
                date: pen.PenaltyDate,
                type: 'PENALTY',
                reference: `Penalty #${pen.PenaltyId}`,
                description: pen.Note || `Shortage Penalty Settled (${pen.ShortageKg.toFixed(2)} Kg)`,
                bags: 0,
                receivedKg: 0,
                wastagePercentage: 0,
                wastageKg: 0,
                deliveredKg: 0,
                penaltyKg: pen.ShortageKg,
                penaltyId: pen.PenaltyId,
            });
        }
    }

    weightEntries.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.sortOrder - b.sortOrder;
    });

    let runningKg = openingKg;
    let totalReceivedKg = 0;
    let totalWastageKg = 0;
    let totalDeliveredKg = 0;
    let totalPenaltyKg = 0;

    const weightLedgerRows = weightEntries.map((row) => {
        totalReceivedKg += row.receivedKg;
        totalWastageKg += row.wastageKg;
        totalDeliveredKg += row.deliveredKg;
        totalPenaltyKg += row.penaltyKg || 0;
        runningKg = Number((runningKg + row.receivedKg - row.wastageKg - row.deliveredKg - (row.penaltyKg || 0)).toFixed(2));
        return {
            ...row,
            runningBalanceKg: runningKg,
        };
    });

    // Build chronological Financial Ledger rows (Invoices, Payments Received & Shortage Penalties)
    const financialEntries: any[] = [];
    for (const inv of periodInvoices) {
        financialEntries.push({
            id: `inv-${inv.InvoiceId}`,
            sortOrder: 1,
            date: inv.InvoiceDate,
            type: 'INVOICE',
            reference: `Inv #${inv.InvoiceNumber}`,
            billType: inv.BillType || 'normal',
            description: `Job Work Invoice (${inv.DeliveredKg.toFixed(2)} Kg)`,
            invoiceAmount: inv.InvoiceAmount,
            tds: inv.Tds,
            netBilled: inv.NetInvoiceAmount,
            receivedAmount: 0,
            penaltyAmount: 0,
            invoiceId: inv.InvoiceId,
        });
    }
    periodPayments.forEach((pay: any, payIdx: number) => {
        financialEntries.push({
            id: `pay-${pay.InvoiceId}-${payIdx}`,
            sortOrder: 2,
            date: pay.PaymentDate,
            type: 'PAYMENT',
            reference: `Inv #${pay.InvoiceNumber}`,
            billType: pay.BillType || 'normal',
            description: `Payment Received (${pay.PaymentType || 'Cash'}${pay.ReceivedBy ? ` - ${pay.ReceivedBy}` : ''})`,
            invoiceAmount: 0,
            tds: 0,
            netBilled: 0,
            receivedAmount: pay.Amount,
            penaltyAmount: 0,
        });
    });
    for (const pen of periodPenalties) {
        financialEntries.push({
            id: `pen-fin-${pen.PenaltyId}`,
            sortOrder: 3,
            date: pen.PenaltyDate,
            type: 'PENALTY',
            reference: `Penalty #${pen.PenaltyId}`,
            billType: '',
            description: pen.Note || `Shortage Penalty${pen.ShortageKg > 0 ? ` (${pen.ShortageKg.toFixed(2)} Kg${pen.RatePerKg > 0 ? ` × ₹${pen.RatePerKg.toFixed(2)}` : ''})` : ''}`,
            invoiceAmount: 0,
            tds: 0,
            netBilled: 0,
            receivedAmount: 0,
            penaltyAmount: pen.PenaltyAmount,
            penaltyId: pen.PenaltyId,
        });
    }

    financialEntries.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.sortOrder - b.sortOrder;
    });

    let runningAmount = openingInvoiceBalance;
    let totalBilledAmount = 0;
    let totalTdsAmount = 0;
    let totalReceivedAmount = 0;
    let totalPenaltyAmount = 0;

    const financialLedgerRows = financialEntries.map((row) => {
        totalBilledAmount += row.netBilled;
        totalTdsAmount += row.tds;
        totalReceivedAmount += row.receivedAmount;
        totalPenaltyAmount += row.penaltyAmount || 0;
        runningAmount = Number((runningAmount + row.netBilled - row.receivedAmount - (row.penaltyAmount || 0)).toFixed(2));
        return {
            ...row,
            runningBalanceAmount: runningAmount,
        };
    });

    return {
        lots,
        selectedLotId: lotId ? Number(lotId) : null,
        unlinkedInvoices,
        supplier: {
            SupplierId: supplier.SupplierId,
            Name: supplier.Name,
            GstNumber: supplier.GstNumber,
            State: supplier.State,
            Mobile: supplier.Mobile,
            Phone: supplier.Phone,
            Address: supplier.Address,
            LinkedCustomerId: linkedCustomerId,
            LinkedCustomerName: supplier.LinkedCustomerName || null,
            TwistingOpeningKg: baseOpeningKg,
        },
        weightSummary: {
            openingKg,
            totalReceivedKg: Number(totalReceivedKg.toFixed(2)),
            totalWastageKg: Number(totalWastageKg.toFixed(2)),
            totalDeliveredKg: Number(totalDeliveredKg.toFixed(2)),
            totalPenaltyKg: Number(totalPenaltyKg.toFixed(2)),
            closingBalanceKg: Number((openingKg + totalReceivedKg - totalWastageKg - totalDeliveredKg - totalPenaltyKg).toFixed(2)),
        },
        weightLedgerRows,
        financialSummary: {
            openingBalanceAmount: openingInvoiceBalance,
            totalBilledAmount: Number(totalBilledAmount.toFixed(2)),
            totalTdsAmount: Number(totalTdsAmount.toFixed(2)),
            totalReceivedAmount: Number(totalReceivedAmount.toFixed(2)),
            totalPenaltyAmount: Number(totalPenaltyAmount.toFixed(2)),
            closingBalanceAmount: Number((openingInvoiceBalance + totalBilledAmount - totalReceivedAmount - totalPenaltyAmount).toFixed(2)),
        },
        financialLedgerRows,
    };
};
