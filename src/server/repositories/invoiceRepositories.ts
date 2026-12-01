import db from '../config/db';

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
    let query = `
    SELECT I.*, C.*, C.Mobile AS CustomerMobile
    FROM invoice I
    LEFT JOIN customers C ON I.CustomerId = C.CustomerId
    WHERE 1=1
  `;


    if (search) {
        query += `
      AND (
        I.InvoiceNumber LIKE '%${search}%'
        OR LOWER(C.CustomerName) LIKE '%${search}%'
        OR LOWER(C.GstNumber) LIKE '%${search}%'
        OR I.InvoiceDate LIKE'%${search}%'
        OR I.InvoiceType LIKE '%${search}%'
        OR LOWER(I.InvoiceType) LIKE '%${search}%'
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
        query += ` AND ((I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount) > 0`
        query += ` ORDER BY I.IsCancel, CASE WHEN ((I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount) > 0 THEN 0 ELSE 1 END,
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

        invoices.push({
            InvoiceId: row.InvoiceId,
            InvoiceNumber: row.InvoiceNumber,
            InvoiceDate: row.InvoiceDate,
            EwayBillNumber: row.EwayBillNumber,
            InvoiceAmount: row.InvoiceAmount,
            ReceivedAmount: row.ReceivedAmount,
            BalanceAmount: Number(((row.InvoiceAmount - Number(row.Tds || 0)) - row.ReceivedAmount).toFixed(2)),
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
        query += `
      AND (
        I.InvoiceNumber LIKE '%${search}%'
        OR LOWER(C.CustomerName) LIKE '%${search}%'
        OR LOWER(C.GstNumber) LIKE '%${search}%'
        OR I.InvoiceDate LIKE'%${search}%'
        OR I.InvoiceType LIKE '%${search}%'
        OR LOWER(I.InvoiceType) LIKE '%${search}%'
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
        query += ` AND (I.InvoiceAmount - I.ReceivedAmount) > 0`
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
    let query = `
    SELECT SUM(I.InvoiceAmount) AS TotalInvoiceAmount,
           SUM(I.ReceivedAmount) AS TotalReceivedAmount,
           SUM((I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount) AS TotalBalanceAmount,
           SUM(COALESCE(I.Tds, 0)) AS TotalTdsAmount,
           SUM(CASE WHEN I.IsCancel = 1 THEN I.InvoiceAmount ELSE 0 END) AS TotalCancelledAmount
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
            query += `
              AND (
                Inv.InvoiceNumber LIKE '%${search}%'
                OR LOWER(Cust.CustomerName) LIKE '%${search}%'
                OR LOWER(Cust.GstNumber) LIKE '%${search}%'
                OR Inv.InvoiceDate LIKE '%${search}%'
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
        query += `
      AND (
        I.InvoiceNumber LIKE '%${search}%'
        OR LOWER(C.CustomerName) LIKE '%${search}%'
        OR LOWER(C.GstNumber) LIKE '%${search}%'
        OR I.InvoiceDate LIKE'%${search}%'        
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
  `;

    if (billType === "gst") {
        query += ` WHERE BillType = 'gst' `;
    } else {
        query += ` WHERE BillType != 'gst' `;
    }
    query += ` ORDER BY InvoiceId DESC, InvoiceDate DESC LIMIT 1`;

    const [rows]: any = await db.query(query);
    return rows[0]?.InvoiceNumber;
};

export const createInvoice = async (invoiceData: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const customerId = Number(invoiceData.CustomerId) > 0 ? Number(invoiceData.CustomerId) : null;
        const twistingLotId = Number(invoiceData.TwistingLotId) > 0 ? Number(invoiceData.TwistingLotId) : null;
        try {
            const [invLotCols]: any = await conn.query(`SHOW COLUMNS FROM invoice LIKE 'TwistingLotId'`);
            if (invLotCols.length === 0) {
                await conn.query(`ALTER TABLE invoice ADD COLUMN TwistingLotId INT NULL DEFAULT NULL`);
            }
        } catch (e) { }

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
    const conn = await db.getConnection();

    try {
        const query = `
            SELECT I.*
            FROM invoice I
            WHERE I.InvoiceId = ?
        `;

        const [rows]: any = await conn.query(query, [Number(id)]);

        let detailsQuery = `SELECT *, ID.Price AS Price, ID.Type AS Type FROM invoice_details ID 
            LEFT JOIN products P ON ID.ItemId = P.Id
            WHERE ID.InvoiceId = ?
            ORDER BY ID.InvoiceDetailId ASC`;

        const [details]: any = await conn.query(detailsQuery, [Number(id)]);

        let payemntQuery = `SELECT * FROM payment_details PD 
            WHERE PD.InvoiceId = ?`;

        const [payments]: any = await conn.query(payemntQuery, [Number(id)]);

        let returnProductsQuery = `SELECT * FROM invoice_return_details IRD 
            LEFT JOIN products P ON IRD.ItemId = P.Id
            WHERE IRD.InvoiceId = ?`;

        const [returnProducts]: any = await conn.query(returnProductsQuery, [Number(id)]);

        let invoice = rows[0];
        if (invoice) {
            invoice.invoice_details = details || [];
            invoice.payment_details = payments || [];
            invoice.invoice_payments = payments || [];
            invoice.invoice_return_details = returnProducts || [];
        }

        return invoice;
    } finally {
        conn.release();
    }
};

export const updateInvoice = async (invoiceData: any) => {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const customerId = Number(invoiceData.CustomerId) > 0 ? Number(invoiceData.CustomerId) : null;
        const twistingLotId = Number(invoiceData.TwistingLotId) > 0 ? Number(invoiceData.TwistingLotId) : null;
        const invId = Number(invoiceData.InvoiceId || invoiceData.id);
        try {
            const [invLotCols]: any = await conn.query(`SHOW COLUMNS FROM invoice LIKE 'TwistingLotId'`);
            if (invLotCols.length === 0) {
                await conn.query(`ALTER TABLE invoice ADD COLUMN TwistingLotId INT NULL DEFAULT NULL`);
            }
        } catch (e) { }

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
        let query = `
            SELECT 
                I.*,
                CASE WHEN I.IsCancel = 1 THEN 0 ELSE I.InvoiceAmount END AS InvoiceAmount,  
                CASE WHEN I.IsCancel = 1 THEN 0 ELSE (I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount END AS BalanceAmount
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
                I.BillType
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
    let query = `
        SELECT I.InvoiceId, I.InvoiceNumber, I.InvoiceDate, I.InvoiceAmount, I.ReceivedAmount, I.BillType, I.InvoiceType, I.Tds
        FROM invoice I
        WHERE I.CustomerId = ?
          AND (I.IsCancel IS NULL OR I.IsCancel = 0)
          AND (I.InvoiceType IS NULL OR I.InvoiceType != 'Credit Note')
          AND ((I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount) > 0.01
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
        const netAmount = Number((invAmount - tds).toFixed(2));
        const receivedAmount = Number(inv.ReceivedAmount || 0);
        const balanceDue = Number(Math.max(0, netAmount - receivedAmount).toFixed(2));
        return {
            InvoiceId: inv.InvoiceId,
            InvoiceNumber: inv.InvoiceNumber,
            InvoiceDate: inv.InvoiceDate,
            InvoiceAmount: invAmount,
            Tds: tds,
            NetAmount: netAmount,
            ReceivedAmount: receivedAmount,
            BalanceDue: balanceDue,
            BillType: inv.BillType,
            InvoiceType: inv.InvoiceType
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
}) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const custId = Number(data.customerId);
        let lumpSumRemaining = Number(data.amount);
        const pDate = data.paymentDate;
        const pType = data.paymentType || 'Bank';
        const pTo = data.paymentTo || 'Prakash';

        if (isNaN(lumpSumRemaining) || lumpSumRemaining <= 0) {
            throw new Error("Invalid payment amount");
        }

        let query = `
            SELECT I.InvoiceId, I.InvoiceNumber, I.InvoiceDate, I.InvoiceAmount, I.ReceivedAmount, I.BillType, I.InvoiceType, I.Tds
            FROM invoice I
            WHERE I.CustomerId = ?
              AND (I.IsCancel IS NULL OR I.IsCancel = 0)
              AND (I.InvoiceType IS NULL OR I.InvoiceType != 'Credit Note')
              AND ((I.InvoiceAmount - COALESCE(I.Tds, 0)) - I.ReceivedAmount) > 0.01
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

        const allocatedInvoices: any[] = [];
        let totalAllocated = 0;

        for (const inv of targetInvoices) {
            if (lumpSumRemaining <= 0.001) break;

            const invAmount = Number(inv.InvoiceAmount || 0);
            const netAmount = invAmount - Number(inv.Tds || 0);
            const receivedAmount = Number(inv.ReceivedAmount || 0);
            const pendingBalance = Math.max(0, netAmount - receivedAmount);

            if (pendingBalance <= 0.001) continue;

            const payForThisInv = Math.min(lumpSumRemaining, pendingBalance);
            const newReceivedTotal = Number((receivedAmount + payForThisInv).toFixed(2));

            await conn.query(
                `INSERT INTO payment_details (InvoiceId, Date, Amount, Type, ReceivedBy) VALUES (?, ?, ?, ?, ?)`,
                [inv.InvoiceId, pDate, Number(payForThisInv.toFixed(2)), pType, pTo]
            );

            await conn.query(
                `UPDATE invoice SET ReceivedAmount = ? WHERE InvoiceId = ?`,
                [newReceivedTotal, inv.InvoiceId]
            );

            lumpSumRemaining = Number((lumpSumRemaining - payForThisInv).toFixed(2));
            totalAllocated += payForThisInv;

            allocatedInvoices.push({
                InvoiceId: inv.InvoiceId,
                InvoiceNumber: inv.InvoiceNumber,
                InvoiceDate: inv.InvoiceDate,
                PaidAmount: Number(payForThisInv.toFixed(2)),
                RemainingBalance: Number(Math.max(0, netAmount - newReceivedTotal).toFixed(2))
            });
        }

        await conn.commit();

        return {
            success: true,
            totalAllocated: Number(totalAllocated.toFixed(2)),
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
