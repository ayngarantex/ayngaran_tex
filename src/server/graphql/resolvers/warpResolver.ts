import * as service from '../../services/warpService';

export const warpResolver = {
    Query: {
        warpSummary: async (_: unknown, { search, loomId, sizingId }: any) => {
            return await service.getWarpSummary(search, loomId, sizingId);
        },
        warp: async (_: unknown, { Id }: any) => {
            return await service.getWarpById(Id);
        },
        warpSummaryById: async (_: unknown, { loomId, sizingId }: any) => {
            return await service.getWarpSummaryById(loomId, sizingId);
        },
    },
    Mutation: {
        updateWarp: async (_: unknown, { warpData }: any) => {
            return await service.updateWarp(warpData);
        },
        updateWarpSummary: async (_: unknown, { summaryData }: any) => {
            return await service.updateWarpSummary(summaryData);
        },
    },
};
