import React, { useEffect, useState } from "react";
import { PaymentRow } from '@/app/lib/types';
import { formatDateToLocalNew } from "@/app/lib/utils";
import { Button, Input } from '@/app/ui/common';

const paymentType = ["Bank", "Cash", "Check", "Gpay", "PhonePay"]

interface PaymentProps {
  invPayment: any,
  setInvPayments: React.Dispatch<React.SetStateAction<PaymentRow[]>>;
  invoiceAmount: any;
}

export default function PaymentForm({ invPayment, setInvPayments, invoiceAmount }: PaymentProps) {

  const [selectedPayment, setSelectedPayment] = useState<PaymentRow[]>([
    { pId: 0, date: "date", amount: "", type: "Bank", to: "" },
  ]);

  useEffect(() => {
    let formPayments = []
    let pId = 0
    invPayment.forEach((row: any, rowIndex: number) => {
      formPayments.push(
        {
          pId: rowIndex,
          date: formatDateToLocalNew(row.Date),
          amount: row.Amount,
          type: row.Type,
          to: row.ReceivedBy
        }
      )
      pId = rowIndex + 1
    });
    formPayments.push({ pId: pId, date: "date", amount: "", type: "Bank", to: "" },)
    setSelectedPayment(formPayments)
  }, [invPayment?.length])

  const handleChange = (
    pId: number,
    field: keyof PaymentRow,
    value: string | number
  ) => {
    setSelectedPayment((prev) =>
      prev.map((row) =>
        row.pId === pId ? { ...row, [field]: value } : row
      )
    );
  };

  const addPayment = (e: React.MouseEvent<HTMLButtonElement>, rowIndex: number) => {
    e.preventDefault();
    setSelectedPayment((prev) => [
      ...prev,
      { pId: rowIndex, date: "date", amount: "", type: "Bank", to: "" },
    ]);
  };

  const removePayment = (rowIndex: number) => {
    let payments = selectedPayment.filter((row) => row.pId !== rowIndex);
    let withUpdatedId: any = []
    payments.forEach((row, index) => {
      row.pId = index
      withUpdatedId.push(row)
    })
    setSelectedPayment(withUpdatedId);
  };

  useEffect(() => {
    setInvPayments(selectedPayment);
  }, [selectedPayment, setInvPayments]);


  const totalAmount = selectedPayment?.length && selectedPayment.reduce(
    (sum, row) => sum + Number(row.amount),
    0
  );

  return (
    <div className="p-4 border border-slate-200 rounded-lg w-full mt-4 bg-white/60">
      <h2 className="text-xl font-bold mb-4">Add Payment</h2>

      {selectedPayment.map((row, rowIndex: number) => (
        <div
          key={`selP_${rowIndex}`}
          className="flex flex-wrap gap-3 items-center mb-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70"
        >
          <p className="w-6 shrink-0 font-semibold text-slate-600 text-sm">{rowIndex + 1}</p>

          <Input
            wrapperClassName="w-full sm:w-40"
            type="date"
            value={row.date || ""}
            onChange={(e) =>
              handleChange(rowIndex, "date", e.target.value)
            }
            placeholder="Date"
          />

          {/* Price */}
          <Input
            wrapperClassName="flex-1 min-w-[120px]"
            type="text"
            value={row.amount || ""}
            onChange={(e) =>
              handleChange(rowIndex, "amount", e.target.value)
            }
            placeholder="Amount"
          />

          {/* payment type Select */}
          <select
            value={row.type}
            onChange={(e) => handleChange(rowIndex, "type", e.target.value)}
            className="h-10 flex-1 min-w-[130px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">Select Type</option>
            {paymentType?.map((type) => (
              <option
                key={type}
                value={type}
              >
                {type}
              </option>
            ))}
          </select>

          {/* paymentent To */}

          <Input
            wrapperClassName="flex-1 min-w-[140px]"
            type="text"
            value={row.to || ""}
            onChange={(e) =>
              handleChange(rowIndex, "to", e.target.value)
            }
            placeholder="Payment To"
          />

          {/* Remove Button */}
          <button
            type='button'
            onClick={() => removePayment(rowIndex)}
            className="shrink-0 text-red-600 hover:text-red-800 text-sm font-medium underline cursor-pointer"
          >
            Remove
          </button>
        </div>
      ))}

      {/* Add Product Button */}
      <div className="flex flex-wrap gap-4 justify-between items-center mt-4">
        <Button type="button" color={'blue'} onClick={(e) => addPayment(e, selectedPayment?.length)}>+ Add Payment</Button>
        {/* Total */}
        <div className="mt-4 font-bold text-lg">
          Total: ₹{totalAmount?.toFixed(2)}
        </div>
        <div className="mt-4 font-bold text-lg text-red-600">
          Balance: ₹{(parseFloat(String(invoiceAmount || "0")) - totalAmount)?.toFixed(2)}
        </div>
      </div>
    </div>
  );
}
