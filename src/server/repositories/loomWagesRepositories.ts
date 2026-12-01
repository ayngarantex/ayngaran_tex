import db from '../config/db';

// Helper function to calculate Sunday-to-Saturday week range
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

// Save or Update default wage rate for a Loom
export const updateLoomDefaultWageRate = async (loomId: number, rate: number) => {
    await db.query(
        `UPDATE loom_details SET WageRate = ? WHERE LoomId = ?`,
        [Number(rate) || 0, Number(loomId)]
    );
    return true;
};

// Save or Update specific wage rate for a Sizing/Warp on a Loom
export const updateSizingWarpWageRate = async (
    sizingId: number,
    rate: number,
    warpId?: number | null,
    loomId?: number | null
) => {
    const wageRate = Number(rate) || 0;

    if (warpId) {
        await db.query(
            `UPDATE sizing_warp_details SET WageRate = ? WHERE WarpId = ?`,
            [wageRate, Number(warpId)]
        );
    } else if (sizingId && loomId) {
        await db.query(
            `UPDATE sizing_warp_details SET WageRate = ? WHERE SizingId = ? AND LoomId = ?`,
            [wageRate, Number(sizingId), Number(loomId)]
        );
    } else if (sizingId) {
        await db.query(
            `UPDATE sizing_warp_details SET WageRate = ? WHERE SizingId = ?`,
            [wageRate, Number(sizingId)]
        );
    }

    return true;
};

// Save or Update opening balance before 2026-09-27 for a Loom
export const updateLoomOpeningBalance = async (loomId: number, balance: number) => {
    await db.query(
        `UPDATE loom_details SET OpeningBalance = ? WHERE LoomId = ?`,
        [Number(balance) || 0, Number(loomId)]
    );
    return true;
};

export const getLoomWagesConsolidated = async (
    search: string | null = null,
    loomId: any = null,
    startDate: string = '2026-09-27'
) => {
    // Fetch loom default wage rates & opening balances
    const [loomsList]: any = await db.query(`SELECT LoomId, LoomName, COALESCE(WageRate, 0) AS DefaultWageRate, COALESCE(OpeningBalance, 0) AS OpeningBalance FROM loom_details`);
    const loomNameMap: Record<number, string> = {};
    const loomDefaultWageMap: Record<number, number> = {};
    const loomOpeningBalanceMap: Record<number, number> = {};
    for (const l of loomsList) {
        loomNameMap[l.LoomId] = l.LoomName;
        loomDefaultWageMap[l.LoomId] = parseFloat(l.DefaultWageRate) || 0;
        loomOpeningBalanceMap[l.LoomId] = parseFloat(l.OpeningBalance) || 0;
    }

    // Safely check if WageRate column exists in sizing_warp_details
    let hasWarpWageRateCol = false;
    try {
        const [cols]: any = await db.query(`SHOW COLUMNS FROM sizing_warp_details LIKE 'WageRate'`);
        hasWarpWageRateCol = cols.length > 0;
    } catch (e) { }

    // Map custom warp wage rates per WarpId and per (SizingId + LoomId)
    // A warp assigned to different looms must use the rate specific to that warp/loom!
    const warpWageMap: Record<number, number> = {};
    const sizingLoomWageMap: Record<string, number> = {};

    if (hasWarpWageRateCol) {
        const [swdRates]: any = await db.query(
            `SELECT WarpId, SizingId, LoomId, WageRate FROM sizing_warp_details WHERE WageRate > 0`
        );
        for (const w of swdRates) {
            const rate = parseFloat(w.WageRate) || 0;
            if (w.WarpId) warpWageMap[w.WarpId] = rate;
            if (w.SizingId && w.LoomId) sizingLoomWageMap[`${w.SizingId}_${w.LoomId}`] = rate;
        }
    }

    // Direct 1:1 SELECT on sizing_summary_details with exact warp wage rate (No Cartesian product joins!)
    let sql = `
        SELECT 
            SSD.DcId,
            SSD.LoomId,
            L.LoomName,
            SSD.Dc,
            DATE_FORMAT(SSD.Date, '%Y-%m-%d') AS Date,
            SSD.SizingId,
            S.Color,
            SSD.WarpId,
            ${hasWarpWageRateCol ? 'SWD.WageRate AS DirectWarpWageRate,' : 'NULL AS DirectWarpWageRate,'}
            COALESCE(CAST(SSD.Piece AS UNSIGNED), 0) AS Piece,
            COALESCE(CAST(SSD.Count AS UNSIGNED), 0) AS Count,
            ROUND(COALESCE(CAST(SSD.Weight AS DECIMAL(10,2)), 0), 2) AS Weight
        FROM sizing_summary_details SSD
        LEFT JOIN loom_details L ON SSD.LoomId = L.LoomId
        LEFT JOIN sizing S ON SSD.SizingId = S.SizingId
        ${hasWarpWageRateCol ? 'LEFT JOIN sizing_warp_details SWD ON SSD.WarpId = SWD.WarpId' : ''}
        WHERE SSD.Date >= ?
    `;

    const params: any[] = [startDate];

    if (loomId) {
        sql += ` AND SSD.LoomId = ?`;
        params.push(Number(loomId));
    }

    if (search && search.trim() !== '') {
        const searchEscaped = `%${search.trim().toLowerCase()}%`;
        sql += ` AND (LOWER(L.LoomName) LIKE ? OR LOWER(SSD.Dc) LIKE ? OR LOWER(S.Color) LIKE ?)`;
        params.push(searchEscaped, searchEscaped, searchEscaped);
    }

    sql += ` ORDER BY SSD.Date DESC, SSD.Dc DESC, SSD.DcId ASC`;

    const [detailRows]: any = await db.query(sql, params);

    // Group rows by LoomId + WeekStartDate
    const weeklyGroupMap: Record<string, {
        LoomId: number;
        LoomName: string;
        DefaultWageRate: number;
        WeekStartDate: string;
        WeekEndDate: string;
        TotalCount: number;
        TotalWeight: number;
        TotalCalculatedWages: number;
        ShortageCount?: number;
        ShortageDeduction?: number;
        DamageCount?: number;
        DamageDeduction?: number;
        DcMap: Record<string, {
            Dc: string;
            DcDate: string;
            SizingId?: number;
            Color: string;
            TotalCount: number;
            TotalWeight: number;
            TotalCalculatedWages: number;
            Pieces: any[];
        }>;
    }> = {};

    for (const row of detailRows) {
        if (!row.Date) continue;

        const { weekStart, weekEnd } = getWeekRange(row.Date);
        const weekKey = `${row.LoomId}_${weekStart}`;
        const loomDefaultRate = loomDefaultWageMap[row.LoomId] || 0;

        // 1. Direct rate from the specific warp
        const directWarpRate = (row.DirectWarpWageRate !== null && row.DirectWarpWageRate !== undefined)
            ? parseFloat(row.DirectWarpWageRate)
            : 0;

        // 2. Warp lookup rate by WarpId
        const warpLookupRate = row.WarpId ? (warpWageMap[row.WarpId] || 0) : 0;

        // 3. Sizing + Loom rate lookup (in case WarpId was not recorded in SSD)
        const sizingLoomKey = (row.SizingId && row.LoomId) ? `${row.SizingId}_${row.LoomId}` : '';
        const sizingLoomRate = sizingLoomKey ? (sizingLoomWageMap[sizingLoomKey] || 0) : 0;

        let customRate: number | undefined = undefined;
        if (directWarpRate > 0) {
            customRate = directWarpRate;
        } else if (warpLookupRate > 0) {
            customRate = warpLookupRate;
        } else if (sizingLoomRate > 0) {
            customRate = sizingLoomRate;
        }

        const effectiveWageRate = (customRate !== undefined && customRate > 0)
            ? customRate
            : loomDefaultRate;

        const pieceCount = Number(row.Count) || 0;
        const pieceCalculatedWage = pieceCount * effectiveWageRate;

        if (!weeklyGroupMap[weekKey]) {
            weeklyGroupMap[weekKey] = {
                LoomId: row.LoomId,
                LoomName: row.LoomName || 'Unassigned',
                DefaultWageRate: loomDefaultRate,
                WeekStartDate: weekStart,
                WeekEndDate: weekEnd,
                TotalCount: 0,
                TotalWeight: 0,
                TotalCalculatedWages: 0,
                ShortageCount: 0,
                ShortageDeduction: 0,
                DamageCount: 0,
                DamageDeduction: 0,
                DcMap: {}
            };
        }

        const weekGroup = weeklyGroupMap[weekKey];
        weekGroup.TotalCount += pieceCount;
        weekGroup.TotalWeight += Number(row.Weight) || 0;
        weekGroup.TotalCalculatedWages += pieceCalculatedWage;

        // Group DCs inside this week
        const dcKey = row.Dc || 'NO_DC';
        if (!weekGroup.DcMap[dcKey]) {
            weekGroup.DcMap[dcKey] = {
                Dc: row.Dc || '-',
                DcDate: row.Date,
                SizingId: row.SizingId,
                Color: row.Color || '-',
                TotalCount: 0,
                TotalWeight: 0,
                TotalCalculatedWages: 0,
                Pieces: []
            };
        }

        const dcGroup = weekGroup.DcMap[dcKey];
        dcGroup.TotalCount += pieceCount;
        dcGroup.TotalWeight += Number(row.Weight) || 0;
        dcGroup.TotalCalculatedWages += pieceCalculatedWage;

        dcGroup.Pieces.push({
            DcId: row.DcId,
            Date: row.Date,
            Piece: row.Piece,
            Count: pieceCount,
            Weight: Number(row.Weight) || 0,
            WarpId: row.WarpId,
            SizingId: row.SizingId,
            LoomId: row.LoomId,
            Color: row.Color || '-',
            WageRate: effectiveWageRate,
            HasCustomWarpRate: customRate !== undefined && customRate > 0,
            CalculatedWage: Number(pieceCalculatedWage.toFixed(2))
        });
    }

    // Apply Warp Shortages (from warp_shortages) into the week of ShortageDate
    try {
        const [wsTables]: any = await db.query(`SHOW TABLES LIKE 'warp_shortages'`);
        if (wsTables && wsTables.length > 0) {
            let wsSql = `
                SELECT
                    WS.ShortageId,
                    WS.WarpId,
                    WS.SizingId,
                    WS.LoomId,
                    L.LoomName,
                    S.Color,
                    DATE_FORMAT(WS.ShortageDate, '%Y-%m-%d') AS ShortageDate,
                    COALESCE(WS.Type, 'Shortage') AS ShortageType,
                    WS.Shortage,
                    WS.Note,
                    ${hasWarpWageRateCol ? 'SWD.WageRate AS DirectWarpWageRate' : 'NULL AS DirectWarpWageRate'}
                FROM warp_shortages WS
                LEFT JOIN loom_details L ON WS.LoomId = L.LoomId
                LEFT JOIN sizing S ON WS.SizingId = S.SizingId
                ${hasWarpWageRateCol ? 'LEFT JOIN sizing_warp_details SWD ON WS.WarpId = SWD.WarpId' : ''}
                WHERE WS.Shortage > 0
                  AND WS.ShortageDate IS NOT NULL
                  AND WS.ShortageDate >= ?
            `;
            const wsParams: any[] = [startDate];
            if (loomId) {
                wsSql += ` AND WS.LoomId = ?`;
                wsParams.push(Number(loomId));
            }
            if (search && search.trim() !== '') {
                const searchEscaped = `%${search.trim().toLowerCase()}%`;
                wsSql += ` AND (LOWER(COALESCE(L.LoomName, '')) LIKE ? OR LOWER(COALESCE(S.Color, '')) LIKE ?)`;
                wsParams.push(searchEscaped, searchEscaped);
            }
            const [shortageRows]: any = await db.query(wsSql, wsParams);

            for (const sr of shortageRows || []) {
                const { weekStart, weekEnd } = getWeekRange(sr.ShortageDate);
                const weekKey = `${sr.LoomId}_${weekStart}`;
                const loomDefaultRate = loomDefaultWageMap[sr.LoomId] || 0;

                const directWarpRate = (sr.DirectWarpWageRate !== null && sr.DirectWarpWageRate !== undefined)
                    ? parseFloat(sr.DirectWarpWageRate)
                    : 0;
                const warpLookupRate = sr.WarpId ? (warpWageMap[sr.WarpId] || 0) : 0;
                const sizingLoomKey = (sr.SizingId && sr.LoomId) ? `${sr.SizingId}_${sr.LoomId}` : '';
                const sizingLoomRate = sizingLoomKey ? (sizingLoomWageMap[sizingLoomKey] || 0) : 0;

                let customRate: number | undefined = undefined;
                if (directWarpRate > 0) customRate = directWarpRate;
                else if (warpLookupRate > 0) customRate = warpLookupRate;
                else if (sizingLoomRate > 0) customRate = sizingLoomRate;

                const effectiveWageRate = (customRate !== undefined && customRate > 0) ? customRate : loomDefaultRate;
                const shortageQty = Number(sr.Shortage) || 0;
                const shortageDeduction = shortageQty * effectiveWageRate;

                if (!weeklyGroupMap[weekKey]) {
                    weeklyGroupMap[weekKey] = {
                        LoomId: sr.LoomId,
                        LoomName: sr.LoomName || loomNameMap[sr.LoomId] || 'Unassigned',
                        DefaultWageRate: loomDefaultRate,
                        WeekStartDate: weekStart,
                        WeekEndDate: weekEnd,
                        TotalCount: 0,
                        TotalWeight: 0,
                        TotalCalculatedWages: 0,
                        ShortageCount: 0,
                        ShortageDeduction: 0,
                        DamageCount: 0,
                        DamageDeduction: 0,
                        DcMap: {}
                    };
                }

                const weekGroup = weeklyGroupMap[weekKey];
                if ((sr.ShortageType || 'Shortage') === 'Damage') {
                    weekGroup.DamageCount = Number(((weekGroup.DamageCount || 0) + shortageQty).toFixed(2));
                    weekGroup.DamageDeduction = Number(((weekGroup.DamageDeduction || 0) + shortageDeduction).toFixed(2));
                } else {
                    weekGroup.ShortageCount = Number(((weekGroup.ShortageCount || 0) + shortageQty).toFixed(2));
                    weekGroup.ShortageDeduction = Number(((weekGroup.ShortageDeduction || 0) + shortageDeduction).toFixed(2));
                }
                weekGroup.TotalCount = Number((weekGroup.TotalCount - shortageQty).toFixed(2));
                weekGroup.TotalCalculatedWages -= shortageDeduction;
            }
        }
    } catch (e) { }

    // Fetch payments
    const [payments]: any = await db.query(
        `SELECT 
            PaymentId,
            LoomId,
            DATE_FORMAT(WeekStartDate, '%Y-%m-%d') AS WeekStartDate,
            Dc,
            DATE_FORMAT(DcDate, '%Y-%m-%d') AS DcDate,
            SizingId,
            DATE_FORMAT(PaymentDate, '%Y-%m-%d') AS PaymentDate,
            Amount,
            PaymentType,
            Note,
            CreatedAt
         FROM loom_wages_payments
         ORDER BY PaymentDate DESC, PaymentId DESC`
    );

    const weeklyPaymentsMap: Record<string, any[]> = {};
    for (const p of payments) {
        let pWeekStart = p.WeekStartDate;
        let pWeekEnd = '';
        if (pWeekStart) {
            const range = getWeekRange(pWeekStart);
            pWeekStart = range.weekStart;
            pWeekEnd = range.weekEnd;
        } else if (p.DcDate) {
            const range = getWeekRange(p.DcDate);
            pWeekStart = range.weekStart;
            pWeekEnd = range.weekEnd;
        } else if (p.PaymentDate) {
            const range = getWeekRange(p.PaymentDate);
            pWeekStart = range.weekStart;
            pWeekEnd = range.weekEnd;
        }

        const key = pWeekStart ? `${p.LoomId}_${pWeekStart}` : '';

        if (key) {
            if (!weeklyPaymentsMap[key]) {
                weeklyPaymentsMap[key] = [];
            }
            weeklyPaymentsMap[key].push({
                ...p,
                Amount: parseFloat(p.Amount) || 0
            });

            // Ensure weeks that have payments/advances (e.g. standalone advance) still appear even if there are 0 DCs
            const matchesLoomFilter = !loomId || Number(p.LoomId) === Number(loomId);
            const matchesDateFilter = !startDate || pWeekStart >= startDate;
            const loomName = loomNameMap[p.LoomId] || `Loom #${p.LoomId}`;
            const matchesSearch = !search || search.trim() === '' || loomName.toLowerCase().includes(search.trim().toLowerCase());

            if (!weeklyGroupMap[key] && matchesLoomFilter && matchesDateFilter && matchesSearch) {
                weeklyGroupMap[key] = {
                    LoomId: p.LoomId,
                    LoomName: loomName,
                    DefaultWageRate: loomDefaultWageMap[p.LoomId] || 0,
                    WeekStartDate: pWeekStart,
                    WeekEndDate: pWeekEnd,
                    TotalCount: 0,
                    TotalWeight: 0,
                    TotalCalculatedWages: 0,
                    DcMap: {}
                };
            }
        }
    }

    // Calculate total advance given and total advance deducted per LoomId
    const loomAdvanceGivenMap: Record<number, number> = {};
    const loomAdvanceDeductedMap: Record<number, number> = {};

    for (const p of payments) {
        const lid = p.LoomId;
        const pt = (p.PaymentType || '').toLowerCase();
        const note = (p.Note || '').toLowerCase();
        const amt = parseFloat(p.Amount) || 0;

        const isDeduction = pt.includes('deduction') ||
            pt.includes('adjustment') ||
            note.includes('advance deduct') ||
            note.includes('adjusted from advance') ||
            note.includes('advance adjustment');

        const isGiven = !isDeduction && (
            pt === 'advance payment' ||
            pt === 'advance given' ||
            (pt.includes('advance') && (pt.includes('payment') || pt.includes('given'))) ||
            note.includes('advance given') ||
            note.includes('advance payment') ||
            note.includes('as advance')
        );

        if (isDeduction) {
            loomAdvanceDeductedMap[lid] = (loomAdvanceDeductedMap[lid] || 0) + amt;
        } else if (isGiven) {
            loomAdvanceGivenMap[lid] = (loomAdvanceGivenMap[lid] || 0) + amt;
        }
    }

    const loomPendingAdvanceMap: Record<number, number> = {};
    for (const lidStr of Object.keys(loomOpeningBalanceMap)) {
        const lid = Number(lidStr);
        const openingAdv = loomOpeningBalanceMap[lid] || 0;
        const advGiven = loomAdvanceGivenMap[lid] || 0;
        const advCut = loomAdvanceDeductedMap[lid] || 0;
        loomPendingAdvanceMap[lid] = Number(Math.max(0, openingAdv + advGiven - advCut).toFixed(2));
    }

    // Format consolidated list
    // Find earliest week for each LoomId in weeklyGroupMap to add OpeningBalance only once
    const loomEarliestWeekMap: Record<number, string> = {};
    for (const group of Object.values(weeklyGroupMap)) {
        if (!loomEarliestWeekMap[group.LoomId] || group.WeekStartDate < loomEarliestWeekMap[group.LoomId]) {
            loomEarliestWeekMap[group.LoomId] = group.WeekStartDate;
        }
    }

    const consolidatedList = Object.values(weeklyGroupMap).map(group => {
        const weekKey = `${group.LoomId}_${group.WeekStartDate}`;
        const itemPayments = weeklyPaymentsMap[weekKey] || [];
        const totalCalculatedWages = Number(group.TotalCalculatedWages.toFixed(2));

        const advanceDeductedAmount = itemPayments
            .filter(p => {
                const pt = (p.PaymentType || '').toLowerCase();
                const note = (p.Note || '').toLowerCase();
                return pt.includes('deduction') ||
                    pt.includes('adjustment') ||
                    note.includes('advance deduct') ||
                    note.includes('adjusted from advance') ||
                    note.includes('advance adjustment');
            })
            .reduce((sum, p) => sum + p.Amount, 0);

        const advancePaidAmount = itemPayments
            .filter(p => {
                const pt = (p.PaymentType || '').toLowerCase();
                const note = (p.Note || '').toLowerCase();
                if (pt.includes('deduction') || pt.includes('adjustment') || note.includes('deduct') || note.includes('adjust')) return false;
                return pt === 'advance payment' ||
                    pt === 'advance given' ||
                    (pt.includes('advance') && (pt.includes('payment') || pt.includes('given'))) ||
                    note.includes('advance given') ||
                    note.includes('advance payment') ||
                    note.includes('as advance');
            })
            .reduce((sum, p) => sum + p.Amount, 0);

        // Actual cash/bank wage payments (excluding Advance Payment and Advance Deduction)
        const paidInAmount = Number(
            Math.max(
                0,
                itemPayments.reduce(
                    (sum, p) => sum + ((p.PaymentType != 'Advance Payment' && p.PaymentType != 'Advance Deduction') ? p.Amount : 0),
                    0
                )
            ).toFixed(2)
        );
        const cashPaidAmount = paidInAmount;

        // Effective Paid Amount for the week = Cash Paid + Advance Paid (excludes Advance Deduction to avoid double-counting)
        const effectivePaidAmount = Number((cashPaidAmount + advancePaidAmount).toFixed(2));

        // Add opening balance ONLY ONCE per loom (applied to its earliest week row)
        const isEarliestWeekForLoom = loomEarliestWeekMap[group.LoomId] === group.WeekStartDate;
        const loomOpeningBalance = Number((loomOpeningBalanceMap[group.LoomId] || 0).toFixed(2));
        const openingBalanceToAdd = isEarliestWeekForLoom ? loomOpeningBalance : 0;

        const balanceDue = Number((openingBalanceToAdd + totalCalculatedWages - paidInAmount - advanceDeductedAmount).toFixed(2));

        const dcsList = Object.values(group.DcMap).map(dc => ({
            ...dc,
            TotalWeight: Number(dc.TotalWeight.toFixed(2)),
            TotalCalculatedWages: Number(dc.TotalCalculatedWages.toFixed(2))
        }));

        return {
            LoomId: group.LoomId,
            LoomName: group.LoomName,
            DefaultWageRate: group.DefaultWageRate,
            OpeningBalance: openingBalanceToAdd,
            WeekStartDate: group.WeekStartDate,
            WeekEndDate: group.WeekEndDate,
            TotalCount: group.TotalCount,
            TotalWeight: Number(group.TotalWeight.toFixed(2)),
            TotalCalculatedWages: totalCalculatedWages,
            ShortageCount: Number((group.ShortageCount || 0).toFixed(2)),
            ShortageDeduction: Number((group.ShortageDeduction || 0).toFixed(2)),
            DamageCount: Number((group.DamageCount || 0).toFixed(2)),
            DamageDeduction: Number((group.DamageDeduction || 0).toFixed(2)),
            paidInAmount: paidInAmount,
            TotalPaidAmount: effectivePaidAmount,
            CashPaidAmount: cashPaidAmount,
            AdvancePaidAmount: Number(advancePaidAmount.toFixed(2)),
            AdvanceDeductedAmount: Number(advanceDeductedAmount.toFixed(2)),
            LoomAdvancePending: loomPendingAdvanceMap[group.LoomId] || 0,
            BalanceDue: balanceDue,
            Dcs: dcsList,
            TotalDcsCount: dcsList.length,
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

export const addLoomWagePayment = async (data: {
    LoomId: number;
    WeekStartDate: string;
    Dc?: string;
    DcDate?: string;
    SizingId?: number;
    PaymentDate: string;
    Amount: number;
    PaymentType: string;
    Note: string;
}) => {

    const { LoomId, WeekStartDate, Dc, DcDate, SizingId, PaymentDate, Amount, PaymentType, Note } = data;
    const effectiveWeekStart = WeekStartDate || (PaymentDate ? getWeekRange(PaymentDate).weekStart : null);
    const [result]: any = await db.query(
        `INSERT INTO loom_wages_payments 
         (LoomId, WeekStartDate, Dc, DcDate, SizingId, PaymentDate, Amount, PaymentType, Note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            Number(LoomId),
            effectiveWeekStart,
            Dc || '',
            DcDate || null,
            SizingId ? Number(SizingId) : null,
            PaymentDate,
            Number(Amount),
            PaymentType || 'Cash',
            Note || null
        ]
    );

    return result;
};

export const deleteLoomWagePayment = async (paymentId: number) => {

    const [result]: any = await db.query(
        `DELETE FROM loom_wages_payments WHERE PaymentId = ?`,
        [Number(paymentId)]
    );

    return result.affectedRows;
};


export const getUnpaidLoomWageBills = async (loomId: number, startDate: string = '2026-09-27') => {
    const list = await getLoomWagesConsolidated(null, loomId, startDate);
    const unpaid = list
        .filter(r => r.BalanceDue > 0.01)
        .sort((a, b) => a.WeekStartDate.localeCompare(b.WeekStartDate));
    return unpaid;
};

export const processLoomWageLumpSumPaymentRepo = async (data: {
    loomId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    note?: string;
    selectedWeekStartDates?: string[];
}) => {
    const { loomId, amount, paymentDate, paymentType, note, selectedWeekStartDates } = data;
    const unpaidBills = await getUnpaidLoomWageBills(Number(loomId));

    if (!unpaidBills || unpaidBills.length === 0) {
        return {
            success: false,
            message: "No pending unpaid wage bills found for this loom."
        };
    }

    let targetBills = unpaidBills;
    if (selectedWeekStartDates && selectedWeekStartDates.length > 0) {
        const selectedSet = new Set(selectedWeekStartDates);
        targetBills = unpaidBills.filter(b => selectedSet.has(b.WeekStartDate));
        if (targetBills.length === 0) {
            return {
                success: false,
                message: "None of the selected bills have an outstanding balance."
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
            : 'Lump-sum payment';

        await addLoomWagePayment({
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
