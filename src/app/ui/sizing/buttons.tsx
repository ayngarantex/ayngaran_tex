"use client";
import { useRouter } from 'next/navigation';
import { deleteSizing } from '@/app/api/node/sizing';
import { CreateButton, DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export function CreateSizing() {
  return <CreateButton href="/admin/sizing/create" label="Create Sizing" />;
}

export function UpdateSizing({ id }: { id: string }) {
  return <EditIconButton href={`/admin/sizing/${id}/edit`} />;
}

export function DeleteSizing({ id }: { id: number }) {
  const router = useRouter();

  const handleDelete = async () => {
    await deleteSizing(id);
    router.refresh();
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this sizing details?"
    />
  );
}
