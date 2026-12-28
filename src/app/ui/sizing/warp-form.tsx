import React, { useEffect, useState } from "react";
import { SizingRow } from '@/app/lib/types';
import { Button, Input } from '@/app/ui/common';
import { UserCircleIcon, CurrencyRupeeIcon } from "@heroicons/react/24/outline";
import { formatDateToLocalNew } from "@/app/lib/utils";
import SearchDropdown from "../search-dropdown";

interface ProductsProps {
  warpDetails: any;
  setWarpDetails: React.Dispatch<React.SetStateAction<SizingRow[]>>;
  looms: any;
  setColor: any;
}

export default function WarpForm({ warpDetails, setWarpDetails, looms, setColor }: ProductsProps) {
  const [warpDate, setWarpDate] = useState("")
  const [selectedProducts, setSelectedProducts] = useState<SizingRow[]>(
    [{ pId: 0, warpId: 0, meters: 0, color: "", date: "", weight: 0, loomId: 0, wageRate: 0, dhotiMeter: 0, wastePercentage: 0 }]
  );

  useEffect(() => {
    let formProducts: SizingRow[] = [];
    let pId = 0;

    if (warpDetails && warpDetails.length > 0) {
      warpDetails.forEach((row: any, rowIndex: number) => {
        const rowLoomId = row.LoomId || row.loomId || 0;
        const matchingLoom = looms?.find((l: any) => Number(l.LoomId) === Number(rowLoomId));

        let dm = row.DhotiMeter !== undefined && row.DhotiMeter !== null ? Number(row.DhotiMeter) : (row.dhotiMeter ? Number(row.dhotiMeter) : 0);
        if (!dm && matchingLoom && matchingLoom.DhotiMeter) {
          dm = Number(matchingLoom.DhotiMeter);
        }

        let wp = row.WastePercentage !== undefined && row.WastePercentage !== null ? Number(row.WastePercentage) : (row.wastePercentage ? Number(row.wastePercentage) : 0);
        if (!wp && matchingLoom && matchingLoom.WastePercentage) {
          wp = Number(matchingLoom.WastePercentage);
        }

        let wr = row.WageRate !== undefined ? Number(row.WageRate) : (row.wageRate ? Number(row.wageRate) : 0);
        if (!wr && matchingLoom && matchingLoom.WageRate) {
          wr = Number(matchingLoom.WageRate);
        }

        formProducts.push({
          pId: rowIndex,
          warpId: row.WarpId || row.warpId || 0,
          meters: row.Meters || row.meters || 0,
          color: row.Color || row.color || "",
          date: row.DeliveredDate ? formatDateToLocalNew(row.DeliveredDate) : (row.date || ""),
          weight: row.Weight || row.weight || 0,
          loomId: rowLoomId,
          wageRate: wr,
          dhotiMeter: dm,
          wastePercentage: wp
        });
        pId = rowIndex + 1;
      });
      formProducts.push({ pId: pId, warpId: 0, meters: 0, color: "", date: "", weight: 0, loomId: 0, wageRate: 0, dhotiMeter: 0, wastePercentage: 0 });
      setSelectedProducts(formProducts);
    }
  }, [warpDetails?.length, looms]);

  const handleChange = (
    pId: number,
    field: keyof SizingRow,
    value: string | number
  ) => {
    setSelectedProducts((prev) =>
      prev.map((row) => {
        if (row.pId === pId) {
          const updated = { ...row, [field]: value };
          // Auto fill default loom wage rate if loomId changes and wageRate is 0 or empty
          if (field === 'loomId' && Number(value) > 0) {
            const selectedLoom = looms?.find((l: any) => Number(l.LoomId) === Number(value));
            if (selectedLoom) {
              if (selectedLoom.WageRate && (!row.wageRate || row.wageRate === 0)) {
                updated.wageRate = Number(selectedLoom.WageRate);
              }
              if (selectedLoom.DhotiMeter && (!row.dhotiMeter || row.dhotiMeter === 0)) {
                updated.dhotiMeter = Number(selectedLoom.DhotiMeter);
              }
              if (!row.wastePercentage || row.wastePercentage === 0) {
                updated.wastePercentage = selectedLoom.WastePercentage ? Number(selectedLoom.WastePercentage) : 2;
              }
            }
          }
          return updated;
        }
        return row;
      })
    );
  };

  const addProduct = (e: React.MouseEvent<HTMLButtonElement>, rowIndex: number) => {
    e.preventDefault();
    let date = warpDate ? warpDate : ''
    setSelectedProducts((prev) => [
      ...prev,
      { pId: rowIndex, warpId: 0, meters: 0, color: "", date, weight: 0, loomId: 0, wageRate: 0, dhotiMeter: 0, wastePercentage: 0 },
    ]);
  };

  const removeProduct = (rowIndex: number) => {
    let prodcts = selectedProducts.filter((row) => row.pId !== rowIndex);
    let withUpdatedId: SizingRow[] = [];
    prodcts.forEach((row, index) => {
      row.pId = index;
      withUpdatedId.push(row);
    });
    setSelectedProducts(withUpdatedId);
  };

  const totalMeters = selectedProducts?.length && selectedProducts.reduce(
    (sum, row) => sum + (Number(row.meters) || 0),
    0
  );

  const totalWeight = selectedProducts?.length && selectedProducts.reduce(
    (sum, row) => Math.round((sum + parseFloat(String(row.weight || 0))) * 100) / 100,
    0
  );

  useEffect(() => {
    setWarpDetails(selectedProducts);
  }, [selectedProducts, setWarpDetails]);

  const handleCommonChange = (field: string, value: any) => {
    if (field === 'color') {
      setColor(value)
    }
    setSelectedProducts((prev) => prev.map((row) => ({ ...row, [field]: value })));

  }

  return (
    <div className="p-4 border rounded-lg mt-4 bg-white shadow-sm">
      <h2 className="text-xl font-bold mb-4 text-gray-800">Add Warp & Wages</h2>
      <p className="mb-2 block text-sm font-medium">
        Common Change to update all the warp
      </p>
      <div className="mb-8 flex flex-wrap md:flex-nowrap gap-3 items-center">
        <div className="relative rounded-md w-40">
          <div className="relative">
            <Input
              id="date"
              name="date"
              type="date"
              placeholder="Date"
              value={warpDate}
              onChange={(e) => handleCommonChange("date", e.target.value)}
            />
          </div>
        </div>

        <Input wrapperClassName="w-auto"
          type="text"
          step="any"
          // value={meters || ""}
          onChange={(e) => handleCommonChange("color", e.target.value)
          }
          className="border p-2 rounded text-sm w-28"
          placeholder="Color"
        />

        <Input wrapperClassName="w-auto"
          type="number"
          step="any"
          // value={meters || ""}
          onChange={(e) => handleCommonChange("meters", Number(e.target.value))
          }
          className="border p-2 rounded text-sm w-28"
          placeholder="Meters"
        />

        {/* Weight */}
        <Input wrapperClassName="w-auto"
          type="number"
          step="any"
          // value={row.weight || ""}
          onChange={(e) =>
            handleCommonChange("weight", e.target.value)
          }
          className="border p-2 rounded text-sm w-28"
          placeholder="Weight"
        />
      </div>

      {selectedProducts?.length ?
        selectedProducts.map((row, rowIndex: number) => (
          <div
            key={`selP_${rowIndex}`}
            className="flex flex-wrap md:flex-nowrap gap-3 items-center mb-3 p-2 border border-gray-100 rounded-lg bg-gray-50/50"
          >
            <p className="w-8 font-bold text-gray-500 text-center">{rowIndex + 1}</p>

            {/* Date */}
            <Input wrapperClassName="w-auto"
              type="date"
              value={row.date || ""}
              onChange={(e) =>
                handleChange(rowIndex, "date", e.target.value)
              }
              className="border p-2 rounded text-sm w-36"
              placeholder="Date"
            />

            {/* Color */}
            <Input wrapperClassName="w-auto"
              type="text"
              value={row.color || ""}
              onChange={(e) =>
                handleChange(rowIndex, "color", e.target.value)
              }
              className="border p-2 rounded text-sm flex-1 max-w-[150px]"
              placeholder="Color"
            />

            {/* Meters */}
            <Input wrapperClassName="w-auto"
              type="number"
              step="any"
              value={row.meters || ""}
              onChange={(e) =>
                handleChange(rowIndex, "meters", Number(e.target.value))
              }
              className="border p-2 rounded text-sm max-w-[150px]"
              placeholder="Meters"
            />

            {/* Weight */}
            <Input wrapperClassName="w-auto"
              type="number"
              step="any"
              value={row.weight || ""}
              onChange={(e) =>
                handleChange(rowIndex, "weight", e.target.value)
              }
              className="border p-2 rounded text-sm w-[150px]"
              placeholder="Weight"
            />

            {/* Loom Select */}
            <div className="min-w-[150px]">
              <SearchDropdown
                hideLabel={true}
                showUserIcon={false}
                placeholder="Select a Loom..."
                items={(looms || []).map((l: any) => ({
                  id: l.LoomId,
                  label: l.LoomName,
                }))}
                value={
                  (() => {
                    const found = (looms || []).find((l: any) => Number(l.LoomId) === Number(row.loomId));
                    return found ? found.LoomName : '';
                  })()
                }
                onSelect={(item) => handleChange(rowIndex, "loomId", item ? Number(item.id) : 0)}
              />
            </div>

            {/* Wages Per Dhoti Field */}
            <div className="relative min-w-[100px]" title="Wages per Dhoti for this Warp">
              <Input
                type="number"
                step="0.01"
                value={row.wageRate !== undefined && row.wageRate !== 0 ? row.wageRate : ''}
                onChange={(e) =>
                  handleChange(rowIndex, "wageRate", Number(e.target.value))
                }
                className="border border-indigo-200 p-2 pl-8 rounded text-sm font-semibold text-indigo-900 min-w-[100px] focus:border-indigo-500 outline-none "
                placeholder="Wages/Dhoti"
              />
              <CurrencyRupeeIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500" />
            </div>

            {/* Meter Per Dhoti Field */}
            <div className="flex relative min-w-[150px]" title="Meter per Dhoti for this Warp (default from Job Work)">
              <Input
                type="number"
                step="0.01"
                value={row.dhotiMeter !== undefined && row.dhotiMeter !== 0 ? row.dhotiMeter : ''}
                onChange={(e) =>
                  handleChange(rowIndex, "dhotiMeter", Number(e.target.value))
                }
                className="border border-emerald-200 p-2 pl-3 pr-10 rounded text-sm font-semibold text-emerald-900 w-full focus:border-emerald-500 outline-none"
                placeholder="Meter/Dhoti"
              />
              <div className="pointer-events-none absolute left-12 top-1/2 -translate-y-1/2 text-xs min-w-[150px] font-semibold text-emerald-700">
                {row.dhotiMeter && Number(row.dhotiMeter) > 0 ? `${(Number(row.dhotiMeter) * 39.37).toFixed(1)}″` : 'm'}
              </div>
            </div>

            {/* Waste Percentage Field */}
            <div className="relative min-w-[95px]" title="Warp Waste % for this Warp (default from Loom)">
              <Input
                type="number"
                step="0.01"
                value={row.wastePercentage !== undefined && row.wastePercentage !== 0 ? row.wastePercentage : ''}
                onChange={(e) =>
                  handleChange(rowIndex, "wastePercentage", Number(e.target.value))
                }
                className="border border-amber-200 p-2 pr-6 rounded text-sm font-semibold text-amber-900 w-full focus:border-amber-500 outline-none"
                placeholder="Waste %"
              />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-amber-700">
                %
              </span>
            </div>

            {/* Remove Button */}
            <button
              type="button"
              onClick={() => removeProduct(rowIndex)}
              className="text-red-500 text-xs font-bold underline px-2"
            >
              Remove
            </button>
          </div>
        ))
        : null}

      {/* Add Product Button */}
      <div className="mt-3">
        <Button type="button" color={'blue'} onClick={(e) => addProduct(e, selectedProducts?.length)}>+ Add Warp</Button>
      </div>

      <div className="flex gap-6 mt-4 pt-3 border-t border-gray-200">
        <div className="font-bold text-sm text-gray-700">
          Total Meters: <span className="text-blue-700">{totalMeters?.toFixed(2)} m</span>
        </div>

        <div className="font-bold text-sm text-gray-700">
          Total Weight: <span className="text-blue-700">{totalWeight} kg</span>
        </div>
      </div>
    </div>
  );
}
