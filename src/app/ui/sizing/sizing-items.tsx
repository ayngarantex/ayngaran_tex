import React, { useEffect, useState } from "react";
import { SizingItemsRow } from '@/app/lib/types';
import { Button, Input } from '@/app/ui/common';

const paymentType = ["Bank", "Cash", "Check", "Gpay", "PhonePay"]

interface SizingItemProps {
  yarnGiven: any,
  setYarnGiven: React.Dispatch<React.SetStateAction<SizingItemsRow[]>>;
}


export default function SizingItems({ yarnGiven, setYarnGiven }: SizingItemProps) {
  const [selectedItems, setSelectedItems] = useState<SizingItemsRow[]>([
    { pId: 0, color: "", yarnSent: 0, yarnUsed: 0, yarnBalance: 0 },
  ]);

  useEffect(() => {
    let formProducts = []
    let pId = 0
    if (yarnGiven.length) {
      yarnGiven.forEach((row: any, rowIndex: number) => {
        formProducts.push(
          {
            pId: rowIndex,
            color: row.Color,
            yarnSent: row.YarnSent,
            yarnUsed: row.YarnUsed,
            yarnBalance: row.YarnBalance,
          }
        )
        pId = rowIndex + 1
      });
    } else {
      formProducts.push({ pId: pId, color: "", yarnSent: 0, yarnUsed: 0, yarnBalance: 0 })
    }
    setSelectedItems(formProducts)
  }, [yarnGiven?.length])

  const handleChange = (
    pId: number,
    field: keyof SizingItemsRow,
    value: string | number
  ) => {
    let selected = selectedItems.filter(e => e.pId === pId)?.[0]
    let yarnBalance = parseFloat(String(selected.yarnSent)) - parseFloat(String(selected.yarnUsed))
    if (field === 'yarnSent') {
      yarnBalance = parseFloat(String(value)) - parseFloat(String(selected.yarnUsed));
    } else if (field === 'yarnUsed') {
      yarnBalance = parseFloat(String(selected.yarnSent)) - parseFloat(String(value));
    }

    // if(field !== 'color') {
    //   value = parseFloat(String(value))
    // }

    setSelectedItems((prev) =>
      prev.map((row) =>
        row.pId === pId ? { ...row, [field]: value, yarnBalance: parseFloat(yarnBalance?.toFixed(2)) } : row
      )
    );
  };

  const addItems = (e: React.MouseEvent<HTMLButtonElement>, rowIndex: number) => {
    e.preventDefault();
    setSelectedItems((prev) => [
      ...prev,
      { pId: rowIndex, color: "", yarnSent: 0, yarnUsed: 0, yarnBalance: 0 },
    ]);
  };

  const removeItems = (rowIndex: number) => {
    let products = selectedItems.filter((row) => row.pId !== rowIndex);
    let withUpdatedId: any = []
    products.forEach((row, index) => {
      row.pId = index
      withUpdatedId.push(row)
    })
    setSelectedItems(withUpdatedId);
  };

  useEffect(() => {
    setYarnGiven(selectedItems);
  }, [selectedItems, setYarnGiven]);

  const totalYanrSent = selectedItems?.length && selectedItems.reduce(
    (sum, row) => sum + parseFloat(String(row?.yarnSent)),
    0
  );

  const totalYarnUsed = selectedItems?.length && selectedItems.reduce(
    (sum, row) => sum + parseFloat(String(row.yarnUsed)),
    0
  );

  const totalYarnBalance = selectedItems?.length && selectedItems.reduce(
    (sum, row) => sum + parseFloat(String(row.yarnBalance)),
    0
  );

  return (
    <div className="p-4 border rounded-lg w-full mt-4">
      <h2 className="text-xl font-bold mb-4">Add Sizing Items</h2>
      <div
        className="hidden lg:flex gap-3 items-center mb-3 text-sm font-semibold text-slate-600"
      >
        <p className="w-10 shrink-0">S No</p>

        <div className='flex-1 grid grid-cols-5 gap-3'>
          <div>Color</div>
          <div>Yarn Sent</div>
          <div>Yarn Used</div>
          <div>Yarn Balance</div>
          <div></div>
        </div>
      </div>
      {selectedItems.map((row, rowIndex: number) => (
        <div
          key={row.pId}
          className="flex gap-3 items-center mb-3 p-3 lg:p-0 rounded-lg border lg:border-none border-slate-200 bg-slate-50/70 lg:bg-transparent"
        >
          <p className="w-10 shrink-0 font-semibold text-slate-600 text-sm">{rowIndex + 1}</p>

          <div className='flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center'>
            <div>
              <Input
                id="color"
                name="color"
                type="text"
                placeholder="Enter color"
                value={row.color || ""}
                onChange={(e) => {
                  handleChange(rowIndex, "color", e.target.value)
                }}
              />
            </div>

            <div>
              <Input
                id="yarnSent"
                name="yarnSent"
                type="number"
                step="any"
                placeholder="yarnSent"
                value={row?.yarnSent || ""}
                onChange={(e) => {
                  handleChange(rowIndex, "yarnSent", e.target.value ? parseFloat(e.target.value) : "");
                }}
              />
            </div>

            <div>
              <Input
                id="yarnUsed"
                name="yarnUsed"
                type="number"
                step="any"
                placeholder="yarnUsed"
                value={row?.yarnUsed || ""}
                onChange={(e) => {
                  handleChange(rowIndex, "yarnUsed", e.target.value ? parseFloat(e.target.value) : "");
                }}
              />
            </div>

            <div>
              <Input
                id="yarnBalance"
                name="yarnBalance"
                type="text"
                placeholder="yarnBalance"
                value={row?.yarnBalance || ""}
                readOnly
              />
            </div>
            {/* Remove Button */}
            <div>
              <button
                type='button'
                onClick={() => removeItems(rowIndex)}
                className="text-red-600 hover:text-red-800 text-sm font-medium underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* Add Product Button */}
      <div className="flex justify-between">
        <Button type="button" color={'blue'} onClick={(e) => addItems(e, selectedItems?.length)}>+ Add Item</Button>
      </div>

      <div className="flex">
        {/* Meters */}
        <div className="mt-4 font-bold text-lg pr-5">
          Meters: ₹{totalYanrSent.toFixed(2)}
        </div>

        {/* Meters */}
        <div className="mt-4 font-bold text-lg pr-5">
          Weight: ₹{totalYarnUsed.toFixed(2)}
        </div>

        {/* Total */}
        <div className="mt-4 font-bold text-lg pr-5">
          Total: ₹{totalYarnBalance.toFixed(2)}
        </div>

      </div>
    </div>
  );
}
