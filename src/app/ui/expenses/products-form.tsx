import React, { useEffect, useState } from "react";
import { ExpensesRow } from '@/app/lib/types';
import { formatDateToLocal, expenseTypeOptions } from "@/app/lib/utils";
import { Button, Input } from '@/app/ui/common';
import SearchDropdown from '../search-dropdown';

interface ProductsProps {
  invProducts: any;
  setInvProducts: React.Dispatch<React.SetStateAction<ExpensesRow[]>>;
  edit: boolean;
}

export default function ProductForm({ invProducts, setInvProducts, edit = false }: ProductsProps) {
  const [selectedProducts, setSelectedProducts] = useState<ExpensesRow[]>(
    [{ pId: 0, date: "", reason: "", type: "", otherType: "", amount: 0, paidBy: "Office" }]
  );

  const dropdownItems = expenseTypeOptions()?.map((type: string) => ({
    id: type,
    label: type,
  })) || [];

  useEffect(() => {
    if (invProducts?.length) {
      let formProducts: any = []
      let pId = 0
      invProducts.forEach((row: any, rowIndex: number) => {
        formProducts.push(
          {
            pId: rowIndex,
            date: formatDateToLocal(row.Date),
            reason: row.Reason,
            type: row.Type,
            otherType: row.otherType,
            amount: row.Amount,
            paidBy: row.PaidBy
          }
        )
        pId = rowIndex + 1
      });
      setSelectedProducts(formProducts)
    }
  }, [invProducts?.length])

  const handleChange = (
    pId: number,
    field: keyof ExpensesRow,
    value: string | number
  ) => {
    setSelectedProducts((prev) =>
      prev.map((row) =>
        row.pId === pId ? { ...row, [field]: value } : row
      )
    );
  };

  const addProduct = (e: React.MouseEvent<HTMLButtonElement>, rowIndex: number) => {
    e.preventDefault();
    setSelectedProducts((prev) => [
      ...prev,
      { pId: rowIndex, date: "", reason: "", type: "", otherType: "", amount: 0, paidBy: "" },
    ]);
  };

  const removeProduct = (rowIndex: number) => {
    let prodcts = selectedProducts.filter((row) => row.pId !== rowIndex);
    let withUpdatedId: any = []
    prodcts.forEach((row, index) => {
      row.pId = index
      withUpdatedId.push(row)
    })
    setSelectedProducts(withUpdatedId);
  };

  useEffect(() => {
    setInvProducts(selectedProducts);
  }, [selectedProducts, setInvProducts]);

  return (
    <div className="p-4 border border-slate-200 rounded-lg mt-4 bg-white/60">
      <h2 className="text-xl font-bold mb-4">Add Expenses</h2>

      {selectedProducts?.length ?
        selectedProducts.map((row, rowIndex: number) => (
          <div
            key={`selP_${rowIndex}`}
            className="flex flex-wrap gap-3 items-center mb-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70"
          >
            <p className="w-6 shrink-0 font-semibold text-slate-600 text-sm">{rowIndex + 1}</p>
            {/* date */}
            <Input
              wrapperClassName="w-full sm:w-40"
              type="date"
              value={row.date || ""}
              onChange={(e) =>
                handleChange(rowIndex, "date", e.target.value)
              }
              placeholder="Date"
            />

            {/* Reason */}
            <Input
              wrapperClassName="flex-1 min-w-[160px]"
              type="text"
              value={row.reason || ""}
              onChange={(e) =>
                handleChange(rowIndex, "reason", e.target.value)
              }
              placeholder="Reason"
            />

            {/* Type */}
            <div className="flex-1 min-w-[180px]">
              <SearchDropdown
                items={dropdownItems}
                onSelect={(item) => {
                  handleChange(rowIndex, "type", item ? String(item.id) : "")
                }}
                value={row.type}
                placeholder="Select a Type"
                hideLabel={true}
                showUserIcon={false}
              />
            </div>

            {row.type === "Others" && (
              <Input
                wrapperClassName="flex-1 min-w-[140px]"
                type="text"
                value={row.otherType || ""}
                onChange={(e) =>
                  handleChange(rowIndex, "otherType", e.target.value)
                }
                placeholder="Type"
              />
            )}

            {/* Amount */}
            <Input
              wrapperClassName="w-full sm:w-32"
              type="number"
              step="any"
              value={row.amount || ""}
              onChange={(e) =>
                handleChange(rowIndex, "amount", e.target.value)
              }
              placeholder="Amount"
            />

            <select
              id={`paidBy_${rowIndex}`}
              name={`paidBy_${rowIndex}`}
              onChange={(e) => {
                handleChange(rowIndex, "paidBy", e.target.value)
              }}
              className="h-10 w-full sm:w-36 cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={row.paidBy}
            >
              <option value="">Select Paid By</option>
              <option key={"Office"} value={"Office"}>Office</option>
              <option key={"Prakash"} value={"Prakash"}>Prakash</option>
              <option key={"Govinth"} value={"Govinth"}>Govinth</option>
            </select>

            {/* Remove Button */}
            {!edit && (
              <button
                type="button"
                onClick={() => removeProduct(rowIndex)}
                className="shrink-0 text-red-600 hover:text-red-800 text-sm font-medium underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        ))
        : null
      }

      {/* Add Expense Button */}
      {
        !edit ?
          <Button type="button" color={'blue'} onClick={(e) => addProduct(e, selectedProducts?.length)}>+ Add Expense</Button>
          : null
      }
    </div >
  );
}
