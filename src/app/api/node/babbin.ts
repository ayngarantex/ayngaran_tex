"use server";

import { revalidatePath } from "next/cache";
import { pageLimit } from "@/app/lib/utils";
import {
    getBabbinEntries,
    getBabbinEntriesCount,
    getBabbinEntryById,
    createBabbinEntry as createBabbinEntryRepo,
    createBabbinEntriesBatch as createBabbinEntriesBatchRepo,
    updateBabbinEntry as updateBabbinEntryRepo,
    deleteBabbinEntry as deleteBabbinEntryRepo,
    getBabbinStockAndLoomBalances,
    BabbinEntryFilter,
} from "@/server/repositories/babbinRepositories";

export const fetchBabbinEntries = async (filter: BabbinEntryFilter = {}) => {
    try {
        const rows = await getBabbinEntries({ ...filter, limit: filter.limit ?? pageLimit });
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchBabbinEntries Error:", err);
        return [];
    }
};

export const fetchBabbinEntriesCount = async (filter: BabbinEntryFilter = {}) => {
    try {
        const count = await getBabbinEntriesCount(filter);
        return Number(count) || 0;
    } catch (err) {
        console.error("fetchBabbinEntriesCount Error:", err);
        return 0;
    }
};

export const fetchBabbinEntryById = async (id: number | string) => {
    try {
        const row = await getBabbinEntryById(id);
        return row ? JSON.parse(JSON.stringify(row)) : null;
    } catch (err) {
        console.error("fetchBabbinEntryById Error:", err);
        return null;
    }
};

export const fetchBabbinStockSummary = async () => {
    try {
        const data = await getBabbinStockAndLoomBalances();
        return JSON.parse(JSON.stringify(data));
    } catch (err) {
        console.error("fetchBabbinStockSummary Error:", err);
        return { emptyBabbinsInHand: 0, colorStocks: [], babbinColors: [], inHandStockItems: [], loomBalances: [] };
    }
};

export const createBabbinEntry = async (data: any) => {
    const res = await createBabbinEntryRepo(data);
    revalidatePath('/admin/babbin');
    return JSON.parse(JSON.stringify(res));
};

export const createBabbinEntriesBatch = async (entries: any[]) => {
    const res = await createBabbinEntriesBatchRepo(entries);
    revalidatePath('/admin/babbin');
    return JSON.parse(JSON.stringify(res));
};

export const updateBabbinEntry = async (id: number | string, data: any) => {
    const res = await updateBabbinEntryRepo(id, data);
    revalidatePath('/admin/babbin');
    return JSON.parse(JSON.stringify(res));
};

export const deleteBabbinEntry = async (id: number | string) => {
    const res = await deleteBabbinEntryRepo(id);
    revalidatePath('/admin/babbin');
    return JSON.parse(JSON.stringify(res));
};
