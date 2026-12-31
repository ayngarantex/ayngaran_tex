"use server";

import {
  getBeamDashboardData,
  createBeamMovement,
  updateBeamMovement,
  deleteBeamMovement,
  BeamMovementInput,
} from "@/server/repositories/beamRepositories";

export const fetchBeamDashboard = async () => {
  try {
    const data = await getBeamDashboardData();
    return JSON.parse(JSON.stringify(data));
  } catch (err) {
    console.error("fetchBeamDashboard Error:", err);
    return {
      summary: {
        totalPurchased: 0,
        borrowedCount: 0,
        damagedCount: 0,
        totalExpected: 0,
        totalAccounted: 0,
        missingCount: 0,
        runningCount: 0,
        runningMeters: 0,
        runningWeight: 0,
        pendingCount: 0,
        pendingMeters: 0,
        pendingWeight: 0,
        emptyInLoomHand: 0,
        emptyInMyHand: 0,
        emptyWithSizing: 0,
      },
      runningWarps: [],
      pendingWarps: [],
      loomBalances: [],
      sizingBalances: [],
      movements: [],
      looms: [],
      sizingSuppliers: [],
    };
  }
};

export const saveBeamMovement = async (data: BeamMovementInput) => {
  try {
    if (!data.Date || !data.ActionType) {
      return { success: false, error: "Date and Action are required." };
    }
    const count = Number(data.BeamCount);
    if (!Number.isFinite(count) || count === 0) {
      return { success: false, error: "Beam count must be a non-zero number." };
    }
    const res = await createBeamMovement(data);
    return { success: true, data: JSON.parse(JSON.stringify(res)) };
  } catch (err: any) {
    console.error("saveBeamMovement Error:", err);
    return { success: false, error: err?.message || "Failed to save beam movement" };
  }
};

export const modifyBeamMovement = async (id: number, data: BeamMovementInput) => {
  try {
    const res = await updateBeamMovement(id, data);
    return { success: true, count: res };
  } catch (err: any) {
    console.error("modifyBeamMovement Error:", err);
    return { success: false, error: err?.message || "Failed to update beam movement" };
  }
};

export const removeBeamMovement = async (id: number) => {
  try {
    const res = await deleteBeamMovement(id);
    return { success: true, count: res };
  } catch (err: any) {
    console.error("removeBeamMovement Error:", err);
    return { success: false, error: err?.message || "Failed to delete beam movement" };
  }
};
