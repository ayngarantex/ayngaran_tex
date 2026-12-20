'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  ChartBarSquareIcon,
  FunnelIcon,
  LinkIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { Modal, Input, Button } from '@/app/ui/common';
import {
  fetchStockReconciliation,
  updateProductFoldingMappings,
} from '@/app/api/node/stock-reconciliation';
import { formatDateNew } from '@/app/lib/utils';

interface StockReconciliationModalProps {
  buttonLabel?: string;
  buttonClassName?: string;
}

export default function StockReconciliationModal({
  buttonLabel = 'Stock & Folding Report',
  buttonClassName,
}: StockReconciliationModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'report' | 'mapping'>('report');

  const [startDate, setStartDate] = useState('2026-09-27');
  const [endDate, setEndDate] = useState('');
  const [loomId, setLoomId] = useState('');
  const [selectedItem, setSelectedItem] = useState('');

  const [loading, setLoading] = useState(false);
  const [savingMap, setSavingMap] = useState(false);
  const [mapSavedMsg, setMapSavedMsg] = useState<string | null>(null);
  const [mapSearch, setMapSearch] = useState('');
  const [activeFoldingItemForMap, setActiveFoldingItemForMap] = useState<string>('');

  const [data, setData] = useState<{
    foldingItems: string[];
    folders: { LoomId: number; LoomName: string }[];
    itemsSummary: any[];
    productMappings: {
      ProductId: number;
      ProductName: string;
      FoldingItem: string;
      IsExplicit: boolean;
    }[];
    matchingDcs: any[];
    matchingInvoices: any[];
  }>({
    foldingItems: [],
    folders: [],
    itemsSummary: [],
    productMappings: [],
    matchingDcs: [],
    matchingInvoices: [],
  });

  const [draftMappings, setDraftMappings] = useState<Record<number, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStockReconciliation({
        startDate,
        endDate,
        loomId,
        item: selectedItem,
      });
      setData(res);
      const mapObj: Record<number, string> = {};
      for (const pm of res.productMappings || []) {
        mapObj[pm.ProductId] = pm.FoldingItem || '';
      }
      setDraftMappings(mapObj);
    } catch (err) {
      console.error('Failed to load stock reconciliation:', err);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, loomId, selectedItem]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  const handleSaveMappings = async () => {
    setSavingMap(true);
    setMapSavedMsg(null);
    try {
      const payload = Object.entries(draftMappings).map(([pid, fItem]) => ({
        ProductId: Number(pid),
        FoldingItem: fItem,
      }));
      const res = await updateProductFoldingMappings(payload);
      if (res?.success) {
        setMapSavedMsg('Product mappings saved!');
        await loadData();
      } else {
        setMapSavedMsg(res?.error || 'Failed to save mappings.');
      }
    } finally {
      setSavingMap(false);
    }
  };

  // Totals across displayed items
  const totals = data.itemsSummary.reduce(
    (acc, r) => {
      acc.given += r.given || 0;
      acc.givenFolded += r.givenFolded || 0;
      acc.returnFolded += r.returnFolded || 0;
      acc.returnWithoutFolding += r.returnWithoutFolding || 0;
      acc.returnDamage += r.returnDamage || 0;
      acc.pendingWithFolder += r.pendingWithFolder || 0;
      acc.soldFolded += r.soldFolded || 0;
      acc.soldUnfold += r.soldUnfold || 0;
      acc.soldWithoutKuri += r.soldWithoutKuri || 0;
      acc.remainingFolded += r.remainingFolded || 0;
      return acc;
    },
    {
      given: 0,
      givenFolded: 0,
      returnFolded: 0,
      returnWithoutFolding: 0,
      returnDamage: 0,
      pendingWithFolder: 0,
      soldFolded: 0,
      soldUnfold: 0,
      soldWithoutKuri: 0,
      remainingFolded: 0,
    }
  );

  const totalBundles =
    totals.remainingFolded >= 0
      ? Math.floor(totals.remainingFolded / 50)
      : Math.ceil(totals.remainingFolded / 50);
  const totalLoosePcs = totals.remainingFolded % 50;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setIsOpen(true)}
        className={buttonClassName}
      >
        <ChartBarSquareIcon className="h-4 w-4 shrink-0 text-indigo-600" />
        {buttonLabel}
      </Button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Folding & Sales Stock Reconciliation"
        subtitle="Compare folder-wise Given/Returned dhoties, Invoice Folded/Unfolded sales, and Bundles (Total / 50) in hand"
        icon={<ChartBarSquareIcon className="h-6 w-6 text-indigo-600" />}
        size="5xl"
      >
        <div className="space-y-4">
          {/* Tab Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  activeTab === 'report'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <FunnelIcon className="h-4 w-4" />
                Reconciliation Report
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mapping')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  activeTab === 'mapping'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <LinkIcon className="h-4 w-4" />
                Map Products ({data.productMappings.length})
              </button>
            </div>

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {activeTab === 'report' ? (
            <>
              {/* Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    From Date
                  </label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    To Date
                  </label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Folder (Specific / All)
                  </label>
                  <select
                    value={loomId}
                    onChange={(e) => setLoomId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">All Folders</option>
                    {data.folders.map((f) => (
                      <option key={f.LoomId} value={f.LoomId}>
                        {f.LoomName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specific Item
                  </label>
                  <select
                    value={selectedItem}
                    onChange={(e) => setSelectedItem(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">All Items</option>
                    {data.foldingItems.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Given to Folder(s)
                  </p>
                  <p className="text-xl font-extrabold text-blue-900 mt-1">
                    {totals.given.toLocaleString()} Pcs
                  </p>
                  <p className="text-[11px] text-blue-700 mt-0.5">
                    Pending w/ Folder: <strong>{totals.pendingWithFolder.toLocaleString()}</strong>
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Returned (Folded)
                  </p>
                  <p className="text-xl font-extrabold text-emerald-900 mt-1">
                    {totals.returnFolded.toLocaleString()} Pcs
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    W/O Fold: {totals.returnWithoutFolding.toLocaleString()} | Dmg:{' '}
                    {totals.returnDamage.toLocaleString()}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Sold (Invoices)
                  </p>
                  <p className="text-xl font-extrabold text-amber-900 mt-1">
                    Folded: {totals.soldFolded.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Unfold: {totals.soldUnfold.toLocaleString()} | W/O Kuri:{' '}
                    {totals.soldWithoutKuri.toLocaleString()}
                  </p>
                </div>

                <div className="rounded-xl bg-purple-50 border border-purple-200 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                    Remaining Folded in Hand
                  </p>
                  <p className="text-xl font-extrabold text-purple-900 mt-1">
                    {totals.remainingFolded.toLocaleString()} Pcs
                  </p>
                  <p className="text-xs font-bold text-purple-800 mt-0.5">
                    {totalBundles.toLocaleString()} Bundles{' '}
                    {totalLoosePcs !== 0 ? `+ ${totalLoosePcs} Pcs` : ''} (÷ 50)
                  </p>
                </div>
              </div>

              {/* Item-wise Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Item (Click to inspect)</th>
                      <th className="py-2.5 px-3 text-right">Given</th>
                      <th className="py-2.5 px-3 text-right">Ret (Folded)</th>
                      <th className="py-2.5 px-3 text-right">W/O Fold</th>
                      <th className="py-2.5 px-3 text-right">Pending Folder</th>
                      <th className="py-2.5 px-3 text-right">Sold Folded</th>
                      <th className="py-2.5 px-3 text-right">Sold Unfold</th>
                      <th className="py-2.5 px-3 text-right">Sold W/O Kuri</th>
                      <th className="py-2.5 px-3 text-right bg-purple-50">Remaining</th>
                      <th className="py-2.5 px-3 text-right bg-purple-50">Bundles (÷50)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {loading ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-slate-500">
                          Loading reconciliation data...
                        </td>
                      </tr>
                    ) : data.itemsSummary.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-slate-500">
                          No items found for the selected filters.
                        </td>
                      </tr>
                    ) : (
                      data.itemsSummary.map((r) => (
                        <tr
                          key={r.item}
                          onClick={() =>
                            setSelectedItem((prev) => (prev === r.item ? '' : r.item))
                          }
                          className={`hover:bg-indigo-50/50 cursor-pointer transition-colors ${
                            selectedItem === r.item ? 'bg-indigo-50' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-indigo-700 whitespace-nowrap">
                            {r.item}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-blue-700">
                            {r.given.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                            {r.returnFolded.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600">
                            {r.returnWithoutFolding.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-800">
                            {r.pendingWithFolder.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-amber-800">
                            {r.soldFolded.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600">
                            {r.soldUnfold.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600">
                            {r.soldWithoutKuri.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-purple-900 bg-purple-50/40">
                            {r.remainingFolded.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-purple-800 bg-purple-50/40 whitespace-nowrap">
                            {r.bundles} {r.loosePcs !== 0 ? `(${r.loosePcs > 0 ? `+${r.loosePcs}` : r.loosePcs})` : ''}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Drill-down when a Specific Item is selected */}
              {selectedItem && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-xl border border-slate-200 p-3 bg-white">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      Folding DCs for &quot;{selectedItem}&quot; ({data.matchingDcs.length})
                    </h3>
                    {data.matchingDcs.length === 0 ? (
                      <p className="text-xs text-slate-400">No folding DCs in this period.</p>
                    ) : (
                      <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
                        {data.matchingDcs.map((dc) => (
                          <div key={dc.FoldingId} className="py-2 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-slate-800">
                                {dc.DcNumber || 'No DC'}
                              </span>{' '}
                              <span className="text-slate-500">• {dc.Folder}</span>
                              <div className="text-[11px] text-slate-400">
                                {formatDateNew(dc.Date)} ({dc.FoldedStatus})
                              </div>
                            </div>
                            <span
                              className={`font-extrabold ${
                                dc.Type === 'Return' ? 'text-emerald-700' : 'text-blue-700'
                              }`}
                            >
                              {dc.Type === 'Return' ? 'Ret' : 'Given'}: {dc.Qty} Pcs
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3 bg-white">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      Invoices for &quot;{selectedItem}&quot; ({data.matchingInvoices.length})
                    </h3>
                    {data.matchingInvoices.length === 0 ? (
                      <p className="text-xs text-slate-400">No invoices in this period.</p>
                    ) : (
                      <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
                        {data.matchingInvoices.map((inv, idx) => (
                          <div
                            key={`${inv.InvoiceId}-${idx}`}
                            className="py-2 flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-slate-800">
                                #{inv.InvoiceNumber}
                              </span>{' '}
                              <span className="text-slate-500">• {inv.CustomerName}</span>
                              <div className="text-[11px] text-slate-400">
                                {formatDateNew(inv.InvoiceDate)} • {inv.ProductName} (
                                {inv.SoldType})
                              </div>
                            </div>
                            <span className="font-extrabold text-amber-800">
                              {inv.Quantity} Pcs
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Map Products Tab */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Select a Folding Item on the left and check all matching Products on the right (one folding item can map to multiple products).
                </p>
                <div className="flex items-center gap-2">
                  {mapSavedMsg && (
                    <span className="text-xs font-semibold text-emerald-700">{mapSavedMsg}</span>
                  )}
                  <Button type="button" onClick={handleSaveMappings} disabled={savingMap}>
                    {savingMap ? 'Saving...' : 'Save Mappings'}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                {/* Left: Folding Items list */}
                <div className="md:col-span-5 rounded-xl border border-slate-200 bg-slate-50/60 max-h-[55vh] overflow-y-auto divide-y divide-slate-200">
                  {data.foldingItems.map((fi) => {
                    const currentTarget = activeFoldingItemForMap || data.foldingItems[0] || '';
                    const isActive = currentTarget === fi;
                    const mappedProducts = data.productMappings.filter(
                      (pm) => (draftMappings[pm.ProductId] ?? '') === fi
                    );
                    return (
                      <button
                        key={fi}
                        type="button"
                        onClick={() => setActiveFoldingItemForMap(fi)}
                        className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer ${
                          isActive ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : 'hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800">{fi}</span>
                          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {mappedProducts.length} mapped
                          </span>
                        </div>
                        {mappedProducts.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {mappedProducts.map((mp) => (
                              <span
                                key={mp.ProductId}
                                className="inline-block rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700"
                              >
                                {mp.ProductName}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Right: Multi-select Products checkboxes */}
                <div className="md:col-span-7 rounded-xl border border-slate-200 bg-white flex flex-col max-h-[55vh]">
                  <div className="p-2.5 border-b border-slate-200 bg-slate-50 rounded-t-xl">
                    <Input
                      type="text"
                      placeholder="Search products to map..."
                      value={mapSearch}
                      onChange={(e) => setMapSearch(e.target.value)}
                    />
                  </div>
                  <div className="overflow-y-auto divide-y divide-slate-100 p-1">
                    {(() => {
                      const targetItem = activeFoldingItemForMap || data.foldingItems[0] || '';
                      const filteredProds = data.productMappings.filter((pm) =>
                        pm.ProductName.toLowerCase().includes(mapSearch.trim().toLowerCase())
                      );
                      if (filteredProds.length === 0) {
                        return (
                          <p className="py-6 text-center text-xs text-slate-400">
                            No products match your search.
                          </p>
                        );
                      }
                      return filteredProds.map((pm) => {
                        const assignedTo = draftMappings[pm.ProductId] ?? '';
                        const isChecked = assignedTo === targetItem;
                        return (
                          <label
                            key={pm.ProductId}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg cursor-pointer hover:bg-slate-50 text-xs ${
                              isChecked ? 'bg-indigo-50/70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setDraftMappings((prev) => ({
                                    ...prev,
                                    [pm.ProductId]: checked ? targetItem : '',
                                  }));
                                }}
                                className="rounded border-slate-300 text-indigo-600"
                              />
                              <span className="font-semibold text-slate-800 truncate">
                                {pm.ProductName}
                              </span>
                            </div>
                            {assignedTo && !isChecked && (
                              <span className="shrink-0 text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                Mapped: {assignedTo}
                              </span>
                            )}
                          </label>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
