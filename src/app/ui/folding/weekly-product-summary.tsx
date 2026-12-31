'use client';

import React, { useMemo, useState } from 'react';
import { CubeIcon } from '@heroicons/react/24/outline';
import Modal from '@/app/ui/common/modal';
import { formatDateNew } from '@/app/lib/utils';

export interface ProductSummaryStat {
    given: number;
    return: number;
    net: number;
    folded: number;
    foldedGiven: number;
    foldedReturn: number;
    shortage?: number;
    transfer?: number;
}

interface WeeklyProductSummaryProps {
    overallProductSummary: Record<string, ProductSummaryStat>;
    records?: any[];
    recordsCount: number;
    totalGivenCount: number;
    totalReturnCount: number;
    totalFoldedGivenCount: number;
    totalShortageGivenCount: number;
    totalShortageAmount: number;
    totalExcessGivenCount: number;
    netPiecesRemaining: number;
}

export default function WeeklyProductSummary({
    overallProductSummary,
    records = [],
    recordsCount,
    totalGivenCount,
    totalReturnCount,
    totalFoldedGivenCount,
    totalShortageGivenCount,
    totalShortageAmount,
    totalExcessGivenCount,
    netPiecesRemaining
}: WeeklyProductSummaryProps) {
    const [productViewMode, setProductViewMode] = useState<'table' | 'cards'>('table');
    const [onlyActiveProducts, setOnlyActiveProducts] = useState(true);
    const [selectedProduct, setSelectedProduct] = useState<string | null>(null);

    const totalWithoutFoldingCount = useMemo(() => {
        let sum = 0;
        for (const rec of records || []) {
            for (const entry of rec.Entries || []) {
                if (entry?.Type === 'Return' && entry?.FoldedStatus?.toLowerCase() === 'without_folding') {
                    sum += Number(entry.TotalCount || 0);
                }
            }
        }
        return sum;
    }, [records]);

    const { positiveNetSum, excessReturnSum } = useMemo(() => {
        let pos = 0;
        let exc = 0;
        for (const stats of Object.values(overallProductSummary || {})) {
            if (stats.net > 0) pos += stats.net;
            else if (stats.net < 0) exc += Math.abs(stats.net);
        }
        return { positiveNetSum: pos, excessReturnSum: exc };
    }, [overallProductSummary]);

    const selectedBreakdown = useMemo(() => {
        if (!selectedProduct) return { entries: [], stats: null as ProductSummaryStat | null };

        const entries: any[] = [];

        for (const rec of records) {
            for (const entry of rec.Entries || []) {
                const qty = Number(entry?.Items?.[selectedProduct]) || 0;
                if (qty === 0) continue;

                entries.push({
                    FoldingId: entry.FoldingId,
                    Date: entry.Date,
                    DcNumber: entry.DcNumber || '-',
                    FolderName: entry.LoomName || entry.Folder || rec.LoomName || '-',
                    Type: entry.Type || 'Given',
                    FoldedStatus: (entry.FoldedStatus || 'unfolded').toLowerCase(),
                    Qty: qty,
                    Notes: entry.Notes || '',
                });
            }
        }

        entries.sort((a, b) => (b.Date || '').localeCompare(a.Date || '') || (b.FoldingId || 0) - (a.FoldingId || 0));

        return {
            entries,
            stats: overallProductSummary[selectedProduct] || null,
        };
    }, [selectedProduct, records, overallProductSummary]);

    const activeOverallProducts = Object.entries(overallProductSummary).filter(
        ([_, stats]) => stats.given > 0 || stats.return > 0 || stats.net !== 0 || stats.folded > 0
    );

    const displayedOverallProducts = onlyActiveProducts
        ? activeOverallProducts
        : Object.entries(overallProductSummary);

    return (
        <div className="rounded-2xl border border-purple-200 bg-white p-5 shadow-sm space-y-4 animate-in fade-in duration-150">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        <CubeIcon className="h-5 w-5 text-purple-600" />
                        Product-wise Aggregate Reconciliation
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Consolidated piece counts (Given vs Return &amp; Net with Folder) for each product across all {recordsCount} periods
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    {/* Active Only Filter */}
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100">
                        <input
                            type="checkbox"
                            checked={onlyActiveProducts}
                            onChange={(e) => setOnlyActiveProducts(e.target.checked)}
                            className="rounded text-purple-600 focus:ring-purple-400 h-3.5 w-3.5"
                        />
                        <span>Active only ({activeOverallProducts.length})</span>
                    </label>

                    {/* View Mode Switcher */}
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                        <button
                            type="button"
                            onClick={() => setProductViewMode('table')}
                            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${productViewMode === 'table'
                                ? 'bg-white text-purple-700 shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                                }`}
                        >
                            Table
                        </button>
                        <button
                            type="button"
                            onClick={() => setProductViewMode('cards')}
                            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${productViewMode === 'cards'
                                ? 'bg-white text-purple-700 shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                                }`}
                        >
                            Cards
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            {displayedOverallProducts.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4 text-center">
                    No product activity recorded in the filtered periods.
                </p>
            ) : productViewMode === 'table' ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full text-left text-xs text-slate-600">
                        <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                            <tr>
                                <th className="py-2.5 pl-4 pr-3">Product Name</th>
                                <th className="px-3 py-2.5 text-right text-blue-700">Total Given</th>
                                <th className="px-3 py-2.5 text-right text-amber-700">
                                    <span className="px-3 py-2.5 text-right text-purple-700 bg-purple-50/40">(Folded)</span>
                                    Total Return
                                </th>
                                <th className="px-3 py-2.5 text-right font-black text-slate-800">Net with Folder</th>
                                <th className="px-3 py-2.5 text-center">Return %</th>
                                <th className="px-3 py-2.5 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {displayedOverallProducts.map(([product, stats]) => {
                                const returnRate = stats.given > 0
                                    ? Math.min(100, Math.round((stats.return / stats.given) * 100))
                                    : (stats.return > 0 ? 100 : 0);
                                const isBalanced = stats.net === 0 && (stats.given > 0 || stats.return > 0);
                                const hasPending = stats.net > 0;

                                return (
                                    <tr
                                        key={product}
                                        onClick={() => setSelectedProduct(product)}
                                        className="hover:bg-purple-50/50 transition-colors cursor-pointer"
                                        title={`Click to view ${product} Given & Return entries`}
                                    >
                                        <td className="py-2.5 pl-4 pr-3 font-bold text-slate-800 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="h-2 w-2 rounded-full bg-purple-500" />
                                                <span className="text-indigo-700 hover:underline">{product}</span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-extrabold text-blue-700 whitespace-nowrap">
                                            {stats.given > 0 ? `+${stats.given.toLocaleString()} Pcs` : '-'}
                                            {(stats.transfer || 0) !== 0 && (
                                                <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${(stats.transfer || 0) > 0 ? 'bg-indigo-100 text-indigo-800' : 'bg-rose-100 text-rose-800'}`}>
                                                    Trf: {(stats.transfer || 0) > 0 ? `+${(stats.transfer || 0).toLocaleString()}` : (stats.transfer || 0).toLocaleString()}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-extrabold text-amber-700 whitespace-nowrap">
                                            {stats.foldedGiven > 0 ? (
                                                <span className="rounded text-purple-900 border border-purple-200 font-extrabold text-[11px] mr-2">
                                                    ({stats.foldedGiven.toLocaleString()})
                                                </span>
                                            ) : ""}
                                            {stats.return > 0 ? `-${stats.return.toLocaleString()} Pcs` : '-'}
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-black whitespace-nowrap">
                                            {stats.net !== 0 ? (
                                                <span className={stats.net > 0 ? 'text-emerald-800 font-black' : 'text-amber-800 font-black'}>
                                                    {stats.net > 0 ? `+${stats.net.toLocaleString()}` : stats.net.toLocaleString()} Pcs
                                                </span>
                                            ) : (
                                                <span className="text-slate-400">0 Pcs</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2 min-w-[100px]">
                                                <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${returnRate >= 100
                                                            ? 'bg-emerald-500'
                                                            : returnRate >= 50
                                                                ? 'bg-blue-500'
                                                                : 'bg-amber-500'
                                                            }`}
                                                        style={{ width: `${Math.min(100, returnRate)}%` }}
                                                    />
                                                </div>
                                                <span className="text-[11px] font-bold text-slate-600">{returnRate}%</span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                                            {isBalanced ? (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                                    Settled
                                                </span>
                                            ) : hasPending ? (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">
                                                    {stats.net.toLocaleString()} Pcs with Folder
                                                </span>
                                            ) : stats.net < 0 ? (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                                                    Excess Return
                                                </span>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-200 text-slate-800">
                            <tr>
                                <td className="py-2.5 pl-4 pr-3 uppercase tracking-wider text-[11px]">Total Product Sum</td>
                                <td className="px-3 py-2.5 text-right font-black text-blue-700">+{totalGivenCount.toLocaleString()} Pcs</td>
                                <td className="px-3 py-2.5 text-right font-black text-amber-700">
                                    <span className="px-1.5 py-0.5 text-right font-black text-purple-800 bg-purple-50/20">
                                        {totalFoldedGivenCount > 0 ? `(F: ${totalFoldedGivenCount.toLocaleString()})` : ''}
                                    </span>
                                    {totalShortageGivenCount > 0 && (
                                        <span className="px-1.5 py-0.5 text-right font-black text-red-700 bg-red-50/40 mr-1">
                                            (S: {totalShortageGivenCount.toLocaleString()} • ₹ {totalShortageAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })})
                                        </span>
                                    )}
                                    {totalWithoutFoldingCount > 0 && (
                                        <span className="px-1.5 py-0.5 text-right font-black text-amber-800 bg-amber-100/60 mr-1">
                                            (W/O F: {totalWithoutFoldingCount.toLocaleString()})
                                        </span>
                                    )}
                                    -{totalReturnCount.toLocaleString()} Pcs
                                </td>
                                <td className="px-3 py-2.5 text-right font-black text-emerald-800">
                                    {excessReturnSum > 0 && (
                                        <span className="px-1.5 py-0.5 text-right font-black text-emerald-700 bg-emerald-50/60 mr-1">
                                            (Ex: {excessReturnSum.toLocaleString()})
                                        </span>
                                    )}
                                    {positiveNetSum.toLocaleString()} Pcs
                                </td>
                                <td className="px-3 py-2.5 text-center font-bold text-slate-600">
                                    {totalGivenCount > 0 ? `${Math.min(100, Math.round((totalReturnCount / totalGivenCount) * 100))}%` : '-'}
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                    {positiveNetSum === 0 ? (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">All Settled</span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">
                                            {positiveNetSum.toLocaleString()} Total Pending
                                        </span>
                                    )}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {displayedOverallProducts.map(([product, stats]) => {
                        const returnRate = stats.given > 0
                            ? Math.min(100, Math.round((stats.return / stats.given) * 100))
                            : (stats.return > 0 ? 100 : 0);
                        const isBalanced = stats.net === 0 && (stats.given > 0 || stats.return > 0);

                        return (
                            <div
                                key={product}
                                onClick={() => setSelectedProduct(product)}
                                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs space-y-2 hover:bg-white hover:border-purple-300 hover:shadow-xs transition-all cursor-pointer"
                                title={`Click to view ${product} Given & Return entries`}
                            >
                                <div className="flex items-center justify-between font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                                    <span className="text-sm text-purple-900">{product}</span>
                                    {isBalanced ? (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold">Settled</span>
                                    ) : stats.net > 0 ? (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-extrabold">Pending</span>
                                    ) : (
                                        <span className="text-[10px] text-slate-400">0</span>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Given:</span>
                                        <span className="font-extrabold text-blue-700">{stats.given > 0 ? `+${stats.given.toLocaleString()}` : '-'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Return:</span>
                                        <span className="font-extrabold text-amber-700">{stats.return > 0 ? `-${stats.return.toLocaleString()}` : '-'}</span>
                                    </div>
                                    {stats.folded > 0 && (
                                        <div className="flex justify-between text-purple-700 font-bold">
                                            <span>Folded:</span>
                                            <span className="bg-purple-100 px-1 rounded text-purple-900">{stats.folded.toLocaleString()} Pcs</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between pt-1 border-t border-slate-200/60 font-black">
                                        <span className="text-slate-700">Net:</span>
                                        <span className={stats.net > 0 ? 'text-emerald-800' : 'text-slate-600'}>
                                            {stats.net.toLocaleString()} Pcs
                                        </span>
                                    </div>
                                </div>
                                {/* Return Progress Bar */}
                                <div className="pt-1">
                                    <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                                        <span>Return Rate</span>
                                        <span>{returnRate}%</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full ${returnRate >= 100
                                                ? 'bg-emerald-500'
                                                : returnRate >= 50
                                                    ? 'bg-blue-500'
                                                    : 'bg-amber-500'
                                                }`}
                                            style={{ width: `${Math.min(100, returnRate)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <Modal
                isOpen={Boolean(selectedProduct)}
                onClose={() => setSelectedProduct(null)}
                size="4xl"
                title={selectedProduct ? `${selectedProduct} — Given & Return Pieces` : ''}
                subtitle="DC-wise breakdown across the filtered folding periods"
                icon={<CubeIcon className="h-5 w-5 text-purple-600" />}
            >
                {selectedProduct && selectedBreakdown.stats && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Total Given</p>
                                <p className="text-lg font-extrabold text-blue-900 mt-0.5">
                                    +{selectedBreakdown.stats.given.toLocaleString()} Pcs
                                </p>
                            </div>
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Total Return</p>
                                <p className="text-lg font-extrabold text-amber-900 mt-0.5">
                                    -{selectedBreakdown.stats.return.toLocaleString()} Pcs
                                </p>
                            </div>
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Net with Folder</p>
                                <p className="text-lg font-extrabold text-emerald-900 mt-0.5">
                                    {selectedBreakdown.stats.net.toLocaleString()} Pcs
                                </p>
                            </div>
                            <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Folded / Shortage</p>
                                <p className="text-sm font-extrabold text-purple-900 mt-1">
                                    Fold: {selectedBreakdown.stats.folded.toLocaleString()}
                                    {(selectedBreakdown.stats.shortage || 0) > 0 && (
                                        <span className="ml-2 text-rose-700">• Short: {selectedBreakdown.stats.shortage?.toLocaleString()}</span>
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                                    Given &amp; Return Entries ({selectedBreakdown.entries.length})
                                </h4>
                                <span className="text-xs font-bold text-slate-500">
                                    Net: {selectedBreakdown.stats.net.toLocaleString()} Pcs
                                </span>
                            </div>
                            <div className="overflow-x-auto max-h-96 overflow-y-auto">
                                <table className="w-full text-left text-xs text-slate-600">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500 sticky top-0">
                                        <tr>
                                            <th className="px-3 py-2.5">Date</th>
                                            <th className="px-3 py-2.5">Type</th>
                                            <th className="px-3 py-2.5">DC #</th>
                                            <th className="px-3 py-2.5">Folder</th>
                                            <th className="px-3 py-2.5 text-right text-blue-700">Given (+)</th>
                                            <th className="px-3 py-2.5 text-right text-amber-700">Return (−)</th>
                                            <th className="px-3 py-2.5 hidden sm:table-cell">Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selectedBreakdown.entries.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-3 py-6 text-center text-slate-400 italic">
                                                    No Given or Return entries found for this product.
                                                </td>
                                            </tr>
                                        ) : (
                                            selectedBreakdown.entries.map((row) => {
                                                const isReturn = row.Type === 'Return';
                                                const isShortage = row.FoldedStatus === 'shortage';
                                                return (
                                                    <tr key={`${row.Type}-${row.FoldingId}`} className="hover:bg-slate-50/80">
                                                        <td className="px-3 py-2 whitespace-nowrap font-medium">
                                                            {formatDateNew(row.Date)}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap">
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isReturn
                                                                ? isShortage
                                                                    ? 'bg-rose-100 text-rose-800'
                                                                    : 'bg-amber-100 text-amber-800'
                                                                : 'bg-blue-100 text-blue-800'
                                                                }`}>
                                                                {isReturn ? (isShortage ? 'Shortage' : 'Return') : 'Given'}
                                                            </span>
                                                            {row.FoldedStatus !== 'unfolded' && !isShortage && (
                                                                <span className="ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-semibold capitalize">
                                                                    {row.FoldedStatus === 'without_folding' ? 'Without Folding' : row.FoldedStatus}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">
                                                            {row.DcNumber}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap">{row.FolderName}</td>
                                                        <td className="px-3 py-2 text-right font-extrabold text-blue-700 whitespace-nowrap">
                                                            {!isReturn ? `+${row.Qty.toLocaleString()}` : '-'}
                                                        </td>
                                                        <td className={`px-3 py-2 text-right font-extrabold whitespace-nowrap ${isReturn && isShortage ? 'text-rose-700' : 'text-amber-700'
                                                            }`}>
                                                            {isReturn
                                                                ? isShortage
                                                                    ? `${row.Qty.toLocaleString()} (Short)`
                                                                    : `-${row.Qty.toLocaleString()}`
                                                                : '-'}
                                                        </td>
                                                        <td className="px-3 py-2 text-slate-500 hidden sm:table-cell">
                                                            {row.Notes || '-'}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                    <tfoot className="bg-slate-100 border-t-2 border-slate-200 font-extrabold text-xs text-slate-800">
                                        <tr>
                                            <td colSpan={4} className="px-3 py-2.5 text-right uppercase">Totals:</td>
                                            <td className="px-3 py-2.5 text-right text-blue-700">
                                                +{selectedBreakdown.stats.given.toLocaleString()}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-amber-700">
                                                -{selectedBreakdown.stats.return.toLocaleString()}
                                            </td>
                                            <td className="px-3 py-2.5 hidden sm:table-cell text-emerald-800">
                                                Net: {selectedBreakdown.stats.net.toLocaleString()} Pcs
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
