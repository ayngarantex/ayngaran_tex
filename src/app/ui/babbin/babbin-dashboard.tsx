'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PlusIcon, ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { Button } from '@/app/ui/common';
import { InHandStockModal, QuickBabbinModal } from './babbin-modals';
import BabbinEntryModal from './babbin-entry-modal';

interface BabbinDashboardProps {
  looms: any[];
  summary: {
    emptyBabbinsInHand: number;
    colorStocks: { Color: string; BabbinCount: number; YarnWeight: number }[];
    babbinColors?: string[];
    inHandStockItems?: {
      Id: number;
      EntryDate: string;
      Color: string;
      BabbinCount: number;
      YarnWeight: number;
      Notes: string;
      LoomName: string;
    }[];
    loomBalances: {
      LoomId: number;
      LoomName: string;
      LoomType: string;
      EmptyBabbins: number;
      FullBabbins: number;
      TotalYarnBalance: number;
      ColorBalances: { Color: string; FullBabbins: number; YarnBalance: number }[];
    }[];
  };
}

export default function BabbinDashboard({ looms, summary }: BabbinDashboardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeColor = (searchParams.get('color') || '').trim().toLowerCase();

  const [showInHandModal, setShowInHandModal] = useState(false);
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showColorStock, setShowColorStock] = useState(true);
  const [showBabbinYarnLeft, setShowBabbinYarnLeft] = useState(true);
  const [loomTypeFilter, setLoomTypeFilter] = useState<'all' | 'babbin' | 'loom'>('all');
  const [onlyNonZeroLooms, setOnlyNonZeroLooms] = useState(true);

  const handleColorCardClick = (clickedColor: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1');
    if (activeColor === clickedColor.trim().toLowerCase()) {
      params.delete('color');
    } else {
      params.set('color', clickedColor);
    }
    router.replace(`${pathname}?${params.toString()}`);
  };

  const totalFullInHand = summary.colorStocks.reduce((acc, c) => acc + c.BabbinCount, 0);
  const totalYarnInHand = summary.colorStocks.reduce((acc, c) => acc + c.YarnWeight, 0);

  const formatSets = (count: number) => {
    const sets = count / 2;
    return Number.isInteger(sets) ? String(sets) : sets.toFixed(1);
  };

  const filteredLooms = summary.loomBalances.filter((l) => {
    if (loomTypeFilter !== 'all' && (l.LoomType || 'loom').toLowerCase() !== loomTypeFilter) {
      return false;
    }
    if (
      onlyNonZeroLooms &&
      l.EmptyBabbins === 0 &&
      l.FullBabbins === 0 &&
      l.TotalYarnBalance === 0
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => setShowInHandModal(true)}>
            Enter Babbins in Hand
          </Button>
          <Button type="button" variant="primary" onClick={() => setShowQuickModal(true)}>
            Quick Babbin Entry
          </Button>
        </div>
        <Button type="button" variant="primary" onClick={() => setShowAddModal(true)}>
          <PlusIcon className="h-4 w-4 shrink-0" />
          Add Entries
        </Button>
      </div>

      {/* In-Hand Stock Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Empty Babbins in Hand (Sets)
          </p>
          <p className="text-2xl font-bold text-amber-900 mt-1">
            {formatSets(summary.emptyBabbinsInHand)} sets{' '}
            <span className="text-sm font-medium text-amber-700">({summary.emptyBabbinsInHand})</span>
          </p>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Full Babbins in Hand
          </p>
          <p className="text-2xl font-bold text-emerald-900 mt-1">
            {formatSets(totalFullInHand)} sets{' '}
            <span className="text-sm font-medium text-emerald-700">
              ({totalFullInHand} | {totalYarnInHand.toFixed(2)} kg)
            </span>
          </p>
        </div>
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
              Color-wise Stock
            </p>
            <p className="text-lg font-bold text-blue-900 mt-1">
              {summary.colorStocks.length} Colors
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowColorStock((v) => !v)}
            className="rounded-lg bg-white border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            {showColorStock ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {/* Color-wise Stock Breakdown */}
      {showColorStock && (
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-800 mb-3">
            In-Hand Full Babbins & Yarn Stock (By Color)
          </h2>
          {summary.colorStocks.length === 0 ? (
            <p className="text-xs text-slate-500">No color stock in hand.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {summary.colorStocks.map((c) => {
                const isSelected = activeColor === c.Color.trim().toLowerCase();
                return (
                  <button
                    key={c.Color}
                    type="button"
                    onClick={() => handleColorCardClick(c.Color)}
                    className={`rounded-lg border p-3 flex flex-col text-left transition-all cursor-pointer ${isSelected
                      ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                      : 'border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/40'
                      }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="text-sm font-bold text-slate-800 truncate">{c.Color}</span>
                      {isSelected && (
                        <span className="text-[10px] font-bold text-indigo-700 bg-white px-1.5 py-0.5 rounded border border-indigo-200">
                          Filtered
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-600 mt-1">
                      Babbins:{' '}
                      <strong className="text-slate-900">
                        {formatSets(c.BabbinCount)} sets ({c.BabbinCount})
                      </strong>
                    </span>
                    <span className="text-xs text-indigo-700 font-semibold">
                      Weight: {c.YarnWeight.toFixed(2)} kg
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Separate Collapsible Block: Color-wise Yarn Left with Babbin Looms */}
      {(() => {
        const babbinLoomsWithYarn = summary.loomBalances.filter(
          (l) =>
            String(l.LoomType || '').toLowerCase() === 'babbin' &&
            (l.ColorBalances || []).some((cb) => Number(cb.YarnBalance || 0) !== 0)
        );
        return (
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBabbinYarnLeft((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100/80 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2">
                {showBabbinYarnLeft ? (
                  <ChevronDownIcon className="h-4 w-4 text-slate-600 shrink-0" />
                ) : (
                  <ChevronRightIcon className="h-4 w-4 text-slate-600 shrink-0" />
                )}
                <h2 className="text-sm font-bold text-slate-800">
                  Yarn Left with Babbin Looms (Color-wise)
                </h2>
                <span className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0.5 text-xs font-bold">
                  {babbinLoomsWithYarn.length}
                </span>
              </div>
              <span className="text-xs font-semibold text-indigo-700">
                {showBabbinYarnLeft ? 'Hide' : 'Show'}
              </span>
            </button>

            {showBabbinYarnLeft && (
              <div className="p-4 border-t border-slate-200">
                {babbinLoomsWithYarn.length === 0 ? (
                  <p className="text-xs text-slate-500">No yarn balance left with any babbin loom.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {babbinLoomsWithYarn.map((l) => {
                      const nonZeroColors = (l.ColorBalances || []).filter(
                        (cb) => Number(cb.YarnBalance || 0) !== 0
                      );
                      return (
                        <div
                          key={l.LoomId}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-bold text-slate-900">{l.LoomName}</span>
                            <span className="text-sm font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                              Total: {l.TotalYarnBalance.toFixed(2)} kg
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            {nonZeroColors.map((cb) => (
                              <div
                                key={cb.Color}
                                className="rounded-lg bg-white border border-slate-200 px-3 py-2 flex flex-col"
                              >
                                <span className="text-xs sm:text-sm font-bold text-slate-700 truncate">
                                  {cb.Color}
                                </span>
                                <span className="text-base sm:text-lg font-extrabold text-indigo-700 mt-0.5">
                                  {cb.YarnBalance.toFixed(2)} kg
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Loom-wise Babbin & Yarn Balance */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-slate-800">
            Loom-wise Babbin & Yarn Balance
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={loomTypeFilter}
              onChange={(e) => setLoomTypeFilter(e.target.value as 'all' | 'babbin' | 'loom')}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
            >
              <option value="all">All Loom Types</option>
              <option value="babbin">Babbin Looms Only</option>
              <option value="loom">Weaving Looms Only</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyNonZeroLooms}
                onChange={(e) => setOnlyNonZeroLooms(e.target.checked)}
                className="rounded border-slate-300"
              />
              Hide zero balances
            </label>
          </div>
        </div>

        {filteredLooms.length === 0 ? (
          <p className="text-xs text-slate-500">No loom balances match the selected filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Loom</th>
                  <th className="py-2.5 px-3 font-semibold">Type</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Empty (Sets / Count)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Full (Sets / Count)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Balance (To Return / Give)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Yarn Balance (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLooms.map((l) => (
                  <tr key={l.LoomId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {l.LoomName}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-slate-600 whitespace-nowrap">
                      {l.LoomType || 'loom'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-700 whitespace-nowrap">
                      {formatSets(l.EmptyBabbins)} sets{' '}
                      <span className="text-xs font-normal text-slate-500">({l.EmptyBabbins})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {formatSets(l.FullBabbins)} sets{' '}
                      <span className="text-xs font-normal text-slate-500">({l.FullBabbins})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold whitespace-nowrap">
                      {(() => {
                        const netBabbins = l.EmptyBabbins + l.FullBabbins;
                        if (netBabbins === 0) {
                          return <span className="text-slate-600">0 sets (0)</span>;
                        }
                        if (netBabbins > 0) {
                          return (
                            <span className="text-emerald-700">
                              {formatSets(netBabbins)} sets ({netBabbins}) to return
                            </span>
                          );
                        }
                        const toGive = Math.abs(netBabbins);
                        return (
                          <span className="text-amber-700">
                            {formatSets(toGive)} sets ({toGive}) need to be given
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-indigo-700 whitespace-nowrap">
                      {l.TotalYarnBalance.toFixed(2)} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InHandStockModal
        isOpen={showInHandModal}
        onClose={() => setShowInHandModal(false)}
        colorStocks={summary.colorStocks}
      />
      <QuickBabbinModal
        isOpen={showQuickModal}
        onClose={() => setShowQuickModal(false)}
        looms={looms}
        colorStocks={summary.colorStocks}
        inHandStockItems={summary.inHandStockItems || []}
      />
      <BabbinEntryModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        looms={looms}
        colorStocks={summary.colorStocks}
        babbinColors={summary.babbinColors || []}
      />
    </div>
  );
}
