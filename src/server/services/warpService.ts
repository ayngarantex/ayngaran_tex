import * as repo from '../repositories/warpRepositories';

export const getWarpSummary = async (search: any, loomId: any, sizingId: any, page?: any, limit?: any, status?: any, sortBy?: any, sortOrder?: any) => {
    return await repo.getWarpSummary(search, loomId, sizingId, page || null, limit || null, status || null, sortBy || null, sortOrder || null);
};
export const getWarpSummaryCount = async (search: any, loomId: any, sizingId: any, status?: any) => {
    return await repo.getWarpSummaryCount(search, loomId, sizingId, status || null);
};

export const getWarpById = async (id: any) => {
    return await repo.getWarpById(id);
};
export const getWarpSummaryById = async (loomId: any, sizingId: any) => {
    return await repo.getWarpSummaryById(loomId, sizingId);
};
export const updateWarp = async (warpData: any) => {
    return await repo.updateWarp(warpData);
};
export const updateWarpSummary = async (summaryData: any) => {
    return await repo.updateWarpSummary(summaryData);
};
