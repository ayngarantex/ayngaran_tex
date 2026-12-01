import { fetchYarnBySupplierId, fetchPaymentBySupplierId, fetchSupplierById, fetchAllSuppliers } from '@/app/lib/data';
import Link from 'next/link';
import SupplierLedgerSelect from './supplier-ledger-select';
import SupplierLedgerInvoicePayment from './supplier-ledger-invoice-payment';
import Financialyear from '@/app/lib/financialyear';
import SupplierLumpSumPaymentModal from '@/app/ui/suppliers/supplier-lump-sum-payment-modal';

export default async function Page(props: {
    params: Promise<{ id: string }>;
    searchParams?: Promise<{ startDate?: string; endDate?: string; billType?: string; print?: string; filterType?: string; }>;
}) {
    const params = await props.params;
    const SupplierId = parseInt(params.id);
    const searchParams = await props.searchParams;
    const startDate: string = searchParams?.startDate || '';
    const endDate: string = searchParams?.endDate || '';
    const billType: string = searchParams?.billType || '';
    const isPrint = searchParams?.print === 'true';

    // Fetch details for the current supplier
    const supplier = await fetchSupplierById(SupplierId);
    const invoices = await fetchYarnBySupplierId(SupplierId, startDate, endDate, billType);
    const payments = await fetchPaymentBySupplierId(SupplierId, startDate, endDate, billType);

    // Fetch all suppliers for the dropdown
    const suppliers = await fetchAllSuppliers('All');

    const supData = Array.isArray(supplier) ? supplier[0] : supplier;

    return (
        <main className={isPrint ? "" : "p-4 md:p-6"}>
            {!isPrint && (
                <>
                    <div className="no-print mt-6 flex items-center justify-end gap-4">
                        <SupplierLumpSumPaymentModal
                            suppliers={suppliers}
                            initialSupplierId={SupplierId}
                            supplierName={supData?.Name}
                            supplierType={supData?.Type}
                            buttonLabel="Lump-Sum Payment"
                        />
                        <Link
                            href="/admin/suppliers"
                            className="flex h-10 items-center rounded-lg bg-blue-400 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-300"
                        >
                            Back
                        </Link>
                    </div>
                    
                    <div className="no-print flex w-full items-center justify-between mb-4">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full">
                            <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Supplier Ledger Account</h1>
                            <div className="w-full max-w-[420px]">
                                <Financialyear />
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 md:p-6 mb-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label htmlFor="name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Supplier Name
                                </label>
                                <div className="relative mt-1">
                                    <SupplierLedgerSelect
                                        suppliers={suppliers}
                                        currentSupplierId={SupplierId}
                                        currentSupplierName={supData?.Name || ''}
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="gst" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    GST Number
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg text-slate-900 font-medium">
                                    {supData?.GstNumber || '-'}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="state" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    State
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg text-slate-900 font-medium">
                                    {supData?.State || '-'}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="mobile" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Mobile
                                </label>
                                <div className="relative mt-1 text-base sm:text-lg text-slate-900 font-medium">
                                    {supData?.Mobile || '-'}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            <SupplierLedgerInvoicePayment
                supplier={supData}
                invoices={invoices}
                payments={payments}
                startDate={startDate}
                endDate={endDate}
            />
        </main>
    );
}