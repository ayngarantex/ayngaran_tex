import React from "react";
import { Button, Input } from '@/app/ui/common';

const paymentType = ["Bank", "Cash", "Check", "Gpay", "PhonePay", "Purchase"];

export interface PurchasePaymentRow {
  pId: number;
  date: string;
  amount: string;
  type: string;
  to: string;
}

interface PaymentProps {
  paymentsList: PurchasePaymentRow[];
  invoiceAmount: number;
  setPaymentsList: React.Dispatch<React.SetStateAction<PurchasePaymentRow[]>>;
}

export default function PaymentForm({ paymentsList, invoiceAmount, setPaymentsList }: PaymentProps) {
  const handleChange = (
    pId: number,
    field: keyof PurchasePaymentRow,
    value: string | number
  ) => {
    setPaymentsList((prev) =>
      prev.map((row) =>
        row.pId === pId ? { ...row, [field]: value } : row
      )
    );
  };

  const addPayment = (e: React.MouseEvent<HTMLButtonElement>, rowIndex: number) => {
    e.preventDefault();
    setPaymentsList((prev) => [
      ...prev,
      { pId: rowIndex, date: "date", amount: "", type: "Bank", to: "" },
    ]);
  };

  const removePayment = (rowIndex: number) => {
    setPaymentsList((prev) => {
      const payments = prev.filter((row) => row.pId !== rowIndex);
      return payments.map((row, index) => ({
        ...row,
        pId: index,
      }));
    });
  };

  const totalAmount = paymentsList?.length
    ? paymentsList.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0)
    : 0;

  return (
    <div className="p-4 border border-slate-200 rounded-lg w-full mt-4 bg-white/60">
      <h2 className="text-xl font-bold mb-4">Add Payment</h2>

      {paymentsList.map((row, rowIndex: number) => (
        <div
          key={`pay_${rowIndex}`}
          className="flex flex-wrap gap-3 items-center mb-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70"
        >
          <p className="w-6 shrink-0 font-semibold text-slate-600 text-sm">{rowIndex + 1}</p>

          {/* Date */}
          <Input
            wrapperClassName="w-full sm:w-40"
            type="date"
            value={row.date === "date" ? "" : row.date}
            onChange={(e) => handleChange(rowIndex, "date", e.target.value)}
          />

          {/* Amount */}
          <Input
            wrapperClassName="flex-1 min-w-[120px]"
            type="text"
            value={row.amount || ""}
            onChange={(e) => handleChange(rowIndex, "amount", e.target.value)}
            placeholder="Amount"
          />

          {/* Payment Type */}
          <select
            value={row.type}
            onChange={(e) => handleChange(rowIndex, "type", e.target.value)}
            className="h-10 flex-1 min-w-[130px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">Select Type</option>
            {paymentType.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {/* Paid To */}
          <Input
            wrapperClassName="flex-1 min-w-[140px]"
            type="text"
            value={row.to || ""}
            onChange={(e) => handleChange(rowIndex, "to", e.target.value)}
            placeholder="Payment To"
          />

          {/* Remove Button */}
          <button
            type="button"
            onClick={() => removePayment(rowIndex)}
            className="shrink-0 text-red-600 hover:text-red-800 text-sm font-medium underline cursor-pointer"
          >
            Remove
          </button>
        </div>
      ))}

      {/* Add payment buttons / totals */}
      <div className="flex flex-wrap gap-4 justify-between items-center mt-4">
        <Button
          type="button"
          color={'blue'}
          onClick={(e) => addPayment(e, paymentsList?.length)}
        >
          + Add Payment
        </Button>

        <div className="mt-4 font-bold text-lg">
          Total: ₹{totalAmount?.toFixed(2)}
        </div>
        <div className="mt-4 font-bold text-lg text-red-600">
          Balance: ₹{(invoiceAmount - totalAmount)?.toFixed(2)}
        </div>
      </div>
    </div>
  );
}
