"use client";
import { deleteProduct } from '@/app/api/node/product';
import { redirect } from 'next/navigation';
import { DeleteIconButton, EditIconButton } from '@/app/ui/common/crud-buttons';

import CreateProductModal from '@/app/ui/products/CreateProductModal';

export function CreateProduct() {
  return <CreateProductModal />;
}

export function UpdateProduct({ id }: { id: string }) {
  return <EditIconButton href={`/admin/products/${id}/edit`} />;
}

export function DeleteProduct({ id }: { id: string }) {
  const handleDelete = async () => {
    await deleteProduct(id); //node query
    redirect('/admin/products');
  };

  return <DeleteIconButton onDelete={handleDelete} confirmMessage="" />;
}
