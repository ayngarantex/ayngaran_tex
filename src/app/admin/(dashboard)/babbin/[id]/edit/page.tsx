import { notFound } from 'next/navigation';
import BabbinForm from '@/app/ui/babbin/babbin-form';
import { fetchLooms } from '@/app/api/node/looms';
import { fetchBabbinEntryById, fetchBabbinStockSummary } from '@/app/api/node/babbin';

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const [entry, looms, summary] = await Promise.all([
    fetchBabbinEntryById(params.id),
    fetchLooms('', 0),
    fetchBabbinStockSummary(),
  ]);

  if (!entry) {
    notFound();
  }

  return (
    <main className="w-full">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Edit Babbin / Yarn Entry</h1>
      <BabbinForm
        looms={looms || []}
        colorStocks={summary?.colorStocks || []}
        entry={entry}
      />
    </main>
  );
}
