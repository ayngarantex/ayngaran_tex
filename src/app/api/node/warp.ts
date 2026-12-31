"use server";

import { pageLimit } from "@/app/lib/utils";
import { getWarpById, updateWarp as updateWarpRepo, getWarpSummary, getWarpSummaryCount, getWarpSummaryById, updateWarpSummary as updateWarpSummaryRepo, getWarpDetailsBySizingAndLoomRepo } from "@/server/repositories/warpRepositories";

export const fetchWarpById = async (id: string) => {
    try {
        const data = await getWarpById(id);
        return data ? JSON.parse(JSON.stringify(data)) : null;
    } catch (err) {
        console.error("fetchWarpById Error:", err);
        return null;
    }
};

export const updateWarp = async (warpData: any) => {
    const res = await updateWarpRepo(warpData);
    return JSON.parse(JSON.stringify(res));
};

export const fetchWarpSummary = async (
    query: string,
    loomId: string,
    sizingId: string,
    currentPage: number,
    status?: string,
    sortBy?: string,
    sortOrder?: string
) => {
    try {
        const rows = await getWarpSummary(query || null, loomId || null, sizingId || null, currentPage || 1, pageLimit, status || null, sortBy || null, sortOrder || null);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchWarpSummary Error:", err);
        return [];
    }
};

export const fetchWarpSummaryCount = async (
    query: string,
    loomId: string,
    sizingId: string,
    status?: string
) => {
    try {
        const count = await getWarpSummaryCount(query || null, loomId || null, sizingId || null, status || null);
        return count || 0;
    } catch (err) {
        console.error("fetchWarpSummaryCount Error:", err);
        return 0;
    }
};

export const fetchWarpSummaryById = async (sizingId: string, loomId: string) => {
    try {
        const data = await getWarpSummaryById(sizingId, loomId);
        return data ? JSON.parse(JSON.stringify(data)) : null;
    } catch (err) {
        console.error("fetchWarpSummaryById Error:", err);
        return null;
    }
};

export const updateWarpSummary = async (summaryData: any) => {
    const res = await updateWarpSummaryRepo(summaryData);
    return JSON.parse(JSON.stringify(res));
};

export const fetchWarpDetails = async (sizingId: number | string, loomId: number | string) => {
    try {
        const rows = await getWarpDetailsBySizingAndLoomRepo(sizingId, loomId);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchWarpDetails Error:", err);
        return [];
    }
};