import { Suspense } from 'react';
import Pagination from '@/app/lib/pagination';
import Search from '@/app/ui/search';
import ListFilterBar from '@/app/ui/list-filter-bar';
import BabbinDashboard from '@/app/ui/babbin/babbin-dashboard';
import BabbinFilters from '@/app/ui/babbin/babbin-filters';
import BabbinTable from '@/app/ui/babbin/table';
import { pageLimit } from '@/app/lib/utils';
import {
  fetchBabbinEntries,
  fetchBabbinEntriesCount,
  fetchBabbinStockSummary,
} from '@/app/api/node/babbin';
import { fetchLooms } from '@/app/api/node/looms';

export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
    loomId?: string;
    itemType?: string;
    actionType?: string;
    color?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || '';
  const currentPage = Number(searchParams?.page) || 1;
  const loomId = searchParams?.loomId || '';
  const itemType = searchParams?.itemType || '';
  const actionType = searchParams?.actionType || '';
  const color = searchParams?.color || '';

  const [entries, entriesCount, summary, looms] = await Promise.all([
    fetchBabbinEntries({ query, page: currentPage, loomId, itemType, actionType, color }),
    fetchBabbinEntriesCount({ query, loomId, itemType, actionType, color }),
    fetchBabbinStockSummary(),
    fetchLooms('', 0),
  ]);

  const totalPages = Math.ceil(Number(entriesCount) / pageLimit);

  return (
    <div className="w-full space-y-5">
      <div className="flex w-full items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Babbin & Yarn Management ({entriesCount || 0})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track empty & full babbins in hand, color-wise stock, and loom-wise yarn balances
          </p>
        </div>
      </div>

      <Suspense fallback={<div className="h-40 rounded-xl bg-slate-100 animate-pulse" />}>
        <BabbinDashboard looms={looms || []} summary={summary} />
      </Suspense>

      <ListFilterBar
        search={<Search placeholder="Search by loom, color, or notes..." />}
        filters={<BabbinFilters looms={looms || []} />}
      />

      {totalPages > 1 && (
        <div className="flex w-full justify-center no-print">
          <Pagination totalPages={totalPages} />
        </div>
      )}

      <BabbinTable
        entries={entries || []}
        looms={looms || []}
        colorStocks={summary?.colorStocks || []}
        babbinColors={summary?.babbinColors || []}
      />

      {totalPages > 1 && (
        <div className="flex w-full justify-center no-print">
          <Pagination totalPages={totalPages} />
        </div>
      )}
    </div>
  );
}
