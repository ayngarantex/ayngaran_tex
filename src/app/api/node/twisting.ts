"use server";

import {
    getTwistingInwards,
    getTwistingListSummary,
    createTwistingInward,
    updateTwistingInward,
    deleteTwistingInward,
    getTwistingLedger,
    updateSupplierTwistingConfig,
    createAndLinkCustomerForSupplier,
    getTwistingLots,
    getTwistingLotsByCustomerId,
    createTwistingLot,
    updateTwistingLot,
    deleteTwistingLot,
    updateTwistingLotStatus,
    createTwistingPenalty,
    deleteTwistingPenalty,
    assignInvoiceToTwistingLot,
} from "@/server/repositories/twistingRepositories";

export const fetchTwistingLots = async (supplierId?: number | string) => {
    try {
        const rows = await getTwistingLots(supplierId ? Number(supplierId) : null);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchTwistingLots Error:", err);
        return [];
    }
};

export const fetchTwistingLotsByCustomer = async (customerId: number) => {
    try {
        const rows = await getTwistingLotsByCustomerId(Number(customerId));
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchTwistingLotsByCustomer Error:", err);
        return [];
    }
};

export const saveTwistingLot = async (data: {
    SupplierId: number;
    LotName: string;
    YarnCount?: string;
    StartDate?: string;
    Note?: string;
}) => {
    try {
        const res = await createTwistingLot(data);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("saveTwistingLot Error:", err);
        return { success: false, error: err?.message || "Failed to create lot" };
    }
};

export const toggleTwistingLotStatus = async (
    lotId: number,
    status: "Active" | "Completed",
    endDate?: string
) => {
    try {
        await updateTwistingLotStatus(lotId, status, endDate || null);
        return { success: true };
    } catch (err: any) {
        console.error("toggleTwistingLotStatus Error:", err);
        return { success: false, error: err?.message || "Failed to update lot status" };
    }
};

export const editTwistingLot = async (
    lotId: number,
    data: { LotName: string; YarnCount?: string; Note?: string }
) => {
    try {
        await updateTwistingLot(lotId, data);
        return { success: true };
    } catch (err: any) {
        console.error("editTwistingLot Error:", err);
        return { success: false, error: err?.message || "Failed to update lot" };
    }
};

export const removeTwistingLot = async (lotId: number) => {
    try {
        const affected = await deleteTwistingLot(lotId);
        return { success: affected > 0 };
    } catch (err: any) {
        console.error("removeTwistingLot Error:", err);
        return { success: false, error: err?.message || "Failed to delete lot" };
    }
};

export const fetchTwistingInwards = async (
    search: string = "",
    supplierId: string = "",
    startDate: string = "",
    endDate: string = "",
    lotId: string = ""
) => {
    try {
        const rows = await getTwistingInwards(
            search || null,
            supplierId ? Number(supplierId) : null,
            startDate || null,
            endDate || null,
            lotId ? Number(lotId) : null
        );
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchTwistingInwards Error:", err);
        return [];
    }
};

export const fetchTwistingListSummary = async (
    search: string = "",
    supplierId: string = "",
    startDate: string = "",
    endDate: string = "",
    lotId: string = ""
) => {
    try {
        const summary = await getTwistingListSummary(
            search || null,
            supplierId ? Number(supplierId) : null,
            startDate || null,
            endDate || null,
            lotId ? Number(lotId) : null
        );
        return JSON.parse(JSON.stringify(summary));
    } catch (err) {
        console.error("fetchTwistingListSummary Error:", err);
        return {
            totalReceivedKg: 0,
            totalWastageKg: 0,
            totalReturnedKg: 0,
            totalPenaltyKg: 0,
            totalPendingKg: 0,
        };
    }
};

export const saveTwistingInward = async (data: {
    TwistingId?: number;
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
    try {
        if (data.TwistingId) {
            const res = await updateTwistingInward(data.TwistingId, data);
            return { success: true, data: JSON.parse(JSON.stringify(res)) };
        }
        const res = await createTwistingInward(data);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("saveTwistingInward Error:", err);
        return { success: false, error: err?.message || "Failed to save twisting inward entry" };
    }
};

export const removeTwistingInward = async (twistingId: number) => {
    try {
        const affected = await deleteTwistingInward(twistingId);
        return { success: affected > 0 };
    } catch (err: any) {
        console.error("removeTwistingInward Error:", err);
        return { success: false, error: err?.message || "Failed to delete twisting inward entry" };
    }
};

export const fetchTwistingLedger = async (
    supplierId: number,
    startDate: string = "",
    endDate: string = "",
    lotId: string = ""
) => {
    try {
        const ledger = await getTwistingLedger(
            Number(supplierId),
            startDate || null,
            endDate || null,
            lotId ? Number(lotId) : null
        );
        return ledger ? JSON.parse(JSON.stringify(ledger)) : null;
    } catch (err) {
        console.error("fetchTwistingLedger Error:", err);
        return null;
    }
};

export const saveSupplierTwistingConfig = async (
    supplierId: number,
    linkedCustomerId: number | null,
    twistingOpeningKg: number
) => {
    try {
        await updateSupplierTwistingConfig(supplierId, linkedCustomerId, twistingOpeningKg);
        return { success: true };
    } catch (err: any) {
        console.error("saveSupplierTwistingConfig Error:", err);
        return { success: false, error: err?.message || "Failed to update twisting settings" };
    }
};

export const autoLinkCustomerToSupplier = async (supplierId: number) => {
    try {
        const customerId = await createAndLinkCustomerForSupplier(supplierId);
        return { success: true, customerId };
    } catch (err: any) {
        console.error("autoLinkCustomerToSupplier Error:", err);
        return { success: false, error: err?.message || "Failed to create linked customer" };
    }
};

export const saveTwistingPenalty = async (data: {
    SupplierId: number;
    LotId?: number | null;
    PenaltyDate: string;
    ShortageKg?: number;
    RatePerKg?: number;
    PenaltyAmount: number;
    Note?: string;
}) => {
    try {
        const res = await createTwistingPenalty(data);
        return { success: true, data: JSON.parse(JSON.stringify(res)) };
    } catch (err: any) {
        console.error("saveTwistingPenalty Error:", err);
        return { success: false, error: err?.message || "Failed to save shortage penalty" };
    }
};

export const removeTwistingPenalty = async (penaltyId: number) => {
    try {
        const affected = await deleteTwistingPenalty(penaltyId);
        return { success: affected > 0 };
    } catch (err: any) {
        console.error("removeTwistingPenalty Error:", err);
        return { success: false, error: err?.message || "Failed to delete shortage penalty" };
    }
};

export const linkInvoiceToTwistingLot = async (invoiceId: number, lotId: number | null) => {
    try {
        await assignInvoiceToTwistingLot(invoiceId, lotId);
        return { success: true };
    } catch (err: any) {
        console.error("linkInvoiceToTwistingLot Error:", err);
        return { success: false, error: err?.message || "Failed to link invoice to lot" };
    }
};
