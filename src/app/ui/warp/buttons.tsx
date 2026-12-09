"use client";
import { EditIconButton } from '@/app/ui/common/crud-buttons';

export function UpdateWarp({ id }: { id: string }) {
  return <EditIconButton href={`/admin/warp/${id}/edit`} title="Edit Warp" />;
}

export function EditSUmmary({ Id, LoomId }: { Id: string, LoomId: number | string }) {
  const safeId = Id || '0';
  const safeLoomId = LoomId !== undefined && LoomId !== null && LoomId !== '' ? LoomId : '0';
  return <EditIconButton href={`/admin/warp/${safeId}/${safeLoomId}/summary`} title="Summary" />;
}