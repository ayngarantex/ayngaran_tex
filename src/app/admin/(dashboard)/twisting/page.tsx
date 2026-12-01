import { fetchTwistingInwards, fetchTwistingListSummary } from '@/app/api/node/twisting';
import { fetchAllSuppliers } from '@/app/lib/data';
import TwistingClient from '@/app/ui/twisting/twisting-client';

export const dynamic = 'force-dynamic';

export default async function Page() {
    const [records, summary, suppliers] = await Promise.all([
        fetchTwistingInwards(),
        fetchTwistingListSummary(),
        fetchAllSuppliers('All'),
    ]);

    return (
        <main className="p-2 md:p-4">
            <TwistingClient
                initialRecords={records || []}
                initialSummary={summary}
                suppliers={suppliers || []}
            />
        </main>
    );
}
