import { fetchTwistingLedger } from '@/app/api/node/twisting';
import { fetchAllSuppliers } from '@/app/lib/data';
import { fetchCustomers } from '@/app/api/node/customers';
import TwistingLedgerClient from '@/app/ui/twisting/twisting-ledger-client';

export const dynamic = 'force-dynamic';

export default async function Page(props: {
    params: Promise<{ supplierId: string }>;
    searchParams?: Promise<{ startDate?: string; endDate?: string; lotId?: string }>;
}) {
    const params = await props.params;
    const supplierId = parseInt(params.supplierId, 10);
    const searchParams = await props.searchParams;
    const startDate = searchParams?.startDate || '';
    const endDate = searchParams?.endDate || '';
    const lotId = searchParams?.lotId || '';

    const [ledger, suppliers, customers] = await Promise.all([
        fetchTwistingLedger(supplierId, startDate, endDate, lotId),
        fetchAllSuppliers('All'),
        fetchCustomers('', 0, '', '', null),
    ]);

    if (!ledger) {
        return (
            <main className="p-6">
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm font-semibold text-red-700">
                    Supplier not found.
                </div>
            </main>
        );
    }

    return (
        <main className="p-2 md:p-4">
            <TwistingLedgerClient
                ledger={ledger}
                suppliers={suppliers || []}
                customers={customers || []}
                startDate={startDate}
                endDate={endDate}
            />
        </main>
    );
}
