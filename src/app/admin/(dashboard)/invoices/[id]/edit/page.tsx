import Form from '@/app/ui/invoices/edit-form';
import { fetchCustomers } from '@/app/api/node/customers';
import { fetchInvoiceById } from '@/app/api/node/invoice';

export default async function Page(props: { params: Promise<{ id: string }> }) {
    const params = await props.params;
    const InvoiceId = parseInt(params.id);
    const [invoice, customers] = await Promise.all([
        fetchInvoiceById(InvoiceId),
        fetchCustomers('', 0, "", "", null),
    ]);

    return (
        <main>
            <Form invoice={invoice || {}} customers={customers} />
        </main>
    );
}