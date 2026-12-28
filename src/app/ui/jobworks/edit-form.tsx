'use client'

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input } from '@/app/ui/common';
import { updateLoom } from '@/app/api/node/looms';

export default function EditForm({
  loom,
}: {
  loom: any;
}) {
  const [loomName, setLoomName] = useState("");
  const [loomType, setLoomType] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [address, setAddress] = useState("");
  const [count, setCount] = useState("");
  const [wageRate, setWageRate] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [dhotiMeter, setDhotiMeter] = useState("");
  const [wastePercentage, setWastePercentage] = useState("2");
  const [babbinWastePercentage, setBabbinWastePercentage] = useState("2");

  // Pre-fill state from loom data
  useEffect(() => {
    setLoomName(loom?.LoomName || "");
    setLoomType(loom?.LoomType || "");
    setContactNumber(loom?.ContactNumber || "");
    setAddress(loom?.Address || "");
    setCount(loom?.Count || "");
    setWageRate(loom?.WageRate !== undefined ? String(loom.WageRate) : "");
    setOpeningBalance(loom?.OpeningBalance !== undefined ? String(loom.OpeningBalance) : "");
    setDhotiMeter(loom?.DhotiMeter !== undefined && loom?.DhotiMeter !== null ? String(loom.DhotiMeter) : "");
    setWastePercentage(loom?.WastePercentage !== undefined && loom?.WastePercentage !== null ? String(loom.WastePercentage) : "2");
    setBabbinWastePercentage(loom?.BabbinWastePercentage !== undefined && loom?.BabbinWastePercentage !== null ? String(loom.BabbinWastePercentage) : "2");
  }, [loom]);

  const handleSubmit = async () => {
    const loomData = {
      LoomId: loom.LoomId,
      LoomName: loomName,
      LoomType: loomType,
      ContactNumber: contactNumber,
      Address: address,
      Count: count,
      WageRate: wageRate,
      OpeningBalance: openingBalance,
      DhotiMeter: dhotiMeter,
      WastePercentage: wastePercentage,
      BabbinWastePercentage: babbinWastePercentage
    };

    const res = await updateLoom(loomData);

    if (res) {
      window.location.href = '/admin/jobworks';
    }
  };

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <div className="rounded-md bg-blue-50 p-4 md:p-6">
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'>
          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-medium">
              Loom Name
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="name"
                name="name"
                type="text"
                value={loomName}
                onChange={(e) => {
                  setLoomName(e.target.value)
                }}
                placeholder="Loom name"
              />
            </div>
          </div>

          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-medium">
              Type
            </label>
            <div className="relative mt-2 rounded-md">
              <select
                id="customer"
                name="customerId"
                onChange={(e) => {
                  setLoomType(e.target.value)
                }}
                className="peer block w-full rounded-md border border-gray-200 py-2 pl-4 text-sm outline-2 placeholder:text-gray-500 bg-blue-100"
                value={loomType}
              >
                <option value="" disabled>Select Type</option>
                <option key='Loom' value='Loom'>Loom</option>
                <option key="Folding" value="Folding">Folding</option>
                <option key="Babbin" value="Babbin">Babbin</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="contact" className="mb-2 block text-sm font-medium">
              Contact Number
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="contact"
                name="contact"
                type="text"
                value={contactNumber}
                onChange={(e) => {
                  setContactNumber(e.target.value)
                }}
                placeholder="Enter contact number"
              />
            </div>
          </div>

          <div>
            <label htmlFor="count" className="mb-2 block text-sm font-medium">
              Total Looms
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="count"
                name="count"
                type="number"
                value={count}
                onChange={(e) => {
                  setCount(e.target.value)
                }}
                placeholder="Enter count"
              />
            </div>
          </div>

          <div>
            <label htmlFor="openingBalance" className="mb-2 block text-sm font-medium text-amber-800 font-bold">
              Opening Balance before 2026-09-27 (₹)
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="openingBalance"
                name="openingBalance"
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="e.g. 1500.00"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wageRate" className="mb-2 block text-sm font-medium text-slate-800 font-bold">
              Wage Rate per Dhoti (₹)
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="wageRate"
                name="wageRate"
                type="number"
                step="0.01"
                value={wageRate}
                onChange={(e) => setWageRate(e.target.value)}
                placeholder="e.g. 25.00"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="dhotiMeter" className="block text-sm font-medium text-emerald-800 font-bold">
                Meter of Dhoti (m)
              </label>
              {dhotiMeter && Number(dhotiMeter) > 0 ? (
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                  ≈ {(Number(dhotiMeter) * 39.37).toFixed(1)}″ ({(Number(dhotiMeter) * 39.37).toFixed(2)} inch)
                </span>
              ) : null}
            </div>
            <div className="relative mt-2 rounded-md">
              <Input
                id="dhotiMeter"
                name="dhotiMeter"
                type="number"
                step="0.01"
                value={dhotiMeter}
                onChange={(e) => setDhotiMeter(e.target.value)}
                placeholder="e.g. 1.89"
              />
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <span className="text-xs font-semibold text-emerald-700">
                  {dhotiMeter && Number(dhotiMeter) > 0 ? `${(Number(dhotiMeter) * 39.37).toFixed(1)}″` : 'm'}
                </span>
              </div>
            </div>
            {dhotiMeter && Number(dhotiMeter) > 0 && (
              <p className="mt-1 text-xs text-emerald-700 font-medium">
                ≈ {(Number(dhotiMeter) * 39.37).toFixed(2)} inches
              </p>
            )}
          </div>

          <div>
            <label htmlFor="wastePercentage" className="mb-2 block text-sm font-medium text-amber-800 font-bold">
              Warp Waste (%)
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="wastePercentage"
                name="wastePercentage"
                type="number"
                step="0.01"
                value={wastePercentage}
                onChange={(e) => setWastePercentage(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="babbinWastePercentage" className="mb-2 block text-sm font-medium text-purple-800 font-bold">
              Babbin Waste (%)
            </label>
            <div className="relative mt-2 rounded-md">
              <Input
                id="babbinWastePercentage"
                name="babbinWastePercentage"
                type="number"
                step="0.01"
                value={babbinWastePercentage}
                onChange={(e) => setBabbinWastePercentage(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-4">
            <label htmlFor="address" className="mb-2 block text-sm font-medium">
              Address
            </label>
            <div className="relative mt-2 rounded-md">
              <textarea
                id="address"
                name="address"
                rows={3}
                placeholder="Enter address"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value)
                }}
                className="peer block w-full rounded-md border border-gray-200 py-2 pl-4 text-sm outline-2 placeholder:text-gray-500 bg-blue-100"
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-4">
          <Link
            href="/admin/jobworks"
            className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
          >
            Cancel
          </Link>
          <Button onClick={handleSubmit} type="button">Update Job Work</Button>
        </div>
      </div>
    </form>
  );
}
