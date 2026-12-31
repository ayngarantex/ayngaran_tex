'use client'
import { useRef, useState } from 'react';
import { formatCurrency, formatDate, formatDateNew, getFinancialYearShortNew } from '@/app/lib/utils';
import { downloadBlobFile } from '@/app/lib/download';
import InvoiceStatus from '@/app/ui/invoices/status';
import { Button } from '@/app/ui/common/button';
import Link from 'next/link';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { useSearchParams } from 'next/navigation';

export default function LedgerInvoicePayment({ customer, invoices, payments, startDate, endDate }: { customer: any, invoices: any[], payments: any[], startDate: string, endDate: string }) {
    const searchParams = useSearchParams();
    const isPrintMode = searchParams.get('print') === 'true';
    const filterTypeParam = searchParams.get('filterType') as 'all' | 'debit' | 'credit';

    const [printOption, setPrintOption] = useState(isPrintMode);
    const [hoverInvoiceId, setHoverInvoiceId] = useState<number | null>(null);
    const [invoiceDetails, setInvoiceDetails] = useState<any[]>([]);
    const [filterType, setFilterType] = useState<'all' | 'debit' | 'credit'>(filterTypeParam || 'all');
    const [downloading, setDownloading] = useState(false);

    const printRef = useRef<HTMLDivElement>(null);
    const cusData = Array.isArray(customer) ? customer[0] : customer;

    const handlePrint = () => {
        if (!printRef.current) return;
        const printContents = printRef.current.innerHTML;
        const originalContents = document.body.innerHTML;
        document.body.innerHTML = printContents;
        window.print();
        document.body.innerHTML = originalContents;
        setPrintOption(false);
        window.location.reload();
    };

    const handleDownloadPdf = async () => {
        setDownloading(true);
        try {
            const params = new URLSearchParams();
            if (startDate) params.set('startDate', startDate);
            if (endDate) params.set('endDate', endDate);
            if (filterType) params.set('filterType', filterType);
            const billType = searchParams.get('billType');
            if (billType) params.set('billType', billType);

            const response = await fetch(`/api/customers/${cusData.CustomerId}/pdf?${params.toString()}`);
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                console.error("PDF server generation error:", errData);
                alert(`Server PDF generation issue (${errData.details || errData.error || 'Server error'}). Opening print view so you can save as PDF directly.`);
                setPrintOption(true);
                setTimeout(() => {
                    handlePrint();
                }, 150);
                return;
            }

            const blob = await response.blob();
            const fileName = `ledger_customer_${cusData?.CustomerName ? cusData.CustomerName.replace(/\s+/g, '_') : 'customer'}.pdf`;
            await downloadBlobFile(blob, fileName);
        } catch (err: any) {
            console.error("Download PDF error:", err);
            alert("Unable to download PDF from server. Opening print view so you can save as PDF directly.");
            setPrintOption(true);
            setTimeout(() => {
                handlePrint();
            }, 150);
        } finally {
            setDownloading(false);
        }
    };

    const handleMouseEnter = (InvoiceId: number, invoiceDetails: any) => {
        setHoverInvoiceId(InvoiceId);
        setInvoiceDetails(invoiceDetails);
    };

    const handleMouseLeave = () => {
        setHoverInvoiceId(null);
        setInvoiceDetails([]);
    };

    // Calculate totals
    const isCreditNoteFn = (inv: any) =>
        ['credit note', 'credit_note', 'creditnote'].includes(
            String(inv?.InvoiceType || '').trim().toLowerCase()
        );
    const nonCreditNoteInvoices = invoices.filter((inv) => !isCreditNoteFn(inv));
    const creditNoteInvoices = invoices.filter((inv) => isCreditNoteFn(inv) && inv.IsCancel !== 1);
    const totalPurchased = nonCreditNoteInvoices.reduce((sum, item) => sum + (Number(item?.InvoiceAmount) || 0), 0);
    const totalTds = nonCreditNoteInvoices.reduce((sum, item) => sum + Number(item?.Tds || 0), 0);
    const totalCreditNote = creditNoteInvoices.reduce((sum, item) => sum + (Number(item?.InvoiceAmount) || 0), 0);
    const totalPaid = payments.reduce((sum, item) => sum + item.TotalPaid, 0);
    const closingBalanceAmount = totalPurchased - totalTds - totalCreditNote - totalPaid;

    // Merge and chronologically sort invoices and payments
    const combinedItems = [
        ...invoices.map((inv) => ({
            date: new Date(inv.InvoiceDate),
            dateStr: inv.InvoiceDate,
            type: 'Invoice',
            refId: `invoice_${inv.InvoiceId}`,
            data: inv,
            grossAmount: isCreditNoteFn(inv) ? 0 : (Number(inv.InvoiceAmount) || 0),
            tdsAmount: Number(inv.Tds || 0),
            debit: isCreditNoteFn(inv) ? 0 : ((Number(inv.InvoiceAmount) || 0) - Number(inv.Tds || 0)),
            credit: isCreditNoteFn(inv) ? (Number(inv.InvoiceAmount) || 0) : 0,
        })),
        ...payments.map((pay) => ({
            date: new Date(pay.Date),
            dateStr: pay.Date,
            type: 'Payment',
            refId: `payment_${pay.Date}_${pay.BillType}`,
            data: pay,
            grossAmount: 0,
            tdsAmount: 0,
            debit: 0,
            credit: pay.TotalPaid,
        }))
    ];

    combinedItems.sort((a, b) => {
        const timeDiff = a.date.getTime() - b.date.getTime();
        if (timeDiff !== 0) return timeDiff;
        // Invoices first on the same date
        if (a.type === 'Invoice' && b.type === 'Payment') return -1;
        if (a.type === 'Payment' && b.type === 'Invoice') return 1;
        return 0;
    });

    // Compute running balance
    let runningBalance = 0;
    const ledgerRows = combinedItems.map((item) => {
        if (item.type === 'Invoice') {
            const isCreditNote = isCreditNoteFn(item.data);
            const isCancel = item.data.IsCancel === 1;
            if (!isCancel) {
                runningBalance += isCreditNote ? -(Number(item.data.InvoiceAmount) || 0) : item.debit;
            }
        } else {
            runningBalance -= item.credit;
        }
        return {
            ...item,
            balance: runningBalance,
        };
    });

    const filteredRows = ledgerRows.filter((item) => {
        if (filterType === 'all') return true;
        if (filterType === 'debit') return item.type === 'Invoice';
        if (filterType === 'credit') return item.type === 'Payment';
        return true;
    });

    // For multi-page printing, paginate rows: Page 1 fits 16 rows, other pages fit 14
    const pages: any[][] = [];
    if (printOption) {
        let currentPageRows: any[] = [];
        const isSinglePage = filteredRows.length <= 14;
        filteredRows.forEach((row, idx) => {
            currentPageRows.push(row);
            const limit = isSinglePage ? 14 : (pages.length === 0 ? 14 : 14);
            if (currentPageRows.length === limit || idx === filteredRows.length - 1) {
                pages.push(currentPageRows);
                currentPageRows = [];
            }
        });
    }

    return (
        <div>
            <div className='flex justify-between items-center no-print mt-6'>
                <div className="flex items-center gap-3">
                    <label className="text-sm font-medium text-gray-700">Filter Type:</label>
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value as 'all' | 'debit' | 'credit')}
                        className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 h-10"
                    >
                        <option value="all">Show All</option>
                        <option value="debit">Debit Only (Invoices)</option>
                        <option value="credit">Credit Only (Payments)</option>
                    </select>
                </div>
                <div className="flex gap-2">
                    <Button type="button" color={'blue'} onClick={
                        () => {
                            setPrintOption(true)
                            setTimeout(() => {
                                handlePrint()
                            }, 100);
                        }
                    }>
                        Print
                    </Button>
                    <Button
                        type="button"
                        color="blue"
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="flex items-center gap-2"
                    >
                        <div className='flex'>
                            {downloading ? (
                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent ml-2" />
                            ) : (
                                <ArrowDownTrayIcon className="w-5" />
                            )}
                            Download PDF
                        </div>
                    </Button>
                </div>
            </div>

            <div className={`flex flex-col w-full mt-6 p-2 md:p-6 justify-between gap-6 print:mt-0 print:p-0 print:gap-0 ${printOption ? 'print-layout' : ''}`} ref={printRef} >
                {printOption && (
                    <>
                        <style dangerouslySetInnerHTML={{
                            __html: `
                                @media print {
                                    * {
                                        color: #000000 !important;
                                        border-color: #c0c0c0 !important;
                                    }
                                    .bg-blue-50, .bg-blue-100, .bg-red-100, .bg-red-300, .bg-green-200 {
                                        background-color: transparent !important;
                                    }
                                    .break-before-page {
                                        page-break-before: always !important;
                                        break-before: page !important;
                                    }
                                }
                            `
                        }} />
                        <div className='flex flex-wrap w-full border-b mb-3'>
                            <div className="w-1/3">
                                <label className="text-sm font-bold text-gray-500">
                                    Customer Name
                                </label>
                                <div className="mt-1 text-lg font-semibold text-gray-800">
                                    {cusData?.CustomerName}
                                </div>
                            </div>
                            {cusData?.GstNumber && (
                                <div className="w-1/3 pl-8">
                                    <label className="text-sm font-bold text-gray-500">
                                        GST Number
                                    </label>
                                    <div className="mt-1 text-lg font-semibold text-gray-800">
                                        {cusData?.GstNumber}
                                    </div>
                                </div>
                            )}
                            <div className="w-1/3">
                                <label className="text-sm font-bold text-gray-500">
                                    Ledger Date
                                </label>
                                <div className="mt-1 text-lg font-semibold text-gray-800">
                                    {formatDate(startDate)} - {formatDate(endDate)}
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap justify-between bg-blue-50 mb-4 p-3 border-b rounded-md">
                            <div className="text-blue-600 font-bold text-md">
                                Purchased: {formatCurrency(totalPurchased)}
                            </div>
                            <div className="text-indigo-600 font-bold text-md pl-4">
                                TDS: {formatCurrency(totalTds)}
                            </div>
                            <div className="text-purple-600 font-bold text-md pl-4">
                                Credit Note: {formatCurrency(totalCreditNote)}
                            </div>
                            <div className="text-blue-600 font-bold text-md pl-4">
                                Paid: {formatCurrency(totalPaid)}
                            </div>
                            <div className="text-red-600 font-bold text-md pl-4">
                                Balance: {formatCurrency(closingBalanceAmount)}
                            </div>
                        </div>
                    </>
                )}

                <div className="w-full">
                    {printOption ? (
                        /* Print layout: Render separated tables per page with carried forward values */
                        pages.map((pageRows, pageIdx) => {
                            const isFirstPage = pageIdx === 0;
                            const isLastPage = pageIdx === pages.length - 1;

                            const pageGross = pageRows.reduce((sum, r) => sum + (r.type === 'Invoice' ? (r.grossAmount || 0) : 0), 0);
                            const pageTds = pageRows.reduce((sum, r) => sum + (r.type === 'Invoice' ? (r.tdsAmount || 0) : 0), 0);
                            const pageCredit = pageRows.reduce((sum, r) => sum + r.credit, 0);
                            const openingBalance = isFirstPage ? 0 : pages[pageIdx - 1][pages[pageIdx - 1].length - 1].balance;
                            const closingBalance = pageRows[pageRows.length - 1].balance;

                            return (
                                <div key={pageIdx} className={`w-full ${pageIdx > 0 ? 'break-before-page mt-8' : ''}`}>
                                    {pageIdx > 0 && (
                                        <div className="flex justify-between border-b pb-2 mb-4 text-xs font-bold text-gray-500 uppercase">
                                            <span>Ledger Statement: {cusData?.CustomerName}</span>
                                            <span>Page {pageIdx + 1} of {pages.length}</span>
                                        </div>
                                    )}
                                    <div className="rounded-lg bg-blue-50 p-2 md:pt-0 overflow-x-auto w-full mb-6">
                                        <table className="min-w-full text-gray-900 table-fixed">
                                            <thead className="rounded-lg text-left text-sm font-normal">
                                                <tr className='font-bold text-gray-700 border-b border-gray-200'>
                                                    <th scope="col" style={{ width: '105px' }} className="px-3 py-4 font-bold">Date</th>
                                                    <th scope="col" className="px-3 py-4 font-bold">Details</th>
                                                    <th scope="col" style={{ width: '115px' }} className="px-3 py-4 font-bold text-right">Invoice</th>
                                                    <th scope="col" style={{ width: '95px' }} className="px-3 py-4 font-bold text-right">TDS</th>
                                                    <th scope="col" style={{ width: '115px' }} className="px-3 py-4 font-bold text-right">Payment</th>
                                                    <th scope="col" style={{ width: '125px' }} className="px-3 py-4 font-bold text-right">Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white">
                                                {!isFirstPage && (
                                                    <tr className="bg-gray-50 text-xs italic text-gray-600 border-b">
                                                        <td className="px-3 py-2"></td>
                                                        <td className="px-3 py-2 font-medium">Balance Brought Forward (b/f)</td>
                                                        <td className="px-3 py-2 text-right">-</td>
                                                        <td className="px-3 py-2 text-right">-</td>
                                                        <td className="px-3 py-2 text-right">-</td>
                                                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(openingBalance)}</td>
                                                    </tr>
                                                )}

                                                {pageRows.map((item: any, index: number) => {
                                                    const isInvoice = item.type === 'Invoice';
                                                    const isCreditNote = isInvoice && item.data.InvoiceType === 'Credit Note';
                                                    const isCancel = isInvoice && item.data.IsCancel === 1;

                                                    let rowBg = 'bg-white';
                                                    if (isCancel) rowBg = 'bg-red-100 border-red-500';
                                                    else if (isCreditNote) rowBg = 'bg-red-300 border-red-500';
                                                    else if (item.type === 'Payment') rowBg = 'bg-green-200 border-green-500';

                                                    return (
                                                        <tr key={item.refId} className={`w-full border-b py-4 text-sm last-of-type:border-none ${rowBg}`}>
                                                            <td className="whitespace-nowrap px-3 py-3">{formatDateNew(item.dateStr)}</td>
                                                            <td className="px-3 py-3 relative">
                                                                {isInvoice ? (
                                                                    <div>
                                                                        <div className="flex items-center">
                                                                            <span className="font-semibold text-gray-800">
                                                                                {new Date(item.data.InvoiceDate) > new Date('2026-03-31') || item.data.InvoiceType === 'Credit Note' ? (
                                                                                    <>
                                                                                        {item.data.BillType === 'gst' && `${getFinancialYearShortNew(item.data.InvoiceDate)}/${item.data.InvoiceType === 'Credit Note' ? 'AT-C' : 'AT'}/`}
                                                                                        {item.data?.InvoiceNumber.toString().padStart(2, '0')}
                                                                                        {isCreditNote ? ' (Debit)' : ''}
                                                                                    </>
                                                                                ) : (
                                                                                    <>{item.data.BillType === 'gst' ? 'GST' : 'DC'} - {item.data?.InvoiceNumber}</>
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                        {item.data.DeliveryNote && <div className="text-xs text-gray-500 mt-0.5">{item.data.DeliveryNote}</div>}
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-sm font-medium text-gray-700">
                                                                        Payment Received
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="whitespace-nowrap px-3 py-3 text-right">
                                                                {isInvoice && item.grossAmount ? (
                                                                    <div>
                                                                        <div>{formatCurrency(item.grossAmount)}</div>
                                                                        {Number(item.data?.CreditNoteAmount || 0) > 0 && (
                                                                            <div className="text-[11px] font-semibold text-purple-700">
                                                                                CN Applied: -{formatCurrency(Number(item.data.CreditNoteAmount))}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ) : "-"}
                                                            </td>
                                                            <td className="whitespace-nowrap px-3 py-3 text-right text-indigo-700 font-medium">{isInvoice && item.tdsAmount ? formatCurrency(item.tdsAmount) : "-"}</td>
                                                            <td className="whitespace-nowrap px-3 py-3 text-right text-emerald-700 font-medium">{item.credit ? formatCurrency(item.credit) : "-"}</td>
                                                            <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{formatCurrency(item.balance)}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="border-t-2 border-gray-300 font-bold bg-blue-50/50">
                                                {isLastPage ? (
                                                    <tr className="text-sm text-gray-800 border-t border-gray-300">
                                                        <td className="px-3 py-3">Grand Total</td>
                                                        <td className="px-3 py-3 text-xs italic text-gray-500">
                                                            Closing Balance
                                                        </td>
                                                        <td className="px-3 py-3 text-right">
                                                            {formatCurrency(filteredRows.reduce((sum, r) => sum + (r.type === 'Invoice' ? (r.grossAmount || 0) : 0), 0))}
                                                        </td>
                                                        <td className="px-3 py-3 text-right text-indigo-800">
                                                            {formatCurrency(filteredRows.reduce((sum, r) => sum + (r.type === 'Invoice' ? (r.tdsAmount || 0) : 0), 0))}
                                                        </td>
                                                        <td className="px-3 py-3 text-right text-emerald-800">
                                                            {formatCurrency(filteredRows.reduce((sum, r) => sum + r.credit, 0))}
                                                        </td>
                                                        <td className="px-3 py-3 text-right text-red-800">
                                                            {formatCurrency(filteredRows[filteredRows.length - 1]?.balance || 0)}
                                                        </td>
                                                    </tr>
                                                ) :
                                                    <tr className="text-sm text-gray-800">
                                                        <td className="px-3 py-3">Page Total</td>
                                                        <td className="px-3 py-3 text-xs italic text-gray-500">
                                                            Balance Carried Forward (c/f)
                                                        </td>
                                                        <td className="px-3 py-3 text-right">{formatCurrency(pageGross)}</td>
                                                        <td className="px-3 py-3 text-right text-indigo-800">{formatCurrency(pageTds)}</td>
                                                        <td className="px-3 py-3 text-right text-emerald-800">{formatCurrency(pageCredit)}</td>
                                                        <td className="px-3 py-3 text-right text-red-800">{formatCurrency(closingBalance)}</td>
                                                    </tr>
                                                }
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        /* Default screen layout: Render a single continuous scrollable table */
                        <>
                            <div className="flex w-full items-center justify-between">
                                <h1 className="text-2xl font-semibold text-gray-800">Statement of Account (Ledger)</h1>
                            </div>
                            <div className="mt-6">
                                <div className="rounded-lg bg-blue-50 p-2 md:pt-0 overflow-x-auto w-full">
                                    <table className="min-w-full text-gray-900 table-fixed">
                                        <thead className="rounded-lg text-left text-sm font-normal">
                                            <tr className='font-bold text-gray-700 border-b border-gray-200'>
                                                <th scope="col" style={{ width: '105px' }} className="px-4 py-5 font-bold">Date</th>
                                                <th scope="col" className="px-3 py-5 font-bold">Details</th>
                                                <th scope="col" style={{ width: '120px' }} className="px-3 py-5 font-bold text-right">Invoice</th>
                                                <th scope="col" style={{ width: '105px' }} className="px-3 py-5 font-bold text-right">TDS</th>
                                                <th scope="col" style={{ width: '120px' }} className="px-3 py-5 font-bold text-right">Payment</th>
                                                <th scope="col" style={{ width: '130px' }} className="px-3 py-5 font-bold text-right">Balance</th>
                                                <th scope="col" style={{ width: '105px' }} className="px-3 py-5 font-bold text-left">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white">
                                            {filteredRows.map((item: any, index: number) => {
                                                const isInvoice = item.type === 'Invoice';
                                                const isCreditNote = isInvoice && item.data.InvoiceType === 'Credit Note';
                                                const isCancel = isInvoice && item.data.IsCancel === 1;

                                                let rowBg = 'bg-white';
                                                if (isCancel) rowBg = 'bg-red-100 border-red-500';
                                                else if (isCreditNote) rowBg = 'bg-red-300 border-red-500';
                                                else if (item.type === 'Payment') rowBg = 'bg-green-200 border-green-500';

                                                return (
                                                    <tr key={item.refId} className={`w-full border-b py-4 text-sm last-of-type:border-none ${rowBg}`}>
                                                        {/* Date */}
                                                        <td className="whitespace-nowrap px-4 py-4">{formatDateNew(item.dateStr)}</td>

                                                        {/* Details */}
                                                        <td className="px-3 py-4 relative">
                                                            {isInvoice ? (
                                                                <div>
                                                                    <div className="flex items-center"
                                                                        onMouseEnter={() => handleMouseEnter(item.data.InvoiceId, item.data.invoice_details)}
                                                                        onMouseLeave={handleMouseLeave}
                                                                    >
                                                                        <Link className='text-blue-600 font-semibold hover:underline' href={`/admin/invoices/${item.data.InvoiceId}/edit`}>
                                                                            {new Date(item.data.InvoiceDate) > new Date('2026-03-31') || item.data.InvoiceType === 'Credit Note' ? (
                                                                                <>
                                                                                    {item.data.BillType === 'gst' && (
                                                                                        <span>
                                                                                            {getFinancialYearShortNew(item.data.InvoiceDate)}/
                                                                                            {item.data.InvoiceType === 'Credit Note' ? 'AT-C' : 'AT'}
                                                                                            /
                                                                                        </span>
                                                                                    )}
                                                                                    {item.data?.InvoiceNumber.toString().padStart(2, '0')}
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <span>{item.data.BillType === 'gst' ? 'GST' : 'DC'} - </span>
                                                                                    {item.data?.InvoiceNumber}
                                                                                </>
                                                                            )}
                                                                        </Link>
                                                                    </div>
                                                                    {item.data.DeliveryNote && <div className="text-xs text-gray-500 mt-0.5">{item.data.DeliveryNote}</div>}
                                                                    {Number(hoverInvoiceId) === Number(item.data.InvoiceId) && (
                                                                        <div className="absolute mt-2 w-80 border-2 border-gray-200 rounded-lg bg-white shadow-lg p-3 z-50 overflow-y-auto left-4">
                                                                            <p className="text-center text-sm font-semibold mb-2 text-gray-700">Purchase Details</p>
                                                                            {invoiceDetails.length === 0 ? (
                                                                                <p className="text-xs text-gray-400">Loading...</p>
                                                                            ) : (
                                                                                <ul className="text-xs space-y-1 text-gray-600">
                                                                                    <li key={'hover_' + index} className="pb-1 border-b border-gray-200 mb-1 flex font-semibold text-gray-800">
                                                                                        <span className="w-1/2 pr-2">Name</span>
                                                                                        <span className="w-1/6 pr-2">Qty</span>
                                                                                        <span className="w-1/6 pr-2">Price</span>
                                                                                        <span className="w-1/6">Total</span>
                                                                                    </li>
                                                                                    {invoiceDetails.map((invDetail: any, idx: number) => (
                                                                                        <li key={idx} className="pb-1 border-b border-gray-200 mb-1 flex">
                                                                                            <span className="w-1/2 pr-2 truncate">{invDetail?.products?.Name}</span>
                                                                                            <span className="w-1/6 pr-2">{invDetail?.Quantity}</span>
                                                                                            <span className="w-1/6 pr-2">{parseFloat(invDetail.Price || 0).toFixed(2)}</span>
                                                                                            <span className="w-1/6">{(parseFloat(invDetail.Price || 0) * Number(invDetail.Quantity || 0)).toFixed(2)}</span>
                                                                                        </li>
                                                                                    ))}
                                                                                </ul>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div className="text-sm font-medium text-gray-700">
                                                                    Payment Received {item.data?.InvoiceNumber?.length ? `(Bill: ${item.data.InvoiceNumber.join(', ')})` : ''}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Gross Invoice */}
                                                        <td className="whitespace-nowrap px-3 py-4 text-right">
                                                            {isInvoice && item.grossAmount ? (
                                                                <div>
                                                                    <div>{formatCurrency(item.grossAmount)}</div>
                                                                    {Number(item.data?.CreditNoteAmount || 0) > 0 && (
                                                                        <div className="text-[11px] font-semibold text-purple-700">
                                                                            CN Applied: -{formatCurrency(Number(item.data.CreditNoteAmount))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ) : "-"}
                                                        </td>

                                                        {/* TDS */}
                                                        <td className="whitespace-nowrap px-3 py-4 text-right text-indigo-700 font-medium">{isInvoice && item.tdsAmount ? formatCurrency(item.tdsAmount) : "-"}</td>

                                                        {/* Payment */}
                                                        <td className="whitespace-nowrap px-3 py-4 text-right text-emerald-700 font-medium">{item.credit ? formatCurrency(item.credit) : "-"}</td>

                                                        {/* Balance */}
                                                        <td className="whitespace-nowrap px-3 py-4 text-right font-semibold">{formatCurrency(item.balance)}</td>

                                                        {/* Status */}
                                                        <td className="whitespace-nowrap px-3 py-4">
                                                            {isCreditNote ?
                                                                <span className="text-xs text-red-700 font-semibold bg-red-100 px-2.5 py-1 rounded">CN</span>
                                                                : isInvoice ? (
                                                                    <InvoiceStatus
                                                                        ReceivedAmount={item.data?.ReceivedAmount || 0}
                                                                        BalanceAmount={item.data?.BalanceAmount || 0}
                                                                        InvoiceAmount={item.data?.InvoiceAmount || 0}
                                                                        InvoiceDate={item.data?.InvoiceDate}
                                                                        IsCancel={item.data?.IsCancel}
                                                                    />
                                                                ) : (
                                                                    <span className="text-xs text-green-700 font-semibold bg-green-100 px-2.5 py-1 rounded">Received</span>
                                                                )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot className="border-t-2 border-gray-300 font-bold bg-blue-50/50">
                                            <tr className="text-sm text-gray-800">
                                                <td className="px-4 py-4">Total</td>
                                                <td className="px-3 py-4"></td>
                                                <td className="px-3 py-4 text-right">{formatCurrency(totalPurchased)}</td>
                                                <td className="px-3 py-4 text-right text-indigo-800">{formatCurrency(totalTds)}</td>
                                                <td className="px-3 py-4 text-right text-emerald-800">{formatCurrency(totalPaid + totalCreditNote)}</td>
                                                <td className="px-3 py-4 text-right text-red-800">{formatCurrency(closingBalanceAmount)}</td>
                                                <td className="px-3 py-4"></td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}

                    {!printOption && (
                        <div className="mt-6">
                            <div className="inline-block min-w-full align-middle">
                                <div className="rounded-lg bg-blue-50 p-6 flex flex-wrap gap-12 justify-start">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-500">
                                            Total Purchased
                                        </label>
                                        <div className="mt-1 text-2xl font-semibold text-blue-600">
                                            {formatCurrency(totalPurchased)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-500">
                                            Total TDS
                                        </label>
                                        <div className="mt-1 text-2xl font-semibold text-indigo-600">
                                            {formatCurrency(totalTds)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-500">
                                            Credit Note
                                        </label>
                                        <div className="mt-1 text-2xl font-semibold text-purple-600">
                                            {formatCurrency(totalCreditNote)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-500">
                                            Total Paid
                                        </label>
                                        <div className="mt-1 text-2xl font-semibold text-blue-600">
                                            {formatCurrency(totalPaid)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-500">
                                            Closing Balance
                                        </label>
                                        <div className="mt-1 text-2xl font-semibold text-red-600">
                                            {formatCurrency(closingBalanceAmount)}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}