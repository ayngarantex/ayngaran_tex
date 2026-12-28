import db from '../config/db';

export const getPayments = async (
    search: string | null,
    page: number | null,
    limit: number | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = "";
    let params: any[] = [];
    sql = `SELECT SUM(PD.Amount) as PaymentAmount, PD.Date as PaymentDate, C.CustomerName, GROUP_CONCAT(
            CASE WHEN I.BillType = 'gst' 
                THEN CONCAT(
                    CASE 
                        WHEN MONTH(I.InvoiceDate) >= 4 
                        THEN CONCAT(DATE_FORMAT(I.InvoiceDate, '%y'), '-', LPAD(MOD(YEAR(I.InvoiceDate) + 1, 100), 2, '0'))
                        ELSE CONCAT(LPAD(MOD(YEAR(I.InvoiceDate) - 1, 100), 2, '0'), '-', DATE_FORMAT(I.InvoiceDate, '%y'))
                    END,
                    ' /AT/ ',
                    I.InvoiceNumber
                )
                ELSE CONCAT('S-DC / ', I.InvoiceNumber)
            END 
            SEPARATOR ','
            ) as InvoiceNumber, I.BillType FROM payment_details PD
            JOIN invoice I ON PD.InvoiceId = I.InvoiceId
            JOIN customers C ON I.CustomerId = C.CustomerId`;

    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(C.CustomerName) LIKE LOWER(?)
            OR LOWER(C.GstNumber) LIKE LOWER(?)
            OR LOWER(C.Agent) LIKE LOWER(?)
            OR LOWER(C.State) LIKE LOWER(?)
        )`);

        params.push(searchLower, searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`PD.Date >= ? AND PD.Date <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY PD.Date, C.CustomerId, I.BillType ORDER BY PD.Date DESC';

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getPaymentCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `
        SELECT COUNT(*) as total
        FROM payment_details PD
        JOIN invoice I ON PD.InvoiceId = I.InvoiceId
        JOIN customers C ON I.CustomerId = C.CustomerId
    `;

    let params: any[] = [];
    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`
            (
                LOWER(C.CustomerName) LIKE LOWER(?)
                OR LOWER(C.GstNumber) LIKE LOWER(?)
                OR LOWER(C.Agent) LIKE LOWER(?)
                OR LOWER(C.State) LIKE LOWER(?)
            )
        `);

        params.push(searchLower, searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`PD.Date BETWEEN ? AND ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY I.BillType, PD.Date, C.CustomerId ORDER BY PD.Date DESC';

    const [rows]: any = await db.query(sql, params);
    return rows.length;
};

export const getSizingPayments = async (
    search: string | null,
    page: number | null,
    limit: number | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `
        SELECT SPD.Date, SUM(SPD.Amount) as PaymentAmount, SPD.Date as PaymentDate, SU.Name as CustomerName, S.BillType, GROUP_CONCAT(S.InvoiceNumber SEPARATOR ', ') AS InvoiceNumber
        FROM sizing_payment_details SPD
        JOIN sizing S ON SPD.SizingId = S.SizingId
        JOIN suppliers SU ON S.SupplierId = SU.SupplierId
    `;
    let params: any[] = [];
    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(SU.Name) LIKE LOWER(?)
            OR LOWER(S.InvoiceNumber) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`SPD.Date >= ? AND SPD.Date <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY SPD.Date, SU.SupplierId, S.BillType ORDER BY SPD.Date DESC';

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getSizingPaymentCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `
        SELECT COUNT(*) as total
        FROM sizing_payment_details SPD
        JOIN sizing S ON SPD.SizingId = S.SizingId
        JOIN suppliers SU ON S.SupplierId = SU.SupplierId
    `;
    let params: any[] = [];
    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(SU.Name) LIKE LOWER(?)
            OR LOWER(S.InvoiceNumber) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`SPD.Date >= ? AND SPD.Date <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.total || 0;
};

export const getYarnPayments = async (
    search: string | null,
    page: number | null,
    limit: number | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `
        SELECT YPD.Date, SUM(YPD.Amount) as PaymentAmount, YPD.Date as PaymentDate, GROUP_CONCAT(Y.InvoiceNumber SEPARATOR ', ') AS InvoiceNumber, SU.Name as CustomerName, Y.BillType 
        FROM yarn_payment_details YPD
        JOIN yarns Y ON YPD.YarnId = Y.YarnId
        JOIN suppliers SU ON Y.SupplierId = SU.SupplierId
    `;
    let params: any[] = [];
    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(SU.Name) LIKE LOWER(?)
            OR LOWER(Y.InvoiceNumber) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`YPD.Date >= ? AND YPD.Date <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY YPD.Date, SU.SupplierId, Y.BillType ORDER BY YPD.Date DESC';

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getYarnPaymentCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `
        SELECT COUNT(*) as total
        FROM yarn_payment_details YPD
        JOIN yarns Y ON YPD.YarnId = Y.YarnId
        JOIN suppliers SU ON Y.SupplierId = SU.SupplierId
    `;
    let params: any[] = [];
    let conditions: string[] = [];

    if (search != null && search != "") {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(SU.Name) LIKE LOWER(?)
            OR LOWER(Y.InvoiceNumber) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`YPD.Date >= ? AND YPD.Date <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.total || 0;
};

export const getLoomPayments = async (
    search: string | null,
    page: number | null,
    limit: number | null,
    startDate: string | null,
    endDate: string | null,
    categoryFilter?: string | null
) => {
    let sql = `
        SELECT 
            DATE_FORMAT(P.PaymentDate, '%Y-%m-%d') AS PaymentDate,
            P.LoomId,
            L.LoomName AS CustomerName,
            P.Category AS BillType,
            SUM(P.Amount) AS PaymentAmount,
            COALESCE(
                NULLIF(GROUP_CONCAT(DISTINCT NULLIF(P.RefInfo, '-') SEPARATOR ', '), ''),
                '-'
            ) AS InvoiceNumber,
            GROUP_CONCAT(DISTINCT NULLIF(P.PaymentType, '') SEPARATOR ', ') AS PaymentModes,
            GROUP_CONCAT(DISTINCT NULLIF(P.Note, '') SEPARATOR '; ') AS Note
        FROM (
            SELECT 
                'Loom Wage' AS Category,
                LWP.PaymentId,
                LWP.LoomId,
                LWP.PaymentDate,
                LWP.Amount,
                LWP.PaymentType,
                LWP.Note,
                COALESCE(
                    NULLIF(LWP.Dc, ''),
                    CASE 
                        WHEN LWP.WeekStartDate IS NOT NULL 
                        THEN CONCAT('Week: ', DATE_FORMAT(LWP.WeekStartDate, '%d-%m-%Y'))
                        ELSE NULL 
                    END,
                    NULLIF(LWP.Note, ''),
                    '-'
                ) AS RefInfo
            FROM loom_wages_payments LWP

            UNION ALL

            SELECT 
                'Folding' AS Category,
                FP.PaymentId,
                FP.LoomId,
                FP.PaymentDate,
                FP.Amount,
                FP.PaymentType,
                FP.Note,
                COALESCE(
                    CASE 
                        WHEN FP.WeekStartDate IS NOT NULL 
                        THEN CONCAT('Week: ', DATE_FORMAT(FP.WeekStartDate, '%d-%m-%Y'))
                        ELSE NULL 
                    END,
                    NULLIF(FP.Note, ''),
                    '-'
                ) AS RefInfo
            FROM folding_payments FP
        ) P
        JOIN loom_details L ON P.LoomId = L.LoomId
    `;

    let params: any[] = [];
    let conditions: string[] = [];

    if (categoryFilter && categoryFilter !== '') {
        conditions.push(`P.Category = ?`);
        params.push(categoryFilter);
    }

    if (search != null && search != '') {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(L.LoomName) LIKE LOWER(?)
            OR LOWER(P.RefInfo) LIKE LOWER(?)
            OR LOWER(P.Note) LIKE LOWER(?)
            OR LOWER(P.PaymentType) LIKE LOWER(?)
            OR LOWER(P.Category) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower, searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`P.PaymentDate >= ? AND P.PaymentDate <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY P.PaymentDate, P.LoomId, P.Category ORDER BY P.PaymentDate DESC, L.LoomName ASC, P.Category ASC';

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getLoomPaymentCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    categoryFilter?: string | null
) => {
    let sql = `
        SELECT COUNT(*) AS total FROM (
            SELECT 
                P.PaymentDate,
                P.LoomId,
                P.Category
            FROM (
                SELECT 
                    'Loom Wage' AS Category,
                    LWP.PaymentId,
                    LWP.LoomId,
                    LWP.PaymentDate,
                    LWP.Amount,
                    LWP.PaymentType,
                    LWP.Note,
                    COALESCE(
                        NULLIF(LWP.Dc, ''),
                        CASE 
                            WHEN LWP.WeekStartDate IS NOT NULL 
                            THEN CONCAT('Week: ', DATE_FORMAT(LWP.WeekStartDate, '%d-%m-%Y'))
                            ELSE NULL 
                        END,
                        NULLIF(LWP.Note, ''),
                        '-'
                    ) AS RefInfo
                FROM loom_wages_payments LWP

                UNION ALL

                SELECT 
                    'Folding' AS Category,
                    FP.PaymentId,
                    FP.LoomId,
                    FP.PaymentDate,
                    FP.Amount,
                    FP.PaymentType,
                    FP.Note,
                    COALESCE(
                        CASE 
                            WHEN FP.WeekStartDate IS NOT NULL 
                            THEN CONCAT('Week: ', DATE_FORMAT(FP.WeekStartDate, '%d-%m-%Y'))
                            ELSE NULL 
                        END,
                        NULLIF(FP.Note, ''),
                        '-'
                    ) AS RefInfo
                FROM folding_payments FP
            ) P
            JOIN loom_details L ON P.LoomId = L.LoomId
    `;

    let params: any[] = [];
    let conditions: string[] = [];

    if (categoryFilter && categoryFilter !== '') {
        conditions.push(`P.Category = ?`);
        params.push(categoryFilter);
    }

    if (search != null && search != '') {
        const searchLower = `%${search.trim().toLowerCase()}%`;
        conditions.push(`(
            LOWER(L.LoomName) LIKE LOWER(?)
            OR LOWER(P.RefInfo) LIKE LOWER(?)
            OR LOWER(P.Note) LIKE LOWER(?)
            OR LOWER(P.PaymentType) LIKE LOWER(?)
            OR LOWER(P.Category) LIKE LOWER(?)
        )`);
        params.push(searchLower, searchLower, searchLower, searchLower, searchLower);
    }

    if (startDate && endDate) {
        conditions.push(`P.PaymentDate >= ? AND P.PaymentDate <= ?`);
        params.push(startDate, endDate);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(" AND ");
    }

    sql += ' GROUP BY P.PaymentDate, P.LoomId, P.Category) AS Sub';

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.total || 0;
};
