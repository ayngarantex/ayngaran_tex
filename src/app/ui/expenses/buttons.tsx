"use client";
import { useState } from 'react';
import { redirect } from 'next/navigation';
import { PencilIcon, PlusIcon } from '@heroicons/react/24/outline';
import { Button, Modal } from '@/app/ui/common';
import { DeleteIconButton } from '@/app/ui/common/crud-buttons';
import { fetchExpenseById } from '@/app/lib/expenses';
import CreateExpenseForm from '@/app/ui/expenses/create-form';
import EditExpenseForm from '@/app/ui/expenses/edit-form';

export function CreateExpenses() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="no-print">
        <span className="md:inline">Add Expenses</span>
        <PlusIcon className="h-5 w-5 shrink-0" />
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Add Expenses"
        size="4xl"
      >
        <CreateExpenseForm
          onSuccess={() => {
            setOpen(false);
            window.location.reload();
          }}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

export function UpdateExpenses({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expenses, setExpenses] = useState<any>(null);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const data = await fetchExpenseById(Number(id));
      setExpenses(data || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Edit Expense"
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
      >
        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Edit Expense"
        size="4xl"
      >
        {loading || !expenses ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading expense details...</div>
        ) : (
          <EditExpenseForm
            expenses={expenses}
            onSuccess={() => {
              setOpen(false);
              window.location.reload();
            }}
            onCancel={() => setOpen(false)}
          />
        )}
      </Modal>
    </>
  );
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
