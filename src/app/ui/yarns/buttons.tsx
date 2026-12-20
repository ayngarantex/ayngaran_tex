"use client";
import { useState } from 'react';
import { BanknotesIcon, PencilIcon, PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/navigation';
import { deleteYarn, fetchYarnById, updateYarnPayments } from '@/app/api/node/yarns';
import { fetchAllSuppliers } from '@/app/api/node/supplier';
import PaymentForm from '@/app/ui/yarns/payment-form';
import { PaymentRow } from '@/app/lib/types';
import { formatDateToLocal } from '@/app/lib/utils';
import { Button, Modal } from '@/app/ui/common';
import { DeleteIconButton } from '@/app/ui/common/crud-buttons';
import CreateYarnForm from '@/app/ui/yarns/create-form';
import EditYarnForm from '@/app/ui/yarns/edit-form';

export function CreateYarn() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  const handleOpen = async () => {
    setOpen(true);
    if (suppliers.length === 0) {
      setLoading(true);
      try {
        const sups = await fetchAllSuppliers('Yarn');
        setSuppliers(sups || []);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <>
      <Button type="button" onClick={handleOpen} className="no-print">
        <span className="md:inline">Add Yarn</span>
        <PlusIcon className="h-5 w-5 shrink-0" />
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Add Yarn"
        size="5xl"
      >
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading suppliers...</div>
        ) : (
          <CreateYarnForm
            suppliers={suppliers}
            onSuccess={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        )}
      </Modal>
    </>
  );
}

export function UpdateYarn({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [yarn, setYarn] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const [yData, sups] = await Promise.all([
        fetchYarnById(Number(id)),
        fetchAllSuppliers('Yarn'),
      ]);
      setYarn(yData || {});
      setSuppliers(sups || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Edit Yarn"
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
      >
        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Edit Yarn"
        size="5xl"
      >
        {loading || !yarn ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading yarn details...</div>
        ) : (
          <EditYarnForm
            yarns={yarn}
            suppliers={suppliers}
            onSuccess={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        )}
      </Modal>
    </>
  );
}

export function DeleteYarn({ id }: { id: number }) {
  const router = useRouter();

  const handleDelete = async () => {
    await deleteYarn(id);
    router.refresh();
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this yarn record?"
    />
  );
}

export function PayYarn({ yarn }: { yarn: any }) {
  const [isOpen, setIsOpen] = useState(false);
  const [yrnPayments, setYrnPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSave = async () => {
    setLoading(true);
    try {
      const filteredPayments = yrnPayments.filter((row: PaymentRow) => row.date && row.date !== 'date');
      const success = await updateYarnPayments(yarn.YarnId, filteredPayments);
      if (success) {
        setIsOpen(false);
        router.refresh();
        window.location.reload();
      } else {
        alert("Failed to save payments.");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving payments.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPayFull = async () => {
    setLoading(true);
    try {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const todayStr = `${year}-${month}-${day}`;

      const invAmt = Number(yarn?.InvoiceAmount || 0);
      const paidAmt = Number(yarn?.PaidAmount || 0);
      const balanceVal = invAmt - paidAmt;

      if (balanceVal <= 0) {
        alert("This yarn invoice is already fully paid.");
        setLoading(false);
        return;
      }

      const existing = (yarn?.yarn_payment_details || []).map((row: any) => ({
        date: row.Date ? formatDateToLocal(row.Date) : todayStr,
        amount: row.Amount !== null && row.Amount !== undefined ? String(row.Amount) : '',
        type: row.Type || (yarn?.BillType === 'gst' ? 'Bank' : 'Gpay'),
        to: row.ReceivedBy || 'Prakash'
      }));

      const quickPayments = [
        ...existing,
        {
          date: todayStr,
          amount: balanceVal.toFixed(2),
          type: yarn?.BillType === 'gst' ? 'Bank' : 'Gpay',
          to: 'Prakash'
        }
      ];

      const success = await updateYarnPayments(yarn.YarnId, quickPayments);
      if (success) {
        setIsOpen(false);
        router.refresh();
        window.location.reload();
      } else {
        alert("Failed to save payment.");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving payment.");
    } finally {
      setLoading(false);
    }
  };

  const balanceVal = Math.max(0, Number(yarn?.InvoiceAmount || 0) - Number(yarn?.PaidAmount || 0));

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-md border p-2 border-emerald-300 text-emerald-600 hover:bg-emerald-100 transition-colors cursor-pointer"
        title="Add / Edit Payment for Yarn"
      >
        <BanknotesIcon className="w-5" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto text-left font-normal">
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-slate-200">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80 rounded-t-2xl">
              <div>
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <BanknotesIcon className="w-6 h-6 text-emerald-600" />
                  Payment for Yarn Invoice #{yarn?.InvoiceNumber}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supplier: <span className="font-semibold text-slate-700">{yarn?.SupplierName || yarn?.suppliers?.Name || 'N/A'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              <PaymentForm
                invoiceAmount={yarn?.InvoiceAmount || 0}
                yrnPayment={yarn?.yarn_payment_details || yarn?.payment_details || []}
                setYrnPayments={setYrnPayments}
              />
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/80 rounded-b-2xl">
              <button
                type="button"
                onClick={handleQuickPayFull}
                disabled={loading}
                className="px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                ⚡ Pay Full (₹{balanceVal > 0 ? balanceVal.toFixed(2) : Number(yarn?.InvoiceAmount || 0).toFixed(2)}) & Today
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={loading}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {loading ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
