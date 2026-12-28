'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PrintInvoice, UpdateInvoice, DeleteInvoice, DownloadInvoice, PayInvoice } from '@/app/ui/invoices/buttons';
import { formatCurrency, formatDateNew, getFinancialYearShortNew, invoiceTypeOptions } from '@/app/lib/utils';
import InvoiceStatus from './status';
import Link from 'next/link';

interface PopoverPos {
    left: number;
    top?: number;
    bottom?: number;
}

const getPopoverPos = (el: HTMLElement, widthPx: number): PopoverPos => {
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 260 && rect.top > spaceBelow;
    return {
        left: Math.max(12, Math.min(rect.left, window.innerWidth - widthPx - 12)),
        top: openUpward ? undefined : rect.bottom + 4,
        bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
    };
};

export default function TableInvoiceDetails({
    invoices,
    printMode
}: {
    invoices: any;
    printMode: any;
}) {
    const [hoverInvoiceId, setHoverInvoiceId] = useState<number | null>(null);
    const [invoiceDetails, setInvoiceDetails] = useState<any[]>([]);
    const [hoverInvoicePos, setHoverInvoicePos] = useState<PopoverPos | null>(null);
    const [hoverPaymentId, setHoverPaymentId] = useState<number | null>(null);
    const [hoverPaymentPos, setHoverPaymentPos] = useState<PopoverPos | null>(null);

    const handleMouseEnter = (InvoiceId: number, invoiceDetails: any, el: HTMLElement) => {
        setHoverInvoiceId(InvoiceId);
        setInvoiceDetails(invoiceDetails);
        setHoverInvoicePos(getPopoverPos(el, 480));
    };

    const handleMouseLeave = () => {
        setHoverInvoiceId(null);
        setInvoiceDetails([]);
        setHoverInvoicePos(null);
    };

    const handlePaymentMouseEnter = (InvoiceId: number, el: HTMLElement) => {
        setHoverPaymentId(InvoiceId);
        setHoverPaymentPos(getPopoverPos(el, 320));
    };

    const handlePaymentMouseLeave = () => {
        setHoverPaymentId(null);
        setHoverPaymentPos(null);
    };

    return invoices?.map((invoice: any, index: number) => (
        <tr
            key={`inv'${index}`}
            className={`w-full border-b py-3 text-sm last-of-type:border-none [&:first-child>td:first-child]:rounded-tl-lg [&:first-child>td:last-child]:rounded-tr-lg [&:last-child>td:first-child]:rounded-bl-lg [&:last-child>td:last-child]:rounded-br-lg ${invoice?.IsCancel === 1 ? 'bg-red-100' : ''}`}
        >
            <td className="whitespace-nowrap py-3 pl-6 pr-3 col-billNumber">
                <div className="flex items-center">
                    <span className=''>
                        {invoice.InvoiceType === 'Credit Note'
                            ? getFinancialYearShortNew(invoice.InvoiceDate) + '/AT-C/' + invoice?.InvoiceNumber.toString().padStart(2, '0')
                            : invoiceTypeOptions().map((option: any) => option).includes(invoice.InvoiceType) ?
                                getFinancialYearShortNew(invoice.InvoiceDate) + '/AT/' + invoice?.InvoiceNumber.toString().padStart(2, '0')
                                : 'S-DC/' + invoice?.InvoiceNumber.toString().padStart(2, '0')
                        }
                    </span>
                </div>
                {invoice?.InvoiceType && (
                    <p className='pt-1 text-xs'>{invoice?.InvoiceType}</p>
                )}
                {invoice?.EwayBillNumber ?
                    <p className='pt-1 text-xs text-gray-500'>Eway No: {invoice?.EwayBillNumber}</p>
                    : null}
                {invoice?.DeliveryNote ?
                    <p className='pt-0.5 text-xs text-gray-500'>Note: {invoice?.DeliveryNote}</p>
                    : null}
            </td>
            <td className="whitespace-nowrap px-3 py-3 col-date">
                {formatDateNew(invoice.InvoiceDate)}
            </td>
            <td className="whitespace-nowrap py-3 pl-6 pr-3 col-customer">
                <div className="flex items-center gap-3">
                    <Link className='font-medium text-blue-600 hover:underline' href={`/admin/customers?query=${invoice?.CustomerName}`}>{invoice?.CustomerName}</Link>
                </div>
                <div className="flex items-center gap-3">
                    {invoice?.GstNumber}
                </div>
                <div className="flex items-center gap-3">
                    {invoice?.CustomerMobile}
                </div>
            </td>
            <td className="whitespace-nowrap py-3 pl-6 pr-3 col-gstNumber">
                <div className="flex items-center gap-3">
                    {formatCurrency(invoice?.BeforeTax)}
                </div>
                {invoice.BillType === 'gst' && (
                    <div className="flex items-center gap-3">
                        {formatCurrency(Number(invoice?.Cgst || 0) + Number(invoice?.Sgst || 0) + Number(invoice?.Igst || 0))}
                    </div>
                )}
            </td>
            <td className="whitespace-nowrap px-3 py-3 col-amount"
                onMouseEnter={(e) => handleMouseEnter(invoice.InvoiceId, invoice.invoice_details, e.currentTarget)}
                onMouseLeave={handleMouseLeave}
            >
                <span className='flex w-full'>{invoice?.InvoiceAmount ? formatCurrency(invoice.InvoiceAmount) : ""}</span>
                {Number(invoice?.Tds || 0) > 0 && (
                    <span className='flex w-full text-xs text-indigo-600 font-medium' title="Net Payable after TDS">
                        No Tds: {formatCurrency(Number(invoice?.InvoiceAmount || 0) - Number(invoice?.Tds || 0))}
                    </span>
                )}
                <span className='flex w-full pt-2 text-sm italic font-semibold'>Dot: {invoice?.invoice_details?.reduce((total: number, detail: any) => total + detail.Quantity, 0)}</span>

                {Number(hoverInvoiceId) === Number(invoice.InvoiceId) && hoverInvoicePos && typeof document !== 'undefined' && createPortal(
                    <div
                        style={{
                            position: 'fixed',
                            left: hoverInvoicePos.left,
                            top: hoverInvoicePos.top,
                            bottom: hoverInvoicePos.bottom,
                            zIndex: 10050,
                        }}
                        className="w-[460px] max-w-[92vw] max-h-[60vh] border-2 border-gray-200 rounded-lg bg-white shadow-xl p-3 overflow-y-auto pointer-events-none"
                    >

                        <p className="text-center text-lg font-semibold mb-4">Purchase Details</p>

                        {invoiceDetails.length === 0 ? (
                            <p className="text-base text-gray-400">Loading...</p>
                        ) : (
                            <ul className="text-base space-y-1">
                                <li key={index} className="pb-2 border-b border-gray-200 mb-2 flex">
                                    <span className="min-w-[30%] pr-4"><span className="font-semibold">Name</span></span>
                                    <span className="min-w-[20%] pr-4 text-right"><span className="font-semibold">Qty</span></span>
                                    <span className="min-w-[20%] pr-4 text-right"><span className="font-semibold">Price</span></span>
                                    <span className="min-w-[30%] pr-4 text-right"><span className="font-semibold">Total</span></span>
                                </li>
                                {invoiceDetails.map((invDetail: any, index: number) => (
                                    <li key={index} className="pb-2 border-b border-gray-200 mb-2 flex">
                                        <span className="min-w-[30%] pr-4">{invDetail?.products?.Name}</span>
                                        <span className="min-w-[20%] pr-4 text-right">{invDetail?.Quantity}</span>
                                        <span className="min-w-[20%] pr-4 text-right">{parseFloat(invDetail.Price || 0).toFixed(2)}</span>
                                        <span className="min-w-[30%] pr-4 text-right">{(parseFloat(invDetail.Price || 0) * Number(invDetail.Quantity || 0)).toFixed(2)}</span>
                                    </li>
                                ))}
                                {invoice.BillType === 'gst' && (
                                    <>
                                        <li key='subtotal' className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="min-w-[30%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4 text-right font-semibold">Sub Total</span>
                                            <span className="min-w-[30%] pr-4 text-right font-semibold">{formatCurrency(invoice?.BeforeTax)}</span>
                                        </li>
                                        <li key='tax' className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="min-w-[30%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4 text-right font-semibold">Tax</span>
                                            <span className="min-w-[30%] pr-4 text-right font-semibold">{formatCurrency(Number(invoice?.Cgst || 0) + Number(invoice?.Sgst || 0) + Number(invoice?.Igst || 0))}</span>
                                        </li>
                                    </>
                                )}
                                {(Number(invoice?.Discount || 0) + Number(invoice?.RoundOff || 0)) !== 0 && (
                                    <>
                                        <li key='discount' className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="min-w-[30%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4 text-right font-semibold">Discount</span>
                                            <span className="min-w-[30%] pr-4 text-right font-semibold">{formatCurrency(Number(invoice?.Discount || 0) + Number(invoice?.RoundOff || 0))}</span>
                                        </li>
                                    </>
                                )}
                                <li key='Total' className="pb-2 border-b border-gray-200 mb-2 flex">
                                    <span className="min-w-[30%] pr-4">&nbsp;</span>
                                    <span className="min-w-[20%] pr-4">&nbsp;</span>
                                    <span className="min-w-[20%] pr-4 text-right font-semibold">Total</span>
                                    <span className="min-w-[30%] pr-4 text-right font-semibold">{formatCurrency(invoice?.InvoiceAmount)}</span>
                                </li>
                                {Number(invoice?.Tds || 0) > 0 && (
                                    <>
                                        <li key='tds' className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="min-w-[30%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4 text-right font-semibold">TDS ({invoice?.TdsPercentage}%)</span>
                                            <span className="min-w-[30%] pr-4 text-right font-semibold text-indigo-600">-{formatCurrency(Number(invoice?.Tds || 0))}</span>
                                        </li>
                                        <li key='netPayable' className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="min-w-[30%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4">&nbsp;</span>
                                            <span className="min-w-[20%] pr-4 text-right font-bold text-gray-900">Net Payable</span>
                                            <span className="min-w-[30%] pr-4 text-right font-bold text-gray-900">{formatCurrency(Number(invoice?.InvoiceAmount || 0) - Number(invoice?.Tds || 0))}</span>
                                        </li>
                                    </>
                                )}
                            </ul>
                        )}
                    </div>,
                    document.body
                )}
            </td>
            <td className="whitespace-nowrap px-3 py-3 col-received">
                <div>{invoice?.ReceivedAmount ? formatCurrency(invoice.ReceivedAmount) : ""}</div>
                {Array.isArray(invoice?.credit_note_allocations) && invoice.credit_note_allocations.length > 0 ? (
                    <div className="mt-1 space-y-0.5">
                        {invoice.credit_note_allocations.map((cn: any, idx: number) => (
                            <div
                                key={`${cn.CreditNoteId}-${idx}`}
                                className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 inline-block mr-1"
                                title={`Credit Note #${cn.CreditNoteNumber} (${cn.CreditNoteDate ? formatDateNew(cn.CreditNoteDate) : ''})`}
                            >
                                CN #{cn.CreditNoteNumber}{cn.CreditNoteDate ? ` (${formatDateNew(cn.CreditNoteDate)})` : ''}: -{formatCurrency(cn.Amount)}
                            </div>
                        ))}
                    </div>
                ) : Number(invoice?.CreditNoteAmount || 0) > 0 && (
                    <div className="text-[11px] font-semibold text-red-700" title="Applied Credit Note Amount">
                        CN: -{formatCurrency(invoice.CreditNoteAmount)}
                    </div>
                )}
                {Array.isArray(invoice?.credit_note_targets) && invoice.credit_note_targets.length > 0 ? (
                    <div className="mt-1 space-y-0.5">
                        {invoice.credit_note_targets.map((t: any, idx: number) => (
                            <div
                                key={`${t.InvoiceId}-${idx}`}
                                className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 inline-block mr-1"
                                title={`Applied to Bill #${t.InvoiceNumber}`}
                            >
                                → Bill #{t.InvoiceNumber}: {formatCurrency(t.Amount)}
                            </div>
                        ))}
                    </div>
                ) : Number(invoice?.CreditNoteAppliedAmount || 0) > 0 && (
                    <div className="text-[11px] font-semibold text-indigo-700" title="Credit Note Applied to Invoices">
                        CN Applied: {formatCurrency(invoice.CreditNoteAppliedAmount)}
                    </div>
                )}
            </td>
            <td className="whitespace-nowrap px-3 py-3 col-balance">
                {formatCurrency(invoice?.BalanceAmount || 0)}
            </td>
            <td className="whitespace-nowrap px-3 py-3 col-status"
                onMouseEnter={(e) => handlePaymentMouseEnter(invoice.InvoiceId, e.currentTarget)}
                onMouseLeave={handlePaymentMouseLeave}
            >
                <InvoiceStatus
                    ReceivedAmount={invoice?.ReceivedAmount || 0}
                    InvoiceAmount={invoice?.InvoiceAmount || 0}
                    BalanceAmount={invoice?.BalanceAmount || 0}
                    InvoiceDate={invoice.InvoiceDate}
                    IsCancel={invoice?.IsCancel}
                />

                {Number(hoverPaymentId) === Number(invoice.InvoiceId) && hoverPaymentPos && typeof document !== 'undefined' && createPortal(
                    <div
                        style={{
                            position: 'fixed',
                            left: hoverPaymentPos.left,
                            top: hoverPaymentPos.top,
                            bottom: hoverPaymentPos.bottom,
                            zIndex: 10050,
                        }}
                        className="w-[300px] max-w-[90vw] max-h-[55vh] border-2 border-gray-200 rounded-lg bg-white shadow-xl p-3 overflow-y-auto pointer-events-none"
                    >

                        <p className="text-center text-lg font-semibold mb-4">Payment Details</p>

                        {invoice.invoice_payments.length === 0 ? (
                            <p className="text-base text-gray-400">No Payemnts Made</p>
                        ) : (
                            <>
                                <ul className="text-base space-y-1">
                                    <li key={index} className="pb-2 border-b border-gray-200 mb-2 flex">
                                        <span className="w-1/2 pr-4"><span className="font-semibold">Date</span></span>
                                        <span className="w-1/2 pr-4 text-right"><span className="font-semibold">Amount</span></span>
                                    </li>
                                    {invoice.invoice_payments.map((payDetail: any, index: number) => (
                                        <li key={index} className="pb-2 border-b border-gray-200 mb-2 flex">
                                            <span className="w-1/2 pr-4">{formatDateNew(payDetail.Date)}</span>
                                            <span className="w-1/2 pr-4 text-right">{payDetail.Amount}</span>
                                        </li>
                                    ))}
                                </ul>
                                <div className='flex justify-end text-lg'>
                                    <span className="pr-4"><span className="font-semibold">Total Paid</span></span>
                                    <span className="pr-4"><span className="font-semibold">{invoice?.ReceivedAmount}</span></span>
                                </div>
                            </>
                        )}
                    </div>,
                    document.body
                )}
            </td>
            <td className="whitespace-nowrap py-3 pl-6 pr-3 no-print">
                <div className="flex justify-end gap-3">
                    {!['credit note', 'credit_note', 'creditnote'].includes(String(invoice?.InvoiceType || '').trim().toLowerCase()) && Number(invoice?.BalanceAmount) > 0 && (
                        <PayInvoice invoice={invoice} />
                    )}
                    <UpdateInvoice id={invoice.InvoiceId} />
                    <PrintInvoice id={invoice.InvoiceId} />
                    <DownloadInvoice invoice={invoice} />
                    <DeleteInvoice id={invoice.InvoiceId} />
                </div>
            </td>
        </tr>
    ))
}