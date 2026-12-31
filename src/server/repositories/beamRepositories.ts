import db from '../config/db';

let beamMovementsTableEnsured = false;

const ensureBeamMovementsTable = async (connOrDb: any = db) => {
  if (beamMovementsTableEnsured) return;
  await connOrDb.query(`
    CREATE TABLE IF NOT EXISTS beam_movements (
      MovementId INT AUTO_INCREMENT PRIMARY KEY,
      Date DATE NOT NULL,
      ActionType VARCHAR(50) NOT NULL,
      LoomId INT NULL,
      SupplierId INT NULL,
      BeamCount INT NOT NULL DEFAULT 0,
      Notes VARCHAR(500) NULL,
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_bm_date (Date),
      INDEX idx_bm_loom (LoomId),
      INDEX idx_bm_supplier (SupplierId)
    )
  `);
  beamMovementsTableEnsured = true;
};

export interface BeamMovementInput {
  Date: string;
  ActionType:
    | 'purchased'
    | 'borrowed_in'
    | 'borrowed_return'
    | 'damaged_hand'
    | 'damaged_loom'
    | 'opening_hand'
    | 'opening_loom'
    | 'opening_sizing'
    | 'loom_to_hand'
    | 'hand_to_sizing'
    | 'sizing_to_hand'
    | 'hand_to_loom';
  LoomId?: number | null;
  SupplierId?: number | null;
  BeamCount: number;
  Notes?: string;
}

export const createBeamMovement = async (data: BeamMovementInput) => {
  await ensureBeamMovementsTable();
  const [result]: any = await db.query(
    `INSERT INTO beam_movements (Date, ActionType, LoomId, SupplierId, BeamCount, Notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.Date,
      data.ActionType,
      data.LoomId ? Number(data.LoomId) : null,
      data.SupplierId ? Number(data.SupplierId) : null,
      Number(data.BeamCount) || 0,
      data.Notes?.trim() || null,
    ]
  );
  return result;
};

export const updateBeamMovement = async (id: number, data: BeamMovementInput) => {
  await ensureBeamMovementsTable();
  const [result]: any = await db.query(
    `UPDATE beam_movements
     SET Date = ?, ActionType = ?, LoomId = ?, SupplierId = ?, BeamCount = ?, Notes = ?
     WHERE MovementId = ?`,
    [
      data.Date,
      data.ActionType,
      data.LoomId ? Number(data.LoomId) : null,
      data.SupplierId ? Number(data.SupplierId) : null,
      Number(data.BeamCount) || 0,
      data.Notes?.trim() || null,
      Number(id),
    ]
  );
  return result.affectedRows;
};

export const deleteBeamMovement = async (id: number) => {
  await ensureBeamMovementsTable();
  const [result]: any = await db.query(
    `DELETE FROM beam_movements WHERE MovementId = ?`,
    [Number(id)]
  );
  return result.affectedRows;
};

export const DEFAULT_BEAM_START_DATE = '2026-10-24';

export const getBeamDashboardData = async (startDate: string = DEFAULT_BEAM_START_DATE) => {
  await ensureBeamMovementsTable();

  const [
    [warps],
    [looms],
    [sizingSuppliers],
    [movements],
    [receivedRows],
  ]: any = await Promise.all([
    db.query(
      `
      SELECT
        SWD.WarpId,
        SWD.SizingId,
        SWD.LoomId,
        SWD.LoomNumber,
        COALESCE(SWD.Weight, 0) AS Weight,
        COALESCE(SWD.Meters, 0) AS Meters,
        COALESCE(SWD.Color, S.Color, '') AS Color,
        COALESCE(
          NULLIF(SWD.DhotiMeter, 0),
          NULLIF(L.DhotiMeter, 0),
          CASE WHEN L.LoomId IN (11, 33) THEN 1.89 ELSE 1.93 END
        ) AS DhotiMeter,
        DATE_FORMAT(SWD.StartDate, '%Y-%m-%d') AS StartDate,
        DATE_FORMAT(SWD.CompletedDate, '%Y-%m-%d') AS CompletedDate,
        S.InvoiceNumber,
        DATE_FORMAT(S.InvoiceDate, '%Y-%m-%d') AS InvoiceDate,
        S.SupplierId,
        Sup.Name AS SupplierName,
        L.LoomName
      FROM sizing_warp_details SWD
      LEFT JOIN sizing S ON SWD.SizingId = S.SizingId
      LEFT JOIN suppliers Sup ON S.SupplierId = Sup.SupplierId
      LEFT JOIN loom_details L ON SWD.LoomId = L.LoomId
      WHERE (
          DATE(S.InvoiceDate) >= ?
          OR DATE(SWD.StartDate) >= ?
          OR DATE(SWD.CompletedDate) >= ?
      )
        AND COALESCE(SWD.Meters, 0) <= 1000
      ORDER BY S.InvoiceDate DESC, SWD.WarpId DESC
      `,
      [startDate, startDate, startDate]
    ),
    db.query(`
      SELECT LoomId, LoomName, LoomType, COALESCE(Count, 0) AS Count
      FROM loom_details
      WHERE LOWER(COALESCE(LoomType, '')) = 'loom'
      ORDER BY COALESCE(Count, 0) DESC, LoomName ASC
    `),
    db.query(`
      SELECT SupplierId, Name
      FROM suppliers
      WHERE LOWER(COALESCE(Type, '')) = 'sizing'
      ORDER BY Name ASC
    `),
    db.query(`
      SELECT
        BM.MovementId,
        DATE_FORMAT(BM.Date, '%Y-%m-%d') AS Date,
        BM.ActionType,
        BM.LoomId,
        BM.SupplierId,
        BM.BeamCount,
        BM.Notes,
        L.LoomName,
        Sup.Name AS SupplierName
      FROM beam_movements BM
      LEFT JOIN loom_details L ON BM.LoomId = L.LoomId
      LEFT JOIN suppliers Sup ON BM.SupplierId = Sup.SupplierId
      ORDER BY BM.Date DESC, BM.MovementId DESC
    `),
    db.query(`
      SELECT SizingId, LoomId, COALESCE(SUM(Count), 0) AS ReceivedDhoties
      FROM sizing_summary_details
      GROUP BY SizingId, LoomId
    `),
  ]);

  const receivedDhotiesMap: Record<string, number> = {};
  for (const r of receivedRows || []) {
    receivedDhotiesMap[`${r.SizingId}_${r.LoomId}`] = Number(r.ReceivedDhoties) || 0;
  }

  const runningWarps: any[] = [];
  const pendingWarps: any[] = [];

  // Track opening dates so historical completed warps/sizing before opening don't double-count
  let openingHandDate = '';
  const loomOpeningDateMap: Record<number, string> = {};
  const sizingOpeningDateMap: Record<number, string> = {};

  for (const m of movements || []) {
    if (m.ActionType === 'opening_hand' && m.Date) {
      if (!openingHandDate || m.Date > openingHandDate) {
        openingHandDate = m.Date;
      }
    }
    if (m.ActionType === 'opening_loom' && m.LoomId) {
      const lid = Number(m.LoomId);
      if (!loomOpeningDateMap[lid] || m.Date > loomOpeningDateMap[lid]) {
        loomOpeningDateMap[lid] = m.Date;
      }
    }
    if ((m.ActionType === 'opening_sizing' || m.ActionType === 'hand_to_sizing') && m.SupplierId) {
      const sid = Number(m.SupplierId);
      if (m.ActionType === 'opening_sizing') {
        if (!sizingOpeningDateMap[sid] || m.Date > sizingOpeningDateMap[sid]) {
          sizingOpeningDateMap[sid] = m.Date;
        }
      } else if (!sizingOpeningDateMap[sid] || m.Date < sizingOpeningDateMap[sid]) {
        sizingOpeningDateMap[sid] = m.Date;
      }
    }
  }

  // Loom balances map
  const loomBalanceMap: Record<
    number,
    {
      LoomId: number;
      LoomName: string;
      LoomCount: number;
      runningCount: number;
      runningMeters: number;
      runningWeight: number;
      pendingCount: number;
      pendingMeters: number;
      pendingWeight: number;
      emptyCount: number;
    }
  > = {};

  for (const l of looms || []) {
    loomBalanceMap[Number(l.LoomId)] = {
      LoomId: Number(l.LoomId),
      LoomName: l.LoomName,
      LoomCount: Number(l.Count) || 0,
      runningCount: 0,
      runningMeters: 0,
      runningWeight: 0,
      pendingCount: 0,
      pendingMeters: 0,
      pendingWeight: 0,
      emptyCount: 0,
    };
  }

  // Sizing balances map
  const sizingBalanceMap: Record<
    number,
    {
      SupplierId: number;
      SupplierName: string;
      openingCount: number;
      emptySent: number;
      loadedReceived: number;
      emptyReturned: number;
      emptyBalance: number;
    }
  > = {};

  for (const s of sizingSuppliers || []) {
    sizingBalanceMap[Number(s.SupplierId)] = {
      SupplierId: Number(s.SupplierId),
      SupplierName: s.Name,
      openingCount: 0,
      emptySent: 0,
      loadedReceived: 0,
      emptyReturned: 0,
      emptyBalance: 0,
    };
  }

  // Process warps
  for (const w of warps || []) {
    const lid = Number(w.LoomId) || 0;
    const sid = Number(w.SupplierId) || 0;
    const meters = Number(w.Meters) || 0;
    const weight = Number(w.Weight) || 0;

    if (!w.CompletedDate && w.StartDate) {
      runningWarps.push(w);
      if (lid && loomBalanceMap[lid]) {
        loomBalanceMap[lid].runningCount += 1;
        loomBalanceMap[lid].runningMeters += meters;
        loomBalanceMap[lid].runningWeight += weight;
      }
    } else if (!w.CompletedDate && !w.StartDate) {
      pendingWarps.push(w);
      if (lid && loomBalanceMap[lid]) {
        loomBalanceMap[lid].pendingCount += 1;
        loomBalanceMap[lid].pendingMeters += meters;
        loomBalanceMap[lid].pendingWeight += weight;
      }
    } else if (w.CompletedDate && lid && loomBalanceMap[lid]) {
      const loomOpen = loomOpeningDateMap[lid];
      if (loomOpen) {
        if (w.CompletedDate >= loomOpen) {
          loomBalanceMap[lid].emptyCount += 1;
        }
      } else if (openingHandDate) {
        if (w.CompletedDate > openingHandDate) {
          loomBalanceMap[lid].emptyCount += 1;
        }
      } else if (w.CompletedDate >= startDate) {
        loomBalanceMap[lid].emptyCount += 1;
      }
    }

    if (sid && sizingBalanceMap[sid] && w.InvoiceDate) {
      const sizingOpen = sizingOpeningDateMap[sid];
      if (sizingOpen) {
        if (w.InvoiceDate >= sizingOpen) {
          sizingBalanceMap[sid].loadedReceived += 1;
        }
      } else if (openingHandDate) {
        if (w.InvoiceDate > openingHandDate) {
          sizingBalanceMap[sid].loadedReceived += 1;
        }
      } else if (w.InvoiceDate >= startDate) {
        sizingBalanceMap[sid].loadedReceived += 1;
      }
    }
  }

  // Process movements for Total Purchased, Borrowed, Damaged, My Hand, Looms, and Sizing
  let totalPurchased = 0;
  let borrowedCount = 0;
  let damagedCount = 0;
  let emptyInMyHand = 0;

  for (const m of movements || []) {
    const qty = Number(m.BeamCount) || 0;
    const lid = Number(m.LoomId) || 0;
    const sid = Number(m.SupplierId) || 0;

    switch (m.ActionType) {
      case 'purchased':
        totalPurchased += qty;
        if (m.Date > '2026-12-25') {
          emptyInMyHand += qty;
        }
        break;
      case 'borrowed_in':
        borrowedCount += qty;
        emptyInMyHand += qty;
        break;
      case 'borrowed_return':
        borrowedCount -= qty;
        emptyInMyHand -= qty;
        break;
      case 'damaged_hand':
        damagedCount += qty;
        emptyInMyHand -= qty;
        break;
      case 'damaged_loom':
        damagedCount += qty;
        if (lid && loomBalanceMap[lid]) {
          loomBalanceMap[lid].emptyCount -= qty;
        }
        break;
      case 'opening_hand':
        emptyInMyHand += qty;
        break;
      case 'opening_loom':
        if (lid && loomBalanceMap[lid]) {
          loomBalanceMap[lid].emptyCount += qty;
        }
        break;
      case 'opening_sizing':
        if (sid && sizingBalanceMap[sid]) {
          sizingBalanceMap[sid].openingCount += qty;
        }
        break;
      case 'loom_to_hand':
        emptyInMyHand += qty;
        if (lid && loomBalanceMap[lid]) {
          loomBalanceMap[lid].emptyCount -= qty;
        }
        break;
      case 'hand_to_loom':
        emptyInMyHand -= qty;
        if (lid && loomBalanceMap[lid]) {
          loomBalanceMap[lid].emptyCount += qty;
        }
        break;
      case 'hand_to_sizing':
        emptyInMyHand -= qty;
        if (sid && sizingBalanceMap[sid]) {
          sizingBalanceMap[sid].emptySent += qty;
        }
        break;
      case 'sizing_to_hand':
        emptyInMyHand += qty;
        if (sid && sizingBalanceMap[sid]) {
          sizingBalanceMap[sid].emptyReturned += qty;
        }
        break;
    }
  }

  // Track completed meters per Sizing+Loom so multi-warp sizing bills allocate remaining received meters to running warps
  const completedMetersBySizingLoom: Record<string, number> = {};
  for (const w of warps || []) {
    if (w.CompletedDate && w.SizingId && w.LoomId) {
      const k = `${w.SizingId}_${w.LoomId}`;
      completedMetersBySizingLoom[k] = (completedMetersBySizingLoom[k] || 0) + (Number(w.Meters) || 0);
    }
  }

  const remainingReceivedMetersMap: Record<string, number> = {};
  const getRemainingReceivedMeters = (sizingId: number, loomId: number, dhotiMeter: number) => {
    const k = `${sizingId}_${loomId}`;
    if (remainingReceivedMetersMap[k] === undefined) {
      const totalDhoties = receivedDhotiesMap[k] || 0;
      const totalRecMeters = totalDhoties * (dhotiMeter || 1.93);
      const completedMeters = completedMetersBySizingLoom[k] || 0;
      remainingReceivedMetersMap[k] = Math.max(0, totalRecMeters - completedMeters);
    }
    return remainingReceivedMetersMap[k];
  };

  // Enrich running warps with receivedMeters, progressPct, pendingCountForLoom, isHalfwayCompleted, needsNextWarp
  const runningWarpsAsc = [...runningWarps].sort((a, b) => (a.WarpId || 0) - (b.WarpId || 0));
  const enrichedByWarpId: Record<number, any> = {};
  for (const w of runningWarpsAsc) {
    const lid = Number(w.LoomId) || 0;
    const sid = Number(w.SizingId) || 0;
    const givenMeters = Number(w.Meters) || 0;
    const dhotiMeter = Number(w.DhotiMeter) || 1.93;
    const k = `${sid}_${lid}`;
    const availRecMeters = sid && lid ? getRemainingReceivedMeters(sid, lid, dhotiMeter) : 0;
    const recMetersForWarp = givenMeters > 0 ? Math.min(givenMeters, availRecMeters) : availRecMeters;
    if (sid && lid) {
      remainingReceivedMetersMap[k] = Math.max(0, availRecMeters - recMetersForWarp);
    }
    const progressPct = givenMeters > 0 ? Math.min(100, Math.round((recMetersForWarp / givenMeters) * 100)) : 0;
    const pendingCountForLoom = lid && loomBalanceMap[lid] ? loomBalanceMap[lid].pendingCount : 0;
    const isHalfwayCompleted = progressPct > 50;
    const needsNextWarp = isHalfwayCompleted && pendingCountForLoom === 0;
    enrichedByWarpId[w.WarpId] = {
      receivedMeters: Number(recMetersForWarp.toFixed(1)),
      progressPct,
      pendingCountForLoom,
      isHalfwayCompleted,
      needsNextWarp,
    };
  }

  for (let i = 0; i < runningWarps.length; i++) {
    const extra = enrichedByWarpId[runningWarps[i].WarpId];
    if (extra) {
      runningWarps[i] = { ...runningWarps[i], ...extra };
    }
  }

  const loomBalances = Object.values(loomBalanceMap)
    .map((b) => ({
      ...b,
      runningMeters: Number(b.runningMeters.toFixed(2)),
      runningWeight: Number(b.runningWeight.toFixed(2)),
      pendingMeters: Number(b.pendingMeters.toFixed(2)),
      pendingWeight: Number(b.pendingWeight.toFixed(2)),
      totalWithLoom: b.runningCount + b.pendingCount + b.emptyCount,
    }))
    .sort((a, b) => {
      if (b.LoomCount !== a.LoomCount) return b.LoomCount - a.LoomCount;
      return a.LoomName.localeCompare(b.LoomName);
    });

  const sizingBalances = Object.values(sizingBalanceMap).map((s) => {
    const emptyBalance = s.openingCount + s.emptySent - s.loadedReceived - s.emptyReturned;
    return {
      ...s,
      emptyBalance,
    };
  });

  const runningMeters = runningWarps.reduce((sum, w) => sum + (Number(w.Meters) || 0), 0);
  const runningWeight = runningWarps.reduce((sum, w) => sum + (Number(w.Weight) || 0), 0);
  const pendingMeters = pendingWarps.reduce((sum, w) => sum + (Number(w.Meters) || 0), 0);
  const pendingWeight = pendingWarps.reduce((sum, w) => sum + (Number(w.Weight) || 0), 0);
  const emptyInLoomHand = loomBalances.reduce((sum, b) => sum + b.emptyCount, 0);
  const emptyWithSizing = sizingBalances.reduce((sum, s) => sum + s.emptyBalance, 0);
  const totalExpected = totalPurchased + borrowedCount - damagedCount;
  const totalAccounted =
    runningWarps.length + pendingWarps.length + emptyInLoomHand + emptyInMyHand + emptyWithSizing;
  const missingCount = totalExpected - totalAccounted;
  return {
    summary: {
      totalPurchased,
      borrowedCount,
      damagedCount,
      totalExpected,
      totalAccounted,
      missingCount,
      runningCount: runningWarps.length,
      runningMeters: Number(runningMeters.toFixed(2)),
      runningWeight: Number(runningWeight.toFixed(2)),
      pendingCount: pendingWarps.length,
      pendingMeters: Number(pendingMeters.toFixed(2)),
      pendingWeight: Number(pendingWeight.toFixed(2)),
      emptyInLoomHand,
      emptyInMyHand,
      emptyWithSizing,
    },
    runningWarps,
    pendingWarps,
    loomBalances,
    sizingBalances,
    movements: movements || [],
    looms: looms || [],
    sizingSuppliers: sizingSuppliers || [],
  };
};
