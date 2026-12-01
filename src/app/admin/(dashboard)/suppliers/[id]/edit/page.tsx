import Form from '@/app/ui/suppliers/edit-form';
import { fetchSupplierById } from '@/app/api/node/supplier';
import { fetchCustomers } from '@/app/api/node/customers';

export default async function Page(props: { params: Promise<{ id: string }> }) {
    const params = await props.params;
    const SupplieId = parseInt(params.id);
    const [supplier, customers] = await Promise.all([
        fetchSupplierById(SupplieId),
        fetchCustomers('', 0, '', '', null)
    ]);

    return (
        <main>
            <Form supplier={supplier || {}} customers={customers || []} />
        </main>
    );
}