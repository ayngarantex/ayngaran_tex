'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowsRightLeftIcon,
  CalendarIcon,
  DocumentTextIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import Modal from '@/app/ui/common/modal';
import { Input } from '@/app/ui/common/input';
import SearchDropdown from '@/app/ui/search-dropdown';
import { FoldingItems } from '@/app/lib/utils';
import { transferFoldingProduct } from '@/app/api/node/folding';
import type { FoldingEntry } from './folding-modal';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  looms?: any[];
  initialData?: FoldingEntry | null;
}

export default function TransferModal({
  isOpen,
  onClose,
  onSuccess,
  looms,
  initialData,
}: TransferModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const foldingItemList = FoldingItems();

  const [date, setDate] = useState(todayStr);
  const [dcNumber, setDcNumber] = useState('');
  const [folder, setFolder] = useState('R Tex Folding');
  const [loomId, setLoomId] = useState<number | undefined>(30036);
  const [fromProduct, setFromProduct] = useState('');
  const [toProduct, setToProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setDate(initialData.Date || todayStr);
      setDcNumber(initialData.DcNumber || '');
      setFolder(initialData.Folder || 'R Tex Folding');
      setLoomId(initialData.LoomId || 30036);
      setNotes(initialData.Notes || '');

      let detectedFrom = '';
      let detectedTo = '';
      let detectedQty = '';
      for (const [item, val] of Object.entries(initialData.Items || {})) {
        const num = Number(val) || 0;
        if (num < 0) {
          detectedFrom = item;
          detectedQty = String(Math.abs(num));
        } else if (num > 0) {
          detectedTo = item;
          if (!detectedQty) detectedQty = String(num);
        }
      }
      setFromProduct(detectedFrom);
      setToProduct(detectedTo);
      setQuantity(detectedQty);
    } else {
      setDate(todayStr);
      setDcNumber('');
      setFolder('R Tex Folding');
      setLoomId(30036);
      setFromProduct('');
      setToProduct('');
      setQuantity('');
      setNotes('');
    }
  }, [isOpen, initialData, todayStr]);

  const parsedQty = parseInt(quantity, 10);
  const isValidQty = !isNaN(parsedQty) && parsedQty > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!date) {
      setError('Please select a valid date.');
      return;
    }
    if (!fromProduct || !toProduct) {
      setError('Please select both From Product and To Product.');
      return;
    }
    if (fromProduct === toProduct) {
      setError('From Product and To Product must be different.');
      return;
    }
    if (!isValidQty) {
      setError('Please enter a valid quantity greater than 0.');
      return;
    }

    setLoading(true);
    try {
      const res = await transferFoldingProduct(
        {
          Date: date,
          DcNumber: dcNumber.trim(),
          LoomId: loomId,
          Folder: folder,
          FromProduct: fromProduct,
          ToProduct: toProduct,
          Quantity: parsedQty,
          Notes: notes.trim(),
        },
        initialData?.FoldingId
      );

      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Failed to transfer product.');
      }
    } catch (err: any) {
      console.error('Transfer error:', err);
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const loomItems =
    looms && looms.length > 0
      ? looms.map((l: any) => ({
          id: l.LoomId,
          label: l.LoomName,
          subLabel: l.LoomType ? `Type: ${l.LoomType}` : undefined,
        }))
      : [{ id: 30036, label: 'R Tex Folding' }];

  const productItems = foldingItemList.map((item) => ({
    id: item,
    label: item,
  }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={initialData ? 'Edit Product Transfer' : 'Transfer / Convert Product'}
      subtitle="Move pieces from one folding product to another without affecting wages"
      icon={
        <div className="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
          <ArrowsRightLeftIcon className="h-5 w-5" />
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="folding-transfer-form"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs sm:text-sm font-bold text-white shadow-sm disabled:opacity-50 transition-all cursor-pointer"
          >
            <CheckIcon className="h-4 w-4 stroke-[2.5]" />
            {loading ? 'Saving...' : initialData ? 'Update Transfer' : 'Save Transfer'}
          </button>
        </div>
      }
    >
      <form id="folding-transfer-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-600 border border-red-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <CalendarIcon className="h-4 w-4 text-indigo-600" />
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
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <DocumentTextIcon className="h-4 w-4 text-slate-500" />
              Ref / DC No.
            </label>
            <Input
              type="text"
              placeholder="Optional"
              value={dcNumber}
              onChange={(e) => setDcNumber(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Folder <span className="text-red-500">*</span>
            </label>
            <SearchDropdown
              hideLabel={true}
              showUserIcon={false}
              placeholder="Select folder..."
              items={loomItems}
              value={folder || ''}
              onSelect={(item) => {
                if (item) {
                  setLoomId(Number(item.id));
                  setFolder(item.label);
                } else {
                  setFolder('');
                }
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
          <div>
            <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
              From Product (Reduce -) <span className="text-red-500">*</span>
            </label>
            <SearchDropdown
              hideLabel={true}
              showUserIcon={false}
              placeholder="Select source product..."
              items={productItems}
              value={fromProduct}
              onSelect={(item) => setFromProduct(item ? String(item.id) : '')}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1.5">
              To Product (Add +) <span className="text-red-500">*</span>
            </label>
            <SearchDropdown
              hideLabel={true}
              showUserIcon={false}
              placeholder="Select target product..."
              items={productItems}
              value={toProduct}
              onSelect={(item) => setToProduct(item ? String(item.id) : '')}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Quantity (Pcs) <span className="text-red-500">*</span>
            </label>
            <Input
              type="number"
              min={1}
              required
              placeholder="e.g. 50"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
        </div>

        {fromProduct && toProduct && isValidQty && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2.5 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                {fromProduct}: -{parsedQty.toLocaleString()}
              </span>
              <ArrowsRightLeftIcon className="h-4 w-4 text-indigo-600" />
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                {toProduct}: +{parsedQty.toLocaleString()}
              </span>
            </div>
            <span className="text-[11px] font-bold text-indigo-700">
              No wage impact • Net folder pieces unchanged
            </span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Notes
          </label>
          <Input
            type="text"
            placeholder="Reason for conversion / transfer..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
