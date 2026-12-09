"use client";
import { CreateButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export function BeemDetails() {
  return <CreateButton href="/admin/beem/create" label="Create" />;
}

export function UpdateBeem({ id }: { id: string }) {
  return <EditIconButton href={`/admin/beem/${id}/edit`} />;
}