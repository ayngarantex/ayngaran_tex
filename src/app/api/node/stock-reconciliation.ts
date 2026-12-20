"use server";

import {
    getStockReconciliation,
    saveProductFoldingMappings,
    StockReconciliationFilter,
} from "@/server/repositories/stockReconciliationRepositories";

export const fetchStockReconciliation = async (filter: StockReconciliationFilter = {}) => {
    try {
        const data = await getStockReconciliation(filter);
        return JSON.parse(JSON.stringify(data));
    } catch (err) {
        console.error("fetchStockReconciliation Error:", err);
        return {
            foldingItems: [],
            folders: [],
            itemsSummary: [],
            productMappings: [],
            matchingDcs: [],
            matchingInvoices: [],
        };
    }
};

export const updateProductFoldingMappings = async (
    mappings: { ProductId: number; FoldingItem: string }[]
) => {
    try {
        const res = await saveProductFoldingMappings(mappings);
        return JSON.parse(JSON.stringify(res));
    } catch (err: any) {
        console.error("updateProductFoldingMappings Error:", err);
        return { success: false, error: err?.message || "Failed to save mappings" };
    }
};
