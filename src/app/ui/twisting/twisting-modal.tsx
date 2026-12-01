'use client';

import React, { useState, useEffect } from 'react';
import { XMarkIcon, ArrowPathRoundedSquareIcon, PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { saveTwistingInward, fetchTwistingLots, saveTwistingLot, editTwistingLot, removeTwistingLot } from '@/app/api/node/twisting';
import SearchDropdown from '@/app/ui/search-dropdown';

export interface TwistingInwardItem {
    TwistingId?: number;
    SupplierId: number;
    LotId?: number | null;
    LotName?: string;
    LotYarnCount?: string;
    LotStatus?: string;
    SupplierName?: string;
    InwardDate: string;
    DcNumber?: string;
    YarnType?: string;
    Bags: number;
    Weight: number;
    WastagePercentage: number;
    Note?: string;
}

interface TwistingModalProps {
    isOpen: boolean;
    onClose: () => void;
    suppliers: any[];
    editItem: TwistingInwardItem | null;
    onSuccess: () => void;
}

export default function TwistingModal({
    isOpen,
    onClose,
    suppliers,
    editItem,
    onSuccess,
}: TwistingModalProps) {
    const todayStr = new Date().toISOString().split('T')[0];

    const [supplierId, setSupplierId] = useState('');
    const [lotId, setLotId] = useState('');
    const [lots, setLots] = useState<any[]>([]);
    const [showNewLot, setShowNewLot] = useState(false);
    const [editingLotId, setEditingLotId] = useState<number | null>(null);
    const [newLotName, setNewLotName] = useState('');
    const [newLotCount, setNewLotCount] = useState('');
    const [creatingLot, setCreatingLot] = useState(false);

    const [inwardDate, setInwardDate] = useState(todayStr);
    const [dcNumber, setDcNumber] = useState('');
    const [yarnType, setYarnType] = useState('');
    const [bags, setBags] = useState('');
    const [weight, setWeight] = useState('');
    const [wastagePercentage, setWastagePercentage] = useState('');
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const loadLotsForSupplier = async (supId: string, autoSelectActive = false) => {
        if (!supId) {
            setLots([]);
            return;
        }
        const rows = await fetchTwistingLots(supId);
        setLots(rows || []);
        if (autoSelectActive && rows && rows.length > 0) {
            const active = rows.find((l: any) => l.Status === 'Active');
            if (active) {
                setLotId(String(active.LotId));
                if (!yarnType && active.YarnCount) {
                    setYarnType(active.YarnCount);
                }
            }
        }
    };

    useEffect(() => {
        if (isOpen) {
            setErrorMsg('');
            setShowNewLot(false);
            setNewLotName('');
            setNewLotCount('');
            if (editItem) {
                const supStr = String(editItem.SupplierId || '');
                setSupplierId(supStr);
                setLotId(editItem.LotId ? String(editItem.LotId) : '');
                loadLotsForSupplier(supStr, false);
                setInwardDate(editItem.InwardDate || todayStr);
                setDcNumber(editItem.DcNumber || '');
                setYarnType(editItem.YarnType || '');
                setBags(editItem.Bags ? String(editItem.Bags) : '');
                setWeight(editItem.Weight ? String(editItem.Weight) : '');
                setWastagePercentage(
                    editItem.WastagePercentage !== undefined && editItem.WastagePercentage !== null
                        ? String(editItem.WastagePercentage)
                        : ''
                );
                setNote(editItem.Note || '');
            } else {
                setSupplierId('');
                setLotId('');
                setLots([]);
                setInwardDate(todayStr);
                setDcNumber('');
                setYarnType('');
                setBags('');
                setWeight('');
                setWastagePercentage('');
                setNote('');
            }
        }
    }, [isOpen, editItem, todayStr]);

    if (!isOpen) return null;

    const handleCreateQuickLot = async () => {
        if (!supplierId) {
            setErrorMsg('Select a supplier before creating a lot.');
            return;
        }
        if (!newLotName.trim()) {
            setErrorMsg('Please enter a Lot Name (e.g. Lot #1 - 30s).');
            return;
        }
        setCreatingLot(true);
        if (editingLotId) {
            const res = await editTwistingLot(editingLotId, {
                LotName: newLotName.trim(),
                YarnCount: newLotCount.trim(),
            });
            setCreatingLot(false);
            if (res.success) {
                await loadLotsForSupplier(supplierId, false);
                setEditingLotId(null);
                setShowNewLot(false);
                setNewLotName('');
                setNewLotCount('');
            } else {
                setErrorMsg(res.error || 'Failed to update lot.');
            }
            return;
        }

        const res = await saveTwistingLot({
            SupplierId: Number(supplierId),
            LotName: newLotName.trim(),
            YarnCount: newLotCount.trim() || yarnType.trim(),
            StartDate: inwardDate,
        });
        setCreatingLot(false);
        if (res.success && res.data) {
            await loadLotsForSupplier(supplierId, false);
            setLotId(String(res.data.LotId));
            if (res.data.YarnCount && !yarnType) {
                setYarnType(res.data.YarnCount);
            }
            setShowNewLot(false);
            setNewLotName('');
            setNewLotCount('');
        } else {
            setErrorMsg(res.error || 'Failed to create lot.');
        }
    };

    const handleDeleteQuickLot = async () => {
        const currentLot = lots.find((l: any) => String(l.LotId) === lotId);
        if (!currentLot) return;
        if (Number(currentLot.InwardCount || 0) > 0) {
            setErrorMsg('Cannot delete lot because it is assigned to twisting inward entries.');
            return;
        }
        if (!window.confirm(`Are you sure you want to delete lot "${currentLot.LotName}"?`)) return;
        const res = await removeTwistingLot(currentLot.LotId);
        if (res.success) {
            setLotId('');
            await loadLotsForSupplier(supplierId, false);
        } else {
            setErrorMsg(res.error || 'Failed to delete lot.');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        const supId = Number(supplierId);
        if (!supId) {
            setErrorMsg('Please select a supplier.');
            return;
        }

        const wt = parseFloat(weight);
        if (isNaN(wt) || wt <= 0) {
            setErrorMsg('Please enter a valid received weight (kg) greater than 0.');
            return;
        }

        const wastPct = wastagePercentage === '' ? 0 : parseFloat(wastagePercentage);
        if (isNaN(wastPct) || wastPct < 0 || wastPct > 100) {
            setErrorMsg('Please enter a valid wastage percentage between 0 and 100.');
            return;
        }

        const selectedLot = lots.find((l: any) => String(l.LotId) === lotId);
        const resolvedYarnType = selectedLot?.YarnCount || yarnType;

        setSubmitting(true);
        try {
            const res = await saveTwistingInward({
                TwistingId: editItem?.TwistingId,
                SupplierId: supId,
                LotId: lotId ? Number(lotId) : null,
                InwardDate: inwardDate,
                DcNumber: dcNumber,
                YarnType: resolvedYarnType,
                Bags: bags ? parseFloat(bags) : 0,
                Weight: wt,
                WastagePercentage: wastPct,
                Note: note,
            });

            if (res.success) {
                onSuccess();
                onClose();
            } else {
                setErrorMsg(res.error || 'Failed to save twisting yarn entry.');
            }
        } catch (err: any) {
            console.error('Save Twisting Error:', err);
            setErrorMsg(err?.message || 'An unexpected error occurred.');
        } finally {
            setSubmitting(false);
        }
    };

    const formatLotLabel = (l: any) =>
        `${l.LotName}${l.YarnCount ? ` - ${l.YarnCount}` : ''} (${l.Status})`;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                            <ArrowPathRoundedSquareIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">
                                {editItem ? 'Edit Twisting Yarn Entry' : 'Add Twisting Yarn Inward'}
                            </h3>
                            <p className="text-xs text-slate-500">
                                Record yarn received from supplier for twisting job work
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                    >
                        <XMarkIcon className="h-5 w-5" />
                    </button>
                </div>

                {errorMsg && (
                    <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-medium">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Supplier <span className="text-red-500">*</span>
                            </label>
                            <SearchDropdown
                                hideLabel={true}
                                showUserIcon={false}
                                placeholder="Search & select supplier..."
                                items={suppliers.map((s: any) => ({
                                    id: s.SupplierId,
                                    label: s.Name,
                                }))}
                                value={
                                    (() => {
                                        const found = suppliers.find((s: any) => String(s.SupplierId) === supplierId);
                                        return found ? found.Name : '';
                                    })()
                                }
                                onSelect={(item) => {
                                    const supStr = item ? String(item.id) : '';
                                    setSupplierId(supStr);
                                    setLotId('');
                                    loadLotsForSupplier(supStr, true);
                                }}
                            />
                        </div>

                        {/* Lot / Batch Selector */}
                        <div className="sm:col-span-2">
                            <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Lot / Batch
                                </label>
                                {supplierId && (
                                    <div className="flex items-center gap-2">
                                        {lotId && !showNewLot && (() => {
                                            const currentLot = lots.find((l: any) => String(l.LotId) === lotId);
                                            if (!currentLot) return null;
                                            return (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingLotId(currentLot.LotId);
                                                            setNewLotName(currentLot.LotName || '');
                                                            setNewLotCount(currentLot.YarnCount || '');
                                                            setShowNewLot(true);
                                                        }}
                                                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-slate-600 hover:text-indigo-700 cursor-pointer"
                                                        title="Edit selected lot"
                                                    >
                                                        <PencilIcon className="h-3.5 w-3.5" />
                                                        <span>Edit Lot</span>
                                                    </button>
                                                    {Number(currentLot.InwardCount || 0) === 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={handleDeleteQuickLot}
                                                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-red-600 hover:text-red-700 cursor-pointer"
                                                            title="Delete unused lot"
                                                        >
                                                            <TrashIcon className="h-3.5 w-3.5" />
                                                            <span>Delete Lot</span>
                                                        </button>
                                                    )}
                                                </>
                                            );
                                        })()}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingLotId(null);
                                                setNewLotName('');
                                                setNewLotCount('');
                                                setShowNewLot((prev) => !prev);
                                            }}
                                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                                        >
                                            <PlusIcon className="h-3.5 w-3.5" />
                                            <span>{showNewLot ? 'Cancel' : 'New Lot'}</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {showNewLot ? (
                                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="text"
                                            placeholder="Lot Name (e.g. Lot #3)"
                                            value={newLotName}
                                            onChange={(e) => setNewLotName(e.target.value)}
                                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium outline-none"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Yarn Count (e.g. 30's)"
                                            value={newLotCount}
                                            onChange={(e) => setNewLotCount(e.target.value)}
                                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium outline-none"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleCreateQuickLot}
                                        disabled={creatingLot}
                                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                                    >
                                        {creatingLot ? 'Saving...' : editingLotId ? 'Update Lot' : 'Create & Select Lot'}
                                    </button>
                                </div>
                            ) : (
                                <SearchDropdown
                                    hideLabel={true}
                                    showUserIcon={false}
                                    disabled={!supplierId}
                                    placeholder={supplierId ? 'Search & select lot (optional)...' : 'Select a supplier first'}
                                    items={lots.map((l: any) => ({
                                        id: l.LotId,
                                        label: formatLotLabel(l),
                                    }))}
                                    value={
                                        (() => {
                                            const found = lots.find((l: any) => String(l.LotId) === lotId);
                                            return found ? formatLotLabel(found) : '';
                                        })()
                                    }
                                    onSelect={(item) => {
                                        const lId = item ? String(item.id) : '';
                                        setLotId(lId);
                                        if (item) {
                                            const found = lots.find((l: any) => String(l.LotId) === lId);
                                            if (found?.YarnCount && !yarnType) {
                                                setYarnType(found.YarnCount);
                                            }
                                        }
                                    }}
                                />
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Inward Date <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={inwardDate}
                                onChange={(e) => setInwardDate(e.target.value)}
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Party DC / Challan #
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. DC-1024"
                                value={dcNumber}
                                onChange={(e) => setDcNumber(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Bags / Cones
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="e.g. 10 or 10.5"
                                value={bags}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setBags(val);
                                    setWeight(val ? String(Number((Number(val) * 60).toFixed(2))) : '');
                                }}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Received Weight (Kg) <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="e.g. 500.00"
                                value={weight}
                                onChange={(e) => setWeight(e.target.value)}
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Wastage (%)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                placeholder="e.g. 2.5"
                                value={wastagePercentage}
                                onChange={(e) => setWastagePercentage(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Note
                            </label>
                            <input
                                type="text"
                                placeholder="Optional remarks"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2 text-xs font-bold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 transition-all cursor-pointer"
                        >
                            {submitting ? 'Saving...' : editItem ? 'Update Entry' : 'Save Entry'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
