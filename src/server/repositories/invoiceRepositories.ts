import db from '../config/db';
import { ensurePaymentNoteColumn } from './paymentNoteHelper';

let creditNoteAllocationsTableEnsured = false;

const ensureCreditNoteAllocationsTable = async (connOrDb: any = db) => {
    if (creditNoteAllocationsTableEnsured) return;
    await connOrDb.query(`
        CREATE TABLE IF NOT EXISTS credit_note_allocations (
            AllocationId INT AUTO_INCREMENT PRIMARY KEY,
            CreditNoteId INT NOT NULL,
            InvoiceId INT NOT NULL,
            Amount DECIMAL(12,2) NOT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_cna_credit_note (CreditNoteId),
            INDEX idx_cna_invoice (InvoiceId)
        )
    `);
    creditNoteAllocationsTableEnsured = true;
};

export const getInvoices = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null,
    orderBy: string | null,
    page: number | null,
    limit: number | null,
    productId: number | null = null,
    customerId: number | null = null
) => {
    await ensureCreditNoteAllocationsTable();
    let query = `
    SELECT I.*, C.*, C.Mobile AS CustomerMobile,
           COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0) AS CreditNoteAmount,
           COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.CreditNoteId = I.InvoiceId), 0) AS CreditNoteAppliedAmount
    FROM invoice I
    LEFT JOIN customers C ON I.CustomerId = C.CustomerId
    WHERE 1=1
  `;


    if (search) {
        const searchLower = search.trim().toLowerCase().replace(/'/g, "''");
        query += `
      AND (
        LOWER(I.InvoiceNumber) LIKE '%${searchLower}%'
        OR LOWER(C.CustomerName) LIKE '%${searchLower}%'
        OR LOWER(C.GstNumber) LIKE '%${searchLower}%'
        OR LOWER(I.InvoiceDate) LIKE '%${searchLower}%'
        OR LOWER(I.InvoiceType) LIKE '%${searchLower}%'
      )
    `;
    }

    if (startDate && endDate) {
        query += ` AND DATE(I.InvoiceDate) BETWEEN '${startDate}' AND '${endDate}' `;
    }

    if (billType) {
        query += ` AND I.BillType='${billType}' `;
    }

    if (productId) {
        query += ` AND I.InvoiceId IN (SELECT ID.InvoiceId FROM invoice_details ID WHERE ID.ItemId = ${productId}) `;
    }

    if (customerId) {
        query += ` AND I.CustomerId = ${customerId} `;
    }

    if (orderBy === "pending") {
        query += ` AND (I.IsCancel IS NULL OR I.IsCancel = 0)
                   AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) NOT IN ('credit note', 'credit_note', 'creditnote')
                   AND ((I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) > 0.01`;
        query += ` ORDER BY I.IsCancel, CASE WHEN ((I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) > 0.01 THEN 0 ELSE 1 END,
            I.InvoiceDate ASC`;
    } else if (orderBy === "InvoiceNumberASC") {
        query += ` ORDER BY I.InvoiceNumber ASC`;
    } else {
        query += ` ORDER BY I.InvoiceDate DESC, I.InvoiceId DESC`;
    }

    if (page && limit) {
        query += ` LIMIT ${limit} OFFSET ${(page - 1) * limit}`;
    }

    const [rows]: any = await db.query(query);
    const invoices: any[] = [];

    const invoiceIds = (rows || []).map((r: any) => Number(r.InvoiceId)).filter((id: number) => id > 0);
    const allocationsByInvoice: Record<number, any[]> = {};
    const targetsByCreditNote: Record<number, any[]> = {};

    if (invoiceIds.length > 0) {
        const placeholders = invoiceIds.map(() => '?').join(',');
        const [[cnForInvoices], [cnTargets]]: any = await Promise.all([
            db.query(
                `SELECT CNA.InvoiceId, CNA.CreditNoteId, CNA.Amount, CN.InvoiceNumber AS CreditNoteNumber,
                        DATE_FORMAT(CN.InvoiceDate, '%Y-%m-%d') AS CreditNoteDate
                 FROM credit_note_allocations CNA
                 JOIN invoice CN ON CNA.CreditNoteId = CN.InvoiceId
                 WHERE CNA.InvoiceId IN (${placeholders})
                 ORDER BY CN.InvoiceDate ASC, CNA.AllocationId ASC`,
                invoiceIds
            ),
            db.query(
                `SELECT CNA.CreditNoteId, CNA.InvoiceId, CNA.Amount, INV.InvoiceNumber,
                        DATE_FORMAT(INV.InvoiceDate, '%Y-%m-%d') AS InvoiceDate
                 FROM credit_note_allocations CNA
                 JOIN invoice INV ON CNA.InvoiceId = INV.InvoiceId
                 WHERE CNA.CreditNoteId IN (${placeholders})
                 ORDER BY INV.InvoiceDate ASC, CNA.AllocationId ASC`,
                invoiceIds
            ),
        ]);

        for (const a of cnForInvoices || []) {
            const invId = Number(a.InvoiceId);
            if (!allocationsByInvoice[invId]) allocationsByInvoice[invId] = [];
            allocationsByInvoice[invId].push({
                CreditNoteId: a.CreditNoteId,
                CreditNoteNumber: a.CreditNoteNumber,
                CreditNoteDate: a.CreditNoteDate,
                Amount: Number(a.Amount || 0),
            });
        }

        for (const t of cnTargets || []) {
            const cnId = Number(t.CreditNoteId);
            if (!targetsByCreditNote[cnId]) targetsByCreditNote[cnId] = [];
            targetsByCreditNote[cnId].push({
                InvoiceId: t.InvoiceId,
                InvoiceNumber: t.InvoiceNumber,
                InvoiceDate: t.InvoiceDate,
                Amount: Number(t.Amount || 0),
            });
        }
    }

    for (const row of rows) {
        let detQuery = `
            SELECT 
                ID.*,
                P.Id AS ProductId,
                COALESCE(P.Name, ID.ProductName) AS ProductName
            FROM invoice_details ID
            LEFT JOIN products P ON ID.ItemId = P.Id
            WHERE ID.InvoiceId = ${row.InvoiceId}
        `;

        let detPayment = `
            SELECT PD.*
            FROM payment_details PD
            WHERE PD.InvoiceId = ${row.InvoiceId}
        `;

        const [details]: any = await db.query(detQuery);
        const [payments]: any = await db.query(detPayment);

        const isCreditNote = ['credit note', 'credit_note', 'creditnote'].includes(
            String(row.InvoiceType || '').trim().toLowerCase()
        );
        const creditNoteAmount = Number(row.CreditNoteAmount || 0);
        const creditNoteAppliedAmount = Number(row.CreditNoteAppliedAmount || 0);
        const balanceAmount = isCreditNote
            ? Number(Math.max(0, Number(row.InvoiceAmount || 0) - creditNoteAppliedAmount).toFixed(2))
            : Number(
                Math.max(
                    0,
                    (Number(row.InvoiceAmount || 0) - Number(row.Tds || 0) - creditNoteAmount) - Number(row.ReceivedAmount || 0)
                ).toFixed(2)
            );

        invoices.push({
            InvoiceId: row.InvoiceId,
            InvoiceNumber: row.InvoiceNumber,
            InvoiceDate: row.InvoiceDate,
            EwayBillNumber: row.EwayBillNumber,
            InvoiceAmount: row.InvoiceAmount,
            ReceivedAmount: row.ReceivedAmount,
            CreditNoteAmount: creditNoteAmount,
            CreditNoteAppliedAmount: creditNoteAppliedAmount,
            credit_note_allocations: allocationsByInvoice[Number(row.InvoiceId)] || [],
            credit_note_targets: targetsByCreditNote[Number(row.InvoiceId)] || [],
            BalanceAmount: balanceAmount,
            BillType: row.BillType,
            BeforeTax: row.BeforeTax,
            Cgst: row.Cgst,
            Sgst: row.Sgst,
            Igst: row.Igst,
            AfterTax: row.AfterTax,
            RoundOff: row.RoundOff,
            Discount: row.Discount,
            TdsPercentage: row.TdsPercentage,
            Tds: row.Tds,
            InvoiceType: row.InvoiceType,
            CustomerId: row.CustomerId,
            CustomerName: row.CustomerName,
            CustomerMobile: row.CustomerMobile,
            GstNumber: row.GstNumber,
            IsCancel: row.IsCancel,
            CancelReason: row.CancelReason,
            DeliveryNote: row.DeliveryNote,

            invoice_details: details.map((d: any) => ({
                InvoiceDetailId: d.InvoiceDetailId,
                ItemId: d.ItemId,
                ProductName: d.ProductName,
                Quantity: d.Quantity,
                Price: d.Price,
                Total: d.Total,
                Type: d.Type,

                products: {
                    Id: d.ProductId,
                    Name: d.ProductName,
                },
            })),

            invoice_payments: payments.map((p: any) => ({
                Id: p.Id,
                Date: p.Date,
                Amount: p.Amount,
                Type: p.Type,
                ReceivedBy: p.ReceivedBy,
            })),
        });
    }

    return invoices;
};

export const getInvoiceById = async (id: number): Promise<any> => {
    const sql = `
    SELECT i.*, c.* FROM invoice i
    LEFT JOIN customers c ON i.CustomerId = c.CustomerId
    WHERE i.InvoiceId = ?
  `;
    // const [rows]: any = await db.query(query);
    const [rows]: any = await db.query(sql, id);
    return rows[0] || null;
};

export const getInvoicesCount = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null,
    orderBy: string | null,
    productId: number | null = null,
    customerId: number | null = null
) => {
    let query = `
    SELECT COUNT(*) AS totalCount
    FROM invoice I
    LEFT JOIN customers C ON I.CustomerId = C.CustomerId
    WHERE 1=1
  `;

    if (search) {
        const searchLower = search.trim().toLowerCase().replace(/'/g, "''");
        query += `
      AND (
        LOWER(I.InvoiceNumber) LIKE '%${searchLower}%'
        OR LOWER(C.CustomerName) LIKE '%${searchLower}%'
        OR LOWER(C.GstNumber) LIKE '%${searchLower}%'
        OR LOWER(I.InvoiceDate) LIKE '%${searchLower}%'
        OR LOWER(I.InvoiceType) LIKE '%${searchLower}%'
      )
    `;
    }

    if (startDate && endDate) {
        query += ` AND DATE(I.InvoiceDate) BETWEEN '${startDate}' AND '${endDate}' `;
    }

    if (billType) {
        query += ` AND I.BillType='${billType}' `;
    }

    if (productId) {
        query += ` AND I.InvoiceId IN (SELECT ID.InvoiceId FROM invoice_details ID WHERE ID.ItemId = ${productId}) `;
    }

    if (customerId) {
        query += ` AND I.CustomerId = ${customerId} `;
    }

    if (orderBy === 'pending') {
        query += ` AND (I.IsCancel IS NULL OR I.IsCancel = 0)
                   AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) NOT IN ('credit note', 'credit_note', 'creditnote')
                   AND ((I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) > 0.01`;
    }

    const [rows]: any = await db.query(query);
    return rows[0].totalCount;
};

export const getInvoicesTotal = async (
    search: string | null,
    startDate: string | null,
    endDate: string | null,
    billType: string | null,
    productId: number | null = null,
    customerId: number | null = null
) => {
    await ensureCreditNoteAllocationsTable();
    let query = `
    SELECT SUM(I.InvoiceAmount) AS TotalInvoiceAmount,
           SUM(I.ReceivedAmount) AS TotalReceivedAmount,
           SUM(
               CASE
                   WHEN LOWER(TRIM(COALESCE(I.InvoiceType, ''))) IN ('credit note', 'credit_note', 'creditnote') THEN 0
                   ELSE GREATEST(
                       0,
                       (I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount
                   )
               END
           ) AS TotalBalanceAmount,
           SUM(COALESCE(I.Tds, 0)) AS TotalTdsAmount,
           SUM(CASE WHEN I.IsCancel = 1 THEN I.InvoiceAmount ELSE 0 END) AS TotalCancelledAmount,
           SUM(
               CASE
                   WHEN LOWER(TRIM(COALESCE(I.InvoiceType, ''))) IN ('credit note', 'credit_note', 'creditnote')
                    AND (I.IsCancel IS NULL OR I.IsCancel = 0)
                   THEN I.InvoiceAmount
                   ELSE 0
               END
           ) AS TotalCreditNoteAmount,
           SUM(
               CASE
                   WHEN LOWER(TRIM(COALESCE(I.InvoiceType, ''))) IN ('credit note', 'credit_note', 'creditnote')
                    AND (I.IsCancel IS NULL OR I.IsCancel = 0)
                   THEN GREATEST(
                       0,
                       I.InvoiceAmount - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.CreditNoteId = I.InvoiceId), 0)
                   )
                   ELSE 0
               END
           ) AS TotalUnallocatedCreditNoteAmount
  `;

    if (productId) {
        query += `, (
            SELECT COALESCE(SUM(ID.Quantity), 0)
            FROM invoice_details ID
            JOIN invoice Inv ON ID.InvoiceId = Inv.InvoiceId
            LEFT JOIN customers Cust ON Inv.CustomerId = Cust.CustomerId
            WHERE ID.ItemId = ${productId}
              AND (Inv.IsCancel = 0 OR Inv.IsCancel IS NULL)
        `;
        if (startDate && endDate) {
            query += ` AND DATE(Inv.InvoiceDate) BETWEEN '${startDate}' AND '${endDate}' `;
        }
        if (billType) {
            query += ` AND Inv.BillType = '${billType}' `;
        }
        if (customerId) {
            query += ` AND Inv.CustomerId = ${customerId} `;
        }
        if (search) {
            const searchLower = search.trim().toLowerCase().replace(/'/g, "''");
            query += `
              AND (
                LOWER(Inv.InvoiceNumber) LIKE '%${searchLower}%'
                OR LOWER(Cust.CustomerName) LIKE '%${searchLower}%'
                OR LOWER(Cust.GstNumber) LIKE '%${searchLower}%'
                OR LOWER(Inv.InvoiceDate) LIKE '%${searchLower}%'
              )
            `;
        }
        query += `) AS TotalProductQuantitySold `;
    }

    query += `
        FROM invoice I
        LEFT JOIN customers C ON I.CustomerId = C.CustomerId
        WHERE 1=1
    `;

    if (search) {
        const searchLower = search.trim().toLowerCase().replace(/'/g, "''");
        query += `
      AND (
        LOWER(I.InvoiceNumber) LIKE '%${searchLower}%'
        OR LOWER(C.CustomerName) LIKE '%${searchLower}%'
        OR LOWER(C.GstNumber) LIKE '%${searchLower}%'
        OR LOWER(I.InvoiceDate) LIKE '%${searchLower}%'        
      )
    `;
    }

    if (startDate && endDate) {
        query += ` AND DATE(I.InvoiceDate) BETWEEN '${startDate}' AND '${endDate}' `;
    }

    if (billType) {
        query += ` AND I.BillType='${billType}' `;
    }

    if (productId) {
        query += ` AND I.InvoiceId IN (SELECT ID.InvoiceId FROM invoice_details ID WHERE ID.ItemId = ${productId}) `;
    }

    if (customerId) {
        query += ` AND I.CustomerId = ${customerId} `;
    }

    const [rows]: any = await db.query(query);
    return rows[0];
};

export const getLastInvoiceNumber = async (billType: string | null) => {
    let query = `
    SELECT InvoiceNumber
    FROM invoice
    WHERE InvoiceType != 'Credit Note'
  `;

    if (billType === "gst") {
        query += ` And BillType = 'gst' `;
    } else {
        query += ` And BillType != 'gst' `;
    }
    query += ` ORDER BY InvoiceId DESC, InvoiceDate DESC LIMIT 1`;

    const [rows]: any = await db.query(query);
    return rows[0]?.InvoiceNumber;
};

export const createInvoice = async (invoiceData: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        await ensureCreditNoteAllocationsTable(conn);

        const customerId = Number(invoiceData.CustomerId) > 0 ? Number(invoiceData.CustomerId) : null;
        const twistingLotId = Number(invoiceData.TwistingLotId) > 0 ? Number(invoiceData.TwistingLotId) : null;

        const [result]: any = await conn.query(
            "INSERT INTO invoice (InvoiceNumber, InvoiceDate, InvoiceType, CustomerId, TwistingLotId, EwayBillNumber, BillType, BeforeTax, TaxPercentage, Cgst, Sgst, Igst, AfterTax, RoundOff, Discount, TdsPercentage, Tds, InvoiceAmount, ReceivedAmount, IsCancel, CancelReason, DeliveryNote) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [invoiceData.InvoiceNumber, invoiceData.InvoiceDate, invoiceData.InvoiceType, customerId, twistingLotId, invoiceData.EwayBillNumber, invoiceData.BillType, invoiceData.BeforeTax, invoiceData.TaxPercentage, invoiceData.Cgst, invoiceData.Sgst, invoiceData.Igst, invoiceData.AfterTax, invoiceData.RoundOff, invoiceData.Discount, Number(invoiceData.TdsPercentage || 0), Number(invoiceData.Tds || 0), invoiceData.InvoiceAmount, invoiceData.ReceivedAmount, invoiceData.IsCancel, invoiceData.CancelReason, invoiceData.DeliveryNote]
        );

        const invoiceId = result.insertId;

        if (invoiceData.products && invoiceData.products.length > 0) {
            for (const item of invoiceData.products) {
                const itemId = Number(item.product ?? item.ItemId ?? item.Pid ?? 0);
                if (itemId > 0) {
                    await conn.query(
                        `INSERT INTO invoice_details (InvoiceId, ItemId, ProductName, Quantity, QuantityType, Price, Type, Total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [invoiceId, itemId, item.productName || item.ProductName || '', Number(item.quantity || item.Quantity || 0), item.quantityType || item.QuantityType || '', Number(item.price || item.Price || 0), item.type || item.Type || '', Number(item.price || item.Price || 0) * Number(item.quantity || item.Quantity || 0)]
                    );
                }
            }
        }

        const returnList = invoiceData.returnProducts || invoiceData.retrunProducts || [];
        if (returnList && returnList.length > 0) {
            for (const item of returnList) {
                const itemId = Number(item.product ?? item.ItemId ?? item.Pid ?? 0);
                if (itemId > 0) {
                    await conn.query(
                        `INSERT INTO invoice_return_details (InvoiceId, ItemId, ProductName, Quantity, Price) VALUES (?, ?, ?, ?, ?)`,
                        [invoiceId, itemId, item.productName || item.ProductName || '', Number(item.quantity || item.Quantity || 0), Number(item.price || item.Price || 0)]
                    );
                }
            }
        }

        if (invoiceData.payments && invoiceData.payments.length > 0) {
            for (const item of invoiceData.payments) {
                if (item.date && item.date !== 'date' && item.Amount > 0) {
                    await conn.query(
                        `INSERT INTO payment_details (InvoiceId, Date, Amount, Type, ReceivedBy) VALUES (?, ?, ?, ?, ?)`,
                        [invoiceId, item.date, item.amount, item.type, item.to]
                    );
                }
            }
        }

        await conn.commit();
        return result;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const getInvoice = async (id: any) => {
    const invId = Number(id);
    await ensureCreditNoteAllocationsTable();
    const [
        [rows],
        [details],
        [payments],
        [returnProducts],
        [cnRows],
    ]: any = await Promise.all([
        db.query(`SELECT I.* FROM invoice I WHERE I.InvoiceId = ?`, [invId]),
        db.query(
            `SELECT *, ID.Price AS Price, ID.Type AS Type FROM invoice_details ID 
             LEFT JOIN products P ON ID.ItemId = P.Id
             WHERE ID.InvoiceId = ?
             ORDER BY ID.InvoiceDetailId ASC`,
            [invId]
        ),
        db.query(`SELECT * FROM payment_details PD WHERE PD.InvoiceId = ?`, [invId]),
        db.query(
            `SELECT * FROM invoice_return_details IRD 
             LEFT JOIN products P ON IRD.ItemId = P.Id
             WHERE IRD.InvoiceId = ?`,
            [invId]
        ),
        db.query(
            `SELECT COALESCE(SUM(Amount), 0) AS CreditNoteAmount FROM credit_note_allocations WHERE InvoiceId = ?`,
            [invId]
        ),
    ]);

    const invoice = rows[0];
    if (invoice) {
        invoice.invoice_details = details || [];
        invoice.payment_details = payments || [];
        invoice.invoice_payments = payments || [];
        invoice.invoice_return_details = returnProducts || [];
        invoice.CreditNoteAmount = Number(cnRows?.[0]?.CreditNoteAmount || 0);
    }

    return invoice;
};

export const updateInvoice = async (invoiceData: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        await ensureCreditNoteAllocationsTable(conn);

        const customerId = Number(invoiceData.CustomerId) > 0 ? Number(invoiceData.CustomerId) : null;
        const twistingLotId = Number(invoiceData.TwistingLotId) > 0 ? Number(invoiceData.TwistingLotId) : null;
        const invId = Number(invoiceData.InvoiceId || invoiceData.id);

        await conn.query(
            "UPDATE invoice SET InvoiceNumber = ?, InvoiceDate = ?, InvoiceType = ?, CustomerId = ?, TwistingLotId = ?, EwayBillNumber = ?, BillType = ?, BeforeTax = ?, TaxPercentage = ?, Cgst = ?, Sgst = ?, Igst = ?, AfterTax = ?, RoundOff = ?, Discount = ?, TdsPercentage = ?, Tds = ?, InvoiceAmount = ?, ReceivedAmount = ?, IsCancel = ?, CancelReason = ?, DeliveryNote = ? WHERE InvoiceId = ?",
            [invoiceData.InvoiceNumber, invoiceData.InvoiceDate, invoiceData.InvoiceType, customerId, twistingLotId, invoiceData.EwayBillNumber, invoiceData.BillType, invoiceData.BeforeTax, invoiceData.TaxPercentage, invoiceData.Cgst, invoiceData.Sgst, invoiceData.Igst, invoiceData.AfterTax, invoiceData.RoundOff, invoiceData.Discount, Number(invoiceData.TdsPercentage || 0), Number(invoiceData.Tds || 0), invoiceData.InvoiceAmount, invoiceData.ReceivedAmount, invoiceData.IsCancel, invoiceData.CancelReason, invoiceData.DeliveryNote, invId]
        );

        await conn.query(
            "DELETE FROM invoice_details WHERE InvoiceId = ?",
            [invId]
        );

        await conn.query(
            "DELETE FROM payment_details WHERE InvoiceId = ?",
            [invId]
        );

        await conn.query(
            "DELETE FROM invoice_return_details WHERE InvoiceId = ?",
            [invId]
        );

        if (invoiceData.products && invoiceData.products.length > 0) {
            for (const item of invoiceData.products) {
                const itemId = Number(item.product ?? item.ItemId ?? item.Pid ?? 0);
                if (itemId > 0) {
                    await conn.query(
                        `INSERT INTO invoice_details (InvoiceId, ItemId, ProductName, Quantity, QuantityType, Price, Type, Total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [invId, itemId, item.productName || item.ProductName || '', Number(item.quantity || item.Quantity || 0), item.quantityType || item.QuantityType || '', Number(item.price || item.Price || 0), item.type || item.Type || '', Number(item.price || item.Price || 0) * Number(item.quantity || item.Quantity || 0)]
                    );
                }
            }
        }

        const returnList = invoiceData.returnProducts || invoiceData.retrunProducts || [];
        if (returnList && returnList.length > 0) {
            for (const item of returnList) {
                const itemId = Number(item.product ?? item.ItemId ?? item.Pid ?? 0);
                if (itemId > 0) {
                    await conn.query(
                        `INSERT INTO invoice_return_details (InvoiceId, ItemId, ProductName, Quantity, QuantityType, Price, Type, Total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [invId, itemId, item.productName || item.ProductName || '', Number(item.quantity || item.Quantity || 0), item.quantityType || item.QuantityType || '', Number(item.price || item.Price || 0), item.type || item.Type || '', Number(item.price || item.Price || 0) * Number(item.quantity || item.Quantity || 0)]
                    );
                }
            }
        }

        if (invoiceData.payments && invoiceData.payments.length > 0) {
            for (const item of invoiceData.payments) {
                if (item.date && item.date !== 'date') {
                    await conn.query(
                        `INSERT INTO payment_details (InvoiceId, Date, Amount, Type, ReceivedBy) VALUES (?, ?, ?, ?, ?)`,
                        [invId, item.date, item.amount, item.type, item.to]
                    );
                }
            }
        }

        await conn.commit();
        return true;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

export const updateInvoicePaymentsRepo = async (invoiceId: any, payments: any[]) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        await ensureCreditNoteAllocationsTable(conn);
        const invId = Number(invoiceId);

        await conn.query(
            "DELETE FROM payment_details WHERE InvoiceId = ?",
            [invId]
        );

        let totalReceived = 0;
        if (payments && payments.length > 0) {
            for (const item of payments) {
                if (item.date && item.date !== 'date') {
                    const amountNum = Number(item.amount || 0);
                    totalReceived += amountNum;
                    await conn.query(
                        `INSERT INTO payment_details (InvoiceId, Date, Amount, Type, ReceivedBy) VALUES (?, ?, ?, ?, ?)`,
                        [invId, item.date, amountNum, item.type || '', item.to || '']
                    );
                }
            }
        }

        await conn.query(
            "UPDATE invoice SET ReceivedAmount = ? WHERE InvoiceId = ?",
            [Number(totalReceived.toFixed(2)), invId]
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

export const deleteInvoice = async (id: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();
        await ensureCreditNoteAllocationsTable(conn);

        await conn.query(
            "DELETE FROM credit_note_allocations WHERE InvoiceId = ? OR CreditNoteId = ?",
            [id, id]
        );

        await conn.query(
            "DELETE FROM invoice_details WHERE InvoiceId = ?",
            [id]
        );

        await conn.query(
            "DELETE FROM payment_details WHERE InvoiceId = ?",
            [id]
        );

        await conn.query(
            "DELETE FROM invoice_return_details WHERE InvoiceId = ?",
            [id]
        );

        const [result]: any = await conn.query(
            "DELETE FROM invoice WHERE InvoiceId = ?",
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

export const getCustomerInvoices = async (CustomerId: any, startDate: string | null, endDate: string | null, billType?: string | null) => {
    const conn = await db.getConnection();

    try {
        await ensureCreditNoteAllocationsTable(conn);
        let query = `
            SELECT 
                I.*,
                COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0) AS CreditNoteAmount,
                CASE WHEN I.IsCancel = 1 THEN 0 ELSE I.InvoiceAmount END AS InvoiceAmount,  
                CASE WHEN I.IsCancel = 1 THEN 0 ELSE GREATEST(0, (I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) END AS BalanceAmount
            FROM invoice I 
            WHERE I.CustomerId = ?
        `;

        const params: any[] = [Number(CustomerId)];

        if (startDate && endDate) {
            query += `
                AND I.InvoiceDate >= ?
                AND I.InvoiceDate <= ?
            `;

            params.push(startDate, endDate);
        }

        if (billType) {
            query += ` AND I.BillType = ?`;
            params.push(billType);
        }

        query += ` ORDER BY I.InvoiceDate ASC`;

        const [rows]: any = await conn.query(query, params);
        const invoices: any[] = [];

        for (const row of rows) {
            let detQuery = `
                SELECT 
                    ID.*,
                    P.Id AS ProductId,
                    P.Name AS ProductName
                FROM invoice_details ID
                LEFT JOIN products P ON ID.ItemId = P.Id
                WHERE ID.InvoiceId = ${row.InvoiceId}
            `;

            const [details]: any = await db.query(detQuery);

            invoices.push({
                ...row,
                invoice_details: details.map((d: any) => ({
                    InvoiceDetailId: d.InvoiceDetailId,
                    ItemId: d.ItemId,
                    ProductName: d.ProductName,
                    Quantity: d.Quantity,
                    Price: d.Price,
                    Total: d.Total,
                    Type: d.Type,

                    products: {
                        Id: d.ProductId,
                        Name: d.ProductName,
                    },
                })),
            });
        }
        return invoices;
    } finally {
        conn.release();
    }
};

export const getCustomerPayments = async (CustomerId: any, startDate: string | null, endDate: string | null, billType?: string | null) => {
    const conn = await db.getConnection();

    try {
        let query = `
            SELECT 
                PD.*, 
                I.InvoiceNumber,
                I.BillType,
                I.InvoiceType
            FROM payment_details PD
            LEFT JOIN invoice I 
                ON PD.InvoiceId = I.InvoiceId
            WHERE I.CustomerId = ?
        `;

        const params: any[] = [Number(CustomerId)];

        if (startDate && endDate) {
            query += `
                AND I.InvoiceDate BETWEEN ? AND ?
            `;

            params.push(startDate, endDate);
        }

        if (billType) {
            query += ` AND I.BillType = ?`;
            params.push(billType);
        }

        query += ` ORDER BY I.InvoiceDate DESC`;

        const [rows]: any = await conn.query(query, params);
        return rows;
    } finally {
        conn.release();
    }
};

export const getInvoicesForPeriod = async (startDate: string, endDate: string) => {
    const conn = await db.getConnection();
    try {
        const [rows]: any = await conn.query(
            `SELECT I.*, C.CustomerName, C.GstNumber, C.State, C.Address
             FROM invoice I
             LEFT JOIN customers C ON I.CustomerId = C.CustomerId
             WHERE DATE(I.InvoiceDate) BETWEEN ? AND ?
             ORDER BY I.InvoiceDate ASC, I.InvoiceNumber ASC`,
            [startDate, endDate]
        );
        return rows;
    } finally {
        conn.release();
    }
};

export const getInvoiceDetailsForPeriod = async (startDate: string, endDate: string) => {
    const conn = await db.getConnection();
    try {
        const [rows]: any = await conn.query(
            `SELECT ID.*, P.HSNCode, P.Name AS ItemName, I.InvoiceDate, I.InvoiceNumber, I.BillType, I.TaxPercentage, C.State
             FROM invoice_details ID
             LEFT JOIN invoice I ON ID.InvoiceId = I.InvoiceId
             LEFT JOIN products P ON ID.ItemId = P.Id
             LEFT JOIN customers C ON I.CustomerId = C.CustomerId
             WHERE DATE(I.InvoiceDate) BETWEEN ? AND ?
               AND I.IsCancel = 0`,
            [startDate, endDate]
        );
        return rows;
    } finally {
        conn.release();
    }
};

export const getUnpaidInvoices = async (customerId: number, billType?: string | null) => {
    await ensureCreditNoteAllocationsTable();
    let query = `
        SELECT I.InvoiceId, I.InvoiceNumber, I.InvoiceDate, I.InvoiceAmount, I.ReceivedAmount, I.BillType, I.InvoiceType, I.Tds,
               COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0) AS CreditNoteAmount
        FROM invoice I
        WHERE I.CustomerId = ?
          AND (I.IsCancel IS NULL OR I.IsCancel = 0)
          AND (I.InvoiceType IS NULL OR LOWER(TRIM(I.InvoiceType)) NOT IN ('credit note', 'credit_note', 'creditnote'))
          AND ((I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) > 0.01
    `;
    const params: any[] = [Number(customerId)];

    if (billType) {
        query += ` AND I.BillType = ?`;
        params.push(billType);
    }

    query += ` ORDER BY I.InvoiceDate ASC, I.InvoiceId ASC`;

    const [invoices]: any = await db.query(query, params);

    return (invoices || []).map((inv: any) => {
        const invAmount = Number(inv.InvoiceAmount || 0);
        const tds = Number(inv.Tds || 0);
        const creditNoteAmount = Number(inv.CreditNoteAmount || 0);
        const netAmount = Number((invAmount - tds).toFixed(2));
        const receivedAmount = Number(inv.ReceivedAmount || 0);
        const balanceDue = Number(Math.max(0, netAmount - creditNoteAmount - receivedAmount).toFixed(2));
        return {
            InvoiceId: inv.InvoiceId,
            InvoiceNumber: inv.InvoiceNumber,
            InvoiceDate: inv.InvoiceDate,
            InvoiceAmount: invAmount,
            Tds: tds,
            CreditNoteAmount: creditNoteAmount,
            NetAmount: netAmount,
            ReceivedAmount: receivedAmount,
            BalanceDue: balanceDue,
            BillType: inv.BillType,
            InvoiceType: inv.InvoiceType
        };
    });
};

export const getUnappliedCreditNotes = async (customerId: number, billType?: string | null) => {
    await ensureCreditNoteAllocationsTable();
    let query = `
        SELECT I.InvoiceId, I.InvoiceNumber, I.InvoiceDate, I.InvoiceAmount, I.BillType,
               COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.CreditNoteId = I.InvoiceId), 0) AS AppliedAmount
        FROM invoice I
        WHERE I.CustomerId = ?
          AND (I.IsCancel IS NULL OR I.IsCancel = 0)
          AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) IN ('credit note', 'credit_note', 'creditnote')
          AND (I.InvoiceAmount - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.CreditNoteId = I.InvoiceId), 0)) > 0.01
    `;
    const params: any[] = [Number(customerId)];

    if (billType) {
        query += ` AND I.BillType = ?`;
        params.push(billType);
    }

    query += ` ORDER BY I.InvoiceDate ASC, I.InvoiceId ASC`;

    const [rows]: any = await db.query(query, params);
    return (rows || []).map((cn: any) => {
        const invAmount = Number(cn.InvoiceAmount || 0);
        const applied = Number(cn.AppliedAmount || 0);
        const available = Number(Math.max(0, invAmount - applied).toFixed(2));
        return {
            InvoiceId: cn.InvoiceId,
            InvoiceNumber: cn.InvoiceNumber,
            InvoiceDate: cn.InvoiceDate,
            InvoiceAmount: invAmount,
            AppliedAmount: applied,
            AvailableAmount: available,
            BillType: cn.BillType,
        };
    });
};

export const processLumpSumPaymentRepo = async (data: {
    customerId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    paymentTo: string;
    billType?: string | null;
    selectedInvoiceIds?: number[];
    selectedCreditNoteIds?: number[];
    note?: string;
}) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        await ensureCreditNoteAllocationsTable(conn);
        await ensurePaymentNoteColumn(conn, 'payment_details');

        const custId = Number(data.customerId);
        let lumpSumRemaining = Number(data.amount || 0);
        const pDate = data.paymentDate;
        const pType = data.paymentType || 'Bank';
        const pTo = data.paymentTo || 'Prakash';
        const pNote = data.note?.trim() || null;
        const selectedCnIds = (data.selectedCreditNoteIds || []).map(Number).filter(n => n > 0);

        if ((isNaN(lumpSumRemaining) || lumpSumRemaining <= 0) && selectedCnIds.length === 0) {
            throw new Error("Invalid payment amount");
        }
        if (isNaN(lumpSumRemaining) || lumpSumRemaining < 0) {
            lumpSumRemaining = 0;
        }

        let query = `
            SELECT I.InvoiceId, I.InvoiceNumber, I.InvoiceDate, I.InvoiceAmount, I.ReceivedAmount, I.BillType, I.InvoiceType, I.Tds,
                   COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0) AS CreditNoteAmount
            FROM invoice I
            WHERE I.CustomerId = ?
              AND (I.IsCancel IS NULL OR I.IsCancel = 0)
              AND (I.InvoiceType IS NULL OR LOWER(TRIM(I.InvoiceType)) NOT IN ('credit note', 'credit_note', 'creditnote'))
              AND ((I.InvoiceAmount - COALESCE(I.Tds, 0) - COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.InvoiceId = I.InvoiceId), 0)) - I.ReceivedAmount) > 0.01
        `;
        const params: any[] = [custId];

        if (data.billType) {
            query += ` AND I.BillType = ?`;
            params.push(data.billType);
        }

        query += ` ORDER BY I.InvoiceDate ASC, I.InvoiceId ASC`;

        const [invoices]: any = await conn.query(query, params);

        if (!invoices || invoices.length === 0) {
            await conn.rollback();
            return {
                success: false,
                message: "No pending unpaid invoices found for this customer."
            };
        }

        let targetInvoices = invoices;
        if (data.selectedInvoiceIds && data.selectedInvoiceIds.length > 0) {
            const selectedSet = new Set(data.selectedInvoiceIds.map(Number));
            targetInvoices = invoices.filter((inv: any) => selectedSet.has(Number(inv.InvoiceId)));
            if (targetInvoices.length === 0) {
                await conn.rollback();
                return {
                    success: false,
                    message: "None of the selected invoices have an outstanding balance."
                };
            }
        }

        const remainingByInv: Record<number, number> = {};
        const creditAppliedByInv: Record<number, number> = {};
        const cashPaidByInv: Record<number, number> = {};
        for (const inv of targetInvoices) {
            const invAmount = Number(inv.InvoiceAmount || 0);
            const netAmount = invAmount - Number(inv.Tds || 0) - Number(inv.CreditNoteAmount || 0);
            const receivedAmount = Number(inv.ReceivedAmount || 0);
            remainingByInv[inv.InvoiceId] = Number(Math.max(0, netAmount - receivedAmount).toFixed(2));
            creditAppliedByInv[inv.InvoiceId] = 0;
            cashPaidByInv[inv.InvoiceId] = 0;
        }

        let totalCreditNoteApplied = 0;
        if (selectedCnIds.length > 0) {
            const placeholders = selectedCnIds.map(() => '?').join(',');
            const [creditNotes]: any = await conn.query(
                `SELECT I.InvoiceId, I.InvoiceAmount,
                        COALESCE((SELECT SUM(CNA.Amount) FROM credit_note_allocations CNA WHERE CNA.CreditNoteId = I.InvoiceId), 0) AS AppliedAmount
                 FROM invoice I
                 WHERE I.CustomerId = ?
                   AND (I.IsCancel IS NULL OR I.IsCancel = 0)
                   AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) IN ('credit note', 'credit_note', 'creditnote')
                   AND I.InvoiceId IN (${placeholders})
                 ORDER BY I.InvoiceDate ASC, I.InvoiceId ASC`,
                [custId, ...selectedCnIds]
            );

            for (const cn of creditNotes || []) {
                let cnAvailable = Number(Math.max(0, Number(cn.InvoiceAmount || 0) - Number(cn.AppliedAmount || 0)).toFixed(2));
                if (cnAvailable <= 0.001) continue;

                for (const inv of targetInvoices) {
                    if (cnAvailable <= 0.001) break;
                    const invPending = remainingByInv[inv.InvoiceId] || 0;
                    if (invPending <= 0.001) continue;

                    const applyAmt = Number(Math.min(cnAvailable, invPending).toFixed(2));
                    await conn.query(
                        `INSERT INTO credit_note_allocations (CreditNoteId, InvoiceId, Amount) VALUES (?, ?, ?)`,
                        [cn.InvoiceId, inv.InvoiceId, applyAmt]
                    );

                    cnAvailable = Number((cnAvailable - applyAmt).toFixed(2));
                    remainingByInv[inv.InvoiceId] = Number((invPending - applyAmt).toFixed(2));
                    creditAppliedByInv[inv.InvoiceId] = Number((creditAppliedByInv[inv.InvoiceId] + applyAmt).toFixed(2));
                    totalCreditNoteApplied = Number((totalCreditNoteApplied + applyAmt).toFixed(2));
                }
            }
        }

        let totalAllocated = 0;
        for (const inv of targetInvoices) {
            if (lumpSumRemaining <= 0.001) break;

            const pendingBalance = remainingByInv[inv.InvoiceId] || 0;
            if (pendingBalance <= 0.001) continue;

            const payForThisInv = Number(Math.min(lumpSumRemaining, pendingBalance).toFixed(2));
            const receivedAmount = Number(inv.ReceivedAmount || 0);
            const newReceivedTotal = Number((receivedAmount + payForThisInv).toFixed(2));

            await conn.query(
                `INSERT INTO payment_details (InvoiceId, Date, Amount, Type, ReceivedBy, Note) VALUES (?, ?, ?, ?, ?, ?)`,
                [inv.InvoiceId, pDate, payForThisInv, pType, pTo, pNote]
            );

            await conn.query(
                `UPDATE invoice SET ReceivedAmount = ? WHERE InvoiceId = ?`,
                [newReceivedTotal, inv.InvoiceId]
            );

            remainingByInv[inv.InvoiceId] = Number((pendingBalance - payForThisInv).toFixed(2));
            lumpSumRemaining = Number((lumpSumRemaining - payForThisInv).toFixed(2));
            cashPaidByInv[inv.InvoiceId] = Number((cashPaidByInv[inv.InvoiceId] + payForThisInv).toFixed(2));
            totalAllocated = Number((totalAllocated + payForThisInv).toFixed(2));
        }

        const allocatedInvoices = targetInvoices
            .filter((inv: any) => (cashPaidByInv[inv.InvoiceId] || 0) > 0 || (creditAppliedByInv[inv.InvoiceId] || 0) > 0)
            .map((inv: any) => ({
                InvoiceId: inv.InvoiceId,
                InvoiceNumber: inv.InvoiceNumber,
                InvoiceDate: inv.InvoiceDate,
                PaidAmount: cashPaidByInv[inv.InvoiceId] || 0,
                CreditNoteApplied: creditAppliedByInv[inv.InvoiceId] || 0,
                RemainingBalance: remainingByInv[inv.InvoiceId] || 0,
            }));

        await conn.commit();

        return {
            success: true,
            totalAllocated: Number(totalAllocated.toFixed(2)),
            totalCreditNoteApplied: Number(totalCreditNoteApplied.toFixed(2)),
            excessRemaining: Number(lumpSumRemaining.toFixed(2)),
            allocatedCount: allocatedInvoices.length,
            allocatedInvoices
        };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};
