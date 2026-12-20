'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Modal, Input, Button } from '@/app/ui/common';
import { createBabbinEntriesBatch, updateBabbinEntry } from '@/app/api/node/babbin';
import { formatDateToLocalNew } from '@/app/lib/utils';

interface EntryRow {
  entryDate: string;
  actionType: 'given' | 'return' | 'opening';
  loomId: string;
  itemType: 'babbin' | 'yarn';
  babbinState: 'empty' | 'full';
  babbinCount: string;
  color: string;
  weight: string;
  fromStock: boolean;
  notes: string;
}

const createEmptyRow = (): EntryRow => ({
  entryDate: formatDateToLocalNew(new Date()),
  actionType: 'given',
  loomId: '',
  itemType: 'babbin',
  babbinState: 'empty',
  babbinCount: '',
  color: '',
  weight: '',
  fromStock: false,
  notes: '',
});

interface BabbinEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  looms: any[];
  colorStocks: { Color: string; BabbinCount: number; YarnWeight: number }[];
  babbinColors?: string[];
  entry?: any | null;
}

export default function BabbinEntryModal({
  isOpen,
  onClose,
  looms,
  colorStocks,
  babbinColors = [],
  entry,
}: BabbinEntryModalProps) {
  const router = useRouter();
  const isEdit = Boolean(entry?.Id);

  const [rows, setRows] = useState<EntryRow[]>([createEmptyRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (entry?.Id) {
      setRows([
        {
          entryDate: entry.EntryDate
            ? formatDateToLocalNew(entry.EntryDate)
            : formatDateToLocalNew(new Date()),
          actionType: entry.ActionType || 'given',
          loomId: entry.LoomId ? String(entry.LoomId) : '',
          itemType: entry.ItemType === 'yarn' ? 'yarn' : 'babbin',
          babbinState: entry.BabbinState === 'full' ? 'full' : 'empty',
          babbinCount: entry.BabbinCount ? String(entry.BabbinCount) : '',
          color: entry.Color || '',
          weight:
            entry.Weight !== undefined && entry.Weight !== null && Number(entry.Weight) !== 0
              ? String(entry.Weight)
              : '',
          fromStock: Boolean(entry.FromStock),
          notes: entry.Notes || '',
        },
      ]);
    } else {
      setRows([createEmptyRow()]);
    }
  }, [isOpen, entry]);

  const updateRow = (idx: number, patch: Partial<EntryRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSelectStockForRow = (idx: number, selectedColor: string) => {
    const stock = colorStocks.find((c) => c.Color === selectedColor);
    if (!stock) {
      updateRow(idx, { fromStock: false });
      return;
    }
    const row = rows[idx];
    updateRow(idx, {
      color: stock.Color,
      weight: stock.YarnWeight > 0 ? String(stock.YarnWeight) : '',
      babbinCount:
        row.itemType === 'babbin' && row.babbinState === 'full' && stock.BabbinCount > 0
          ? String(stock.BabbinCount)
          : row.babbinCount,
      fromStock: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      const needsLoom = r.actionType !== 'opening';
      const needsColorWeight =
        r.itemType === 'yarn' || (r.itemType === 'babbin' && r.babbinState === 'full');

      if (!r.entryDate) {
        setError(`Row ${rowNum}: Please select a date.`);
        return;
      }
      if (needsLoom && !r.loomId) {
        setError(`Row ${rowNum}: Please select a loom.`);
        return;
      }
      if (r.itemType === 'babbin' && (!r.babbinCount || parseInt(r.babbinCount, 10) <= 0)) {
        setError(`Row ${rowNum}: Please enter a valid babbin count.`);
        return;
      }
      if (needsColorWeight && !r.color.trim()) {
        setError(`Row ${rowNum}: Please enter a color.`);
        return;
      }
      if (needsColorWeight && (!r.weight || Number(r.weight) <= 0)) {
        setError(`Row ${rowNum}: Please enter a valid yarn weight.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payloads = rows.map((r) => {
        const needsLoom = r.actionType !== 'opening';
        const needsColorWeight =
          r.itemType === 'yarn' || (r.itemType === 'babbin' && r.babbinState === 'full');
        return {
          EntryDate: r.entryDate,
          LoomId: needsLoom ? Number(r.loomId) : null,
          ItemType: r.itemType,
          BabbinState: r.itemType === 'babbin' ? r.babbinState : null,
          ActionType: r.actionType,
          BabbinCount: r.itemType === 'babbin' ? parseInt(r.babbinCount, 10) || 0 : 0,
          Color: needsColorWeight ? r.color.trim() : null,
          Weight: needsColorWeight ? Number(r.weight) || 0 : 0,
          FromStock: r.actionType === 'given' && needsColorWeight ? r.fromStock : false,
          Notes: r.notes.trim() || null,
        };
      });

      if (isEdit) {
        await updateBabbinEntry(entry.Id, payloads[0]);
      } else {
        await createBabbinEntriesBatch(payloads);
      }

      onClose();
      router.refresh();
    } catch (err) {
      console.error('BabbinEntryModal save error:', err);
      setError('Failed to save entry. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Babbin / Yarn Entry' : 'Add Babbin / Yarn Entries'}
      subtitle={
        isEdit
          ? 'Update the selected babbin or yarn record'
          : 'Add one or multiple babbin / yarn entries with independent date, action, and loom'
      }
      size="4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs sm:text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {rows.map((row, idx) => {
            const needsLoom = row.actionType !== 'opening';
            const needsColorWeight =
              row.itemType === 'yarn' ||
              (row.itemType === 'babbin' && row.babbinState === 'full');

            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-3 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Entry #{idx + 1}
                  </span>
                  {!isEdit && rows.length > 1 && (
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

                {/* Per-Row Date, Action, and Select Loom */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                    <Input
                      type="date"
                      value={row.entryDate}
                      onChange={(e) => updateRow(idx, { entryDate: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Action</label>
                    <select
                      value={row.actionType}
                      onChange={(e) => {
                        const val = e.target.value as 'given' | 'return' | 'opening';
                        updateRow(idx, {
                          actionType: val,
                          itemType: val === 'opening' ? 'babbin' : row.itemType,
                          fromStock: val === 'opening' ? false : row.fromStock,
                        });
                      }}
                      className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="given">Given (to Loom)</option>
                      <option value="return">Return (from Loom)</option>
                      <option value="opening">In-Hand Stock (Opening)</option>
                    </select>
                  </div>

                  {needsLoom && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Select Loom
                      </label>
                      <select
                        value={row.loomId}
                        onChange={(e) => updateRow(idx, { loomId: e.target.value })}
                        className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        required
                      >
                        <option value="">-- Select Loom --</option>
                        {looms.map((l) => (
                          <option key={l.LoomId} value={l.LoomId}>
                            {l.LoomName} ({l.LoomType || 'loom'})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Item Type
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateRow(idx, { itemType: 'babbin' })}
                        className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${
                          row.itemType === 'babbin'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        Babbin
                      </button>
                      <button
                        type="button"
                        disabled={row.actionType === 'opening'}
                        onClick={() => updateRow(idx, { itemType: 'yarn' })}
                        className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                          row.itemType === 'yarn'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        Yarn
                      </button>
                    </div>
                  </div>

                  {row.itemType === 'babbin' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Babbin State
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateRow(idx, { babbinState: 'empty' })}
                          className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${
                            row.babbinState === 'empty'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Empty
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRow(idx, { babbinState: 'full' })}
                          className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer ${
                            row.babbinState === 'full'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Full
                        </button>
                      </div>
                    </div>
                  )}

                  {row.itemType === 'babbin' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Babbin Count
                      </label>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="e.g. 50"
                        value={row.babbinCount}
                        onChange={(e) =>
                          updateRow(idx, { babbinCount: e.target.value.replace(/[^\d]/g, '') })
                        }
                        required
                      />
                    </div>
                  )}

                  {needsColorWeight && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Color
                        </label>
                        <Input
                          type="text"
                          placeholder="e.g. Black"
                          value={row.color}
                          onChange={(e) => updateRow(idx, { color: e.target.value })}
                          list={`modal-colors-${idx}`}
                          required
                        />
                        <datalist id={`modal-colors-${idx}`}>
                          {(babbinColors.length > 0 ? babbinColors : colorStocks.map((c) => c.Color)).map((colorName) => (
                            <option key={colorName} value={colorName} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Yarn Weight (kg)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="e.g. 12.50"
                          value={row.weight}
                          onChange={(e) => updateRow(idx, { weight: e.target.value })}
                          required
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Notes (Optional)
                    </label>
                    <Input
                      type="text"
                      placeholder="Optional..."
                      value={row.notes}
                      onChange={(e) => updateRow(idx, { notes: e.target.value })}
                    />
                  </div>
                </div>

                {row.actionType === 'given' && needsColorWeight && colorStocks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2">
                    <select
                      value={row.fromStock ? row.color : ''}
                      onChange={(e) => handleSelectStockForRow(idx, e.target.value)}
                      className="h-9 rounded-lg border border-blue-300 bg-white px-2.5 text-xs flex-1 min-w-[200px]"
                    >
                      <option value="">-- Optional: Pick from In-Hand Color Stock --</option>
                      {colorStocks.map((s) => (
                        <option key={s.Color} value={s.Color}>
                          {s.Color} ({s.BabbinCount} babbins | {s.YarnWeight} kg)
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.fromStock}
                        onChange={(e) => updateRow(idx, { fromStock: e.target.checked })}
                        className="rounded border-blue-300"
                      />
                      Deduct from In-Hand Stock
                    </label>
                  </div>
                )}
              </div>
            );
          })}

          {!isEdit && (
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, createEmptyRow()])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              <PlusIcon className="h-4 w-4" />
              Add Another Row
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving
              ? 'Saving...'
              : isEdit
                ? 'Update Entry'
                : `Save ${rows.length} ${rows.length === 1 ? 'Entry' : 'Entries'}`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
