import db from '../config/db';

export const getSalseDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT SUM(I.InvoiceAmount) AS totalInvoiceAmount, SUM(I.ReceivedAmount) AS totalPaidAmount, SUM(I.InvoiceAmount - I.ReceivedAmount) AS totalPendingAmount FROM invoice I WHERE I.InvoiceType != 'Job Work' AND (IsCancel = 0 OR IsCancel IS NULL)`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND I.InvoiceDate >= ? AND I.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND I.BillType = ?`;
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || [];
};

export const getYarnSalesDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT SUM(Y.InvoiceAmount) AS totalInvoiceAmount, SUM(Y.PaidAmount) AS totalPaidAmount, SUM(Y.InvoiceAmount - Y.PaidAmount) AS totalPendingAmount FROM Yarns Y WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND Y.InvoiceDate >= ? AND Y.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND Y.BillType = ?`;
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || [];
};

export const getSalesChartDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT 
    DATE_FORMAT(InvoiceDate, '%b%Y') AS month,
    DATE_FORMAT(InvoiceDate, '%Y-%m-1') AS date,
    COUNT(InvoiceId) AS totalCount,
    ROUND(COALESCE(SUM(InvoiceAmount), 0), 2) AS totalSales,
    ROUND(COALESCE(SUM(ReceivedAmount), 0), 2) AS totalReceived
    FROM invoice I
    WHERE (IsCancel = 0 OR IsCancel IS NULL)`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND I.InvoiceDate >= ? AND I.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND BillType = ?`;
        params.push(billType);
    }

    sql += ` GROUP BY DATE_FORMAT(InvoiceDate, '%b%Y'), DATE_FORMAT(InvoiceDate, '%Y-%m-1') ORDER BY date ASC`;

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getYarnChartDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT 
    DATE_FORMAT(InvoiceDate, '%b%Y') AS month,
    DATE_FORMAT(InvoiceDate, '%Y-%m-1') AS date,
    COUNT(YarnId) AS totalCount,
    ROUND(COALESCE(SUM(InvoiceAmount), 0), 2) AS totalPurchase,
    ROUND(COALESCE(SUM(PaidAmount), 0), 2) AS totalPaid
    FROM Yarns Y
    WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND Y.InvoiceDate >= ? AND Y.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND BillType = ?`;
        params.push(billType);
    }

    sql += ` GROUP BY DATE_FORMAT(InvoiceDate, '%b%Y'), DATE_FORMAT(InvoiceDate, '%Y-%m-1') ORDER BY date ASC`;

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getSizingSalesDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT SUM(S.InvoiceAmount) AS totalInvoiceAmount, SUM(S.ReceivedAmount) AS totalPaidAmount, SUM(S.InvoiceAmount - S.ReceivedAmount) AS totalPendingAmount FROM sizing S WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND S.InvoiceDate >= ? AND S.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND S.BillType = ?`;
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || { totalInvoiceAmount: 0, totalPaidAmount: 0, totalPendingAmount: 0 };
};

export const getPurchasesDetails = async (
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `SELECT SUM(P.InvoiceAmount) AS totalInvoiceAmount, SUM(P.PaidAmount) AS totalPaidAmount, SUM(P.InvoiceAmount - P.PaidAmount) AS totalPendingAmount FROM purchases P WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND P.InvoiceDate >= ? AND P.InvoiceDate <= ?`;
        params.push(startDate, endDate);
    }

    if (billType) {
        sql += ` AND P.BillType = ?`;
        params.push(billType);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || { totalInvoiceAmount: 0, totalPaidAmount: 0, totalPendingAmount: 0 };
};

export const getExpensesDetails = async (
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `SELECT SUM(Amount) AS totalAmount FROM expenses WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND Date >= ? AND Date <= ?`;
        params.push(startDate, endDate);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || { totalAmount: 0 };
};

export const getInvestmentsDetails = async (
    startDate: string | null,
    endDate: string | null
) => {
    let sql = `SELECT SUM(Amount) AS totalAmount FROM investments WHERE 1=1`;
    let params: any[] = [];

    if (startDate && endDate) {
        sql += ` AND Date >= ? AND Date <= ?`;
        params.push(startDate, endDate);
    }

    const [rows]: any = await db.query(sql, params);
    return rows?.[0] || { totalAmount: 0 };
};

export const getCashInHandDetails = async () => {
    const [rows]: any = await db.query(`
        SELECT indusind, hdfc, canarabank, \`check\`, govinth, denom500, denom200, denom100, denom50, denom20, denom10
        FROM cash_in_hand
        WHERE id = 1
    `);
    return rows?.[0] || {
        indusind: 0,
        hdfc: 0,
        canarabank: 0,
        check: 0,
        govinth: 0,
        denom500: 0,
        denom200: 0,
        denom100: 0,
        denom50: 0,
        denom20: 0,
        denom10: 0
    };
};

export const updateCashInHandDetails = async (data: any) => {
    const sql = `
        UPDATE cash_in_hand
        SET indusind = ?, hdfc = ?, canarabank = ?, \`check\` = ?, govinth = ?,
            denom500 = ?, denom200 = ?, denom100 = ?, denom50 = ?, denom20 = ?, denom10 = ?
        WHERE id = 1
    `;
    const params = [
        data.indusind || 0,
        data.hdfc || 0,
        data.canarabank || 0,
        data.check || 0,
        data.govinth || 0,
        data.denom500 || 0,
        data.denom200 || 0,
        data.denom100 || 0,
        data.denom50 || 0,
        data.denom20 || 0,
        data.denom10 || 0
    ];
    await db.query(sql, params);
    return { success: true };
};

