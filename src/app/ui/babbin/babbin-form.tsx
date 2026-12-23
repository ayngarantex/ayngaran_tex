'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button } from '@/app/ui/common';
import { createBabbinEntry, updateBabbinEntry } from '@/app/api/node/babbin';
import { formatDateToLocalNew } from '@/app/lib/utils';

interface BabbinFormProps {
  looms: any[];
  colorStocks: { Color: string; BabbinCount: number; YarnWeight: number }[];
  entry?: any;
}

export default function BabbinForm({ looms, colorStocks, entry }: BabbinFormProps) {
  const router = useRouter();
  const isEdit = Boolean(entry?.Id);

  const [entryDate, setEntryDate] = useState<string>(
    entry?.EntryDate ? formatDateToLocalNew(entry.EntryDate) : formatDateToLocalNew(new Date())
  );
  const [actionType, setActionType] = useState<'given' | 'return' | 'opening'>(
    entry?.ActionType || 'given'
  );
  const [itemType, setItemType] = useState<'babbin' | 'yarn'>(entry?.ItemType || 'babbin');
  const [babbinState, setBabbinState] = useState<'empty' | 'full'>(
    entry?.BabbinState || 'empty'
  );
  const [loomId, setLoomId] = useState<string>(entry?.LoomId ? String(entry.LoomId) : '');
  const [babbinCount, setBabbinCount] = useState<string>(
    entry?.BabbinCount ? String(entry.BabbinCount) : ''
  );
  const [color, setColor] = useState<string>(entry?.Color || '');
  const [weight, setWeight] = useState<string>(
    entry?.Weight !== undefined && entry?.Weight !== null && Number(entry.Weight) !== 0
      ? String(entry.Weight)
      : ''
  );
  const [fromStock, setFromStock] = useState<boolean>(Boolean(entry?.FromStock));
  const [notes, setNotes] = useState<string>(entry?.Notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsColorAndWeight =
    itemType === 'yarn' || (itemType === 'babbin' && babbinState === 'full');
  const needsCount = itemType === 'babbin';
  const needsLoom = actionType !== 'opening';

  const handleSelectExistingStock = (selectedColor: string) => {
    const stock = colorStocks.find((c) => c.Color === selectedColor);
    if (!stock) {
      setFromStock(false);
      return;
    }
    setColor(stock.Color);
    setWeight(stock.YarnWeight > 0 ? String(stock.YarnWeight) : '');
    if (itemType === 'babbin' && babbinState === 'full' && stock.BabbinCount > 0) {
      setBabbinCount(String(stock.BabbinCount));
    }
    setFromStock(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!entryDate) {
      setError('Please select a date.');
      return;
    }
    if (needsLoom && !loomId) {
      setError('Please select a loom.');
      return;
    }
    if (needsCount && (!babbinCount || parseInt(babbinCount, 10) <= 0)) {
      setError('Please enter a valid babbin count.');
      return;
    }
    if (needsColorAndWeight && !color.trim()) {
      setError('Please enter a color.');
      return;
    }
    if (needsColorAndWeight && (!weight || Number(weight) <= 0)) {
      setError('Please enter a valid yarn weight.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        EntryDate: entryDate,
        LoomId: needsLoom ? Number(loomId) : null,
        ItemType: itemType,
        BabbinState: itemType === 'babbin' ? babbinState : null,
        ActionType: actionType,
        BabbinCount: needsCount ? parseInt(babbinCount, 10) || 0 : 0,
        Color: needsColorAndWeight ? color.trim() : null,
        Weight: needsColorAndWeight ? Number(weight) || 0 : 0,
        FromStock: actionType === 'given' && needsColorAndWeight ? fromStock : false,
        Notes: notes.trim() || null,
      };

      if (isEdit) {
        await updateBabbinEntry(entry.Id, payload);
      } else {
        await createBabbinEntry(payload);
      }
      router.push('/admin/babbin');
      router.refresh();
    } catch (err) {
      console.error('BabbinForm save error:', err);
      setError('Failed to save entry. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl bg-white p-4 sm:p-6 shadow-sm border border-slate-200 max-w-3xl">
      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">1. Date</label>
          <Input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">2. Action</label>
          <select
            value={actionType}
            onChange={(e) => {
              const val = e.target.value as 'given' | 'return' | 'opening';
              setActionType(val);
              if (val === 'opening') {
                setItemType('babbin');
                setFromStock(false);
              }
            }}
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="given">Given (to Loom)</option>
            <option value="return">Return (from Loom)</option>
            <option value="opening">In-Hand Stock (Opening / Adjustment)</option>
          </select>
        </div>

        {needsLoom && (
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">3. Select Loom</label>
            <select
              value={loomId}
              onChange={(e) => setLoomId(e.target.value)}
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

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">4. Item Type</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setItemType('babbin')}
              className={`h-10 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                itemType === 'babbin'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Babbin
            </button>
            <button
              type="button"
              disabled={actionType === 'opening'}
              onClick={() => {
                setItemType('yarn');
              }}
              className={`h-10 rounded-lg border text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                itemType === 'yarn'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Yarn
            </button>
          </div>
        </div>

        {itemType === 'babbin' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Babbin State</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBabbinState('empty')}
                className={`h-10 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                  babbinState === 'empty'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Empty
              </button>
              <button
                type="button"
                onClick={() => setBabbinState('full')}
                className={`h-10 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                  babbinState === 'full'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Full (With Yarn)
              </button>
            </div>
          </div>
        )}

        {actionType === 'given' && needsColorAndWeight && colorStocks.length > 0 && (
          <div className="sm:col-span-2 rounded-lg bg-blue-50 border border-blue-200 p-3">
            <label className="block text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">
              Issue from Existing Color Stock in Hand (Optional)
            </label>
            <select
              value={fromStock ? color : ''}
              onChange={(e) => handleSelectExistingStock(e.target.value)}
              className="w-full h-10 rounded-lg border border-blue-300 bg-white px-3 text-sm"
            >
              <option value="">-- Enter new color / fresh stock --</option>
              {colorStocks.map((s) => (
                <option key={s.Color} value={s.Color}>
                  {s.Color} — {s.BabbinCount} babbins | {s.YarnWeight} kg available
                </option>
              ))}
            </select>
            <label className="mt-2 inline-flex items-center gap-2 text-xs text-blue-900 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={fromStock}
                onChange={(e) => setFromStock(e.target.checked)}
                className="rounded border-blue-300"
              />
              Deduct this weight from In-Hand Color Stock
            </label>
          </div>
        )}

        {needsCount && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Babbin Count (Integer)
            </label>
            <Input
              type="number"
              step="1"
              min="1"
              placeholder="e.g. 50"
              value={babbinCount}
              onChange={(e) => setBabbinCount(e.target.value.replace(/[^\d]/g, ''))}
              required
            />
          </div>
        )}

        {needsColorAndWeight && (
          <>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Color</label>
              <Input
                type="text"
                placeholder="e.g. Black, Red, White"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                list="babbin-color-suggestions"
                required
              />
              <datalist id="babbin-color-suggestions">
                {colorStocks.map((c) => (
                  <option key={c.Color} value={c.Color} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Yarn Weight (kg)
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 12.50"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Notes (Optional)</label>
          <Input
            type="text"
            placeholder="Optional remarks..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        <Link
          href="/admin/babbin"
          className="flex h-10 items-center rounded-lg bg-slate-100 px-4 text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors"
        >
          Cancel
        </Link>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Update Entry' : 'Save Entry'}
        </Button>
      </div>
    </form>
  );
}
