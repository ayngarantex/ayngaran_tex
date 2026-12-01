'use client';

import React, { useState, useEffect } from 'react';
import { XMarkIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { saveTwistingPenalty } from '@/app/api/node/twisting';
import SearchDropdown from '@/app/ui/search-dropdown';

interface TwistingPenaltyModalProps {
    isOpen: boolean;
    onClose: () => void;
    supplierId: number;
    lots: any[];
    defaultLotId?: number | null;
    defaultShortageKg?: number;
    onSuccess: () => void;
}

export default function TwistingPenaltyModal({
    isOpen,
    onClose,
    supplierId,
    lots,
    defaultLotId,
    defaultShortageKg = 0,
    onSuccess,
}: TwistingPenaltyModalProps) {
    const todayStr = new Date().toISOString().split('T')[0];

    const [lotId, setLotId] = useState<string>('');
    const [penaltyDate, setPenaltyDate] = useState<string>(todayStr);
    const [shortageKg, setShortageKg] = useState<string>('');
    const [ratePerKg, setRatePerKg] = useState<string>('');
    const [penaltyAmount, setPenaltyAmount] = useState<string>('');
    const [note, setNote] = useState<string>('Shortage penalty deduction');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (isOpen) {
            setErrorMsg('');
            setLotId(defaultLotId ? String(defaultLotId) : '');
            setPenaltyDate(todayStr);
            setShortageKg(defaultShortageKg > 0 ? String(defaultShortageKg) : '');
            setRatePerKg('');
            setPenaltyAmount('');
            setNote('Shortage penalty deduction');
        }
    }, [isOpen, defaultLotId, defaultShortageKg, todayStr]);

    if (!isOpen) return null;

    const recalcAmount = (kgStr: string, rateStr: string) => {
        const kg = parseFloat(kgStr);
        const rate = parseFloat(rateStr);
        if (!isNaN(kg) && !isNaN(rate) && kg > 0 && rate > 0) {
            setPenaltyAmount(String(Number((kg * rate).toFixed(2))));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        const amt = parseFloat(penaltyAmount);
        if (isNaN(amt) || amt <= 0) {
            setErrorMsg('Please enter a valid penalty amount greater than 0.');
            return;
        }

        const kg = shortageKg ? parseFloat(shortageKg) : 0;
        if (isNaN(kg) || kg < 0) {
            setErrorMsg('Please enter a valid shortage kg (0 or greater).');
            return;
        }

        setSubmitting(true);
        const res = await saveTwistingPenalty({
            SupplierId: supplierId,
            LotId: lotId ? Number(lotId) : null,
            PenaltyDate: penaltyDate,
            ShortageKg: kg,
            RatePerKg: ratePerKg ? parseFloat(ratePerKg) : 0,
            PenaltyAmount: amt,
            Note: note.trim() || 'Shortage penalty deduction',
        });
        setSubmitting(false);

        if (res.success) {
            onSuccess();
            onClose();
        } else {
            setErrorMsg(res.error || 'Failed to save shortage penalty.');
        }
    };

    const formatLotLabel = (l: any) =>
        `${l.LotName}${l.YarnCount ? ` - ${l.YarnCount}` : ''} (${l.Status})`;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-red-50 text-red-600 rounded-xl">
                            <ExclamationTriangleIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">Add Shortage Penalty</h3>
                            <p className="text-xs text-slate-500">
                                Deducts shortage penalty from the Job Work receivable ledger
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
                    {lots.length > 0 && (
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Lot / Batch (Optional)
                            </label>
                            <SearchDropdown
                                hideLabel={true}
                                showUserIcon={false}
                                placeholder="Select lot (optional)..."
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
                                onSelect={(item) => setLotId(item ? String(item.id) : '')}
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Penalty Date <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={penaltyDate}
                                onChange={(e) => setPenaltyDate(e.target.value)}
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-red-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Shortage Weight (Kg)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="e.g. 20.00"
                                value={shortageKg}
                                onChange={(e) => {
                                    setShortageKg(e.target.value);
                                    recalcAmount(e.target.value, ratePerKg);
                                }}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-red-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Rate / Kg (₹, Optional)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="e.g. 250"
                                value={ratePerKg}
                                onChange={(e) => {
                                    setRatePerKg(e.target.value);
                                    recalcAmount(shortageKg, e.target.value);
                                }}
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-red-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Penalty Amount (₹) <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="e.g. 5000.00"
                                value={penaltyAmount}
                                onChange={(e) => setPenaltyAmount(e.target.value)}
                                required
                                className="w-full rounded-lg border border-red-300 bg-red-50/40 px-3 py-2 text-sm font-bold text-red-900 outline-none focus:border-red-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Note
                        </label>
                        <input
                            type="text"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Shortage penalty details"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-500"
                        />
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
                            className="px-5 py-2 text-xs font-bold rounded-xl bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                            {submitting ? 'Saving...' : 'Save Penalty'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
