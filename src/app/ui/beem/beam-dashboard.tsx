'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArrowsRightLeftIcon,
  MagnifyingGlassIcon,
  HandRaisedIcon,
} from '@heroicons/react/24/outline';
import { formatDateNew } from '@/app/lib/utils';
import { removeBeamMovement } from '@/app/api/node/beam';
import type { BeamMovementInput } from '@/server/repositories/beamRepositories';
import BeamMovementModal, { BEAM_ACTION_LABELS } from './beam-movement-modal';

interface BeamDashboardProps {
  data: {
    summary: {
      totalPurchased?: number;
      borrowedCount?: number;
      damagedCount?: number;
      totalExpected?: number;
      totalAccounted?: number;
      missingCount?: number;
      runningCount: number;
      runningMeters: number;
      runningWeight: number;
      pendingCount: number;
      pendingMeters: number;
      pendingWeight: number;
      emptyInLoomHand: number;
      emptyInMyHand: number;
      emptyWithSizing: number;
    };
    runningWarps: any[];
    pendingWarps: any[];
    loomBalances: any[];
    sizingBalances: any[];
    movements: any[];
    looms: any[];
    sizingSuppliers: any[];
  };
}

export default function BeamDashboard({ data }: BeamDashboardProps) {
  const router = useRouter();
  const {
    summary,
    runningWarps,
    pendingWarps,
    loomBalances,
    sizingBalances,
    movements,
    looms,
    sizingSuppliers,
  } = data;

  const [activeTab, setActiveTab] = useState<'warps' | 'looms' | 'sizing' | 'history'>('warps');
  const [warpStatusFilter, setWarpStatusFilter] = useState<'all' | 'running' | 'pending'>('all');
  const [loomFilter, setLoomFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [defaultAction, setDefaultAction] = useState<BeamMovementInput['ActionType']>('opening_hand');
  const [defaultLoomId, setDefaultLoomId] = useState<number | undefined>(undefined);
  const [defaultSupplierId, setDefaultSupplierId] = useState<number | undefined>(undefined);
  const [editingMovement, setEditingMovement] = useState<any | null>(null);

  const openModal = (
    action: BeamMovementInput['ActionType'] = 'opening_hand',
    opts?: { loomId?: number; supplierId?: number; initialData?: any }
  ) => {
    setDefaultAction(action);
    setDefaultLoomId(opts?.loomId);
    setDefaultSupplierId(opts?.supplierId);
    setEditingMovement(opts?.initialData || null);
    setModalOpen(true);
  };

  const handleSuccess = () => {
    router.refresh();
  };

  const handleDeleteMovement = async (id: number) => {
    if (!confirm('Delete this beam movement record?')) return;
    const res = await removeBeamMovement(id);
    if (res.success) {
      router.refresh();
    } else {
      alert(res.error || 'Failed to delete movement');
    }
  };

  const combinedWarps = useMemo(() => {
    const running = (runningWarps || []).map((w) => ({ ...w, Status: 'Running' }));
    const pending = (pendingWarps || []).map((w) => ({ ...w, Status: 'Pending' }));
    const list =
      warpStatusFilter === 'running'
        ? running
        : warpStatusFilter === 'pending'
          ? pending
          : [...running, ...pending];

    return list.filter((w) => {
      if (loomFilter && String(w.LoomId || '') !== loomFilter) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${w.LoomName || ''} ${w.LoomNumber || ''} ${w.Color || ''} ${w.InvoiceNumber || ''} ${w.SupplierName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [runningWarps, pendingWarps, warpStatusFilter, loomFilter, searchQuery]);

  const hasHandOpening = (movements || []).some((m) => m.ActionType === 'opening_hand');
  const urgentWarps = useMemo(
    () => (runningWarps || []).filter((w) => w.needsNextWarp),
    [runningWarps]
  );

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Beam (Warp) &amp; Empty Beam Details</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live running &amp; pending warps (meters &amp; weight), plus empty beams in My Hand, Looms &amp; Sizing (From 24 Oct 2026)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openModal('purchased')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer transition-all"
          >
            <PlusIcon className="h-4 w-4 stroke-[2.5]" />
            Beams Purchased
          </button>
          <button
            type="button"
            onClick={() => openModal('opening_hand')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer transition-all"
          >
            <HandRaisedIcon className="h-4 w-4" />
            Set Beams in My Hand
          </button>
          <button
            type="button"
            onClick={() => openModal('loom_to_hand')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer transition-all"
          >
            <PlusIcon className="h-4 w-4 stroke-[2.5]" />
            Add Beam Movement
          </button>
        </div>
      </div>

      {/* First-time prompt to set Empty Beams in My Hand */}
      {!hasHandOpening && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900">
          <div>
            <span className="font-bold">Step 1: Enter Empty Beams Currently in Your Hand</span>
            <p className="text-xs text-amber-800 mt-0.5">
              Set how many empty beams you have in hand right now so Loom returns and Sizing dispatches calculate accurately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal('opening_hand')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs cursor-pointer"
          >
            Enter Beams in Hand
          </button>
        </div>
      )}

      {/* Urgent Alert: Running warps > 50% complete with 0 Pending at that loom */}
      {urgentWarps.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 space-y-1">
          <div className="font-extrabold flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-600 animate-pulse" />
            <span>
              Going to Complete (&gt;50% Received) &amp; No Pending Warp at Loom ({urgentWarps.length}):
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {urgentWarps.map((w) => (
              <span
                key={`urgent-${w.WarpId}`}
                className="px-2 py-0.5 rounded-md bg-white border border-rose-200 font-bold text-rose-800"
              >
                {w.LoomName}
                {w.LoomNumber ? ` (#${w.LoomNumber})` : ''} — {w.progressPct}% ({w.receivedMeters}/{w.Meters}m)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Top Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div
          onClick={() => openModal('purchased')}
          className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 shadow-2xs cursor-pointer hover:bg-indigo-100/70 transition-colors"
          title="Click to record purchased beams"
        >
          <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Total Purchased</div>
          <div className="text-2xl font-black text-indigo-950 mt-1">{summary.totalPurchased || 0}</div>
          <div className="text-[11px] font-semibold text-indigo-700 mt-1 flex flex-wrap gap-x-2">
            {(summary.borrowedCount || 0) !== 0 && <span>Borrowed: {summary.borrowedCount}</span>}
            {(summary.damagedCount || 0) > 0 && <span className="text-rose-700">Damaged: {summary.damagedCount}</span>}
            {(summary.borrowedCount || 0) === 0 && (summary.damagedCount || 0) === 0 && <span>Purchased beams</span>}
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-2xs">
          <div className="text-xs font-bold text-blue-700 uppercase tracking-wider">Beem in Loom</div>
          <div className="flex items-baseline gap-2 mt-1 flex-wrap">
            <span className="text-2xl font-black text-blue-950">
              {summary.runningCount + summary.pendingCount}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold">
              <span className="px-1.5 py-0.5 rounded bg-blue-200/80 text-blue-900">
                R {summary.runningCount}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-purple-200/80 text-purple-900">
                P {summary.pendingCount}
              </span>
            </span>
          </div>
          <div className="text-[11px] font-semibold text-blue-800 mt-1">
            {(summary.runningMeters + summary.pendingMeters).toLocaleString()} m • {(summary.runningWeight + summary.pendingWeight).toLocaleString()} kg
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-2xs">
          <div className="text-xs font-bold text-rose-700 uppercase tracking-wider">Empty (Loom Hand)</div>
          <div className="text-2xl font-black text-rose-900 mt-1">{summary.emptyInLoomHand}</div>
          <div className="text-[11px] font-semibold text-rose-700 mt-1">
            Completed &amp; unreturned
          </div>
        </div>

        <div
          onClick={() => openModal('opening_hand')}
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-2xs cursor-pointer hover:bg-amber-100/70 transition-colors"
          title="Click to adjust Empty Beams in My Hand"
        >
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">Empty (My Hand)</div>
          <div className="text-2xl font-black text-amber-950 mt-1">{summary.emptyInMyHand}</div>
          <div className="text-[11px] font-semibold text-amber-800 mt-1">
            Tap to adjust stock
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-2xs col-span-2 md:col-span-1">
          <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">With Sizing</div>
          <div className="text-2xl font-black text-emerald-900 mt-1">{summary.emptyWithSizing}</div>
          <div className="text-[11px] font-semibold text-emerald-800 mt-1">
            Empty beams at sizing
          </div>
        </div>
      </div>

      {/* Beam Tally / Missing Difference Bar */}
      {(summary.totalPurchased || 0) > 0 && (() => {
        const expected = summary.totalExpected ?? ((summary.totalPurchased || 0) + (summary.borrowedCount || 0) - (summary.damagedCount || 0));
        const accounted = summary.totalAccounted ?? (summary.runningCount + summary.pendingCount + summary.emptyInLoomHand + summary.emptyInMyHand + summary.emptyWithSizing);
        const diff = summary.missingCount ?? (expected - accounted);
        const isTallied = diff === 0;
        const isMissing = diff > 0;
        return (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${isTallied
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : isMissing
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Expected Active Beams: <strong>{expected}</strong>
                <span className="text-[11px] opacity-80 ml-1">
                  (Purchased {summary.totalPurchased || 0}
                  {(summary.borrowedCount || 0) !== 0 ? ` + Borrowed ${summary.borrowedCount}` : ''}
                  {(summary.damagedCount || 0) > 0 ? ` - Damaged ${summary.damagedCount}` : ''})
                </span>
              </span>
              <span>
                Accounted in Hand / Loom / Sizing: <strong>{accounted}</strong>
              </span>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full font-extrabold ${isTallied
                  ? 'bg-emerald-200/70 text-emerald-900'
                  : isMissing
                    ? 'bg-rose-200/80 text-rose-900'
                    : 'bg-amber-200/80 text-amber-900'
                }`}
            >
              {isTallied
                ? '✓ Tallied (0 Difference)'
                : isMissing
                  ? `Missing: ${diff} Beam${diff === 1 ? '' : 's'}`
                  : `Extra: ${Math.abs(diff)} Beam${Math.abs(diff) === 1 ? '' : 's'}`}
            </span>
          </div>
        );
      })()}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        {[
          { key: 'warps', label: `Running & Pending (${runningWarps.length + pendingWarps.length})` },
          { key: 'looms', label: `Loom-wise Balance (${loomBalances.length})` },
          { key: 'sizing', label: `Sizing Balance (${sizingBalances.length})` },
          { key: 'history', label: `Movements (${movements.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === tab.key
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Running & Pending Warps */}
      {activeTab === 'warps' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <MagnifyingGlassIcon className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search loom, color, sizing #..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={warpStatusFilter}
              onChange={(e) => setWarpStatusFilter(e.target.value as any)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
            >
              <option value="all">All (Running &amp; Pending)</option>
              <option value="running">Running Only ({runningWarps.length})</option>
              <option value="pending">Pending Only ({pendingWarps.length})</option>
            </select>

            <select
              value={loomFilter}
              onChange={(e) => setLoomFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
            >
              <option value="">All Looms</option>
              {looms.map((l) => (
                <option key={l.LoomId} value={String(l.LoomId)}>
                  {l.LoomName}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3 pl-4 pr-3">Status</th>
                  <th className="px-3 py-3">Loom</th>
                  <th className="px-3 py-3">Sizing # / Supplier</th>
                  <th className="px-3 py-3">Color</th>
                  <th className="px-3 py-3 text-right">Meters</th>
                  <th className="px-3 py-3 text-right">Weight (kg)</th>
                  <th className="px-3 py-3">Start / Sizing Date</th>
                  <th className="py-3 pl-3 pr-4 text-center">Warp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedWarps.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No running or pending beams found.
                    </td>
                  </tr>
                ) : (
                  combinedWarps.map((w) => (
                    <tr key={w.WarpId} className="hover:bg-slate-50">
                      <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${w.Status === 'Running'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-purple-100 text-purple-800'
                              }`}
                          >
                            {w.Status}
                          </span>
                          {w.Status === 'Running' && w.isHalfwayCompleted && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${w.pendingCountForLoom === 0
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}
                            >
                              {w.pendingCountForLoom === 0
                                ? `Going to Complete (${w.progressPct}%) • No Pending!`
                                : `Going to Complete (${w.progressPct}%) • ${w.pendingCountForLoom} Pending Ready`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">
                        {w.LoomName || 'Unassigned'}
                        {w.LoomNumber ? (
                          <span className="ml-1 text-[11px] font-semibold text-slate-500">
                            (#{w.LoomNumber})
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">#{w.InvoiceNumber || w.SizingId}</div>
                        <div className="text-[11px] text-slate-500">{w.SupplierName || '-'}</div>
                      </td>
                      <td className="px-3 py-3 font-semibold whitespace-nowrap">{w.Color || '-'}</td>
                      <td className="px-3 py-3 text-right font-bold text-blue-800 whitespace-nowrap">
                        <div>{Number(w.Meters || 0).toLocaleString()} m</div>
                        {w.Status === 'Running' && (
                          <div className="mt-1 flex flex-col items-end gap-0.5">
                            <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${w.needsNextWarp
                                    ? 'bg-rose-500'
                                    : w.isHalfwayCompleted
                                      ? 'bg-amber-500'
                                      : 'bg-blue-500'
                                  }`}
                                style={{ width: `${Math.min(100, w.progressPct || 0)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-slate-500">
                              Rec: {(w.receivedMeters || 0).toLocaleString()}m ({w.progressPct || 0}%)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-emerald-800 whitespace-nowrap">
                        {Number(w.Weight || 0).toLocaleString()} kg
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                        {w.StartDate
                          ? `Started: ${formatDateNew(w.StartDate)}`
                          : w.InvoiceDate
                            ? `Sizing: ${formatDateNew(w.InvoiceDate)}`
                            : '-'}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-center whitespace-nowrap">
                        {w.SizingId && w.LoomId ? (
                          <Link
                            href={`/admin/warp/${w.SizingId}/${w.LoomId}/summary`}
                            className="text-indigo-600 hover:underline font-bold"
                          >
                            View
                          </Link>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Loom-wise Balance */}
      {activeTab === 'looms' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
              <tr>
                <th className="py-3 pl-4 pr-3">Loom Name</th>
                <th className="px-3 py-3 text-right">Running</th>
                <th className="px-3 py-3 text-right">Pending</th>
                <th className="px-3 py-3 text-right">Empty in Loom Hand</th>
                <th className="px-3 py-3 text-right">Total with Loom</th>
                <th className="py-3 pl-3 pr-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loomBalances.map((b) => (
                <tr key={b.LoomId} className="hover:bg-slate-50">
                  <td className="py-3 pl-4 pr-3 font-bold text-slate-800 whitespace-nowrap">
                    {b.LoomName}
                    {b.LoomCount > 0 && (
                      <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                        ({b.LoomCount} looms)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <div className="font-bold text-blue-800">{b.runningCount}</div>
                    {b.runningCount > 0 && (
                      <div className="text-[10px] text-slate-500">
                        {b.runningMeters.toLocaleString()} m • {b.runningWeight.toLocaleString()} kg
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <div className="font-bold text-purple-800">{b.pendingCount}</div>
                    {b.pendingCount > 0 && (
                      <div className="text-[10px] text-slate-500">
                        {b.pendingMeters.toLocaleString()} m • {b.pendingWeight.toLocaleString()} kg
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-black text-rose-700 whitespace-nowrap">
                    {b.emptyCount}
                  </td>
                  <td className="px-3 py-3 text-right font-black text-slate-900 whitespace-nowrap">
                    {b.totalWithLoom}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openModal('loom_to_hand', { loomId: b.LoomId })}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-100 cursor-pointer"
                      >
                        Return Empty
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal('opening_loom', { loomId: b.LoomId })}
                        className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                      >
                        Opening
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Sizing-wise Balance */}
      {activeTab === 'sizing' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
              <tr>
                <th className="py-3 pl-4 pr-3">Sizing Supplier</th>
                <th className="px-3 py-3 text-right">Opening</th>
                <th className="px-3 py-3 text-right">Empty Sent</th>
                <th className="px-3 py-3 text-right">Loaded Recv</th>
                <th className="px-3 py-3 text-right">Empty Ret</th>
                <th className="px-3 py-3 text-right">With Sizing</th>
                <th className="py-3 pl-3 pr-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sizingBalances.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No Sizing suppliers found.
                  </td>
                </tr>
              ) : (
                sizingBalances.map((s) => (
                  <tr key={s.SupplierId} className="hover:bg-slate-50">
                    <td className="py-3 pl-4 pr-3 font-bold text-slate-800 whitespace-nowrap">
                      {s.SupplierName}
                    </td>
                    <td className="px-3 py-3 text-right">{s.openingCount}</td>
                    <td className="px-3 py-3 text-right font-semibold text-blue-700">+{s.emptySent}</td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-700">-{s.loadedReceived}</td>
                    <td className="px-3 py-3 text-right font-semibold text-amber-700">-{s.emptyReturned}</td>
                    <td className="px-3 py-3 text-right font-black text-slate-900">{s.emptyBalance}</td>
                    <td className="py-3 pl-3 pr-4 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openModal('hand_to_sizing', { supplierId: s.SupplierId })}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold hover:bg-blue-100 cursor-pointer"
                        >
                          Send Empty
                        </button>
                        <button
                          type="button"
                          onClick={() => openModal('opening_sizing', { supplierId: s.SupplierId })}
                          className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                        >
                          Opening
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Movement History */}
      {activeTab === 'history' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
              <tr>
                <th className="py-3 pl-4 pr-3">Date</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Loom / Sizing</th>
                <th className="px-3 py-3 text-right">Beams</th>
                <th className="px-3 py-3">Notes</th>
                <th className="py-3 pl-3 pr-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No beam movements recorded yet. Click &quot;Set Beams in My Hand&quot; to start.
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.MovementId} className="hover:bg-slate-50">
                    <td className="py-3 pl-4 pr-3 font-semibold whitespace-nowrap">
                      {formatDateNew(m.Date)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800">
                        <ArrowsRightLeftIcon className="h-3.5 w-3.5 text-emerald-600" />
                        {BEAM_ACTION_LABELS[m.ActionType as BeamMovementInput['ActionType']] || m.ActionType}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-semibold whitespace-nowrap">
                      {m.LoomName || m.SupplierName || 'My Hand'}
                    </td>
                    <td className="px-3 py-3 text-right font-black text-slate-900 whitespace-nowrap">
                      {m.BeamCount}
                    </td>
                    <td className="px-3 py-3 text-slate-500 max-w-xs truncate">{m.Notes || '-'}</td>
                    <td className="py-3 pl-3 pr-4 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openModal(m.ActionType, { initialData: m })}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                          title="Edit"
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMovement(m.MovementId)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          title="Delete"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <BeamMovementModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={handleSuccess}
        looms={looms}
        sizingSuppliers={sizingSuppliers}
        defaultAction={defaultAction}
        defaultLoomId={defaultLoomId}
        defaultSupplierId={defaultSupplierId}
        initialData={editingMovement}
      />
    </div>
  );
}
