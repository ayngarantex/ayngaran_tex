'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowsRightLeftIcon,
  CalendarIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import Modal from '@/app/ui/common/modal';
import { Input } from '@/app/ui/common/input';
import SearchDropdown from '@/app/ui/search-dropdown';
import { saveBeamMovement, modifyBeamMovement } from '@/app/api/node/beam';
import type { BeamMovementInput } from '@/server/repositories/beamRepositories';

export const BEAM_ACTION_LABELS: Record<BeamMovementInput['ActionType'], string> = {
  purchased: 'Beam Purchased (New Beam → My Hand)',
  borrowed_in: 'Borrowed from Others (→ My Hand)',
  borrowed_return: 'Returned Borrowed Beam (My Hand → Owner)',
  damaged_hand: 'Damaged / Scrapped (From My Hand)',
  damaged_loom: 'Damaged / Scrapped (From Loom)',
  opening_hand: 'Opening / Adjust: Empty Beams in My Hand',
  opening_loom: 'Opening / Adjust: Empty Beams with Loom',
  opening_sizing: 'Opening / Adjust: Empty Beams with Sizing',
  loom_to_hand: 'Loom → My Hand (Empty Return)',
  hand_to_sizing: 'My Hand → Sizing (Sent for Warp)',
  sizing_to_hand: 'Sizing → My Hand (Empty Return)',
  hand_to_loom: 'My Hand → Loom (Empty Sent)',
};

interface BeamMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  looms: any[];
  sizingSuppliers: any[];
  defaultAction?: BeamMovementInput['ActionType'];
  defaultLoomId?: number;
  defaultSupplierId?: number;
  initialData?: any | null;
}

export default function BeamMovementModal({
  isOpen,
  onClose,
  onSuccess,
  looms,
  sizingSuppliers,
  defaultAction = 'opening_hand',
  defaultLoomId,
  defaultSupplierId,
  initialData,
}: BeamMovementModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];

  const [date, setDate] = useState(todayStr);
  const [actionType, setActionType] = useState<BeamMovementInput['ActionType']>(defaultAction);
  const [loomId, setLoomId] = useState<string>('');
  const [supplierId, setSupplierId] = useState<string>('');
  const [beamCount, setBeamCount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setDate(initialData.Date || todayStr);
      setActionType(initialData.ActionType || 'opening_hand');
      setLoomId(initialData.LoomId ? String(initialData.LoomId) : '');
      setSupplierId(initialData.SupplierId ? String(initialData.SupplierId) : '');
      setBeamCount(initialData.BeamCount !== undefined ? String(initialData.BeamCount) : '');
      setNotes(initialData.Notes || '');
    } else {
      setDate(todayStr);
      setActionType(defaultAction);
      setLoomId(defaultLoomId ? String(defaultLoomId) : '');
      setSupplierId(defaultSupplierId ? String(defaultSupplierId) : '');
      setBeamCount('');
      setNotes('');
    }
  }, [isOpen, initialData, defaultAction, defaultLoomId, defaultSupplierId, todayStr]);

  const needsLoom = ['opening_loom', 'loom_to_hand', 'hand_to_loom', 'damaged_loom'].includes(actionType);
  const needsSizing = ['opening_sizing', 'hand_to_sizing', 'sizing_to_hand'].includes(actionType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const count = parseInt(beamCount, 10);
    if (!date) {
      setError('Please select a valid date.');
      return;
    }
    if (isNaN(count) || count === 0) {
      setError('Please enter a non-zero beam count.');
      return;
    }
    if (needsLoom && !loomId) {
      setError('Please select a Loom.');
      return;
    }
    if (needsSizing && !supplierId) {
      setError('Please select a Sizing supplier.');
      return;
    }

    setLoading(true);
    try {
      const payload: BeamMovementInput = {
        Date: date,
        ActionType: actionType,
        LoomId: needsLoom && loomId ? Number(loomId) : null,
        SupplierId: needsSizing && supplierId ? Number(supplierId) : null,
        BeamCount: count,
        Notes: notes.trim(),
      };

      const res = initialData?.MovementId
        ? await modifyBeamMovement(initialData.MovementId, payload)
        : await saveBeamMovement(payload);

      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Failed to save beam movement.');
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const loomItems = (looms || []).map((l: any) => ({
    id: String(l.LoomId),
    label: l.LoomName,
    subLabel: l.Count ? `${l.Count} looms` : undefined,
  }));

  const supplierItems = (sizingSuppliers || []).map((s: any) => ({
    id: String(s.SupplierId),
    label: s.Name,
  }));

  const selectedLoomLabel = loomItems.find((l) => l.id === loomId)?.label || '';
  const selectedSupplierLabel = supplierItems.find((s) => s.id === supplierId)?.label || '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={initialData ? 'Edit Beam Movement' : 'Beam Stock & Movement Entry'}
      subtitle="Track empty beams in My Hand, Looms, and Sizing"
      icon={
        <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <ArrowsRightLeftIcon className="h-5 w-5" />
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="beam-movement-form"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-sm font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <CheckIcon className="h-4 w-4 stroke-[2.5]" />
            {loading ? 'Saving...' : initialData ? 'Update Entry' : 'Save Entry'}
          </button>
        </div>
      }
    >
      <form id="beam-movement-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-600 border border-red-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <CalendarIcon className="h-4 w-4 text-emerald-600" />
              Date <span className="text-red-500">*</span>
            </label>
            <Input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Beam Count <span className="text-red-500">*</span>
            </label>
            <Input
              type="number"
              required
              placeholder="e.g. 5"
              value={beamCount}
              onChange={(e) => setBeamCount(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Action <span className="text-red-500">*</span>
          </label>
          <select
            value={actionType}
            onChange={(e) => setActionType(e.target.value as BeamMovementInput['ActionType'])}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
          >
            {Object.entries(BEAM_ACTION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {needsLoom && (
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Select Loom <span className="text-red-500">*</span>
            </label>
            <SearchDropdown
              hideLabel={true}
              showUserIcon={false}
              placeholder="Search & select loom..."
              items={loomItems}
              value={selectedLoomLabel}
              onSelect={(item) => setLoomId(item ? String(item.id) : '')}
            />
          </div>
        )}

        {needsSizing && (
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Select Sizing Supplier <span className="text-red-500">*</span>
            </label>
            <SearchDropdown
              hideLabel={true}
              showUserIcon={false}
              placeholder="Search & select sizing..."
              items={supplierItems}
              value={selectedSupplierLabel}
              onSelect={(item) => setSupplierId(item ? String(item.id) : '')}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Notes
          </label>
          <Input
            type="text"
            placeholder="e.g. Seller name, borrowed from whom, or damage reason..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
