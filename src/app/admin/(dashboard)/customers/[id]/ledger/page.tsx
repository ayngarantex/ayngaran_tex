import { fetchCustomerInvoices, fetchCustomerPayments } from '@/app/api/node/invoice';
import { fetchCustomerById, fetchCustomers } from '@/app/api/node/customers';
import Financialyear from '@/app/lib/financialyear';
import { formatCurrency, formatDateNew } from '@/app/lib/utils';
import Link from 'next/link';
import LedgerDetails from './ledger-details';
import CustomerLedgerSelect from './customer-ledger-select';

import LumpSumPaymentModal from '@/app/ui/invoices/lump-sum-payment-modal';

export default async function Page(props:
    {
        params: Promise<{ id: string }>
        searchParams?: Promise<{ startDate?: string; endDate?: string; billType?: string; print?: string; filterType?: string; }>
    }
) {
    const params = await props.params;
    const CustomerId = parseInt(params.id);
    const searchParams = await props.searchParams;
    const startDate: string = searchParams?.startDate || '';
    const endDate: string = searchParams?.endDate || '';
    const billType: string = searchParams?.billType || '';
    const isPrint = searchParams?.print === 'true';
    const customer = await fetchCustomerById(String(CustomerId));
    // const cusNew = await fetchCustomerById(CustomerId);
    const invoices = await fetchCustomerInvoices(CustomerId, startDate, endDate, billType);
    const paymentDetails = await fetchCustomerPayments(CustomerId, startDate, endDate, billType);
    const customers = await fetchCustomers('', 0, "", "", null);

    const grouped: Record<string, { newDate: string; Date: string; BillType: string; InvoiceNumber: (string | number)[]; Type: string, TotalPaid: number }> = {};

    paymentDetails.forEach((pay: any) => {
        const isCnPayment = ['credit note', 'credit_note', 'creditnote'].includes(
            String(pay?.InvoiceType || '').trim().toLowerCase()
        );
        const payAmount = Number(pay?.Amount || 0);
        if (isCnPayment || payAmount <= 0) return;

        const date = pay.Date; // yyyy-mm-dd
        const InvoiceNumber = pay.InvoiceNumber;
        const BillType = pay.BillType || "Unknown";

        const key = `${date}_${BillType}`;

        if (!grouped[key]) {
            grouped[key] = {
                newDate: formatDateNew(date),
                Date: date,
                Type: pay.Type,
                TotalPaid: 0,
                BillType,
                InvoiceNumber: [],
            };
        }

        // ✅ Add each invoice to its *own BillType group*
        if (!grouped[key].InvoiceNumber.includes(InvoiceNumber)) {
            grouped[key].InvoiceNumber.push(InvoiceNumber);
        }

        grouped[key].TotalPaid += Number(pay.Amount);
    });

    const payments = Object.values(grouped).filter((p) => p.TotalPaid > 0);

    const isCreditNote = (inv: any) =>
        ['credit note', 'credit_note', 'creditnote'].includes(
            String(inv?.InvoiceType || '').trim().toLowerCase()
        );
    const nonCreditNoteInvoices = invoices.filter((invoice: any) => !isCreditNote(invoice));
    const creditNoteInvoices = invoices.filter((invoice: any) => isCreditNote(invoice) && !invoice?.IsCancel);
    const totalPurchased = nonCreditNoteInvoices.reduce((sum: number, item: any) => sum + (item?.InvoiceAmount || 0), 0);
    const totalTds = nonCreditNoteInvoices.reduce((sum: number, item: any) => sum + Number(item?.Tds || 0), 0);
    const totalCreditNote = creditNoteInvoices.reduce((sum: number, item: any) => sum + Number(item?.InvoiceAmount || 0), 0);
    const totalPaid = payments.reduce((sum: number, item: any) => sum + item.TotalPaid, 0);
    const balance = totalPurchased - totalTds - totalCreditNote - totalPaid;

    return (
        <main>
            {!isPrint && (
                <>
                    <div className="mt-6 flex justify-end gap-4">
                        <LumpSumPaymentModal
                            initialCustomerId={CustomerId}
                            customerName={customer?.CustomerName}
                            buttonLabel="⚡ Bulk / Lump-Sum Payment"
                        />
                        <Link
                            href="/admin/customers"
                            className="flex h-10 items-center rounded-lg bg-blue-400 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-300"
                        >
                            Back
                        </Link>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full mb-4">
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Customer Details</h1>
                        <div className="w-full max-w-[420px]">
                            <Financialyear
                                hidePage={true}
                            />
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 md:p-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                            <div>
                                <label htmlFor="name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Customer Name
                                </label>
                                <div className="relative mt-1">
                                    <CustomerLedgerSelect
                                        customers={customers}
                                        currentCustomerId={CustomerId}
                                        currentCustomerName={customer?.CustomerName || ''}
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    GST Number
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg font-medium text-slate-800">
                                    {customer?.GstNumber || '-'}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="customer" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    State
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg font-medium text-slate-800">
                                    {customer?.State || '-'}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="customer" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Mobile
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg font-medium text-slate-800">
                                    {customer?.Mobile || '-'}
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-100">
                            <div>
                                <label htmlFor="totalPurchased" className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Total Purchased
                                </label>
                                <div className="text-lg sm:text-2xl text-blue-600 font-bold">
                                    {formatCurrency(totalPurchased)}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="totalTds" className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Total TDS
                                </label>
                                <div className="text-lg sm:text-2xl text-indigo-600 font-bold">
                                    {formatCurrency(totalTds)}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="totalCreditNote" className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Credit Note
                                </label>
                                <div className="text-lg sm:text-2xl text-purple-600 font-bold">
                                    {formatCurrency(totalCreditNote)}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="totalPaid" className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Total Paid
                                </label>
                                <div className="text-lg sm:text-2xl text-emerald-600 font-bold">
                                    {formatCurrency(totalPaid)}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="balance" className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Balance
                                </label>
                                <div className="text-lg sm:text-2xl text-red-600 font-bold">
                                    {formatCurrency(balance)}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
            <LedgerDetails customer={customer} invoices={invoices} payments={payments} startDate={startDate} endDate={endDate} />
            {!isPrint && (
                <div className="mt-6 flex justify-end gap-4">
                    <Link
                        href="/admin/customers"
                        className="flex h-10 items-center rounded-lg bg-blue-400 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-300"
                    >
                        Back
                    </Link>
                </div>
            )}
        </main>
    );
}