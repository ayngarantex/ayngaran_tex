'use client';
import { Input } from '@/app/ui/common/input';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    ArrowLeftIcon,
    PencilSquareIcon,
    CheckIcon,
    XMarkIcon,
    PrinterIcon,
    LinkIcon,
    ExclamationTriangleIcon,
    ArrowPathRoundedSquareIcon,
    PlusIcon,
    CheckCircleIcon,
    TrashIcon
} from '@heroicons/react/24/outline';
import Financialyear from '@/app/lib/financialyear';
import { formatCurrency, formatDateNew } from '@/app/lib/utils';
import SearchDropdown from '@/app/ui/search-dropdown';
import TwistingPenaltyModal from './twisting-penalty-modal';
import {
    saveSupplierTwistingConfig,
    autoLinkCustomerToSupplier,
    saveTwistingLot,
    editTwistingLot,
    removeTwistingLot,
    toggleTwistingLotStatus,
    removeTwistingPenalty,
    linkInvoiceToTwistingLot
} from '@/app/api/node/twisting';

interface TwistingLedgerClientProps {
    ledger: any;
    suppliers: any[];
    customers: any[];
    startDate: string;
    endDate: string;
}

export default function TwistingLedgerClient({
    ledger,
    suppliers,
    customers,
    startDate,
    endDate,
}: TwistingLedgerClientProps) {
    const router = useRouter();
    const { lots = [], selectedLotId, unlinkedInvoices = [], supplier, weightSummary, weightLedgerRows, financialSummary, financialLedgerRows } = ledger;

    const [editingOpeningKg, setEditingOpeningKg] = useState(false);
    const [tempOpeningKg, setTempOpeningKg] = useState(String(supplier.TwistingOpeningKg || 0));
    const [selectedLinkCustomerId, setSelectedLinkCustomerId] = useState(
        supplier.LinkedCustomerId ? String(supplier.LinkedCustomerId) : ''
    );
    const [savingConfig, setSavingConfig] = useState(false);

    const [showNewLot, setShowNewLot] = useState(false);
    const [editingLotId, setEditingLotId] = useState<number | null>(null);
    const [newLotName, setNewLotName] = useState('');
    const [newLotCount, setNewLotCount] = useState('');
    const [penaltyModalOpen, setPenaltyModalOpen] = useState(false);

    const selectedLot = selectedLotId ? lots.find((l: any) => Number(l.LotId) === Number(selectedLotId)) : null;

    const buildLedgerUrl = (supId: number | string, lotIdVal: number | string | null) => {
        const params = new URLSearchParams();
        if (startDate && endDate) {
            params.set('startDate', startDate);
            params.set('endDate', endDate);
        }
        if (lotIdVal) {
            params.set('lotId', String(lotIdVal));
        }
        const qs = params.toString();
        return `/admin/twisting/${supId}/ledger${qs ? `?${qs}` : ''}`;
    };

    const handleLotSwitch = (lotIdVal: string) => {
        router.push(buildLedgerUrl(supplier.SupplierId, lotIdVal || null));
    };

    const handleCreateLot = async () => {
        if (!newLotName.trim()) {
            alert('Please enter a Lot Name (e.g. Lot #3)');
            return;
        }
        setSavingConfig(true);
        if (editingLotId) {
            const res = await editTwistingLot(editingLotId, {
                LotName: newLotName.trim(),
                YarnCount: newLotCount.trim(),
            });
            setSavingConfig(false);
            if (res.success) {
                setEditingLotId(null);
                setShowNewLot(false);
                setNewLotName('');
                setNewLotCount('');
                router.refresh();
            } else {
                alert(res.error || 'Failed to update lot');
            }
            return;
        }
        const res = await saveTwistingLot({
            SupplierId: supplier.SupplierId,
            LotName: newLotName.trim(),
            YarnCount: newLotCount.trim(),
            StartDate: new Date().toISOString().split('T')[0],
        });
        setSavingConfig(false);
        if (res.success && res.data) {
            setShowNewLot(false);
            setNewLotName('');
            setNewLotCount('');
            router.push(buildLedgerUrl(supplier.SupplierId, res.data.LotId));
        } else {
            alert(res.error || 'Failed to create lot');
        }
    };

    const handleDeleteSelectedLot = async () => {
        if (!selectedLot) return;
        if (Number(selectedLot.InwardCount || 0) > 0) {
            alert('Cannot delete this lot because it is assigned to twisting inward entries.');
            return;
        }
        if (!window.confirm(`Are you sure you want to delete lot "${selectedLot.LotName}"?`)) return;
        setSavingConfig(true);
        const res = await removeTwistingLot(selectedLot.LotId);
        setSavingConfig(false);
        if (res.success) {
            router.push(buildLedgerUrl(supplier.SupplierId, null));
        } else {
            alert(res.error || 'Failed to delete lot');
        }
    };

    const handleToggleLotStatus = async () => {
        if (!selectedLot) return;
        const nextStatus = selectedLot.Status === 'Completed' ? 'Active' : 'Completed';
        setSavingConfig(true);
        const res = await toggleTwistingLotStatus(selectedLot.LotId, nextStatus);
        setSavingConfig(false);
        if (res.success) {
            router.refresh();
        } else {
            alert(res.error || 'Failed to update lot status');
        }
    };

    const handleDeletePenalty = async (penaltyId: number) => {
        if (!window.confirm('Are you sure you want to delete this shortage penalty entry?')) return;
        const res = await removeTwistingPenalty(penaltyId);
        if (res.success) {
            router.refresh();
        } else {
            alert(res.error || 'Failed to delete penalty');
        }
    };

    const handleAssignInvoiceToLot = async (invoiceId: number, targetLotId: number | null) => {
        setSavingConfig(true);
        const res = await linkInvoiceToTwistingLot(invoiceId, targetLotId);
        setSavingConfig(false);
        if (res.success) {
            router.refresh();
        } else {
            alert(res.error || 'Failed to link invoice to lot');
        }
    };

    const handleSaveOpeningKg = async () => {
        const val = parseFloat(tempOpeningKg);
        if (isNaN(val)) {
            alert('Please enter a valid Opening Kg');
            return;
        }
        setSavingConfig(true);
        const res = await saveSupplierTwistingConfig(
            supplier.SupplierId,
            supplier.LinkedCustomerId || null,
            val
        );
        setSavingConfig(false);
        if (res.success) {
            setEditingOpeningKg(false);
            router.refresh();
        } else {
            alert(res.error || 'Failed to save Opening Kg');
        }
    };

    const handleLinkExistingCustomer = async (custId: string) => {
        setSelectedLinkCustomerId(custId);
        setSavingConfig(true);
        const res = await saveSupplierTwistingConfig(
            supplier.SupplierId,
            custId ? Number(custId) : null,
            Number(supplier.TwistingOpeningKg || 0)
        );
        setSavingConfig(false);
        if (res.success) {
            router.refresh();
        } else {
            alert(res.error || 'Failed to link customer');
        }
    };

    const handleAutoCreateCustomer = async () => {
        setSavingConfig(true);
        const res = await autoLinkCustomerToSupplier(supplier.SupplierId);
        setSavingConfig(false);
        if (res.success) {
            router.refresh();
        } else {
            alert(res.error || 'Failed to create linked customer');
        }
    };

    const handleSupplierSwitch = (newSupId: string) => {
        if (!newSupId) return;
        const query = startDate && endDate ? `?startDate=${startDate}&endDate=${endDate}` : '';
        router.push(`/admin/twisting/${newSupId}/ledger${query}`);
    };

    const formatLotLabel = (l: any) =>
        `${l.LotName}${l.YarnCount ? ` - ${l.YarnCount}` : ''} (${l.Status})`;

    const closingKg = weightSummary.closingBalanceKg;
    const closingAmt = financialSummary.closingBalanceAmount;

    return (
        <div className="space-y-6">
            {/* Top Bar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/admin/twisting"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <ArrowLeftIcon className="h-4 w-4" />
                        <span>Back to Twisting</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <ArrowPathRoundedSquareIcon className="h-6 w-6 text-indigo-600" />
                        <h1 className="text-xl md:text-2xl font-bold text-slate-900">
                            Twisting Job Work Ledger
                        </h1>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div className="w-full sm:w-auto sm:min-w-[280px] max-w-[340px]">
                        <Financialyear hidePage={true} />
                    </div>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 cursor-pointer"
                    >
                        <PrinterIcon className="h-4 w-4" />
                        <span>Print</span>
                    </button>
                </div>
            </div>

            {/* Party Info & Config Card */}
            <div className="rounded-2xl bg-blue-50/70 border border-blue-100 p-4 md:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Supplier
                        </label>
                        <SearchDropdown
                            hideLabel={true}
                            showUserIcon={false}
                            placeholder="Search & switch supplier..."
                            items={suppliers.map((s: any) => ({
                                id: s.SupplierId,
                                label: s.Name,
                            }))}
                            value={supplier.Name || ''}
                            onSelect={(item) => {
                                if (item) handleSupplierSwitch(String(item.id));
                            }}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Linked Customer (For Job Work Invoices)
                        </label>
                        <SearchDropdown
                            hideLabel={true}
                            showUserIcon={false}
                            placeholder="Search & link customer..."
                            items={customers.map((c: any) => ({
                                id: c.CustomerId,
                                label: `${c.CustomerName}${c.GstNumber ? ` (${c.GstNumber})` : ''}`,
                            }))}
                            value={
                                (() => {
                                    const found = customers.find((c: any) => String(c.CustomerId) === selectedLinkCustomerId);
                                    return found ? `${found.CustomerName}${found.GstNumber ? ` (${found.GstNumber})` : ''}` : '';
                                })()
                            }
                            onSelect={(item) => handleLinkExistingCustomer(item ? String(item.id) : '')}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Base Opening Yarn (Kg)
                        </label>
                        {editingOpeningKg ? (
                            <div className="flex items-center gap-1.5">
                                <Input wrapperClassName="w-auto"
                                    type="number"
                                    step="0.01"
                                    value={tempOpeningKg}
                                    onChange={(e) => setTempOpeningKg(e.target.value)}
                                    className="w-28 rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-sm font-bold outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={handleSaveOpeningKg}
                                    disabled={savingConfig}
                                    className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                    <CheckIcon className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditingOpeningKg(false)}
                                    className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer"
                                >
                                    <XMarkIcon className="h-4 w-4" />
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 py-1.5">
                                <span className="text-base font-extrabold text-slate-900">
                                    {Number(supplier.TwistingOpeningKg || 0).toFixed(2)} Kg
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTempOpeningKg(String(supplier.TwistingOpeningKg || 0));
                                        setEditingOpeningKg(true);
                                    }}
                                    className="no-print inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                                >
                                    <PencilSquareIcon className="h-3.5 w-3.5" />
                                    Edit
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="text-xs text-slate-600">
                        <div><span className="font-bold">GST:</span> {supplier.GstNumber || '-'}</div>
                        <div><span className="font-bold">Mobile:</span> {supplier.Mobile || supplier.Phone || '-'}</div>
                    </div>
                </div>

                {/* Lot / Batch Filter & Controls */}
                <div className="no-print pt-3 border-t border-blue-200/70 flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-wrap items-end gap-3 flex-1">
                        <div className="min-w-[260px]">
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                                Filter by Lot / Batch
                            </label>
                            <SearchDropdown
                                hideLabel={true}
                                showUserIcon={false}
                                placeholder="All Lots (search lot...)"
                                items={lots.map((l: any) => ({
                                    id: l.LotId,
                                    label: formatLotLabel(l),
                                }))}
                                value={selectedLot ? formatLotLabel(selectedLot) : ''}
                                onSelect={(item) => handleLotSwitch(item ? String(item.id) : '')}
                            />
                        </div>

                        {selectedLot && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleToggleLotStatus}
                                    disabled={savingConfig}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${selectedLot.Status === 'Completed'
                                        ? 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                        }`}
                                >
                                    <CheckCircleIcon className="h-4 w-4" />
                                    <span>
                                        {selectedLot.Status === 'Completed' ? 'Reopen Lot' : 'Mark Lot Completed'}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingLotId(selectedLot.LotId);
                                        setNewLotName(selectedLot.LotName || '');
                                        setNewLotCount(selectedLot.YarnCount || '');
                                        setShowNewLot(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                                    title="Edit Lot Name / Count"
                                >
                                    <PencilSquareIcon className="h-4 w-4" />
                                    <span>Edit Lot</span>
                                </button>
                                {Number(selectedLot.InwardCount || 0) === 0 && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteSelectedLot}
                                        disabled={savingConfig}
                                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
                                        title="Delete unused Lot"
                                    >
                                        <TrashIcon className="h-4 w-4" />
                                        <span>Delete Lot</span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setPenaltyModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
                        >
                            <ExclamationTriangleIcon className="h-4 w-4" />
                            <span>+ Shortage Penalty</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingLotId(null);
                                setNewLotName('');
                                setNewLotCount('');
                                setShowNewLot((prev) => !prev);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                        >
                            <PlusIcon className="h-4 w-4" />
                            <span>{showNewLot ? 'Cancel' : 'New Lot'}</span>
                        </button>
                    </div>
                </div>

                {showNewLot && (
                    <div className="no-print p-3 rounded-xl bg-white border border-indigo-200 flex flex-wrap items-center gap-2">
                        <Input
                            type="text"
                            placeholder="Lot Name (e.g. Lot #3)"
                            value={newLotName}
                            onChange={(e) => setNewLotName(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium outline-none"
                        />
                        <Input
                            type="text"
                            placeholder="Yarn Count (e.g. 30's)"
                            value={newLotCount}
                            onChange={(e) => setNewLotCount(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium outline-none"
                        />
                        <button
                            type="button"
                            onClick={handleCreateLot}
                            disabled={savingConfig}
                            className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                        >
                            {savingConfig ? 'Saving...' : editingLotId ? 'Update Lot' : 'Save New Lot'}
                        </button>
                    </div>
                )}

                {!supplier.LinkedCustomerId && (
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                        <div className="flex items-center gap-2 font-medium">
                            <ExclamationTriangleIcon className="h-5 w-5 text-amber-600 shrink-0" />
                            <span>
                                This supplier is not linked to a Customer yet. Link an existing customer above or auto-create one so <strong>Job Work</strong> invoices &amp; delivered kg appear in this ledger.
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleAutoCreateCustomer}
                            disabled={savingConfig}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 cursor-pointer"
                        >
                            <LinkIcon className="h-3.5 w-3.5" />
                            <span>{savingConfig ? 'Linking...' : 'Auto-Create & Link Customer'}</span>
                        </button>
                    </div>
                )}

                {unlinkedInvoices.length > 0 && lots.length > 0 && (
                    <div className="no-print rounded-xl bg-indigo-50/80 border border-indigo-200 px-4 py-3 space-y-2">
                        <div className="text-xs font-bold text-indigo-900">
                            Unlinked Invoices ({unlinkedInvoices.length}) — Link to a Lot so they appear when filtering by Lot:
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {unlinkedInvoices.map((inv: any) => (
                                <div key={inv.InvoiceId} className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-lg px-3 py-1.5 border border-indigo-100 text-xs">
                                    <div className="flex items-center gap-3">
                                        <Link href={`/admin/invoices/${inv.InvoiceId}/edit`} className="font-bold text-indigo-700 hover:underline">
                                            Inv #{inv.InvoiceNumber}
                                        </Link>
                                        <span className="text-slate-500">{formatDateNew(inv.InvoiceDate)}</span>
                                        <span className="font-semibold text-emerald-700">{Number(inv.DeliveredKg || 0).toFixed(2)} Kg</span>
                                        <span className="font-bold text-slate-800">{formatCurrency(inv.InvoiceAmount)}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {selectedLot ? (
                                            <button
                                                type="button"
                                                disabled={savingConfig}
                                                onClick={() => handleAssignInvoiceToLot(inv.InvoiceId, selectedLot.LotId)}
                                                className="px-2.5 py-1 rounded-md bg-indigo-600 text-white font-bold hover:bg-indigo-700 cursor-pointer"
                                            >
                                                Link to {selectedLot.LotName}
                                            </button>
                                        ) : (
                                            <div className="w-48">
                                                <SearchDropdown
                                                    hideLabel={true}
                                                    showUserIcon={false}
                                                    placeholder="Assign to Lot..."
                                                    items={lots.map((l: any) => ({
                                                        id: l.LotId,
                                                        label: formatLotLabel(l),
                                                    }))}
                                                    value=""
                                                    onSelect={(item) => {
                                                        if (item) handleAssignInvoiceToLot(inv.InvoiceId, Number(item.id));
                                                    }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Weight Summary Card */}
                <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-700">
                            Yarn Weight Summary (Kg)
                        </h2>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${closingKg > 0.01
                                ? 'bg-amber-100 text-amber-800'
                                : closingKg < -0.01
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                        >
                            {closingKg > 0.01
                                ? `Pending / Shortage: ${closingKg.toFixed(2)} Kg`
                                : closingKg < -0.01
                                    ? `Excess Returned: ${Math.abs(closingKg).toFixed(2)} Kg`
                                    : 'Settled (0.00 Kg)'}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                        <div className="rounded-xl bg-slate-50 p-2.5">
                            <span className="text-slate-500 block">Opening Kg</span>
                            <span className="text-sm font-extrabold text-slate-900">{weightSummary.openingKg.toFixed(2)}</span>
                        </div>
                        <div className="rounded-xl bg-blue-50 p-2.5">
                            <span className="text-blue-600 block">+ Received</span>
                            <span className="text-sm font-extrabold text-blue-900">{weightSummary.totalReceivedKg.toFixed(2)}</span>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-2.5">
                            <span className="text-amber-700 block">− Wastage</span>
                            <span className="text-sm font-extrabold text-amber-900">{weightSummary.totalWastageKg.toFixed(2)}</span>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-2.5">
                            <span className="text-emerald-700 block">− Delivered</span>
                            <span className="text-sm font-extrabold text-emerald-900">{weightSummary.totalDeliveredKg.toFixed(2)}</span>
                        </div>
                        {(weightSummary.totalPenaltyKg || 0) > 0 && (
                            <div className="rounded-xl bg-red-50 p-2.5">
                                <span className="text-red-700 block">− Penalty Settled</span>
                                <span className="text-sm font-extrabold text-red-900">{(weightSummary.totalPenaltyKg || 0).toFixed(2)}</span>
                            </div>
                        )}
                        <div className="rounded-xl bg-indigo-50 p-2.5">
                            <span className="text-indigo-700 block">Balance Kg</span>
                            <span className="text-sm font-extrabold text-indigo-900">{closingKg.toFixed(2)}</span>
                        </div>
                    </div>
                </div>

                {/* Financial Summary Card */}
                <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-emerald-700">
                            Job Work Invoice &amp; Payment Summary (₹)
                        </h2>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${closingAmt > 0.01
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                                }`}
                        >
                            {closingAmt > 0.01
                                ? `Receivable Due: ${formatCurrency(closingAmt)}`
                                : closingAmt < -0.01
                                    ? `Advance Received: ${formatCurrency(Math.abs(closingAmt))}`
                                    : 'Paid in Full'}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                        <div className="rounded-xl bg-slate-50 p-2.5">
                            <span className="text-slate-500 block">Opening Bal</span>
                            <span className="text-sm font-extrabold text-slate-900">{formatCurrency(financialSummary.openingBalanceAmount)}</span>
                        </div>
                        <div className="rounded-xl bg-blue-50 p-2.5">
                            <span className="text-blue-600 block">+ Job Work Billed</span>
                            <span className="text-sm font-extrabold text-blue-900">{formatCurrency(financialSummary.totalBilledAmount)}</span>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-2.5">
                            <span className="text-emerald-700 block">− Received</span>
                            <span className="text-sm font-extrabold text-emerald-900">{formatCurrency(financialSummary.totalReceivedAmount)}</span>
                        </div>
                        <div className="rounded-xl bg-red-50 p-2.5">
                            <span className="text-red-700 block">− Penalty</span>
                            <span className="text-sm font-extrabold text-red-900">{formatCurrency(financialSummary.totalPenaltyAmount || 0)}</span>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-2.5">
                            <span className="text-amber-700 block">Balance Due</span>
                            <span className="text-sm font-extrabold text-amber-900">{formatCurrency(closingAmt)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Table 1: Yarn Weight Ledger */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
                        1. Yarn Received, Wastage &amp; Delivered Ledger (Kg)
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700">
                        <thead className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                            <tr>
                                <th className="py-3 pl-5 pr-3">Date</th>
                                <th className="px-3 py-3">Type</th>
                                <th className="px-3 py-3">Ref / DC / Inv #</th>
                                <th className="px-3 py-3">Particulars</th>
                                <th className="px-3 py-3 text-right">Received (+)</th>
                                <th className="px-3 py-3 text-right">Wastage (−)</th>
                                <th className="px-3 py-3 text-right">Delivered (−)</th>
                                <th className="py-3 pl-3 pr-5 text-right">Balance Kg</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {/* Opening Kg Row */}
                            <tr className="bg-slate-50/60 font-bold text-slate-800">
                                <td className="py-2.5 pl-5 pr-3 text-xs">{startDate ? formatDateNew(startDate) : '-'}</td>
                                <td className="px-3 py-2.5 text-xs">OPENING</td>
                                <td className="px-3 py-2.5 text-xs">-</td>
                                <td className="px-3 py-2.5 text-xs">Opening Yarn Balance</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="py-2.5 pl-3 pr-5 text-right font-extrabold">{weightSummary.openingKg.toFixed(2)} Kg</td>
                            </tr>

                            {weightLedgerRows.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="py-6 text-center text-xs text-slate-400">
                                        No yarn inward or delivery entries in this period.
                                    </td>
                                </tr>
                            ) : (
                                weightLedgerRows.map((row: any) => (
                                    <tr
                                        key={row.id}
                                        className={
                                            row.type === 'WASTAGE'
                                                ? 'bg-amber-50/40 text-amber-900'
                                                : row.type === 'PENALTY'
                                                    ? 'bg-red-50/40 text-red-900'
                                                    : row.type === 'DELIVERED'
                                                        ? 'bg-emerald-50/30'
                                                        : 'hover:bg-slate-50/70'
                                        }
                                    >
                                        <td className="py-3 pl-5 pr-3 whitespace-nowrap text-xs font-medium">
                                            {formatDateNew(row.date)}
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap">
                                            {row.type === 'INWARD' && (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                                                    Inward
                                                </span>
                                            )}
                                            {row.type === 'WASTAGE' && (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                                                    Wastage {row.wastagePercentage}%
                                                </span>
                                            )}
                                            {row.type === 'DELIVERED' && (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                                    Delivered
                                                </span>
                                            )}
                                            {row.type === 'PENALTY' && (
                                                <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                                                    Penalty Settled
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold">
                                            {row.invoiceId ? (
                                                <Link href={`/admin/invoices/${row.invoiceId}/edit`} className="text-indigo-600 hover:underline">
                                                    {row.reference}
                                                </Link>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span>{row.reference}</span>
                                                    {row.penaltyId && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeletePenalty(row.penaltyId)}
                                                            className="no-print p-1 rounded text-red-500 hover:bg-red-100 cursor-pointer"
                                                            title="Delete Penalty"
                                                        >
                                                            <TrashIcon className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-xs">
                                            {row.description}
                                            {row.bags > 0 ? ` (${row.bags} Bags)` : ''}
                                        </td>
                                        <td className="px-3 py-3 text-right font-bold text-blue-700 whitespace-nowrap">
                                            {row.receivedKg > 0 ? `+ ${row.receivedKg.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="px-3 py-3 text-right font-bold text-amber-700 whitespace-nowrap">
                                            {row.wastageKg > 0 ? `− ${row.wastageKg.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="px-3 py-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                                            {row.deliveredKg > 0
                                                ? `− ${row.deliveredKg.toFixed(2)}`
                                                : (row.penaltyKg || 0) > 0
                                                    ? <span className="text-red-700">{`− ${row.penaltyKg.toFixed(2)} (Pen)`}</span>
                                                    : '-'}
                                        </td>
                                        <td className="py-3 pl-3 pr-5 text-right font-extrabold text-slate-900 whitespace-nowrap">
                                            {row.runningBalanceKg.toFixed(2)} Kg
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        <tfoot className="bg-slate-100 border-t-2 border-slate-200 font-extrabold text-xs text-slate-900">
                            <tr>
                                <td colSpan={4} className="py-3 pl-5 pr-3 text-right uppercase">
                                    Period Totals (Opening {weightSummary.openingKg.toFixed(2)} Kg):
                                </td>
                                <td className="px-3 py-3 text-right text-blue-800">
                                    + {weightSummary.totalReceivedKg.toFixed(2)} Kg ({(weightSummary?.totalReceivedKg / 60).toFixed(0)} bags)
                                </td>
                                <td className="px-3 py-3 text-right text-amber-800">
                                    − {weightSummary.totalWastageKg.toFixed(2)} Kg
                                </td>
                                <td className="px-3 py-3 text-right text-emerald-800">
                                    − {(weightSummary.totalDeliveredKg + (weightSummary.totalPenaltyKg || 0)).toFixed(2)} Kg ({(weightSummary?.totalDeliveredKg / 60).toFixed(0)} bags)
                                </td>
                                <td className="py-3 pl-3 pr-5 text-right text-indigo-900">
                                    {closingKg.toFixed(2)} Kg
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {/* Table 2: Job Work Invoice & Payment Ledger (₹) */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
                        2. Job Work Invoice &amp; Payment Received Ledger (₹)
                    </h3>
                    {supplier.LinkedCustomerId && (
                        <Link
                            href="/admin/invoices/create"
                            className="no-print text-xs font-bold text-indigo-600 hover:underline"
                        >
                            + Create Job Work Invoice
                        </Link>
                    )}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700">
                        <thead className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                            <tr>
                                <th className="py-3 pl-5 pr-3">Date</th>
                                <th className="px-3 py-3">Type</th>
                                <th className="px-3 py-3">Invoice #</th>
                                <th className="px-3 py-3">Particulars</th>
                                <th className="px-3 py-3 text-right">Billed (Net TDS)</th>
                                <th className="px-3 py-3 text-right">TDS</th>
                                <th className="px-3 py-3 text-right">Received (−)</th>
                                <th className="px-3 py-3 text-right">Penalty (−)</th>
                                <th className="py-3 pl-3 pr-5 text-right">Balance (₹)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            <tr className="bg-slate-50/60 font-bold text-slate-800">
                                <td className="py-2.5 pl-5 pr-3 text-xs">{startDate ? formatDateNew(startDate) : '-'}</td>
                                <td className="px-3 py-2.5 text-xs">OPENING</td>
                                <td className="px-3 py-2.5 text-xs">-</td>
                                <td className="px-3 py-2.5 text-xs">Opening Receivable Balance</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="px-3 py-2.5 text-right">-</td>
                                <td className="py-2.5 pl-3 pr-5 text-right font-extrabold">
                                    {formatCurrency(financialSummary.openingBalanceAmount)}
                                </td>
                            </tr>

                            {financialLedgerRows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-6 text-center text-xs text-slate-400">
                                        No Job Work invoices, payments, or penalties found in this period.
                                    </td>
                                </tr>
                            ) : (
                                financialLedgerRows.map((row: any) => (
                                    <tr key={row.id} className={row.type === 'PENALTY' ? 'bg-red-50/40 text-red-900' : 'hover:bg-slate-50/70'}>
                                        <td className="py-3 pl-5 pr-3 whitespace-nowrap text-xs font-medium">
                                            {formatDateNew(row.date)}
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap">
                                            {row.type === 'INVOICE' && (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                                                    Invoice
                                                </span>
                                            )}
                                            {row.type === 'PAYMENT' && (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                                    Payment
                                                </span>
                                            )}
                                            {row.type === 'PENALTY' && (
                                                <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                                                    Penalty
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold">
                                            {row.invoiceId ? (
                                                <Link href={`/admin/invoices/${row.invoiceId}/edit`} className="text-indigo-600 hover:underline">
                                                    {row.reference}
                                                </Link>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span>{row.reference}</span>
                                                    {row.penaltyId && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeletePenalty(row.penaltyId)}
                                                            className="no-print p-1 rounded text-red-500 hover:bg-red-100 cursor-pointer"
                                                            title="Delete Penalty"
                                                        >
                                                            <TrashIcon className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-xs">{row.description}</td>
                                        <td className="px-3 py-3 text-right font-bold text-blue-700 whitespace-nowrap">
                                            {row.netBilled > 0 ? formatCurrency(row.netBilled) : '-'}
                                        </td>
                                        <td className="px-3 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                                            {row.tds > 0 ? formatCurrency(row.tds) : '-'}
                                        </td>
                                        <td className="px-3 py-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                                            {row.receivedAmount > 0 ? formatCurrency(row.receivedAmount) : '-'}
                                        </td>
                                        <td className="px-3 py-3 text-right font-bold text-red-700 whitespace-nowrap">
                                            {(row.penaltyAmount || 0) > 0 ? `− ${formatCurrency(row.penaltyAmount)}` : '-'}
                                        </td>
                                        <td className="py-3 pl-3 pr-5 text-right font-extrabold text-slate-900 whitespace-nowrap">
                                            {formatCurrency(row.runningBalanceAmount)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        <tfoot className="bg-slate-100 border-t-2 border-slate-200 font-extrabold text-xs text-slate-900">
                            <tr>
                                <td colSpan={4} className="py-3 pl-5 pr-3 text-right uppercase">
                                    Period Totals (Opening {formatCurrency(financialSummary.openingBalanceAmount)}):
                                </td>
                                <td className="px-3 py-3 text-right text-blue-800">
                                    {formatCurrency(financialSummary.totalBilledAmount)}
                                </td>
                                <td className="px-3 py-3 text-right text-slate-600">
                                    {formatCurrency(financialSummary.totalTdsAmount)}
                                </td>
                                <td className="px-3 py-3 text-right text-emerald-800">
                                    {formatCurrency(financialSummary.totalReceivedAmount)}
                                </td>
                                <td className="px-3 py-3 text-right text-red-800">
                                    − {formatCurrency(financialSummary.totalPenaltyAmount || 0)}
                                </td>
                                <td className="py-3 pl-3 pr-5 text-right text-amber-900">
                                    {formatCurrency(closingAmt)}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {/* Shortage Penalty Modal */}
            <TwistingPenaltyModal
                isOpen={penaltyModalOpen}
                onClose={() => setPenaltyModalOpen(false)}
                supplierId={supplier.SupplierId}
                lots={lots}
                defaultLotId={selectedLotId}
                defaultShortageKg={closingKg > 0 ? closingKg : 0}
                onSuccess={() => router.refresh()}
            />
        </div>
    );
}
