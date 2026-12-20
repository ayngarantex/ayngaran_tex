"use client";
import { useState } from 'react';
import { PencilIcon } from '@heroicons/react/24/outline';
import { deleteProduct, fetchProductById } from '@/app/api/node/product';
import { redirect } from 'next/navigation';
import { Modal } from '@/app/ui/common';
import { DeleteIconButton } from '@/app/ui/common/crud-buttons';
import CreateProductModal from '@/app/ui/products/CreateProductModal';
import EditProductForm from '@/app/ui/products/edit-form';

export function CreateProduct() {
  return <CreateProductModal />;
}

export function UpdateProduct({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<any>(null);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const data = await fetchProductById(id);
      setProduct(data || {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Edit Product"
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer"
      >
        <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Edit Product"
        size="4xl"
      >
        {loading || !product ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading product details...</div>
        ) : (
          <EditProductForm
            product={product}
            onSuccess={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        )}
      </Modal>
    </>
  );
}

export function DeleteProduct({ id }: { id: string }) {
  const handleDelete = async () => {
    await deleteProduct(id); //node query
    redirect('/admin/products');
  };

  return <DeleteIconButton onDelete={handleDelete} confirmMessage="" />;
}
