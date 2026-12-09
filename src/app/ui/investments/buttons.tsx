"use client";
import { useRouter } from 'next/navigation';
import { CreateButton, DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export function CreateInvestment() {
  return <CreateButton href="/admin/investments/create" label="Add Investment" />;
}

export function UpdateInvestment({ id }: { id: string }) {
  return <EditIconButton href={`/admin/investments/${id}/edit`} />;
}

export function DeleteInvestment({ id, onDeleteSuccess }: { id: number, onDeleteSuccess?: () => void }) {
  const router = useRouter();

  const handleDelete = async () => {
    const res = await fetch(`/api/investments`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ investmentData: { InvestmentId: id } }),
    });

    if (res.ok) {
      if (onDeleteSuccess) {
        onDeleteSuccess();
      } else {
        router.refresh();
      }
    } else {
      alert("Failed to delete investment");
    }
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this investment?"
    />
  );
}
