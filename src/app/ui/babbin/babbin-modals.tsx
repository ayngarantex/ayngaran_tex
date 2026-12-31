'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Modal, Input, Button } from '@/app/ui/common';
import SearchDropdown, { DropdownItem } from '@/app/ui/search-dropdown';
import { createBabbinEntry, createBabbinEntriesBatch } from '@/app/api/node/babbin';
import { formatDateToLocalNew, formatDateNew } from '@/app/lib/utils';

interface InHandStockItem {
  Id: number;
  EntryDate: string;
  Color: string;
  BabbinCount: number;
  YarnWeight: number;
  Notes: string;
  LoomName: string;
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  looms?: any[];
  colorStocks?: { Color: string; BabbinCount: number; YarnWeight: number }[];
  inHandStockItems?: InHandStockItem[];
}

interface InHandRow {
  babbinState: 'empty' | 'full';
  babbinCount: string;
  color: string;
  weight: string;
  notes: string;
}

const createEmptyInHandRow = (): InHandRow => ({
  babbinState: 'empty',
  babbinCount: '',
  color: '',
  weight: '',
  notes: '',
});

export function InHandStockModal({ isOpen, onClose, colorStocks = [] }: ModalProps) {
  const router = useRouter();
  const [entryDate, setEntryDate] = useState(formatDateToLocalNew(new Date()));
  const [rows, setRows] = useState<InHandRow[]>([createEmptyInHandRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateRow = (idx: number, patch: Partial<InHandRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const num = i + 1;
      if (!r.babbinCount || parseInt(r.babbinCount, 10) <= 0) {
        setError(`Row ${num}: Enter a valid babbin count.`);
        return;
      }
      if (r.babbinState === 'full' && (!r.color.trim() || !r.weight || Number(r.weight) <= 0)) {
        setError(`Row ${num}: Enter color and yarn weight for full babbins.`);
        return;
      }
    }

    setSaving(true);
    try {
      await createBabbinEntriesBatch(
        rows.map((r) => ({
          EntryDate: entryDate,
          LoomId: null,
          ItemType: 'babbin',
          BabbinState: r.babbinState,
          ActionType: 'opening',
          BabbinCount: parseInt(r.babbinCount, 10),
          Color: r.babbinState === 'full' ? r.color.trim() : null,
          Weight: r.babbinState === 'full' ? Number(r.weight) : 0,
          FromStock: false,
          Notes: r.notes.trim() || 'In-Hand Stock Entry',
        }))
      );
      setRows([createEmptyInHandRow()]);
      onClose();
      router.refresh();
    } catch (err) {
      console.error(err);
      setError('Failed to save in-hand stock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Enter Babbins in Hand"
      subtitle="Add one or multiple empty or full (yarn-wound) babbin stock entries"
      size="2xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}
        <div className="max-w-xs">
          <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
          <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
        </div>

        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Stock Row #{idx + 1}
                </span>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Babbin Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateRow(idx, { babbinState: 'empty' })}
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${row.babbinState === 'empty'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300'
                        }`}
                    >
                      Empty Babbins
                    </button>
                    <button
                      type="button"
                      onClick={() => updateRow(idx, { babbinState: 'full' })}
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${row.babbinState === 'full'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300'
                        }`}
                    >
                      Full (With Yarn)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Babbin Count</label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 100"
                    value={row.babbinCount}
                    onChange={(e) =>
                      updateRow(idx, { babbinCount: e.target.value.replace(/[^\d]/g, '') })
                    }
                    required
                  />
                </div>
              </div>

              {row.babbinState === 'full' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Color</label>
                    <Input
                      type="text"
                      placeholder="e.g. Black"
                      value={row.color}
                      onChange={(e) => updateRow(idx, { color: e.target.value })}
                      list={`inhand-colors-${idx}`}
                      required
                    />
                    <datalist id={`inhand-colors-${idx}`}>
                      {colorStocks.map((c) => (
                        <option key={c.Color} value={c.Color} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Yarn Weight (kg)</label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="e.g. 25.00"
                      value={row.weight}
                      onChange={(e) => updateRow(idx, { weight: e.target.value })}
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes (Optional)</label>
                <Input
                  type="text"
                  placeholder="Optional note"
                  value={row.notes}
                  onChange={(e) => updateRow(idx, { notes: e.target.value })}
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, createEmptyInHandRow()])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            <PlusIcon className="h-4 w-4" />
            Add Another Row
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : `Save ${rows.length} ${rows.length === 1 ? 'Entry' : 'Entries'}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function QuickBabbinModal({
  isOpen,
  onClose,
  looms = [],
  inHandStockItems = [],
}: ModalProps) {
  const router = useRouter();
  const [entryDate, setEntryDate] = useState(formatDateToLocalNew(new Date()));
  const [loomId, setLoomId] = useState('');
  const [loomLabel, setLoomLabel] = useState('');
  const [actionType, setActionType] = useState<'given' | 'return'>('return');
  const [babbinState, setBabbinState] = useState<'empty' | 'full'>('full');
  const [babbinCount, setBabbinCount] = useState('');
  const [selectedStockLabel, setSelectedStockLabel] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [useCustomColor, setUseCustomColor] = useState(false);
  const [customColor, setCustomColor] = useState('');
  const [weight, setWeight] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredLoomItems: DropdownItem[] = looms
    .filter(
      (l) =>
      (String(l.LoomType || '').toLowerCase() === 'loom' &&
        Number(l.Count || 0) > 0 || String(l.LoomType || '').toLowerCase() === 'babbin')
    )
    .map((l) => ({
      id: l.LoomId,
      label: `${l.LoomName} (${l.Count})`,
    }));

  const stockDropdownItems: DropdownItem[] = [
    ...inHandStockItems.map((item) => ({
      id: item.Id,
      label: `${item.Color} — ${item.BabbinCount} babbins | ${Number(item.YarnWeight || 0).toFixed(2)} kg`,
    })),
    { id: '__custom__', label: '+ Other / New Color' },
  ];

  const effectiveColor = useCustomColor ? customColor.trim() : selectedColor;

  const handleLoomSelect = (item: DropdownItem | null) => {
    if (!item) {
      setLoomId('');
      setLoomLabel('');
      return;
    }
    setLoomId(String(item.id));
    setLoomLabel(item.label);
  };

  const handleStockSelect = (item: DropdownItem | null) => {
    if (!item) {
      setSelectedStockLabel('');
      setSelectedColor('');
      setUseCustomColor(false);
      return;
    }
    setSelectedStockLabel(item.label);
    if (item.id === '__custom__') {
      setUseCustomColor(true);
      setSelectedColor('');
      return;
    }
    setUseCustomColor(false);
    const stockItem = inHandStockItems.find((s) => String(s.Id) === String(item.id));
    if (stockItem) {
      setSelectedColor(stockItem.Color);
      if (stockItem.BabbinCount > 0) setBabbinCount(String(stockItem.BabbinCount));
      if (stockItem.YarnWeight > 0) setWeight(String(stockItem.YarnWeight));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loomId) {
      setError('Please select a loom.');
      return;
    }
    if (!babbinCount || parseInt(babbinCount, 10) <= 0) {
      setError('Please enter a valid count.');
      return;
    }
    if (babbinState === 'full' && (!effectiveColor || !weight || Number(weight) <= 0)) {
      setError('Please select/enter color and yarn weight.');
      return;
    }

    setSaving(true);
    try {
      await createBabbinEntry({
        EntryDate: entryDate,
        LoomId: Number(loomId),
        ItemType: 'babbin',
        BabbinState: babbinState,
        ActionType: actionType,
        BabbinCount: parseInt(babbinCount, 10),
        Color: babbinState === 'full' ? effectiveColor : null,
        Weight: babbinState === 'full' ? Number(weight) : 0,
        FromStock: actionType === 'given' && babbinState === 'full',
        Notes: null,
      });
      setBabbinCount('');
      setSelectedStockLabel('');
      setSelectedColor('');
      setUseCustomColor(false);
      setCustomColor('');
      setWeight('');
      setLoomId('');
      setLoomLabel('');
      onClose();
      router.refresh();
    } catch (err) {
      console.error(err);
      setError('Failed to save babbin entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Quick Babbin Given / Return"
      subtitle="Record babbin count, color, and yarn weight for a loom"
      size="md"
      bodyClassName="p-4 sm:p-6 overflow-visible flex-1"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
            <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
          </div>
          <div>
            <SearchDropdown
              items={filteredLoomItems}
              onSelect={handleLoomSelect}
              label="Loom"
              placeholder="Search loom..."
              value={loomLabel}
              showUserIcon={false}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Action</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setActionType('given')}
                className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${actionType === 'given'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300'
                  }`}
              >
                Given
              </button>
              <button
                type="button"
                onClick={() => setActionType('return')}
                className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${actionType === 'return'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-300'
                  }`}
              >
                Return
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Babbin State</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBabbinState('empty')}
                className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${babbinState === 'empty'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-700 border-slate-300'
                  }`}
              >
                Empty
              </button>
              <button
                type="button"
                onClick={() => setBabbinState('full')}
                className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${babbinState === 'full'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-300'
                  }`}
              >
                Full
              </button>
            </div>
          </div>
        </div>

        {babbinState === 'full' ? (
          <div className="space-y-3">
            <div>
              <SearchDropdown
                items={stockDropdownItems}
                onSelect={handleStockSelect}
                label="Babbin & Color (From Stock List)"
                placeholder="Search babbin / color..."
                value={selectedStockLabel}
                showUserIcon={false}
              />
            </div>

            {useCustomColor && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">New Color Name</label>
                <Input
                  type="text"
                  placeholder="e.g. Black"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Yarn Weigh (kg)</label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 10.50"
                value={weight}
                disabled={true}
                // onChange={(e) => setWeight(e.target.value)}
                required
              />
            </div>
          </div>
        ) :
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Count</label>
            <Input
              type="text"
              placeholder="e.g. Black"
              value={babbinCount}
              onChange={(e) => setBabbinCount(e.target.value)}
              required
            />
          </div>
        }

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
