import Pagination from '@/app/lib/pagination';
import Search from '@/app/ui/search';
import ListFilterBar from '@/app/ui/list-filter-bar';
import { CreateInvoice, PrintInvoices, PrintInvoiceSelector, ExportInvoices, ExportGstr1, LumpSumPaymentModal } from '@/app/ui/invoices/buttons';
import Table from '@/app/ui/invoices/table';
import Financialyear from '@/app/lib/financialyear';
import InvoiceFilterModal from '@/app/ui/invoices/filter-modal';
import { formatCurrency, pageLimit, formatDateNew } from '@/app/lib/utils';
import { fetchInvoices, fetchInvoicesCount, fetchInvoiceTotal } from '@/app/api/node/invoice';
import { fetchAllProducts } from '@/app/api/node/product';
import { fetchCustomers } from '@/app/api/node/customers';

export default async function Page(props: {
  searchParams?: Promise<{
    query?: string;
    page?: string;
    startDate?: string;
    endDate?: string;
    billType?: string;
    orderBy?: string;
    print?: string;
    productId?: string;
    customerId?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || '';
  const productId = searchParams?.productId || '';
  const customerId = searchParams?.customerId || '';

  const startDate = searchParams?.startDate !== undefined ? searchParams.startDate : "";
  const endDate = searchParams?.endDate !== undefined ? searchParams.endDate : "";
  const billType = searchParams?.billType || '';
  const orderBy = searchParams?.orderBy || '';
  const currentPage = Number(searchParams?.page) || 1;
  const printMode = searchParams?.print === 'true';

  const [products, customers, invoiceTotalDetatils, invoices, invoicesCount]: any = await Promise.all([
    fetchAllProducts(),
    fetchCustomers("", 1, "", "", null, "", ""),
    fetchInvoiceTotal(query, startDate, endDate, billType, productId, customerId),
    fetchInvoices(query, currentPage, startDate, endDate, billType, orderBy, printMode ? null : undefined, productId, customerId),
    fetchInvoicesCount(query, startDate, endDate, billType, orderBy, productId, customerId),
  ]);
  const totalPages = Math.ceil(Number(invoicesCount) / pageLimit); //node query

  return (
    <div className="w-full">
      {printMode && (
        <>
          <style dangerouslySetInnerHTML={{
            __html: `
            .hidden-print-col { display: none !important; }
            body, html { overflow: auto !important; height: auto !important; background: white !important; }
            .flex-grow { padding: 2rem !important; }
            table { display: table !important; width: 100% !important; }
            .md\\:hidden { display: none !important; }
            tr { page-break-inside: avoid !important; }
            @media print {
              .no-print { display: none !important; }
              body, html, .flex, .flex-grow, main, div {
                display: block !important;
                overflow: visible !important;
                height: auto !important;
                position: static !important;
              }
            }
          ` }} />
          <PrintInvoiceSelector />
        </>
      )}
      <div className="flex w-full items-end justify-between no-print">
        <div className="flex flex-col">
          <h1 className="text-2xl font-bold text-gray-800">Invoices ({invoicesCount || 0})</h1>
          <p className="text-xs text-gray-500 mt-1 font-semibold bg-gray-100 border border-gray-200 px-2.5 py-0.5 rounded-md w-fit">
            Fetched Period: {startDate ? formatDateNew(startDate) : 'All'} to {endDate ? formatDateNew(endDate) : 'All'}
          </p>
        </div>
      </div>
      {printMode && (
        <div className="hidden print:block mb-6 border-b pb-4">
          <h1 className="text-3xl font-bold">Ayngaran Tex - Invoices List</h1>
          <p className="text-gray-600 mt-2">Total Invoices: {invoicesCount || 0}</p>
        </div>
      )}
      <ListFilterBar
        className="mt-4 md:mt-8"
        search={<Search placeholder="Search invoices..." />}
        filters={
          <>
            <Financialyear orderBy={true} />
            <InvoiceFilterModal products={products} customers={customers} />
          </>
        }
        actions={
          !printMode && (
            <>
              <div className="no-print">
                <ExportGstr1 />
              </div>
              <div className="no-print">
                <ExportInvoices query={query} billType={billType} orderBy={orderBy} />
              </div>
              <div className="no-print">
                <PrintInvoices query={query} startDate={startDate} endDate={endDate} billType={billType} orderBy={orderBy} />
              </div>
              <LumpSumPaymentModal customers={customers} buttonLabel="Lump-Sum Pay" />
              <CreateInvoice />
            </>
          )
        }
      />
      {!printMode && (
        <>
          <div className="w-full max-w-full overflow-x-auto px-4 py-4 mt-5 bg-blue-300 rounded-lg no-print">
            <div className="flex items-center justify-between gap-6 min-w-max md:min-w-0">
              <div className="flex flex-col shrink-0 no-print">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  Sold
                </span>
                <div className="text-lg md:text-xl font-bold text-blue-600 whitespace-nowrap">
                  {formatCurrency(invoiceTotalDetatils?.TotalInvoiceAmount || 0)}
                </div>
              </div>
              <div className="flex flex-col shrink-0">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  Received
                </span>
                <div className="text-lg md:text-xl font-bold text-blue-600 whitespace-nowrap">
                  {formatCurrency(Number(parseFloat(invoiceTotalDetatils?.TotalReceivedAmount || 0).toFixed(2)))}
                </div>
              </div>
              <div className="flex flex-col shrink-0">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  TDS
                </span>
                <div className="text-lg md:text-xl font-bold text-indigo-700 whitespace-nowrap">
                  {formatCurrency(Number(parseFloat(invoiceTotalDetatils?.TotalTdsAmount || 0).toFixed(2)))}
                </div>
              </div>
              <div className="flex flex-col shrink-0">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  Cancelled
                </span>
                <div className="text-lg md:text-xl font-bold text-red-600 whitespace-nowrap">
                  {formatCurrency(invoiceTotalDetatils?.TotalCancelledAmount || 0)}
                </div>
              </div>
              <div className="flex flex-col shrink-0">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  Credit Note
                </span>
                <div className="text-lg md:text-xl font-bold text-purple-700 whitespace-nowrap">
                  {formatCurrency(invoiceTotalDetatils?.TotalCreditNoteAmount || 0)}
                </div>
              </div>
              <div className="flex flex-col shrink-0">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  Pending
                </span>
                <div className="text-lg md:text-xl font-bold text-red-700 whitespace-nowrap">
                  {formatCurrency(
                    (invoiceTotalDetatils?.TotalBalanceAmount || 0) -
                    (invoiceTotalDetatils?.TotalCancelledAmount || 0) -
                    (invoiceTotalDetatils?.TotalUnallocatedCreditNoteAmount || 0)
                  )}
                </div>
              </div>
            </div>
          </div>
          {(productId || customerId) && (
            (() => {
              const selectedProduct = productId ? products.find((p: any) => String(p.Id) === String(productId)) : null;
              const selectedCustomer = customerId ? customers.find((c: any) => String(c.CustomerId) === String(customerId)) : null;
              if (!selectedProduct && !selectedCustomer) return null;
              return (
                <div className="flex flex-col gap-2 md:flex-row md:items-center justify-between px-6 py-4 mt-3 bg-blue-50 border border-blue-200 rounded-lg no-print">
                  <div className="flex flex-col gap-1">
                    {selectedProduct && (
                      <div className="text-sm font-semibold text-blue-800">
                        Filtered Product: <span className="font-bold text-blue-900">{selectedProduct.Name}</span>
                      </div>
                    )}
                    {selectedCustomer && (
                      <div className="text-sm font-semibold text-blue-800">
                        Filtered Customer: <span className="font-bold text-blue-900">{selectedCustomer.CustomerName}</span>
                      </div>
                    )}
                  </div>
                  {selectedProduct && (
                    <div className="flex items-center gap-2 self-start md:self-auto">
                      <span className="text-sm font-semibold text-blue-800">Total Quantity Sold:</span>
                      <span className="text-lg font-bold text-blue-900 bg-white px-3 py-1 rounded-md border border-blue-200 shadow-sm">
                        {invoiceTotalDetatils?.TotalProductQuantitySold || 0}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()
          )}
          <div className="mt-5 flex w-full justify-center no-print">
            <Pagination totalPages={totalPages} />
          </div>
        </>
      )}
      {/* <Suspense key={query + currentPage} fallback={<InvoicesTableSkeleton />}> */}
      <Table invoices={invoices || []} printMode={printMode} />
      {/* </Suspense> */}
      {!printMode && (
        <div className="mt-5 flex w-full justify-center no-print">
          <Pagination totalPages={totalPages} />
        </div>
      )}
    </div>
  );
}