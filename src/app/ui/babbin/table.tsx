'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PencilIcon } from '@heroicons/react/24/outline';
import { DeleteIconButton } from '@/app/ui/common';
import { deleteBabbinEntry } from '@/app/api/node/babbin';
import { formatDateNew } from '@/app/lib/utils';
import BabbinEntryModal from './babbin-entry-modal';

interface BabbinTableProps {
  entries: any[];
  looms: any[];
  colorStocks: { Color: string; BabbinCount: number; YarnWeight: number }[];
  babbinColors?: string[];
}

export default function BabbinTable({ entries, looms, colorStocks, babbinColors = [] }: BabbinTableProps) {
  const router = useRouter();
  const [editingEntry, setEditingEntry] = useState<any | null>(null);

  const handleDelete = async (id: number) => {
    await deleteBabbinEntry(id);
    router.refresh();
  };

  return (
    <>
      <div className="mt-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-x-auto w-full">
        <table className="min-w-full text-gray-900 text-xs sm:text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-left font-bold text-slate-700">
            <tr>
              <th className="px-4 py-3.5">Date</th>
              <th className="px-3 py-3.5">Loom</th>
              <th className="px-3 py-3.5">Item</th>
              <th className="px-3 py-3.5">Action</th>
              <th className="px-3 py-3.5 text-right">Sets / Count</th>
              <th className="px-3 py-3.5">Color</th>
              <th className="px-3 py-3.5 text-right">Weight (kg)</th>
              <th className="px-3 py-3.5">Notes</th>
              <th className="px-3 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {!entries || entries.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  No babbin or yarn entries found.
                </td>
              </tr>
            ) : (
              entries.map((row) => (
                <tr key={row.Id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.EntryDate ? formatDateNew(row.EntryDate) : '-'}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-medium">
                    {row.LoomName ? (
                      <span>
                        {row.LoomName}{' '}
                        <span className="text-xs text-slate-400">({row.LoomType || 'loom'})</span>
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold">In Hand Stock</span>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap capitalize">
                    {row.ItemType}
                    {row.BabbinState ? ` (${row.BabbinState})` : ''}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                        row.ActionType === 'return'
                          ? 'bg-emerald-100 text-emerald-800'
                          : row.ActionType === 'opening'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {row.ActionType}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">
                    {row.ItemType === 'babbin'
                      ? `${Number.isInteger((row.BabbinCount || 0) / 2) ? (row.BabbinCount || 0) / 2 : ((row.BabbinCount || 0) / 2).toFixed(1)} sets (${row.BabbinCount || 0})`
                      : '-'}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{row.Color || '-'}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">
                    {Number(row.Weight || 0) > 0 ? Number(row.Weight).toFixed(2) : '-'}
                  </td>
                  <td className="px-3 py-3 max-w-[180px] truncate text-slate-600">
                    {row.Notes || '-'}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingEntry(row)}
                        title="Edit Entry"
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
                      >
                        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </button>
                      <DeleteIconButton
                        onDelete={() => handleDelete(row.Id)}
                        confirmMessage="Delete this babbin/yarn entry?"
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <BabbinEntryModal
        isOpen={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        looms={looms}
        colorStocks={colorStocks}
        babbinColors={babbinColors}
        entry={editingEntry}
      />
    </>
  );
}
