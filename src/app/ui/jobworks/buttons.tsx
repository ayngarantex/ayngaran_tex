"use client";
import { deleteLoom } from '@/app/api/node/looms';
import { ListBulletIcon } from '@heroicons/react/24/outline';
import { redirect } from 'next/navigation';
import { ActionLink } from '@/app/ui/common/action-button';
import { CreateButton, DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export function CreateLoom() {
  return <CreateButton href="/admin/jobworks/create" label="Create Loom" />;
}

export function CreateLoomEntry({ loomId }: { loomId: string }) {
  return (
    <CreateButton
      href={loomId === "0" ? `/admin/jobworks/entries` : `/admin/jobworks/entries?loomId=${loomId}`}
      label="New Entry"
      className="bg-emerald-600 hover:bg-emerald-700 focus-visible:outline-emerald-600"
    />
  );
}

export function UpdateLoom({ id }: { id: string }) {
  return <EditIconButton href={`/admin/jobworks/${id}/edit`} />;
}

export function ViewLoomEntries({ id }: { id: string }) {
  return (
    <ActionLink
      href={`/admin/jobworks/${id}/view`}
      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      title="View Entries & Warp Details"
    >
      <ListBulletIcon className="h-4 w-4 sm:h-5 sm:w-5" />
    </ActionLink>
  );
}

export function DeleteLoom({ id }: { id: string }) {
  const handleDelete = async () => {
    await deleteLoom(id);
    redirect('/admin/jobworks');
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this entry?"
    />
  );
}
