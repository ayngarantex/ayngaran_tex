"use client";
import { useState } from 'react';
import { BookOpenIcon, PencilIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/navigation';
import { deleteSupplier, fetchSupplierById } from '@/app/api/node/supplier';
import { fetchCustomers } from '@/app/api/node/customers';
import SupplierLumpSumPaymentModal from '@/app/ui/suppliers/supplier-lump-sum-payment-modal';
import { ActionLink } from '@/app/ui/common/action-button';
import { Button, Modal } from '@/app/ui/common';
import { DeleteIconButton } from '@/app/ui/common/crud-buttons';
import CreateSupplierForm from '@/app/ui/suppliers/create-form';
import EditSupplierForm from '@/app/ui/suppliers/edit-form';

export { SupplierLumpSumPaymentModal };

export function CreateSupplier() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="no-print">
        <span className="md:inline">Create Supplier</span>
        <PlusIcon className="h-5 w-5 shrink-0" />
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Create Supplier"
        size="4xl"
      >
        <CreateSupplierForm
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

export function UpdateSupplier({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [supplier, setSupplier] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const [sup, custs] = await Promise.all([
        fetchSupplierById(Number(id)),
        fetchCustomers('', 0, '', '', null),
      ]);
      setSupplier(sup || {});
      setCustomers(custs || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Edit Supplier"
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
      >
        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Edit Supplier"
        size="4xl"
      >
        {loading || !supplier ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading supplier details...</div>
        ) : (
          <EditSupplierForm
            supplier={supplier}
            customers={customers}
            onSuccess={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        )}
      </Modal>
    </>
  );
}

export function SupplierLeader({ id, startDate, endDate, billType }: { id: string, startDate: string, endDate: string, billType: string }) {
  let string = '';
  if (startDate) {
    string += `?startDate=${startDate}&endDate=${endDate}`;
    if (billType) {
      string += `&billType=${billType}`;
    }
  } else if (billType) {
    string += `?billType=${billType}`;
  }
  return (
    <ActionLink
      href={`/admin/suppliers/${id}/ledger${string}`}
      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200"
      title="Ledger"
    >
      <BookOpenIcon className="h-4 w-4 sm:h-5 sm:w-5" />
    </ActionLink>
  );
}

export function DeleteSupplier({ id }: { id: number }) {
  const router = useRouter();

  const handleDelete = async () => {
    await deleteSupplier(id);
    router.refresh();
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this supplier?"
    />
  );
}