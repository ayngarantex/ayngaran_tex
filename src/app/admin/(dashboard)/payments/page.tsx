import Search from '@/app/ui/search';
import ListFilterBar from '@/app/ui/list-filter-bar';
import Table from '@/app/ui/payments/table';
import Pagination from '@/app/lib/pagination';
import { fetchPaymentCount } from '@/app/api/node/payment';
import { fetchLooms } from '@/app/api/node/looms';
import LoomLumpSumPaymentModal from '@/app/ui/loom-wages/loom-lump-sum-payment-modal';
import FoldingLumpSumPaymentModal from '@/app/ui/folding/folding-lump-sum-payment-modal';
import Financialyear from '@/app/lib/financialyear';
import Link from 'next/link';

const pageLimit = 50;

export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
    startDate: string;
    endDate: string;
    type?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || '';
  const currentPage = Number(searchParams?.page) || 1;
  const startDate = searchParams?.startDate || '';
  const endDate = searchParams?.endDate || '';
  const type = searchParams?.type || 'invoice';
  const totalCount = await fetchPaymentCount(query, startDate, endDate, type);
  const totalPages = Math.ceil(Number(totalCount) / 50);

  const looms = (type === 'loom' || type === 'folding') ? await fetchLooms('', 0) : [];

  return (
    <div className="w-full">
      <div className="flex w-full items-center justify-between">
        <h1 className={`text-2xl`}>Payments ({totalCount})</h1>
      </div>

      {/* Tabs navigation */}
      <div className="flex overflow-x-auto whitespace-nowrap gap-6 border-b border-slate-200 mt-6 mb-6">
        <Link
          href={`/admin/payments?type=invoice&startDate=${startDate}&endDate=${endDate}`}
          className={`py-3 px-1 border-b-2 text-sm font-medium transition-all duration-150 ${type === 'invoice'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
        >
          Customer Payments
        </Link>
        <Link
          href={`/admin/payments?type=sizing&startDate=${startDate}&endDate=${endDate}`}
          className={`py-3 px-1 border-b-2 text-sm font-medium transition-all duration-150 ${type === 'sizing'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
        >
          Sizing Payments
        </Link>
        <Link
          href={`/admin/payments?type=yarn&startDate=${startDate}&endDate=${endDate}`}
          className={`py-3 px-1 border-b-2 text-sm font-medium transition-all duration-150 ${type === 'yarn'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
        >
          Yarn Payments
        </Link>
        <Link
          href={`/admin/payments?type=loom&startDate=${startDate}&endDate=${endDate}`}
          className={`py-3 px-1 border-b-2 text-sm font-medium transition-all duration-150 ${type === 'loom'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
        >
          Loom Payments
        </Link>
        <Link
          href={`/admin/payments?type=folding&startDate=${startDate}&endDate=${endDate}`}
          className={`py-3 px-1 border-b-2 text-sm font-medium transition-all duration-150 ${type === 'folding'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
        >
          Folding Payments
        </Link>
      </div>

      <ListFilterBar
        className="mt-4 md:mt-8"
        search={<Search placeholder="Search payments..." />}
        filters={<Financialyear hideBillType={true} />}
        actions={
          (type === 'loom' || type === 'folding') ? (
            <>
              {type === 'loom' && <LoomLumpSumPaymentModal looms={looms || []} />}
              {type === 'folding' && <FoldingLumpSumPaymentModal looms={looms || []} />}
            </>
          ) : undefined
        }
      />
      <Table query={query} currentPage={currentPage} pageLimit={pageLimit} startDate={startDate} endDate={endDate} type={type} />

      <div className="mt-5 flex w-full justify-center">
        <Pagination totalPages={totalPages} />
      </div>
    </div>
  );
}
