"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PencilIcon, PlusIcon } from '@heroicons/react/24/outline';
import { Button, Modal } from '@/app/ui/common';
import { DeleteIconButton } from '@/app/ui/common/crud-buttons';
import { fetchInvestmentById } from '@/app/lib/investments';
import CreateInvestmentForm from '@/app/ui/investments/create-form';
import EditInvestmentForm from '@/app/ui/investments/edit-form';

export function CreateInvestment() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="no-print">
        <span className="md:inline">Add Investment</span>
        <PlusIcon className="h-5 w-5 shrink-0" />
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Add Investment"
        size="2xl"
      >
        <CreateInvestmentForm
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

export function UpdateInvestment({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [investment, setInvestment] = useState<any>(null);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const data = await fetchInvestmentById(Number(id));
      setInvestment(data || null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Edit Investment"
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
      >
        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Edit Investment"
        size="2xl"
      >
        {loading || !investment ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading investment details...</div>
        ) : (
          <EditInvestmentForm
            investment={investment}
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
