import Pagination from '@/app/lib/pagination';
import WarpSummaryTable from '@/app/ui/warp/summary-table';
import Search from '@/app/ui/search';
import Financialyear from '@/app/lib/financialyear';
import ListFilterBar from '@/app/ui/list-filter-bar';
import { pageLimit } from '@/app/lib/utils';
import { fetchWarpSummary, fetchWarpSummaryCount } from '@/app/api/node/warp';
import { fetchLooms } from '@/app/api/node/looms';
import { fetchSizing } from '@/app/api/node/sizing';
import Link from 'next/link';

export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
    startDate?: string;
    endDate?: string;
    billType?: string;
    orderBy?: string;
    loomName?: string;
    loomId?: string;
    loomStatus?: string;
    warpStatus?: string;
    sizingId?: string;
    sortBy?: string;
    sortOrder?: string;
    view?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || '';
  const loomId = searchParams?.loomId || '';
  const loomStatus = searchParams?.loomStatus || '';
  const warpStatus = searchParams?.warpStatus || '';
  const sizingId = searchParams?.sizingId || '';
  const sortBy = searchParams?.sortBy || '';
  const sortOrder = searchParams?.sortOrder || '';
  const currentPage = Number(searchParams?.page) || 1;
  const view = searchParams?.view || 'summary';

  const sizingList = await fetchSizing("", 0, "", "", "", "");
  const looms = await fetchLooms("loom", 0);

  let summary: any[] = [];
  let totalCount = 0;

  totalCount = await fetchWarpSummaryCount(query, loomId, sizingId, warpStatus);
  summary = await fetchWarpSummary(query, loomId, sizingId, currentPage, warpStatus, sortBy, sortOrder);

  const totalPages = Math.ceil(Number(totalCount) / pageLimit);

  return (
    <div className="w-full">
      <div className="flex flex-wrap gap-3 w-full items-center justify-between border-b border-gray-200 pb-4">
        <h1 className="text-2xl font-bold text-gray-800">Warps ({totalCount || 0})</h1>
        <div className="flex gap-2">
          <Link
            href="/admin/loom-wages"
            className="px-4 py-2 rounded-lg text-sm font-bold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm flex items-center gap-1"
          >
            Loom Wages
          </Link>
        </div>
      </div>
      <ListFilterBar
        className="mt-4 md:mt-8"
        search={<Search placeholder="Search warp..." />}
        filters={
          <Financialyear
            hideYear={true}
            orderBy={false}
            LoomsFetch={true}
            LoomStatus={view === 'list'}
            warpStatus={true}
            looms={looms}
            sizing={true}
            sizingList={sizingList}
          />
        }
      />

      <WarpSummaryTable summary={summary} />

      <div className="mt-5 flex w-full justify-center">
        <Pagination totalPages={totalPages} />
      </div>
    </div>
  );
}