import db from '../config/db';

export const getWeekRange = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDay(); // 0 = Sunday, 1 = Monday... 6 = Saturday
    const sunday = new Date(d);
    sunday.setDate(d.getDate() - day);

    const saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);

    const weekStart = sunday.toISOString().split('T')[0];
    const weekEnd = saturday.toISOString().split('T')[0];
    return { weekStart, weekEnd };
};

function buildFoldingEntriesWhere(
    search: string | null = null,
    entryType: string | null = null,
    productItem: string | null = null
) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (search && search.trim() !== '') {
        const searchEscaped = `%${search.trim().toLowerCase()}%`;
        conditions.push(
            `(LOWER(FE.DcNumber) LIKE ? OR LOWER(FE.Notes) LIKE ? OR LOWER(FE.Folder) LIKE ? OR LOWER(L.LoomName) LIKE ? OR LOWER(FE.Type) LIKE ? OR DATE_FORMAT(FE.Date, '%Y-%m-%d') LIKE ?)`
        );
        params.push(searchEscaped, searchEscaped, searchEscaped, searchEscaped, searchEscaped, searchEscaped);
    }

    if (entryType === 'Given') {
        conditions.push(`(FE.Type IS NULL OR (FE.Type <> 'Return' AND FE.Type <> 'Transfer'))`);
    } else if (entryType === 'Return' || entryType === 'Taken') {
        conditions.push(`FE.Type = 'Return'`);
    } else if (entryType === 'Transfer') {
        conditions.push(`FE.Type = 'Transfer'`);
    }

    if (productItem && productItem.trim() !== '') {
        conditions.push(
            `COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(FE.Items, CONCAT('$."', REPLACE(?, '"', '\\"'), '"'))) AS DECIMAL(10,2)), 0) <> 0`
        );
        params.push(productItem.trim());
    }

    const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
}

export const getFoldingEntries = async (
    search: string | null = null,
    page: number | null = 1,
    limit: number | null = 20,
    entryType: string | null = null,
    productItem: string | null = null
) => {
    const { whereClause, params } = buildFoldingEntriesWhere(search, entryType, productItem);

    let sql = `
        SELECT 
            FE.FoldingId,
            DATE_FORMAT(FE.Date, '%Y-%m-%d') AS Date,
            FE.DcNumber,
            FE.LoomId,
            FE.Type,
            COALESCE(FE.FoldedStatus, 'unfolded') AS FoldedStatus,
            COALESCE(L.LoomName, FE.Folder) AS Folder,
            FE.TotalCount,
            FE.Items,
            FE.Notes,
            FE.CreatedAt
        FROM folding_entries FE
        LEFT JOIN loom_details L ON FE.LoomId = L.LoomId
        ${whereClause}
        ORDER BY FE.Date DESC, FE.FoldingId DESC
    `;

    if (page && limit) {
        sql += ` LIMIT ? OFFSET ?`;
        params.push(Number(limit), (Number(page) - 1) * Number(limit));
    }

    const [rows]: any = await db.query(sql, params);

    return rows.map((row: any) => {
        let parsedItems: Record<string, number> = {};
        if (typeof row.Items === 'string') {
            try {
                parsedItems = JSON.parse(row.Items);
            } catch (e) {
                parsedItems = {};
            }
        } else if (typeof row.Items === 'object' && row.Items !== null) {
            parsedItems = row.Items;
        }

        return {
            ...row,
            Items: parsedItems
        };
    });
};

export const getFoldingCount = async (
    search: string | null = null,
    entryType: string | null = null,
    productItem: string | null = null
) => {
    const { whereClause, params } = buildFoldingEntriesWhere(search, entryType, productItem);

    const sql = `
        SELECT COUNT(*) AS count 
        FROM folding_entries FE
        LEFT JOIN loom_details L ON FE.LoomId = L.LoomId
        ${whereClause}
    `;

    const [rows]: any = await db.query(sql, params);
    return rows[0]?.count || 0;
};

export const getFoldingById = async (id: number) => {

    const [rows]: any = await db.query(
        `SELECT 
            FE.FoldingId,
            DATE_FORMAT(FE.Date, '%Y-%m-%d') AS Date,
            FE.DcNumber,
            FE.LoomId,
            FE.Type,
            COALESCE(FE.FoldedStatus, 'unfolded') AS FoldedStatus,
            COALESCE(L.LoomName, FE.Folder) AS Folder,
            FE.TotalCount,
            FE.Items,
            FE.Notes,
            FE.CreatedAt
         FROM folding_entries FE
         LEFT JOIN loom_details L ON FE.LoomId = L.LoomId
         WHERE FE.FoldingId = ?`,
        [Number(id)]
    );

    if (rows.length === 0) return null;

    const row = rows[0];
    let parsedItems: Record<string, number> = {};
    if (typeof row.Items === 'string') {
        try {
            parsedItems = JSON.parse(row.Items);
        } catch (e) {
            parsedItems = {};
        }
    } else if (typeof row.Items === 'object' && row.Items !== null) {
        parsedItems = row.Items;
    }

    return {
        ...row,
        Items: parsedItems
    };
};

export const createFoldingEntry = async (data: {
    Date: string;
    DcNumber?: string;
    LoomId?: number;
    Type?: string;
    Folder?: string;
    FoldedStatus?: string;
    Items: Record<string, number>;
    Notes?: string;
}) => {
    const { Date, DcNumber, LoomId, Type, Folder, FoldedStatus, Items, Notes } = data;
    const itemsJson = typeof Items === 'string' ? Items : JSON.stringify(Items || {});

    let totalCount = 0;
    if (Items && typeof Items === 'object') {
        for (const val of Object.values(Items)) {
            totalCount += Number(val) || 0;
        }
    }

    // Default LoomId to 30036 ("R Tex Folding") if folder is R Tex and no LoomId specified
    const finalLoomId = LoomId || (Folder === 'R Tex' || Folder === 'R Tex Folding' ? 30036 : null);
    const finalFoldedStatus = FoldedStatus || 'unfolded';

    const [result]: any = await db.query(
        `INSERT INTO folding_entries (Date, DcNumber, LoomId, Type, FoldedStatus, Folder, TotalCount, Items, Notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [Date, DcNumber || null, finalLoomId, Type || 'Given', finalFoldedStatus, Folder || null, totalCount, itemsJson, Notes || null]
    );

    return result;
};

export const updateFoldingEntry = async (
    id: number,
    data: {
        Date: string;
        DcNumber?: string;
        LoomId?: number;
        Type?: string;
        Folder?: string;
        FoldedStatus?: string;
        Items: Record<string, number>;
        Notes?: string;
    }
) => {

    const { Date, DcNumber, LoomId, Type, Folder, FoldedStatus, Items, Notes } = data;
    const itemsJson = typeof Items === 'string' ? Items : JSON.stringify(Items || {});

    let totalCount = 0;
    if (Items && typeof Items === 'object') {
        for (const val of Object.values(Items)) {
            totalCount += Number(val) || 0;
        }
    }

    const finalLoomId = LoomId || (Folder === 'R Tex' || Folder === 'R Tex Folding' ? 30036 : null);
    const finalFoldedStatus = FoldedStatus || 'unfolded';

    const [result]: any = await db.query(
        `UPDATE folding_entries SET Date = ?, DcNumber = ?, LoomId = ?, Type = ?, FoldedStatus = ?, Folder = ?, TotalCount = ?, Items = ?, Notes = ? WHERE FoldingId = ?`,
        [Date, DcNumber || null, finalLoomId, Type || 'Given', finalFoldedStatus, Folder || null, totalCount, itemsJson, Notes || null, Number(id)]
    );

    return result.affectedRows;
};

export const deleteFoldingEntry = async (id: number) => {

    const [result]: any = await db.query(
        `DELETE FROM folding_entries WHERE FoldingId = ?`,
        [Number(id)]
    );

    return result.affectedRows;
};

// ==========================================
// Weekly Consolidated Grouping & Payments
// ==========================================


export const getFoldingWagesConsolidated = async (
    search: string | null = null,
    loomId: string | number | null = null,
    startDate: string = '2026-09-27'
) => {
    // 1. Fetch loom default wage rates, opening balances, and rate history
    const [loomsList]: any = await db.query(
        `SELECT LoomId, LoomName, COALESCE(WageRate, 0) AS WageRate, COALESCE(OpeningBalance, 0) AS OpeningBalance FROM loom_details`
    );
    const loomMap: Record<number, { LoomName: string; WageRate: number; OpeningBalance: number }> = {};
    for (const l of loomsList) {
        loomMap[l.LoomId] = {
            LoomName: l.LoomName,
            WageRate: parseFloat(l.WageRate) || 0,
            OpeningBalance: parseFloat(l.OpeningBalance) || 0
        };
    }

    const rateHistoryMap: Record<number, { WageRate: number; EffectiveFrom: string }[]> = {};
    try {
        const [rateRows]: any = await db.query(
            `SELECT LoomId, WageRate, DATE_FORMAT(EffectiveFrom, '%Y-%m-%d') AS EffectiveFrom
             FROM folding_wage_rates
             ORDER BY EffectiveFrom DESC, RateId DESC`
        );
        for (const r of rateRows || []) {
            const lid = Number(r.LoomId);
            if (!rateHistoryMap[lid]) rateHistoryMap[lid] = [];
            rateHistoryMap[lid].push({
                WageRate: parseFloat(r.WageRate) || 0,
                EffectiveFrom: r.EffectiveFrom,
            });
        }
    } catch (e) { }

    const resolveFoldingRate = (lid: number, dateStr: string, fallbackRate: number) => {
        const history = rateHistoryMap[lid];
        if (!history || history.length === 0) return fallbackRate;
        const match = history.find(h => h.EffectiveFrom <= dateStr);
        return match ? match.WageRate : fallbackRate;
    };

    // 2. Fetch folding entries (optionally filtered by startDate)
    let sql = `
        SELECT 
            FE.FoldingId,
            DATE_FORMAT(FE.Date, '%Y-%m-%d') AS Date,
            FE.DcNumber,
            COALESCE(FE.LoomId, 30036) AS LoomId,
            COALESCE(L.LoomName, FE.Folder, 'R Tex Folding') AS LoomName,
            COALESCE(FE.Type, 'Given') AS Type,
            COALESCE(FE.FoldedStatus, 'unfolded') AS FoldedStatus,
            FE.Folder,
            FE.TotalCount,
            FE.Items,
            FE.Notes,
            FE.CreatedAt
        FROM folding_entries FE
        LEFT JOIN loom_details L ON FE.LoomId = L.LoomId
        WHERE 1=1
    `;
    const params: any[] = [];

    if (startDate) {
        sql += ` AND FE.Date >= ?`;
        params.push(startDate);
    }

    if (loomId) {
        sql += ` AND (FE.LoomId = ? OR (FE.LoomId IS NULL AND ? = 30036))`;
        params.push(Number(loomId), Number(loomId));
    }

    if (search && search.trim() !== '') {
        const searchEscaped = `%${search.trim().toLowerCase()}%`;
        sql += ` AND (LOWER(FE.DcNumber) LIKE ? OR LOWER(FE.Notes) LIKE ? OR LOWER(L.LoomName) LIKE ? OR LOWER(FE.Folder) LIKE ?)`;
        params.push(searchEscaped, searchEscaped, searchEscaped, searchEscaped);
    }

    sql += ` ORDER BY FE.Date DESC, FE.FoldingId DESC`;

    const [entries]: any = await db.query(sql, params);

    // Group folding entries by LoomId + WeekStartDate
    const weeklyGroupMap: Record<string, {
        LoomId: number;
        LoomName: string;
        WageRate: number;
        WeekStartDate: string;
        WeekEndDate: string;
        TotalGivenCount: number;
        TotalReturnCount: number;
        TotalPayableReturnCount: number;
        TotalFoldedReturnCount: number;
        TotalFoldedGivenCount: number;
        TotalShortageGivenCount: number,
        TotalExcessGivenCount: number,
        TotalFoldedCount: number;
        NetPieces: number;
        TotalCalculatedWages: number;
        ItemsSummary: Record<string, { given: number; return: number; net: number; folded: number; foldedGiven: number; foldedReturn: number; shortage: number; transfer: number }>;
        Entries: any[];
    }> = {};

    for (const row of entries) {
        if (!row.Date) continue;

        let parsedItems: Record<string, number> = {};
        if (typeof row.Items === 'string') {
            try { parsedItems = JSON.parse(row.Items); } catch (e) { parsedItems = {}; }
        } else if (typeof row.Items === 'object' && row.Items !== null) {
            parsedItems = row.Items;
        }

        const effectiveLoomId = Number(row.LoomId) || 30036;
        const loomInfo = loomMap[effectiveLoomId] || { LoomName: row.LoomName || 'R Tex Folding', WageRate: 2.10, OpeningBalance: 0 };
        const { weekStart, weekEnd } = getWeekRange(row.Date);
        const weekKey = `${effectiveLoomId}_${weekStart}`;

        if (!weeklyGroupMap[weekKey]) {
            weeklyGroupMap[weekKey] = {
                LoomId: effectiveLoomId,
                LoomName: loomInfo.LoomName,
                WageRate: resolveFoldingRate(effectiveLoomId, weekEnd, loomInfo.WageRate),
                WeekStartDate: weekStart,
                WeekEndDate: weekEnd,
                TotalGivenCount: 0,
                TotalReturnCount: 0,
                TotalPayableReturnCount: 0,
                TotalFoldedReturnCount: 0,
                TotalFoldedGivenCount: 0,
                TotalShortageGivenCount: 0,
                TotalExcessGivenCount: 0,
                TotalFoldedCount: 0,
                NetPieces: 0,
                TotalCalculatedWages: 0,
                ItemsSummary: {},
                Entries: []
            };
        }

        const group = weeklyGroupMap[weekKey];
        const count = Number(row.TotalCount) || 0;
        const isTransfer = row.Type === 'Transfer';
        const isReturn = row.Type === 'Return';
        const statusLower = (row.FoldedStatus || 'unfolded').toLowerCase();
        const isFolded = statusLower === 'folded';
        const isShortage = statusLower === 'shortage';
        const isExcess = statusLower === 'excess';
        const isWithoutFolding = statusLower === 'without_folding';

        if (!isTransfer) {
            if (isReturn) {
                if (isShortage) {
                    group.TotalShortageGivenCount += count;
                } else if (isWithoutFolding) {
                    // Returned without folding: reduces net with folder, but no folding wage
                    group.TotalReturnCount += count;
                } else {
                    group.TotalPayableReturnCount += count;
                    group.TotalReturnCount += count;
                }
            } else {
                group.TotalGivenCount += count;
                // if (isShortage) {
                //     group.TotalGivenCount -= count;
                // }
                if (isFolded) {
                    group.TotalFoldedGivenCount += count;
                }
            }

            if (isReturn && (isFolded || isExcess)) {
                group.TotalFoldedCount += count;
            }
            if (isShortage) {
                group.TotalFoldedCount -= count;
            }
        }

        // Update item by item summary (Given adds, Return reduces, Transfer moves between products; shortage tracked separately)
        for (const [itemName, itemQty] of Object.entries(parsedItems)) {
            const qty = Number(itemQty) || 0;
            if (!group.ItemsSummary[itemName]) {
                group.ItemsSummary[itemName] = { given: 0, return: 0, net: 0, folded: 0, foldedGiven: 0, foldedReturn: 0, shortage: 0, transfer: 0 };
            }
            if (isTransfer) {
                group.ItemsSummary[itemName].transfer += qty;
            } else if (isReturn) {
                if (isShortage) {
                    group.ItemsSummary[itemName].shortage += qty;
                } else {
                    group.ItemsSummary[itemName].return += qty;
                    if (isFolded) {
                        group.ItemsSummary[itemName].folded += qty;
                        group.ItemsSummary[itemName].foldedReturn += qty;
                    }
                }
            } else {
                group.ItemsSummary[itemName].given += qty;
                if (isFolded) {
                    group.ItemsSummary[itemName].folded += qty;
                    group.ItemsSummary[itemName].foldedGiven += qty;
                }
            }
            group.ItemsSummary[itemName].net =
                group.ItemsSummary[itemName].given -
                group.ItemsSummary[itemName].return -
                (group.ItemsSummary[itemName].shortage || 0) +
                (group.ItemsSummary[itemName].transfer || 0);
        }

        group.Entries.push({
            ...row,
            Items: parsedItems
        });
    }

    // Calculate wages and net pieces for each group
    for (const group of Object.values(weeklyGroupMap)) {
        group.NetPieces = group.TotalGivenCount - group.TotalReturnCount - (group.TotalShortageGivenCount || 0);
        // Folded pieces do NOT have wages paid, so calculate wages only on unfolded return pieces
        group.TotalCalculatedWages = Number(((group.TotalPayableReturnCount - group.TotalFoldedGivenCount) * group.WageRate).toFixed(2));
    }

    // 3. Fetch folding payments
    const [payments]: any = await db.query(`
        SELECT 
            PaymentId,
            LoomId,
            DATE_FORMAT(WeekStartDate, '%Y-%m-%d') AS WeekStartDate,
            DATE_FORMAT(PaymentDate, '%Y-%m-%d') AS PaymentDate,
            Amount,
            PaymentType,
            Note,
            CreatedAt
        FROM folding_payments
        ORDER BY PaymentDate DESC, PaymentId DESC
    `);

    const weeklyPaymentsMap: Record<string, any[]> = {};
    for (const p of payments) {
        const key = `${p.LoomId}_${p.WeekStartDate}`;
        if (!weeklyPaymentsMap[key]) {
            weeklyPaymentsMap[key] = [];
        }
        weeklyPaymentsMap[key].push({
            ...p,
            Amount: parseFloat(p.Amount) || 0
        });
    }

    // 4. Find earliest week for each loom to apply opening balance only once
    const loomEarliestWeekMap: Record<number, string> = {};
    for (const group of Object.values(weeklyGroupMap)) {
        if (!loomEarliestWeekMap[group.LoomId] || group.WeekStartDate < loomEarliestWeekMap[group.LoomId]) {
            loomEarliestWeekMap[group.LoomId] = group.WeekStartDate;
        }
    }

    // 5. Build final consolidated list
    const consolidatedList = Object.values(weeklyGroupMap).map(group => {
        const weekKey = `${group.LoomId}_${group.WeekStartDate}`;
        const itemPayments = weeklyPaymentsMap[weekKey] || [];
        const totalPaidAmount = itemPayments.reduce((sum, p) => sum + p.Amount, 0);

        const isEarliestWeek = loomEarliestWeekMap[group.LoomId] === group.WeekStartDate;
        const loomOpeningBalance = loomMap[group.LoomId]?.OpeningBalance || 0;
        const openingBalanceToAdd = isEarliestWeek ? loomOpeningBalance : 0;

        const balanceDue = Number((openingBalanceToAdd + group.TotalCalculatedWages - totalPaidAmount).toFixed(2));

        return {
            LoomId: group.LoomId,
            LoomName: group.LoomName,
            WageRate: group.WageRate,
            OpeningBalance: openingBalanceToAdd,
            WeekStartDate: group.WeekStartDate,
            WeekEndDate: group.WeekEndDate,
            TotalGivenCount: group.TotalGivenCount,
            TotalReturnCount: group.TotalReturnCount,
            TotalPayableReturnCount: group.TotalPayableReturnCount,
            TotalFoldedReturnCount: group.TotalFoldedReturnCount,
            TotalFoldedGivenCount: group.TotalFoldedGivenCount,
            TotalExcessGivenCount: group.TotalExcessGivenCount,
            TotalShortageGivenCount: group.TotalShortageGivenCount,
            TotalFoldedCount: group.TotalFoldedCount,
            NetPieces: group.NetPieces,
            TotalCalculatedWages: group.TotalCalculatedWages,
            TotalPaidAmount: Number(totalPaidAmount.toFixed(2)),
            BalanceDue: balanceDue,
            ItemsSummary: group.ItemsSummary,
            Entries: group.Entries,
            TotalDcsCount: group.Entries.length,
            Payments: itemPayments
        };
    });

    consolidatedList.sort((a, b) => {
        if (b.WeekStartDate !== a.WeekStartDate) {
            return b.WeekStartDate.localeCompare(a.WeekStartDate);
        }
        return a.LoomName.localeCompare(b.LoomName);
    });

    return consolidatedList;
};

export const addFoldingPayment = async (data: {
    LoomId: number;
    WeekStartDate: string;
    PaymentDate: string;
    Amount: number;
    PaymentType: string;
    Note?: string;
}) => {
    const { LoomId, WeekStartDate, PaymentDate, Amount, PaymentType, Note } = data;
    const [result]: any = await db.query(
        `INSERT INTO folding_payments (LoomId, WeekStartDate, PaymentDate, Amount, PaymentType, Note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            Number(LoomId),
            WeekStartDate,
            PaymentDate,
            Number(Amount),
            PaymentType || 'Cash',
            Note || null
        ]
    );

    return result;
};

export const deleteFoldingPayment = async (paymentId: number) => {

    const [result]: any = await db.query(
        `DELETE FROM folding_payments WHERE PaymentId = ?`,
        [Number(paymentId)]
    );

    return result.affectedRows;
};

export const updateFoldingLoomWageRate = async (
    loomId: number,
    rate: number,
    effectiveFrom?: string
) => {
    const lid = Number(loomId);
    const newRate = Number(rate) || 0;
    const effDate = effectiveFrom && effectiveFrom.trim() !== ''
        ? effectiveFrom.trim()
        : new Date().toISOString().split('T')[0];

    // Preserve previous rate as baseline before inserting first history entry so past weeks stay unchanged
    const [existingHistory]: any = await db.query(
        `SELECT RateId FROM folding_wage_rates WHERE LoomId = ? LIMIT 1`,
        [lid]
    );
    if (!existingHistory || existingHistory.length === 0) {
        const [loomRows]: any = await db.query(
            `SELECT COALESCE(WageRate, 0) AS WageRate FROM loom_details WHERE LoomId = ?`,
            [lid]
        );
        const oldRate = loomRows?.[0] ? parseFloat(loomRows[0].WageRate) || 0 : 0;
        if (oldRate > 0 && effDate > '2000-01-01') {
            await db.query(
                `INSERT IGNORE INTO folding_wage_rates (LoomId, WageRate, EffectiveFrom) VALUES (?, ?, '2000-01-01')`,
                [lid, oldRate]
            );
        }
    }

    await db.query(
        `INSERT INTO folding_wage_rates (LoomId, WageRate, EffectiveFrom)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE WageRate = VALUES(WageRate)`,
        [lid, newRate, effDate]
    );

    const [latestRows]: any = await db.query(
        `SELECT WageRate FROM folding_wage_rates WHERE LoomId = ? ORDER BY EffectiveFrom DESC, RateId DESC LIMIT 1`,
        [lid]
    );
    const currentLatestRate = latestRows?.[0] ? parseFloat(latestRows[0].WageRate) || 0 : newRate;

    await db.query(
        `UPDATE loom_details SET WageRate = ? WHERE LoomId = ?`,
        [currentLatestRate, lid]
    );
    return true;
};

export const updateFoldingLoomOpeningBalance = async (loomId: number, balance: number) => {
    await db.query(
        `UPDATE loom_details SET OpeningBalance = ? WHERE LoomId = ?`,
        [Number(balance) || 0, Number(loomId)]
    );
    return true;
};


export const getUnpaidFoldingBills = async (loomId: number, startDate: string = '2026-09-27') => {
    const list = await getFoldingWagesConsolidated(null, loomId, startDate);
    const unpaid = list
        .filter(r => r.BalanceDue > 0.01)
        .sort((a, b) => a.WeekStartDate.localeCompare(b.WeekStartDate));
    return unpaid;
};

export const processFoldingLumpSumPaymentRepo = async (data: {
    loomId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    note?: string;
    selectedWeekStartDates?: string[];
}) => {
    const { loomId, amount, paymentDate, paymentType, note, selectedWeekStartDates } = data;
    const unpaidBills = await getUnpaidFoldingBills(Number(loomId));

    if (!unpaidBills || unpaidBills.length === 0) {
        return {
            success: false,
            message: "No pending unpaid folding bills found for this loom/folder."
        };
    }

    let targetBills = unpaidBills;
    if (selectedWeekStartDates && selectedWeekStartDates.length > 0) {
        const selectedSet = new Set(selectedWeekStartDates);
        targetBills = unpaidBills.filter(b => selectedSet.has(b.WeekStartDate));
        if (targetBills.length === 0) {
            return {
                success: false,
                message: "None of the selected folding bills have an outstanding balance."
            };
        }
    }

    let remainingAmount = Number(amount);
    if (isNaN(remainingAmount) || remainingAmount <= 0) {
        return {
            success: false,
            message: "Please enter a valid payment amount greater than 0."
        };
    }

    const allocatedBills: any[] = [];
    let totalAllocated = 0;

    for (const bill of targetBills) {
        if (remainingAmount <= 0.001) break;

        const balanceDue = Number(bill.BalanceDue || 0);
        if (balanceDue <= 0.001) continue;

        const payForThisBill = Math.min(remainingAmount, balanceDue);
        const payAmountRounded = Number(payForThisBill.toFixed(2));

        const paymentNote = note && note.trim() !== ''
            ? `${note.trim()} (Lump-sum)`
            : 'Lump-sum folding payment';

        await addFoldingPayment({
            LoomId: Number(loomId),
            WeekStartDate: bill.WeekStartDate,
            PaymentDate: paymentDate,
            Amount: payAmountRounded,
            PaymentType: paymentType || 'Cash',
            Note: paymentNote
        });

        remainingAmount = Number((remainingAmount - payAmountRounded).toFixed(2));
        totalAllocated = Number((totalAllocated + payAmountRounded).toFixed(2));

        allocatedBills.push({
            WeekStartDate: bill.WeekStartDate,
            WeekEndDate: bill.WeekEndDate,
            TotalCalculatedWages: bill.TotalCalculatedWages,
            PreviousPaid: bill.TotalPaidAmount,
            AllocatedAmount: payAmountRounded,
            NewBalanceDue: Number(Math.max(0, balanceDue - payAmountRounded).toFixed(2))
        });
    }

    return {
        success: true,
        totalAllocated,
        excessRemaining: Number(Math.max(0, remainingAmount).toFixed(2)),
        allocatedCount: allocatedBills.length,
        allocatedBills
    };
};
