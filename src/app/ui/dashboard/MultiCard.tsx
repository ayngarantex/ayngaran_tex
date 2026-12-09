'use client';
import { Input } from '@/app/ui/common/input';

import { salseData, yarnSalesData, sizingData, purchaseData, expensesTotalData, investmentsTotalData, getCashInHand, saveCashInHand } from '@/app/api/node/dashboard';
import { formatCurrency } from '@/app/lib/utils';
import { BanknotesIcon, ArrowTrendingUpIcon, ShieldCheckIcon, CubeIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import { fetchProductTotals } from '@/app/api/node/product'; //node query
import Link from 'next/link';
import Modal from '@/app/ui/common/modal';

export default function MultiCardWrapper({ startDate, endDate, billType }: { startDate: string, endDate: string, billType: string }) {

  const [salesVal, setSalesVal] = useState<any>({});
  const [yarnVal, setYarnVal] = useState<any>({});
  const [sizingVal, setSizingVal] = useState<any>({});
  const [purchaseVal, setPurchaseVal] = useState<any>({});
  const [expensesVal, setExpensesVal] = useState<any>({});
  const [investmentsVal, setInvestmentsVal] = useState<any>({});
  const [stockDetails, setStockDetails] = useState<any>({});

  const [hasMounted, setHasMounted] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  // Form states for calculator modal
  const [indusind, setIndusind] = useState(0);
  const [hdfc, setHdfc] = useState(0);
  const [canarabank, setCanarabank] = useState(0);
  const [check, setCheck] = useState(0);
  const [govinth, setGovinth] = useState(0);

  const [denom500, setDenom500] = useState(0);
  const [denom200, setDenom200] = useState(0);
  const [denom100, setDenom100] = useState(0);
  const [denom50, setDenom50] = useState(0);
  const [denom20, setDenom20] = useState(0);
  const [denom10, setDenom10] = useState(0);

  const fetchDBCash = async () => {
    try {
      const parsed = await getCashInHand();
      if (parsed) {
        setIndusind(Number(parsed.indusind) || 0);
        setHdfc(Number(parsed.hdfc) || 0);
        setCanarabank(Number(parsed.canarabank) || 0);
        setCheck(Number(parsed.check) || 0);
        setGovinth(Number(parsed.govinth) || 0);

        setDenom500(Number(parsed.denom500) || 0);
        setDenom200(Number(parsed.denom200) || 0);
        setDenom100(Number(parsed.denom100) || 0);
        setDenom50(Number(parsed.denom50) || 0);
        setDenom20(Number(parsed.denom20) || 0);
        setDenom10(Number(parsed.denom10) || 0);
      }
    } catch (e) {
      console.error("Error reading cash in hand:", e);
    }
  };

  // load from database on mount
  useEffect(() => {
    setHasMounted(true);
    fetchDBCash();
  }, []);

  const cashDenomTotal = (denom500 * 500) + (denom200 * 200) + (denom100 * 100) + (denom50 * 50) + (denom20 * 20) + (denom10 * 10);
  const bankTotal = indusind + hdfc + canarabank + check + govinth;
  const totalCashInHand = cashDenomTotal + bankTotal;

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const [sales, yarn, sizing, purchase, expenses, investments, stock] = await Promise.all([
          salseData(startDate, endDate, billType),
          yarnSalesData(startDate, endDate, billType),
          sizingData(startDate, endDate, billType),
          purchaseData(startDate, endDate, billType),
          expensesTotalData(startDate, endDate),
          investmentsTotalData("", ""),
          fetchProductTotals("", "")
        ]);

        setSalesVal(sales);
        setYarnVal(yarn);
        setSizingVal(sizing);
        setPurchaseVal(purchase);
        setExpensesVal(expenses);
        setInvestmentsVal(investments);
        setStockDetails(stock || {});
      } catch (error) {
        console.error('Error fetching dashboard summary data:', error);
      }
    };

    fetchAllData();
  }, [startDate, endDate, billType]);

  // Compute calculated balance flow: Total Investment + Cash in Hand + Received Invoice + Yarn Paid + Sizing Paid + Purchase Paid - Expenses
  const totalInvest = investmentsVal?.totalAmount || 0;
  const totalCash = hasMounted ? totalCashInHand : 0;
  const receivedInvoice = salesVal?.totalPaidAmount || 0;
  const yarnPaid = yarnVal?.totalPaidAmount || 0;
  const sizingPaid = sizingVal?.totalPaidAmount || 0;
  const purchasePaid = purchaseVal?.totalPaidAmount || 0;
  const expensesAmt = expensesVal?.totalAmount || 0;

  const netBalanceFlow = Number(totalInvest) + Number(receivedInvoice) - (Number(yarnPaid) + Number(sizingPaid) + Number(purchasePaid) + Number(expensesAmt));

  const handleSave = async () => {
    const dataToStore = {
      indusind,
      hdfc,
      canarabank,
      check,
      govinth,
      denom500,
      denom200,
      denom100,
      denom50,
      denom20,
      denom10
    };
    await saveCashInHand(dataToStore);
    setIsCalculatorOpen(false);
  };

  return (
    <div className="space-y-8 mb-8">
      {/* ==================== BLOCK 1: Capital & Cash Ledger ==================== */}
      <div>
        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4 border-b pb-1">
          Capital & Cash Ledger
        </h3>
        <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {/* 1. Total Investments */}
          <InvestmentCard total={totalInvest} />

          {/* 2. Cash In Hand Card with Calculator trigger */}
          <CashInHandCard
            total={totalCash}
            cash={hasMounted ? cashDenomTotal : 0}
            bank={hasMounted ? bankTotal : 0}
            onOpenCalculator={() => {
              // Ensure we load fresh values before opening modal
              fetchDBCash();
              setIsCalculatorOpen(true);
            }}
          />

          <CaptionCard title="Expenses" subTitle="Total Expenses" link="/admin/expenses" total={expensesAmt} />

          <CaptionCard title="Stock" subTitle="Average Stock Amount" link="/admin/products" total={stockDetails?.AvailableStockPrice || 0} />

          <TurnOverCard
            cash={totalCash}
            expenses={expensesAmt}
            sales={salesVal?.totalPendingAmount ?? 0}
            yarn={yarnVal?.totalPendingAmount ?? 0}
            sizing={sizingVal?.totalPendingAmount ?? 0}
            purchase={purchaseVal?.totalPendingAmount ?? 0}
            productinHand={stockDetails?.AvailableStockPrice ?? 0}
          />

          {/* {!billType && !startDate && (
            <NetFlowCard netFlow={netBalanceFlow} />
          )} */}
        </div>
      </div>

      {/* ==================== BLOCK 2: Operations Ledger ==================== */}
      <div>
        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4 border-b pb-1">
          Operations Ledger
        </h3>
        <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {/* 5. Sales Card */}
          <CardNew
            title="Sales"
            link={'/admin/invoices'}
            total={salesVal?.totalInvoiceAmount ?? 0}
            paid={salesVal?.totalPaidAmount ?? 0}
            pending={salesVal?.totalPendingAmount ?? 0}
          />

          {/* 6. Yarn Card */}
          <CardNew
            title="Yarn"
            link={'/admin/yarns'}
            total={yarnVal?.totalInvoiceAmount ?? 0}
            paid={yarnVal?.totalPaidAmount ?? 0}
            pending={yarnVal?.totalPendingAmount ?? 0}
          />

          {/* 7. Sizing Card */}
          <CardNew
            title="Sizing"
            link={'/admin/sizing'}
            total={sizingVal?.totalInvoiceAmount ?? 0}
            paid={sizingVal?.totalPaidAmount ?? 0}
            pending={sizingVal?.totalPendingAmount ?? 0}
          />

          {/* 8. Purchases Card */}
          <CardNew
            title="Purchases"
            link={'/admin/purchases'}
            total={purchaseVal?.totalInvoiceAmount ?? 0}
            paid={purchaseVal?.totalPaidAmount ?? 0}
            pending={purchaseVal?.totalPendingAmount ?? 0}
          />
        </div>
      </div>

      {/* Cash Calculator Popup Modal */}
      <Modal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        size="4xl"
        title="Company Cash in Hand Calculator"
        icon={
          <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        }
        bodyClassName="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8"
        footer={
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="text-slate-600">Cash: <strong className="text-slate-800 font-bold">{formatCurrency(cashDenomTotal)}</strong></span>
              <span className="text-slate-600">Bank & staff: <strong className="text-slate-800 font-bold">{formatCurrency(bankTotal)}</strong></span>
              <span className="text-slate-700 font-bold">Grand Total: <strong className="text-teal-700 text-base font-black">{formatCurrency(totalCashInHand)}</strong></span>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsCalculatorOpen(false)}
                className="px-5 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-6 py-2 text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Save Cash Balance
              </button>
            </div>
          </div>
        }
      >
              {/* Left Column: Bank Accounts & Hand Holdings */}
              <div>
                <h3 className="text-md font-bold text-gray-700 mb-4 pb-1 border-b border-slate-100">Bank Accounts & Hand Holdings</h3>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">Prakash Indusind</label>
                    <Input wrapperClassName="w-auto"
                      type="number"
                      min="0"
                      value={indusind || ''}
                      onChange={(e) => setIndusind(Math.max(0, Number(e.target.value)))}
                      className="w-36 sm:w-44 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Enter balance"
                    />
                  </div>

                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">HDFC Bank</label>
                    <Input wrapperClassName="w-auto"
                      type="number"
                      min="0"
                      value={hdfc || ''}
                      onChange={(e) => setHdfc(Math.max(0, Number(e.target.value)))}
                      className="w-36 sm:w-44 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Enter balance"
                    />
                  </div>

                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">Canara Bank</label>
                    <Input wrapperClassName="w-auto"
                      type="number"
                      min="0"
                      value={canarabank || ''}
                      onChange={(e) => setCanarabank(Math.max(0, Number(e.target.value)))}
                      className="w-36 sm:w-44 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Enter balance"
                    />
                  </div>

                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">Prakash hand (Cash)</label>
                    <div className="w-36 sm:w-44 bg-slate-100 text-slate-800 font-bold border border-slate-200 rounded-lg p-2 text-sm">
                      {formatCurrency(cashDenomTotal)}
                    </div>
                  </div>

                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">Govinth</label>
                    <Input wrapperClassName="w-auto"
                      type="number"
                      min="0"
                      value={govinth || ''}
                      onChange={(e) => setGovinth(Math.max(0, Number(e.target.value)))}
                      className="w-36 sm:w-44 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Enter amount"
                    />
                  </div>

                  <div className="flex justify-between items-center gap-3">
                    <label className="text-sm font-semibold text-gray-600 flex-1">Checks in Hand</label>
                    <Input wrapperClassName="w-auto"
                      type="number"
                      min="0"
                      value={check || ''}
                      onChange={(e) => setCheck(Math.max(0, Number(e.target.value)))}
                      className="w-36 sm:w-44 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Enter checks value"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Cash Denominations */}
              <div>
                <h3 className="text-md font-bold text-gray-700 mb-4 pb-1 border-b border-slate-100">Cash Denomination Breakdown</h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 500</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom500 || ''}
                      onChange={(e) => setDenom500(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom500 * 500)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 200</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom200 || ''}
                      onChange={(e) => setDenom200(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom200 * 200)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 100</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom100 || ''}
                      onChange={(e) => setDenom100(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom100 * 100)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 50</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom50 || ''}
                      onChange={(e) => setDenom50(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom50 * 50)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 20</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom20 || ''}
                      onChange={(e) => setDenom20(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom20 * 20)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 items-center">
                    <span className="text-sm font-bold text-gray-600 text-right">₹ 10</span>
                    <Input
                      type="number"
                      min="0"
                      value={denom10 || ''}
                      onChange={(e) => setDenom10(Math.max(0, Math.floor(Number(e.target.value))))}
                      className="border border-gray-300 rounded-lg p-1.5 text-center text-sm outline-none focus:border-teal-500 bg-white"
                      placeholder="Count"
                    />
                    <span className="text-sm font-bold text-slate-700 bg-slate-50 border p-1.5 rounded-lg text-right">
                      {formatCurrency(denom10 * 10)}
                    </span>
                  </div>

                  <div className="mt-8 p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex flex-col gap-1.5">
                    <div className="flex justify-between items-center text-sm text-emerald-800 font-bold">
                      <span>Total Denominations Count:</span>
                      <span>{denom500 + denom200 + denom100 + denom50 + denom20 + denom10} notes</span>
                    </div>
                    <div className="flex justify-between items-center text-md text-emerald-900 font-black border-t border-emerald-200/40 pt-1.5">
                      <span>Total Denomination Cash:</span>
                      <span>{formatCurrency(cashDenomTotal)}</span>
                    </div>
                  </div>
                </div>
              </div>
      </Modal>
    </div>
  );
}

export function InvestmentCard({ total }: { total: number }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[160px] overflow-hidden">
      <Link className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 bg-slate-50/70 font-semibold text-slate-700 hover:text-indigo-700 transition-colors" href="/admin/investments">
        <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
          <ArrowTrendingUpIcon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold">Investments</h3>
      </Link>
      <div className="p-4 flex-1 flex flex-col justify-center items-center">
        <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Total Invested</span>
        <h2 className="text-xl sm:text-2xl font-extrabold mt-1 text-slate-800">{formatCurrency(total)}</h2>
      </div>
    </div>
  );
}

export function CaptionCard({ title, subTitle, link, total }: { title: string, subTitle: string, link: string, total: number }) {
  const isExpenses = title.toLowerCase().includes('expense');
  const badgeCls = isExpenses ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600';
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[160px] overflow-hidden">
      <Link className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 bg-slate-50/70 font-semibold text-slate-700 hover:text-indigo-700 transition-colors" href={link}>
        <span className={`p-1.5 rounded-lg ${badgeCls}`}>
          <BanknotesIcon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </Link>
      <div className="p-4 flex-1 flex flex-col justify-center items-center">
        <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">{subTitle}</span>
        <h2 className="text-xl sm:text-2xl font-extrabold mt-1 text-slate-800">{formatCurrency(total)}</h2>
      </div>
    </div>
  );
}

export function TurnOverCard({ cash, expenses, sales, yarn, sizing, purchase, productinHand }: { cash: number, expenses: number, sales: number, yarn: number, sizing: number, purchase: number, productinHand: number }) {
  const incoming = sales + cash + productinHand;
  const outwards = yarn + sizing + purchase;
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[160px] overflow-hidden">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 bg-slate-50/70">
        <span className="p-1.5 rounded-lg bg-slate-200/70 text-slate-700">
          <BanknotesIcon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold text-slate-700">Total</h3>
      </div>
      <div className="p-4 flex-1 flex flex-col justify-center items-center">
        <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Net Position</span>
        <h2 className="text-xl sm:text-2xl font-extrabold mt-1 text-slate-800">{formatCurrency(incoming - outwards)}</h2>
      </div>
    </div>
  );
}

export function CashInHandCard({ total, cash, bank, onOpenCalculator }: { total: number; cash: number; bank: number; onOpenCalculator: () => void }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[160px] overflow-hidden">
      <div className="flex flex-wrap gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50/70 justify-between items-center w-full">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-teal-50 text-teal-600">
            <BanknotesIcon className="h-4 w-4 shrink-0" />
          </span>
          <h3 className="text-sm font-semibold text-slate-700">Cash in Hand</h3>
        </div>
        <button
          onClick={onOpenCalculator}
          className="bg-teal-600 hover:bg-teal-700 text-white rounded-lg px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1 shadow-xs cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          Calculator
        </button>
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div className="flex flex-col items-center justify-center flex-1">
          <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">Total Cash</span>
          <h2 className="text-xl sm:text-2xl font-extrabold mt-1 text-slate-800">{formatCurrency(total)}</h2>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500 mt-3 pt-2 border-t border-slate-100 font-semibold w-full">
          <span>Cash: {formatCurrency(cash)}</span>
          <span>Bank: {formatCurrency(bank)}</span>
        </div>
      </div>
    </div>
  );
}

export function NetFlowCard({ netFlow }: { netFlow: number }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-4 shadow-md flex flex-col justify-between min-h-[160px] text-white">
      <div className="flex items-center gap-2">
        <ShieldCheckIcon className="h-5 w-5 text-emerald-100" />
        <h3 className="text-sm font-semibold text-emerald-50">Business Net Capital</h3>
      </div>
      <div className="bg-white/10 backdrop-blur-xs p-3.5 mt-3 flex-1 flex flex-col justify-between rounded-xl">
        <div className="flex flex-col items-center justify-center flex-1">
          <span className="text-xs text-emerald-100 uppercase font-medium">Calculated Balance Flow</span>
          <h2 className="text-2xl font-extrabold mt-1">{formatCurrency(netFlow)}</h2>
        </div>
        <div className="text-xs text-emerald-100 mt-2 pt-1.5 border-t border-white/10 text-center font-medium">
          Invest + Cash + Rec + YarnPaid + SizingPaid + PurchPaid - Exp
        </div>
      </div>
    </div>
  );
}

export function CardNew({
  title,
  link,
  total,
  paid,
  pending,
}: {
  title: string;
  link: string;
  total: number | string;
  paid: number | string;
  pending: number | string;
}) {
  const isSales = title === 'Sales';
  const badgeCls = isSales ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600';
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[160px] overflow-hidden">
      <Link className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 bg-slate-50/70 font-semibold text-slate-700 hover:text-indigo-700 transition-colors" href={link}>
        <span className={`p-1.5 rounded-lg ${badgeCls}`}>
          <CubeIcon className="h-4 w-4 shrink-0" />
        </span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </Link>
      <div className="flex-1 flex flex-col justify-between p-4">
        <div className="flex justify-between text-sm py-1.5 border-b border-slate-100">
          <span className="text-slate-500 font-medium">Total</span>
          <span className="font-semibold text-slate-800">{formatCurrency(Number(total))}</span>
        </div>
        <div className="flex justify-between text-sm py-1.5 border-b border-slate-100">
          <span className="text-slate-500 font-medium">{isSales ? 'Received' : 'Paid'}</span>
          <span className="font-semibold text-emerald-700">{formatCurrency(Number(paid))}</span>
        </div>
        <div className="flex justify-between text-sm pt-1.5 font-bold">
          <span className="text-slate-900">{isSales ? 'To Receive' : 'To Pay'}</span>
          <span className={isSales ? 'text-amber-600' : 'text-red-600'}>{formatCurrency(Number(pending))}</span>
        </div>
      </div>
    </div>
  );
}
