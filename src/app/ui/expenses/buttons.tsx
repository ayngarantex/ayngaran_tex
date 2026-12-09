"use client";
import { redirect } from 'next/navigation';
import { CreateButton, DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

export function CreateExpenses() {
  return <CreateButton href="/admin/expenses/create" label="Add Expenses" />;
}

export function UpdateExpenses({ id }: { id: string }) {
  return <EditIconButton href={`/admin/expenses/${id}/edit`} />;
}

export function DeleteExpense({ id }: { id: number }) {
  const handleDelete = async () => {
    await fetch(`/api/expenses`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expensesData: { ExpenseId: id } }),
    });
    redirect('/admin/expenses');
  };

  return (
    <DeleteIconButton
      onDelete={handleDelete}
      confirmMessage="Are you sure you want to delete this expense?"
    />
  );
}
