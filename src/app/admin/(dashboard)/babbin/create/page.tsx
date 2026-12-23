import BabbinForm from '@/app/ui/babbin/babbin-form';
import { fetchLooms } from '@/app/api/node/looms';
import { fetchBabbinStockSummary } from '@/app/api/node/babbin';

export default async function Page() {
  const [looms, summary] = await Promise.all([
    fetchLooms('', 0),
    fetchBabbinStockSummary(),
  ]);

  return (
    <main className="w-full">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Add Babbin / Yarn Entry</h1>
      <BabbinForm looms={looms || []} colorStocks={summary?.colorStocks || []} />
    </main>
  );
}
