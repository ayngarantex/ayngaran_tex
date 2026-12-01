import Table from '@/app/ui/beem/table';
import { fetchBeemDetails } from '@/app/lib/beem';
import { BeemDetails } from '@/app/ui/beem/buttons';

export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
    loomName: string
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || '';
  const loomName = searchParams?.loomName || '';
  const currentPage = Number(searchParams?.page) || 1;
  const { data: beems, sum } = await fetchBeemDetails(query, loomName, currentPage);

  return (
    <div className="w-full">
      <div className="flex w-full items-center justify-between">
        {/* ${lusitana.className} */}
        <h1 className={`text-2xl`}>Beem Details</h1>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
        <div className="border-emerald-200 rounded-2xl border p-4 bg-emerald-50 shadow-xs">
          <p className="text-lg sm:text-xl font-bold text-emerald-700">New : {sum.Loaded}</p>
        </div>
        <div className="border-blue-200 rounded-2xl border p-4 bg-blue-50 shadow-xs">
          <p className="text-lg sm:text-xl font-bold text-blue-700">Running : {sum.Running}</p>
        </div>
        <div className="border-red-200 rounded-2xl border p-4 bg-red-50 shadow-xs">
          <p className="text-lg sm:text-xl font-bold text-red-700">Empty : {sum.Empty}</p>
        </div>
        <div className="border-amber-200 rounded-2xl border p-4 bg-amber-50 shadow-xs">
          <p className="text-lg sm:text-xl font-bold text-amber-700">Total : {sum.Loaded + sum.Running + sum.Empty}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 md:mt-8">
        <BeemDetails />
      </div>
      <Table beems={beems || []} />
      {/* </Suspense> */}
      {/* <div className="mt-5 flex w-full justify-center">
        <Pagination totalPages={totalPages} />
      </div> */}
    </div >
  );
}