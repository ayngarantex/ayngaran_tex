"use server";

import {
    getFoldingEntries,
    getFoldingCount,
    getFoldingById,
    createFoldingEntry,
    updateFoldingEntry,
    deleteFoldingEntry,
    getFoldingWagesConsolidated,
    addFoldingPayment,
    deleteFoldingPayment,
    updateFoldingLoomWageRate,
    updateFoldingLoomOpeningBalance,
    getUnpaidFoldingBills,
    processFoldingLumpSumPaymentRepo
} from "@/server/repositories/foldingRepositories";
import { pageLimit } from "@/app/lib/utils";

export const fetchFoldingEntries = async (
    search: string = "",
    page: number = 1,
    limit: number = pageLimit,
    entryType: string = "",
    productItem: string = ""
) => {
    try {
        const rows = await getFoldingEntries(search || null, page, limit, entryType || null, productItem || null);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchFoldingEntries Error:", err);
        return [];
    }
};

export const fetchFoldingCount = async (
    search: string = "",
    entryType: string = "",
    productItem: string = ""
) => {
    try {
        const count = await getFoldingCount(search || null, entryType || null, productItem || null);
        return Number(count) || 0;
    } catch (err) {
        console.error("fetchFoldingCount Error:", err);
        return 0;
    }
};

export const fetchFoldingById = async (id: number) => {
    try {
        const row = await getFoldingById(id);
        return row ? JSON.parse(JSON.stringify(row)) : null;
    } catch (err) {
        console.error("fetchFoldingById Error:", err);
        return null;
    }
};

export interface FoldingData {
    Date: string;
    DcNumber?: string;
    LoomId?: number;
    Type?: string;
    Folder?: string;
    FoldedStatus?: string;
    Items: Record<string, number>;
    Notes?: string;
}

export const saveFoldingEntry = async (data: FoldingData) => {
    try {
        const res = await createFoldingEntry(data);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("saveFoldingEntry Error:", err);
        return { success: false, error: err.message || "Failed to save folding entry" };
    }
};

export interface TransferFoldingData {
    Date: string;
    DcNumber?: string;
    LoomId?: number;
    Folder?: string;
    FromProduct: string;
    ToProduct: string;
    Quantity: number;
    Notes?: string;
}

export const transferFoldingProduct = async (data: TransferFoldingData, foldingId?: number) => {
    try {
        const qty = Number(data.Quantity);
        if (!data.FromProduct || !data.ToProduct) {
            return { success: false, error: "Please select both From and To products" };
        }
        if (data.FromProduct === data.ToProduct) {
            return { success: false, error: "From Product and To Product must be different" };
        }
        if (!Number.isFinite(qty) || qty <= 0) {
            return { success: false, error: "Quantity must be greater than 0" };
        }

        const payload: FoldingData = {
            Date: data.Date,
            DcNumber: data.DcNumber || "",
            LoomId: data.LoomId,
            Folder: data.Folder,
            Type: "Transfer",
            FoldedStatus: "transfer",
            Items: {
                [data.FromProduct]: -qty,
                [data.ToProduct]: qty,
            },
            Notes: data.Notes?.trim() || `Transfer: ${data.FromProduct} -> ${data.ToProduct} (${qty} pcs)`,
        };

        if (foldingId) {
            const res = await updateFoldingEntry(foldingId, payload);
            return { success: true, count: res };
        }
        const res = await createFoldingEntry(payload);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("transferFoldingProduct Error:", err);
        return { success: false, error: err.message || "Failed to transfer folding product" };
    }
};

export const modifyFoldingEntry = async (
    id: number,
    data: FoldingData
) => {
    try {
        const res = await updateFoldingEntry(id, data);
        return { success: true, count: res };
    } catch (err: any) {
        console.error("modifyFoldingEntry Error:", err);
        return { success: false, error: err.message || "Failed to update folding entry" };
    }
};

export const removeFoldingEntry = async (id: number) => {
    try {
        const res = await deleteFoldingEntry(id);
        return { success: true, count: res };
    } catch (err: any) {
        console.error("removeFoldingEntry Error:", err);
        return { success: false, error: err.message || "Failed to delete folding entry" };
    }
};

// ==========================================
// Weekly Reconciliation & Payment Actions
// ==========================================

export const fetchFoldingWagesConsolidated = async (
    search: string = "",
    loomId: string = "",
    startDate: string = "2026-09-27"
) => {
    try {
        const rows = await getFoldingWagesConsolidated(
            search || null,
            loomId || null,
            startDate || "2026-09-27"
        );
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchFoldingWagesConsolidated Error:", err);
        return [];
    }
};

export const fetchUnpaidFoldingBills = async (loomId: number) => {
    try {
        const rows = await getUnpaidFoldingBills(Number(loomId));
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchUnpaidFoldingBills Error:", err);
        return [];
    }
};

export const processFoldingLumpSumPayment = async (data: {
    loomId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    note?: string;
    selectedWeekStartDates?: string[];
}) => {
    try {
        const res = await processFoldingLumpSumPaymentRepo(data);
        return JSON.parse(JSON.stringify(res));
    } catch (err: any) {
        console.error("processFoldingLumpSumPayment Error:", err);
        return { success: false, message: err?.message || "Failed to process folding lump-sum payment" };
    }
};

export const saveFoldingPayment = async (paymentData: {
    LoomId: number;
    WeekStartDate: string;
    PaymentDate: string;
    Amount: number;
    PaymentType: string;
    Note?: string;
}) => {
    try {
        const res = await addFoldingPayment(paymentData);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("saveFoldingPayment Error:", err);
        return { success: false, error: err.message || "Failed to save payment" };
    }
};

export const removeFoldingPayment = async (paymentId: number) => {
    try {
        const res = await deleteFoldingPayment(paymentId);
        return { success: true, count: res };
    } catch (err: any) {
        console.error("removeFoldingPayment Error:", err);
        return { success: false, error: err.message || "Failed to delete payment" };
    }
};

export const saveFoldingWageRate = async (loomId: number, rate: number, effectiveFrom?: string) => {
    try {
        await updateFoldingLoomWageRate(loomId, rate, effectiveFrom);
        return { success: true };
    } catch (err: any) {
        console.error("saveFoldingWageRate Error:", err);
        return { success: false, error: err.message || "Failed to save wage rate" };
    }
};

export const saveFoldingOpeningBalance = async (loomId: number, balance: number) => {
    try {
        await updateFoldingLoomOpeningBalance(loomId, balance);
        return { success: true };
    } catch (err: any) {
        console.error("saveFoldingOpeningBalance Error:", err);
        return { success: false, error: err.message || "Failed to save opening balance" };
    }
};
