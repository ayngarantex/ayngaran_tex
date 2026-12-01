'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
    PlusIcon,
    PencilIcon,
    TrashIcon,
    MagnifyingGlassIcon,
    BookOpenIcon,
    ArrowPathRoundedSquareIcon
} from '@heroicons/react/24/outline';
import { fetchTwistingInwards, fetchTwistingListSummary, removeTwistingInward } from '@/app/api/node/twisting';
import { formatDateNew } from '@/app/lib/utils';
import TwistingModal, { TwistingInwardItem } from './twisting-modal';
import SearchDropdown from '@/app/ui/search-dropdown';

interface TwistingSummary {
    totalReceivedKg: number;
    totalWastageKg: number;
    totalReturnedKg: number;
    totalPenaltyKg: number;
    totalPendingKg: number;
}

interface TwistingClientProps {
    initialRecords: TwistingInwardItem[];
    initialSummary: TwistingSummary;
    suppliers: any[];
}

export default function TwistingClient({ initialRecords, initialSummary, suppliers }: TwistingClientProps) {
    const [records, setRecords] = useState<TwistingInwardItem[]>(initialRecords);
    const [summary, setSummary] = useState<TwistingSummary>(initialSummary);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedSupplierId, setSelectedSupplierId] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [isPending, startTransition] = useTransition();

    const [modalOpen, setModalOpen] = useState(false);
    const [editItem, setEditItem] = useState<TwistingInwardItem | null>(null);

    const loadRecords = (
        q = searchQuery,
        supId = selectedSupplierId,
        sDate = startDate,
        eDate = endDate
    ) => {
        startTransition(async () => {
            const [data, sumData] = await Promise.all([
                fetchTwistingInwards(q, supId, sDate, eDate),
                fetchTwistingListSummary(q, supId, sDate, eDate),
            ]);
            setRecords(data || []);
            if (sumData) setSummary(sumData);
        });
    };

    const handleOpenCreate = () => {
        setEditItem(null);
        setModalOpen(true);
    };

    const handleOpenEdit = (item: TwistingInwardItem) => {
        setEditItem(item);
        setModalOpen(true);
    };

    const handleDelete = async (item: TwistingInwardItem) => {
        if (!item.TwistingId) return;
        const confirmed = window.confirm(
            `Are you sure you want to delete this twisting yarn entry (${item.SupplierName || ''} - ${item.Weight} Kg)?`
        );
        if (!confirmed) return;

        const res = await removeTwistingInward(item.TwistingId);
        if (res.success) {
            loadRecords();
        } else {
            alert(res.error || 'Failed to delete entry.');
        }
    };

    const totalBags = records.reduce((sum, r) => sum + (Number(r.Bags) || 0), 0);
    const totalWeight = records.reduce((sum, r) => sum + (Number(r.Weight) || 0), 0);

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-100 text-indigo-700 rounded-xl">
                        <ArrowPathRoundedSquareIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Twisting Yarn Inward</h1>
                        <p className="text-xs text-slate-500">
                            Yarn received from suppliers for twisting job work
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {selectedSupplierId && (
                        <Link
                            href={`/admin/twisting/${selectedSupplierId}/ledger`}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
                        >
                            <BookOpenIcon className="h-4 w-4" />
                            <span>View Twisting Ledger</span>
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-all shadow-sm cursor-pointer"
                    >
                        <PlusIcon className="h-4 w-4" />
                        <span>Add Twisting Yarn</span>
                    </button>
                </div>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Entries</p>
                    <p className="text-2xl font-extrabold text-slate-800 mt-1">{records.length}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm flex flex-col justify-between">
                    <div className="">
                        <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Total Bags</p>
                        <p className="text-2xl font-extrabold text-blue-900 mt-1">{totalBags.toLocaleString()}</p>
                    </div>
                    <div className="mt-2 pt-2 border-t border-emerald-200/70 space-y-1 text-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Total Received Weight</p>
                        <p className="text-2xl font-extrabold text-indigo-900 mt-1">
                            {totalWeight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kg
                        </p>
                    </div>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm flex flex-col justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Returned to Supplier</p>
                        <p className="text-2xl font-extrabold text-emerald-900 mt-1">
                            {summary.totalReturnedKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kg
                        </p>
                    </div>
                    <div className="mt-2 pt-2 border-t border-emerald-200/70 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-amber-800">Wastage:</span>
                            <span className="font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md">
                                {summary.totalWastageKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kg
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-red-700">Penalty:</span>
                            <span className="font-extrabold text-red-900 bg-red-100 px-2 py-0.5 rounded-md">
                                {(summary.totalPenaltyKg || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kg
                            </span>
                        </div>
                    </div>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Pending Kg to Return</p>
                    <p className="text-2xl font-extrabold text-amber-900 mt-1">
                        {summary.totalPendingKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kg
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80 flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] flex-1">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search Supplier, Lot #, DC #, Yarn Type..."
                        value={searchQuery}
                        onChange={(e) => {
                            const val = e.target.value;
                            setSearchQuery(val);
                            loadRecords(val, selectedSupplierId, startDate, endDate);
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-4 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white outline-none"
                    />
                </div>

                <div className="min-w-[220px]">
                    <SearchDropdown
                        hideLabel={true}
                        showUserIcon={false}
                        placeholder="All Suppliers (search...)"
                        items={suppliers.map((s: any) => ({
                            id: s.SupplierId,
                            label: s.Name,
                        }))}
                        value={
                            (() => {
                                const found = suppliers.find((s: any) => String(s.SupplierId) === selectedSupplierId);
                                return found ? found.Name : '';
                            })()
                        }
                        onSelect={(item) => {
                            const val = item ? String(item.id) : '';
                            setSelectedSupplierId(val);
                            loadRecords(searchQuery, val, startDate, endDate);
                        }}
                    />
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <span>From:</span>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                            const val = e.target.value;
                            setStartDate(val);
                            if (val && endDate) loadRecords(searchQuery, selectedSupplierId, val, endDate);
                            if (!val && !endDate) loadRecords(searchQuery, selectedSupplierId, '', '');
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none"
                    />
                    <span>To:</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                            const val = e.target.value;
                            setEndDate(val);
                            if (startDate && val) loadRecords(searchQuery, selectedSupplierId, startDate, val);
                            if (!startDate && !val) loadRecords(searchQuery, selectedSupplierId, '', '');
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none"
                    />
                    {(startDate || endDate) && (
                        <button
                            type="button"
                            onClick={() => {
                                setStartDate('');
                                setEndDate('');
                                loadRecords(searchQuery, selectedSupplierId, '', '');
                            }}
                            className="text-indigo-600 hover:underline font-bold cursor-pointer"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm relative">
                {isPending && (
                    <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-10 flex items-center justify-center">
                        <span className="text-xs font-bold text-indigo-600 bg-white px-4 py-2 rounded-xl shadow border border-indigo-100">
                            Loading...
                        </span>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                        <thead className="bg-slate-50/90 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-3.5 pl-6 pr-3">Date</th>
                                <th className="px-3 py-3.5">Supplier</th>
                                <th className="px-3 py-3.5">Lot</th>
                                <th className="px-3 py-3.5">Party DC #</th>
                                <th className="px-3 py-3.5">Yarn Type</th>
                                <th className="px-3 py-3.5 text-right">Bags</th>
                                <th className="px-3 py-3.5 text-right">Received Weight</th>
                                <th className="px-3 py-3.5 text-right">Wastage %</th>
                                <th className="px-3 py-3.5">Note</th>
                                <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {records.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="py-10 text-center text-sm font-medium text-slate-400">
                                        No twisting yarn inward entries found. Click &quot;Add Twisting Yarn&quot; to add one.
                                    </td>
                                </tr>
                            ) : (
                                records.map((rec) => (
                                    <tr key={rec.TwistingId} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-3.5 pl-6 pr-3 whitespace-nowrap font-medium text-slate-800">
                                            {formatDateNew(rec.InwardDate)}
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap">
                                            <Link
                                                href={`/admin/twisting/${rec.SupplierId}/ledger${rec.LotId ? `?lotId=${rec.LotId}` : ''}`}
                                                className="font-bold text-indigo-700 hover:underline"
                                                title="Open Twisting Ledger"
                                            >
                                                {rec.SupplierName || `Supplier #${rec.SupplierId}`}
                                            </Link>
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap">
                                            {rec.LotName ? (
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold ${rec.LotStatus === 'Completed' ? 'bg-slate-100 text-slate-600' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                                                    {rec.LotName}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-400">-</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap text-slate-700 font-medium">
                                            {rec.DcNumber || '-'}
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap text-slate-700">
                                            {rec.YarnType || '-'}s
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap text-right font-medium">
                                            {rec.Bags}
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap text-right font-extrabold text-slate-900">
                                            {Number(rec.Weight).toFixed(2)} Kg
                                        </td>
                                        <td className="px-3 py-3.5 whitespace-nowrap text-right">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                                                {Number(rec.WastagePercentage).toFixed(2)}%
                                            </span>
                                        </td>
                                        <td className="px-3 py-3.5 text-xs text-slate-500 max-w-[180px] truncate">
                                            {rec.Note || '-'}
                                        </td>
                                        <td className="py-3.5 pl-3 pr-6 whitespace-nowrap text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <Link
                                                    href={`/admin/twisting/${rec.SupplierId}/ledger${rec.LotId ? `?lotId=${rec.LotId}` : ''}`}
                                                    className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                    title="View Twisting Ledger"
                                                >
                                                    <BookOpenIcon className="h-4 w-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEdit(rec)}
                                                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                                                    title="Edit"
                                                >
                                                    <PencilIcon className="h-4 w-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(rec)}
                                                    className="p-1.5 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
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
            </div>

            {/* Popup Modal for Create & Edit */}
            <TwistingModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                suppliers={suppliers}
                editItem={editItem}
                onSuccess={() => loadRecords()}
            />
        </div>
    );
}
