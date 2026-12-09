"use client";
import { BookOpenIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/navigation';
import { deleteSupplier } from '@/app/api/node/supplier';
import SupplierLumpSumPaymentModal from '@/app/ui/suppliers/supplier-lump-sum-payment-modal';
import { ActionLink } from '@/app/ui/common/action-button';
import { CreateButton, DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export { SupplierLumpSumPaymentModal };

export function CreateSupplier() {
  return <CreateButton href="/admin/suppliers/create" label="Create Supplier" />;
}

export function UpdateSupplier({ id }: { id: string }) {
  return <EditIconButton href={`/admin/suppliers/${id}/edit`} />;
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