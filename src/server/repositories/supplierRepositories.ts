import db from '../config/db';
import { processSupplierLumpSumPaymentRepo, getUnpaidPurchases } from './purchaseRepositories';
import { processYarnLumpSumPaymentRepo, getUnpaidYarns } from './yarnRepositories';
import { processSizingLumpSumPaymentRepo, getUnpaidSizings } from './sizingRepositories';

export const getSuppliers = async (
    search: string | null,
    type: string | null,
    page: number | null,
    limit: number | null,
    orderBy: string | null
) => {
    let sql = `
        SELECT S.*, S.Address AS Adress,
               CASE 
                   WHEN S.Type = 'Sizing' THEN
                       COALESCE((
                           SELECT SUM(COALESCE(Siz.InvoiceAmount, 0) - COALESCE(Siz.ReceivedAmount, 0))
                           FROM sizing Siz
                           WHERE Siz.SupplierId = S.SupplierId
                       ), 0)
                   WHEN S.Type = 'Purchase' THEN
                       COALESCE((
                           SELECT SUM(COALESCE(P.InvoiceAmount, 0) - COALESCE(P.PaidAmount, 0))
                           FROM purchases P
                           WHERE P.SupplierId = S.SupplierId
                       ), 0)
                   ELSE
                       COALESCE((
                           SELECT SUM(COALESCE(Y.InvoiceAmount, 0) - COALESCE(Y.PaidAmount, 0))
                           FROM yarns Y
                           WHERE Y.SupplierId = S.SupplierId
                       ), 0)
               END AS pendingAmount
        FROM suppliers S
        WHERE 1=1
    `;
    let params: any[] = [];

    if (search != null && search !== "") {
        sql += " AND (LOWER(S.Name) LIKE LOWER(?) OR LOWER(S.Type) LIKE LOWER(?) OR LOWER(S.GstNumber) LIKE LOWER(?) OR LOWER(S.State) LIKE LOWER(?) OR LOWER(S.Agent) LIKE LOWER(?))";
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (type != null && type !== "" && type !== "All") {
        sql += " AND S.Type = ?";
        params.push(type);
    }

    if (orderBy === 'pending') {
        sql += " ORDER BY pendingAmount DESC, S.Name ASC";
    } else {
        sql += " ORDER BY S.Name ASC";
    }

    if (page && limit) {
        sql += " LIMIT ? OFFSET ?";
        params.push(Number(limit));
        params.push((page - 1) * limit);
    }

    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getSupplierCount = async (search: string | null, type: string | null) => {
    let sql = "SELECT COUNT(*) AS total FROM suppliers S WHERE 1=1";
    let params: any[] = [];

    if (search != null && search !== "") {
        sql += " AND (LOWER(S.Name) LIKE LOWER(?) OR LOWER(S.Type) LIKE LOWER(?) OR LOWER(S.GstNumber) LIKE LOWER(?) OR LOWER(S.State) LIKE LOWER(?) OR LOWER(S.Agent) LIKE LOWER(?))";
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (type != null && type !== "" && type !== "All") {
        sql += " AND S.Type = ?";
        params.push(type);
    }

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.total || 0;
};

export const getSupplierById = async (id: number) => {
    const sql = "SELECT *, Address AS Adress FROM suppliers WHERE SupplierId = ?";
    const [rows]: any = await db.query(sql, [id]);
    return rows[0] || null;
};

export const createSupplier = async (supplierData: any) => {
    const sql = `
        INSERT INTO suppliers (
            Name, Type, AccountNumber, Bank, IfscCode, State, Phone, Mobile, Address, GstNumber, Agent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
        supplierData.Name || null,
        supplierData.Type || null,
        supplierData.AccountNumber || null,
        supplierData.Bank || null,
        supplierData.IfscCode || null,
        supplierData.State || null,
        supplierData.Phone || null,
        supplierData.Mobile || null,
        supplierData.Address || null,
        supplierData.GstNumber || null,
        supplierData.Agent || null
    ];
    const [result]: any = await db.query(sql, params);
    const supplierId = result.insertId;
    return { SupplierId: supplierId, ...supplierData };
};

export const updateSupplier = async (supplierData: any) => {
    try {
        const [linkedCols]: any = await db.query(`SHOW COLUMNS FROM suppliers LIKE 'LinkedCustomerId'`);
        if (linkedCols.length === 0) {
            await db.query(`ALTER TABLE suppliers ADD COLUMN LinkedCustomerId INT NULL DEFAULT NULL`);
        }
    } catch (e) { }

    const sql = `
        UPDATE suppliers SET
            Name = ?,
            Type = ?,
            AccountNumber = ?,
            Bank = ?,
            IfscCode = ?,
            State = ?,
            Phone = ?,
            Mobile = ?,
            Address = ?,
            GstNumber = ?,
            Agent = ?,
            LinkedCustomerId = ?
        WHERE SupplierId = ?
    `;
    const params = [
        supplierData.Name || null,
        supplierData.Type || null,
        supplierData.AccountNumber || null,
        supplierData.Bank || null,
        supplierData.IfscCode || null,
        supplierData.State || null,
        supplierData.Phone || null,
        supplierData.Mobile || null,
        supplierData.Address || null,
        supplierData.GstNumber || null,
        supplierData.Agent || null,
        supplierData.LinkedCustomerId ? Number(supplierData.LinkedCustomerId) : null,
        Number(supplierData.SupplierId)
    ];
    await db.query(sql, params);
    return supplierData;
};

export const deleteSupplier = async (id: number) => {
    const sql = "DELETE FROM suppliers WHERE SupplierId = ?";
    const [result]: any = await db.query(sql, [id]);
    return result;
};

export const getYarnBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = "SELECT * FROM yarns WHERE SupplierId = ?";
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY InvoiceDate ASC, YarnId ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getYarnPaymentsBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `
        SELECT YPD.*, Y.InvoiceNumber, Y.BillType
        FROM yarn_payment_details YPD
        JOIN yarns Y ON YPD.YarnId = Y.YarnId
        WHERE Y.SupplierId = ?
    `;
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(Y.InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND Y.BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY YPD.Date ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getSizingBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = "SELECT * FROM sizing WHERE SupplierId = ?";
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY InvoiceDate ASC, SizingId ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getSizingPaymentsBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `
        SELECT SPD.*, S.InvoiceNumber, S.BillType
        FROM sizing_payment_details SPD
        JOIN sizing S ON SPD.SizingId = S.SizingId
        WHERE S.SupplierId = ?
    `;
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(S.InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND S.BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY SPD.Date ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getPurchaseBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = "SELECT * FROM purchases WHERE SupplierId = ?";
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY InvoiceDate ASC, PurchaseId ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getPurchasePaymentsBySupplierId = async (
    supplierId: number,
    startDate: string | null,
    endDate: string | null,
    billType: string | null
) => {
    let sql = `
        SELECT PPD.*, P.InvoiceNumber, P.BillType
        FROM purchase_payment_details PPD
        JOIN purchases P ON PPD.PurchaseId = P.PurchaseId
        WHERE P.SupplierId = ?
    `;
    const params: any[] = [supplierId];
    if (startDate && endDate) {
        sql += " AND DATE(P.InvoiceDate) BETWEEN ? AND ?";
        params.push(startDate, endDate);
    }
    if (billType) {
        sql += " AND P.BillType = ?";
        params.push(billType);
    }
    sql += " ORDER BY PPD.Date ASC";
    const [rows]: any = await db.query(sql, params);
    return rows;
};

export const getUnpaidSupplierBills = async (
    supplierId: number,
    category?: 'purchases' | 'yarn' | 'sizing' | null,
    billType?: string | null
) => {
    const supplier = await getSupplierById(Number(supplierId));
    const supType = category || (supplier ? supplier.Type : null);

    if (supType === 'Sizing' || supType === 'sizing') {
        return getUnpaidSizings(Number(supplierId), billType);
    } else if (supType === 'Purchase' || supType === 'purchases') {
        return getUnpaidPurchases(Number(supplierId), billType);
    } else if (supType === 'Yarn' || supType === 'yarn') {
        return getUnpaidYarns(Number(supplierId), billType);
    } else {
        const pur = await getUnpaidPurchases(Number(supplierId), billType);
        if (pur.length > 0) return pur;
        const yrn = await getUnpaidYarns(Number(supplierId), billType);
        if (yrn.length > 0) return yrn;
        return getUnpaidSizings(Number(supplierId), billType);
    }
};

export const processUnifiedSupplierLumpSumPaymentRepo = async (data: {
    supplierId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    paymentTo: string;
    billType?: string | null;
    category?: 'purchases' | 'yarn' | 'sizing' | null;
    selectedBillIds?: number[];
}) => {
    const supplier = await getSupplierById(Number(data.supplierId));
    const supType = data.category || (supplier ? supplier.Type : null);

    if (supType === 'Sizing' || supType === 'sizing') {
        return processSizingLumpSumPaymentRepo(data);
    } else if (supType === 'Purchase' || supType === 'purchases') {
        return processSupplierLumpSumPaymentRepo(data);
    } else if (supType === 'Yarn' || supType === 'yarn') {
        return processYarnLumpSumPaymentRepo(data);
    } else {
        const resPur = await processSupplierLumpSumPaymentRepo(data);
        if (resPur && resPur.success) return resPur;
        const resYrn = await processYarnLumpSumPaymentRepo(data);
        if (resYrn && resYrn.success) return resYrn;
        return processSizingLumpSumPaymentRepo(data);
    }
};



