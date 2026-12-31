'use client'
import Link from 'next/link';
import { Button, Input } from '@/app/ui/common';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { currentDate, formatDateNew, formatDateToLocalNew } from '@/app/lib/utils';
import { updateWarpSummary } from '@/app/api/node/warp';
import { useLoading } from '@/app/ui/loading-context';

export default function EditForm({
  summaryDetails,
}: {
  summaryDetails: any;
}) {
  const router = useRouter();
  const [summaryProducts, setSummaryProducts] = useState<any[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [warpDetails, setWarpDetails] = useState<any[]>([]);
  const [weftEntries, setWeftEntries] = useState<any[]>([]);
  const [babbinRatePerMeter, setBabbinRatePerMeter] = useState<string>("0.013");
  const [babbinWeight, setBabbinWeight] = useState<string>("0");

  useEffect(() => {
    setSummaryProducts(summaryDetails.warp_summary_details || []);
    setIsCompleted(!!summaryDetails.IsCompleted);
    setWarpDetails(summaryDetails.warp_detail || []);
    setWeftEntries(summaryDetails.weft_entries || []);
    const rate = summaryDetails.BabbinRatePerMeter !== undefined ? Number(summaryDetails.BabbinRatePerMeter) : Number(babbinRatePerMeter);
    const dhotiMeterFallback = (summaryDetails?.DhotiMeter && Number(summaryDetails.DhotiMeter) > 0)
      ? Number(summaryDetails.DhotiMeter)
      : ((summaryDetails?.LoomId === 11 || summaryDetails?.LoomId === 33) ? 1.89 : 1.93);
    const initRcvMeters = (summaryDetails.warp_summary_details || []).reduce((sum: number, p: any) => {
      const w = (summaryDetails.warp_detail || []).find((wd: any) => String(wd.WarpId) === String(p.WarpId));
      const rowMeter = (w?.DhotiMeter && Number(w.DhotiMeter) > 0) ? Number(w.DhotiMeter) : dhotiMeterFallback;
      return sum + ((Number(p.Count) || 0) * rowMeter);
    }, 0);
    const wt = Number((totalMeters * rate).toFixed(2));
    setBabbinRatePerMeter(String(rate));
    setBabbinWeight(String(wt));
  }, [summaryDetails]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showLoading, hideLoading } = useLoading();

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    showLoading();
    try {
      let filteredProducts: any = [];
      if (summaryProducts?.length) {
        summaryProducts.forEach((row: any) => {
          if (row.Date) {
            filteredProducts.push({
              DcId: row.DcId ? String(row.DcId) : undefined,
              WarpId: row.WarpId ? Number(row.WarpId) : null,
              Dc: Number(row.Dc || 0),
              Date: formatDateToLocalNew(row.Date),
              Piece: Number(row.Piece || 0),
              Count: String(row.Count || ""),
              Weight: String(row.Weight || "")
            });
          }
        });
      }
      const summaryData = {
        SizingId: Number(summaryDetails.SizingId),
        LoomId: Number(summaryDetails.LoomId),
        IsCompleted: isCompleted ? 1 : 0,
        BabbinRatePerMeter: Number(babbinRatePerMeter) || 0,
        BabbinWeight: Number(babbinWeight) || 0,
        weft_entries: weftEntries
          .filter((e: any) => e.Date && Number(e.Weight) > 0)
          .map((e: any) => ({
            LoomEntryId: e.LoomEntryId || undefined,
            Date: formatDateToLocalNew(e.Date),
            Type: e.Type || 'Weft',
            Weight: Number(e.Weight) || 0,
            Notes: e.Notes || '',
          })),
        warp_summary_details: filteredProducts,
        warp_detail: warpDetails.map((w: any) => {
          const warpEntries = summaryProducts
            .filter((p: any) => String(p.WarpId) === String(w.WarpId) && p.Date)
            .map((p: any) => p.Date)
            .sort((a: string, b: string) => new Date(a).getTime() - new Date(b).getTime());

          const computedStartDate = warpEntries.length > 0 ? warpEntries[0] : (w.StartDate || null);
          const computedEndDate = warpEntries.length > 0 ? warpEntries[warpEntries.length - 1] : (w.CompletedDate || null);

          const warpShortages = Array.isArray(w.shortages) ? w.shortages : [];
          const computedShortageTotal = warpShortages
            .filter((item: any) => (item.Type || 'Shortage') !== 'Damage')
            .reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0);
          const computedDamageTotal = warpShortages
            .filter((item: any) => item.Type === 'Damage')
            .reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0);

          return {
            WarpId: Number(w.WarpId),
            LoomNumber: w.LoomNumber || null,
            Shortage: Number(computedShortageTotal.toFixed(2)),
            Damage: Number(computedDamageTotal.toFixed(2)),
            shortages: warpShortages.map((s: any) => ({
              Type: s.Type || 'Shortage',
              ShortageDate: s.ShortageDate ? formatDateToLocalNew(s.ShortageDate) : null,
              Shortage: Number(s.Shortage) || 0,
              Note: s.Note || ''
            })),
            StartDate: computedStartDate ? formatDateToLocalNew(computedStartDate) : null,
            CompletedDate: w.CompletedDate ? (computedEndDate ? formatDateToLocalNew(computedEndDate) : formatDateToLocalNew(new Date())) : null
          };
        })
      };

      const res = await updateWarpSummary(summaryData);

      if (res) {
        router.push('/admin/warp');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
      hideLoading();
    }
  };

  const meterPerDhoti = (summaryDetails?.DhotiMeter && Number(summaryDetails.DhotiMeter) > 0)
    ? Number(summaryDetails.DhotiMeter)
    : ((summaryDetails?.LoomId === 11 || summaryDetails?.LoomId === 33) ? 1.89 : 1.93);

  const totalWarps = summaryDetails?.warp_detail?.length;

  const totalMeters = summaryDetails?.warp_detail?.length && summaryDetails?.warp_detail.reduce(
    (sum: any, row: any) => sum + Number(row.Meters),
    0
  );

  const totalWeight = summaryDetails?.warp_detail?.length && summaryDetails?.warp_detail.reduce(
    (sum: any, row: any) => sum + parseFloat(row.Weight || "0"),
    0
  );

  const totalRcvWeight = summaryProducts?.length && summaryProducts.reduce(
    (sum, row) => sum + parseFloat(row.Weight || "0"),
    0
  );

  const totalRcvMeters = (summaryProducts || []).reduce((sum: number, p: any) => {
    const w = (warpDetails || []).find((wd: any) => String(wd.WarpId) === String(p.WarpId));
    const rowMeter = (w?.DhotiMeter && Number(w.DhotiMeter) > 0) ? Number(w.DhotiMeter) : meterPerDhoti;
    return sum + ((Number(p.Count) || 0) * rowMeter);
  }, 0);

  const totalShortage = warpDetails?.length
    ? warpDetails.reduce((sum: number, row: any) => {
      const list = Array.isArray(row.shortages) ? row.shortages : [];
      if (list.length > 0) {
        return sum + list
          .filter((item: any) => (item.Type || 'Shortage') !== 'Damage')
          .reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0);
      }
      return sum + (Number(row.Shortage) || 0);
    }, 0)
    : 0;

  const totalDamage = warpDetails?.length
    ? warpDetails.reduce((sum: number, row: any) => {
      const list = Array.isArray(row.shortages) ? row.shortages : [];
      if (list.length > 0) {
        return sum + list
          .filter((item: any) => item.Type === 'Damage')
          .reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0);
      }
      return sum + (Number(row.Damage) || 0);
    }, 0)
    : 0;

  return (
    <form>
      <div className="rounded-md bg-blue-50 p-4 md:p-6">
        {/* Customer Select */}
        <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6'>
          <div className="mb-4 w-full">
            <label htmlFor="color" className="mb-2 block text-sm font-medium">
              Date
            </label>
            <div className="mt-2 rounded-md">
              {summaryDetails?.InvoiceDate && (
                <p className='font-semibold text-lg'>{formatDateNew(summaryDetails?.InvoiceDate)}</p>
              )}
            </div>
          </div>
          <div className="mb-4 w-full">
            <label htmlFor="color" className="mb-2 block text-sm font-medium">
              Color
            </label>
            <div className="mt-2 rounded-md">
              <p className='font-semibold text-lg'>{summaryDetails?.Color}</p>
            </div>
          </div>

          <div className="mb-4 w-2/6">
            <label htmlFor="loom" className="mb-2 block text-sm font-medium">
              Loom
            </label>
            <div className="mt-2 rounded-md flex items-center gap-6">
              <p className="font-semibold text-lg whitespace-nowrap">{summaryDetails?.LoomName}</p>
              <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 hover:bg-slate-50 transition-colors">
                <input
                  type="checkbox"
                  checked={isCompleted}
                  onChange={(e) => setIsCompleted(e.target.checked)}
                  className="h-4.5 w-4.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm font-semibold text-gray-700 select-none">Completed</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-6 mt-4">
          <div className="border rounded-lg mb-4 p-4 w-1/3 bg-white">
            <h1 className={`text-2xl mb-4`}>Warp Details ({totalWarps})</h1>
            <div
              key={`selP0`}
              className="flex gap-3 items-center mb-2 w-full"
            >
              <div className='flex flex-col w-1/2'>
                <p className='font-semibold text-lg w-full'>
                  Meter
                  <span className='ml-2 text-blue-600 font-medium mr-1'>({(totalMeters || 0).toFixed(2)})</span>
                </p>
                <p className='font-semibold text-lg w-full my-2'>
                  Dhoties
                  <span className='ml-2 text-blue-600 font-medium'>
                    ({warpDetails?.length
                      ? warpDetails.reduce((sum: number, w: any) => sum + Math.floor((Number(w.Meters) || 0) / ((w.DhotiMeter && Number(w.DhotiMeter) > 0) ? Number(w.DhotiMeter) : meterPerDhoti)), 0)
                      : Math.floor((totalMeters || 0) / meterPerDhoti)})
                  </span>
                </p>
                <p className='font-semibold text-lg w-full'>Weight <span className='ml-2 text-blue-600 font-medium'>({(totalWeight || 0).toFixed(2)})</span></p>
              </div>
              <div className='flex flex-col w-1/2'>
                <p className='font-semibold text-lg w-full my-1'>
                  Shortage
                  <span className='ml-2 text-red-600 font-medium'>({Number(totalShortage || 0).toFixed(2)})</span>
                </p>
                <p className='font-semibold text-lg w-full'>
                  Damage
                  <span className='ml-2 text-orange-600 font-medium'>({Number(totalDamage || 0).toFixed(2)})</span>
                </p>
                <p className='font-semibold text-lg w-full'>Rcv Weight <span className='ml-2 text-blue-600 font-medium'>({(totalRcvWeight || 0).toFixed(2)})</span></p>
              </div>
            </div>
            {warpDetails?.length ?
              warpDetails.map((row: any, rowIndex: number) => {
                const warpEntries = summaryProducts
                  .filter((p: any) => String(p.WarpId) === String(row.WarpId) && p.Date)
                  .map((p: any) => p.Date)
                  .sort((a: string, b: string) => new Date(a).getTime() - new Date(b).getTime());

                const warpReceivedDhoties = summaryProducts
                  .filter((p: any) => String(p.WarpId) === String(row.WarpId))
                  .reduce((sum: number, p: any) => sum + Number(p.Count || 0), 0);

                const warpReceivedWeight = summaryProducts
                  .filter((p: any) => String(p.WarpId) === String(row.WarpId))
                  .reduce((sum: number, p: any) => sum + Number(p.Weight || 0), 0);

                const rowMeterPerDhoti = (row.DhotiMeter && Number(row.DhotiMeter) > 0) ? Number(row.DhotiMeter) : meterPerDhoti;
                const isWarpCompleted = !!row.CompletedDate;
                const startDateToDisplay = warpEntries.length > 0 ? warpEntries[0] : (row.StartDate || null);
                const endDateToDisplay = warpEntries.length > 0 ? warpEntries[warpEntries.length - 1] : (row.CompletedDate || null);

                return (
                  <div
                    key={`selP_${rowIndex}`}
                    className={`flex flex-col mb-3 p-3 rounded-lg border text-sm ${((Array.isArray(row.shortages) ? row.shortages : []).filter((i: any) => (i.Type || 'Shortage') !== 'Damage').reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0)) > 0 ? 'bg-orange-200 border-orange-200' : (isWarpCompleted ? 'bg-green-200 border-green-200' : 'bg-gray-50 border-gray-200')}`}
                  >
                    <div className="flex justify-between items-center font-medium text-gray-800 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold">Warp #{rowIndex + 1} (ID: {row.WarpId})</span>
                        {/* {isWarpCompleted && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700 border border-green-300">
                            Completed
                          </span>
                        )} */}
                      </div>
                      {/* Loom Number Input */}
                      <div className="flex items-center gap-2 mb-2 text-xs">
                        <span className="font-semibold text-gray-600">Loom No:</span>
                        <Input wrapperClassName="w-auto"
                          type="text"
                          value={row.LoomNumber || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWarpDetails((prev) =>
                              prev.map((w, idx) =>
                                idx === rowIndex ? { ...w, LoomNumber: val } : w
                              )
                            );
                          }}
                          className="border border-gray-300 px-2 py-1 rounded w-12 text-xs font-semibold text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="Loom No"
                        />
                      </div>
                      <label className="inline-flex items-center gap-1 cursor-pointer text-xs font-semibold text-gray-700 hover:text-blue-600 select-none self-center">
                        <input
                          type="checkbox"
                          checked={isWarpCompleted}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setWarpDetails((prev) =>
                              prev.map((w, idx) =>
                                idx === rowIndex
                                  ? { ...w, CompletedDate: checked ? formatDateToLocalNew(new Date()) : null }
                                  : w
                              )
                            );
                          }}
                          className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <span>Completed</span>
                      </label>
                    </div>

                    <div className="flex font-medium text-gray-800 mb-1">
                      {warpReceivedDhoties > 0 && (
                        <span className="text-blue-600 font-bold">Tot: ({Math.floor((row.Meters || 0) / rowMeterPerDhoti)}) dhoties</span>
                      )}
                    </div>
                    <div className="flex justify-between font-medium text-gray-800 mb-1">
                      {warpReceivedDhoties > 0 && (
                        <>
                          <span className="text-red-600 font-bold">Diff: {Math.floor((row.Meters || 0) / rowMeterPerDhoti) - warpReceivedDhoties} dhoties</span>
                          <span className="text-purple-600 font-bold">Wght: {(warpReceivedWeight).toFixed(2)}</span>
                          <span className="text-blue-600 font-bold">Rcvd: {warpReceivedDhoties} dhoties</span>
                        </>
                      )}
                    </div>
                    <div className="flex gap-2 mb-1">
                      <div className="w-1/3 text-gray-600 text-xs">Meter: <span className="font-semibold text-gray-900">{row.Meters || 0}</span></div>
                      <div className="w-1/3 text-gray-600 text-xs">Weight: <span className="font-semibold text-gray-900">{row.Weight || 0}</span></div>
                      <div className="w-1/3 text-gray-600 text-xs">M/Dhoti: <span className="font-semibold text-emerald-800">{rowMeterPerDhoti} m ({(rowMeterPerDhoti * 39.37).toFixed(1)}″)</span></div>
                    </div>

                    {/* Shortages & Damages per Warp (supports multiple entries) */}
                    <div className="mt-1.5 pt-1.5 border-t border-gray-200/70 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-red-700">
                          Shortage: {((Array.isArray(row.shortages) ? row.shortages : []).filter((i: any) => (i.Type || 'Shortage') !== 'Damage').reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0)).toFixed(2)}
                          {' · '}
                          <span className="text-orange-700">
                            Damage: {((Array.isArray(row.shortages) ? row.shortages : []).filter((i: any) => i.Type === 'Damage').reduce((s: number, item: any) => s + (Number(item.Shortage) || 0), 0)).toFixed(2)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setWarpDetails((prev) =>
                              prev.map((w, idx) => {
                                if (idx !== rowIndex) return w;
                                const cur = Array.isArray(w.shortages) ? w.shortages : [];
                                return {
                                  ...w,
                                  shortages: [...cur, { Type: 'Shortage', ShortageDate: formatDateToLocalNew(new Date()), Shortage: '', Note: '' }],
                                };
                              })
                            );
                          }}
                          className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold hover:bg-red-200 cursor-pointer"
                        >
                          + Add Entry
                        </button>
                      </div>

                      {(Array.isArray(row.shortages) ? row.shortages : []).map((sItem: any, sIdx: number) => (
                        <div key={`short_${rowIndex}_${sIdx}`} className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={sItem.Type || 'Shortage'}
                            onChange={(e) => {
                              const val = e.target.value;
                              setWarpDetails((prev) =>
                                prev.map((w, idx) => {
                                  if (idx !== rowIndex) return w;
                                  const next = (w.shortages || []).map((it: any, i: number) =>
                                    i === sIdx ? { ...it, Type: val } : it
                                  );
                                  return { ...w, shortages: next };
                                })
                              );
                            }}
                            className={`border px-1.5 py-1 rounded text-[11px] font-bold bg-white ${sItem.Type === 'Damage' ? 'border-orange-300 text-orange-800' : 'border-red-200 text-red-800'}`}
                          >
                            <option value="Shortage">Shortage</option>
                            <option value="Damage">Damage</option>
                          </select>
                          <div className='grid grid-cols-4'>
                            <Input wrapperClassName="w-auto"
                              type="date"
                              value={sItem.ShortageDate ? formatDateToLocalNew(sItem.ShortageDate) : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setWarpDetails((prev) =>
                                  prev.map((w, idx) => {
                                    if (idx !== rowIndex) return w;
                                    const next = (w.shortages || []).map((it: any, i: number) =>
                                      i === sIdx ? { ...it, ShortageDate: val } : it
                                    );
                                    return { ...w, shortages: next };
                                  })
                                );
                              }}
                              className="border border-gray-300 px-1.5 py-1 rounded text-[11px] bg-white w-[108px]"
                            />
                            <Input wrapperClassName="w-auto"
                              type="number"
                              step="any"
                              min="0"
                              value={sItem.Shortage !== undefined && sItem.Shortage !== null ? sItem.Shortage : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setWarpDetails((prev) =>
                                  prev.map((w, idx) => {
                                    if (idx !== rowIndex) return w;
                                    const next = (w.shortages || []).map((it: any, i: number) =>
                                      i === sIdx ? { ...it, Shortage: val } : it
                                    );
                                    return { ...w, shortages: next };
                                  })
                                );
                              }}
                              className="border border-red-200 px-2 py-1 rounded w-14 text-xs font-semibold text-red-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                              placeholder="Qty"
                            />
                            <Input wrapperClassName="w-auto"
                              type="text"
                              value={sItem.Note || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setWarpDetails((prev) =>
                                  prev.map((w, idx) => {
                                    if (idx !== rowIndex) return w;
                                    const next = (w.shortages || []).map((it: any, i: number) =>
                                      i === sIdx ? { ...it, Note: val } : it
                                    );
                                    return { ...w, shortages: next };
                                  })
                                );
                              }}
                              className="border border-gray-300 px-2 py-1 rounded text-[11px] bg-white flex-1 min-w-[150px]"
                              placeholder="Note"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setWarpDetails((prev) =>
                                  prev.map((w, idx) => {
                                    if (idx !== rowIndex) return w;
                                    const next = (w.shortages || []).filter((_: any, i: number) => i !== sIdx);
                                    return { ...w, shortages: next };
                                  })
                                );
                              }}
                              className="px-1.5 py-0.5 rounded text-red-600 hover:bg-red-100 font-bold cursor-pointer"
                              title="Remove entry"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Dates (Start & End) */}
                    <div className="flex justify-between gap-10 mt-2 pt-2 border-t border-gray-200 text-xs text-gray-600">
                      <>
                        <span className="font-medium text-gray-600 mr-2">Start Date:</span>
                        <span className="font-semibold text-blue-700 mr-2">
                          {startDateToDisplay ? formatDateNew(startDateToDisplay) : '-'}
                        </span>
                      </>
                      {isWarpCompleted && (
                        <>
                          <span className="font-medium text-gray-600 mr-2">End Date:</span>
                          <span className="font-semibold text-green-700">
                            {endDateToDisplay ? formatDateNew(endDateToDisplay) : '-'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
              : null}
          </div>

          <PieceReceivedDetails
            summaryDetails={summaryDetails}
            summaryProducts={summaryProducts}
            setSummaryProducts={setSummaryProducts}
            warpDetails={warpDetails}
          />
        </div>

        {/* Weft, Kuri Cone & Hybrid Babbin Weight Reconciliation */}
        {(() => {
          const weftSum = weftEntries
            .filter((e) => (e.Type || 'Weft') === 'Weft')
            .reduce((s, e) => s + (Number(e.Weight) || 0), 0);
          const kuriSum = weftEntries
            .filter((e) => e.Type === 'Kuri Cone')
            .reduce((s, e) => s + (Number(e.Weight) || 0), 0);
          const returnConeSum = weftEntries
            .filter((e) => e.Type === 'Return Cone')
            .reduce((s, e) => s + (Number(e.Weight) || 0), 0);
          const babbinWtNum = Number(babbinWeight) || 0;
          const babbinRan = (Number(totalRcvMeters) * Number(babbinRatePerMeter)).toFixed(2)
          const warpWtNum = Number(totalWeight) || 0;
          const loomWastePct = Number(summaryDetails?.WastePercentage) || 2;
          const warpWasteWt = Number(
            (warpDetails || []).reduce((sum: number, w: any) => {
              const wt = Number(w.Weight) || 0;
              const pct = Number(w.WastePercentage) > 0 ? Number(w.WastePercentage) : loomWastePct;
              return sum + (wt * pct) / 100;
            }, 0).toFixed(3)
          );
          const totalGivenWt = warpWtNum + weftSum + kuriSum + babbinWtNum;
          const totalReceivedWt = (Number(totalRcvWeight) || 0) + returnConeSum + warpWasteWt;
          const diffWt = totalGivenWt - totalReceivedWt;

          return (
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">
                    Weft, Kuri Cone &amp; Babbin Weight Reconciliation
                  </h2>
                  <p className="text-xs text-slate-500">
                    Weft / Kuri Cone entries here automatically sync to Loom Entries against this Warp Summary
                  </p>
                </div>

                {/* Hybrid Babbin Estimator */}
                <div className="flex flex-wrap items-center gap-3 bg-indigo-50/70 border border-indigo-200 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-indigo-900">Babbin kg/m:</span>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={babbinRatePerMeter}
                      onChange={(e) => {
                        const r = e.target.value;
                        setBabbinRatePerMeter(r);
                        const est = ((Number(totalRcvMeters) || 0) * (Number(r) || 0)).toFixed(2);
                        setBabbinWeight(est);
                      }}
                      className="w-20 rounded border border-indigo-300 bg-white px-2 py-1 text-xs font-bold text-indigo-900"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-indigo-900">Total Meter Est Babbin Wt (kg):</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={babbinWeight}
                      onChange={() => { }}
                      className="w-20 rounded border border-indigo-300 bg-white px-2 py-1 text-xs font-black text-indigo-950"
                    />
                  </div>
                </div>
              </div>

              {/* Weft / Kuri / Return Cone Entries */}
              <div className="space-y-2">
                {weftEntries.length === 0 ? (
                  <p className="text-xs text-slate-400">No Weft or Kuri Cone entries added for this warp yet.</p>
                ) : (
                  <div className="space-y-2">
                    {weftEntries.map((entry, idx) => (
                      <div key={`weft_${entry.LoomEntryId || idx}`} className="flex flex-wrap items-center gap-3 w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/60">
                        <Input
                          wrapperClassName="w-full sm:w-36"
                          type="date"
                          value={entry.Date ? formatDateToLocalNew(entry.Date) : ''}
                          onChange={(e) =>
                            setWeftEntries((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, Date: e.target.value } : r))
                            )
                          }
                          className="text-xs"
                        />
                        <select
                          value={entry.Type || 'Weft'}
                          onChange={(e) =>
                            setWeftEntries((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, Type: e.target.value } : r))
                            )
                          }
                          className="h-10 border border-slate-300 rounded-md px-2.5 text-xs font-semibold bg-white"
                        >
                          <option value="Weft">Weft</option>
                          <option value="Kuri Cone">Kuri Cone</option>
                          <option value="Return Cone">Return Cone</option>
                        </select>
                        <Input
                          wrapperClassName="w-full sm:w-28"
                          type="number"
                          step="0.001"
                          placeholder="Weight (kg)"
                          value={entry.Weight || ''}
                          onChange={(e) =>
                            setWeftEntries((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, Weight: e.target.value } : r))
                            )
                          }
                          className="text-xs"
                        />
                        <Input
                          wrapperClassName="flex-1 min-w-[160px]"
                          type="text"
                          placeholder="Notes..."
                          value={entry.Notes || ''}
                          onChange={(e) =>
                            setWeftEntries((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, Notes: e.target.value } : r))
                            )
                          }
                          className="text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setWeftEntries((prev) => prev.filter((_, i) => i !== idx))}
                          className="shrink-0 text-red-600 hover:text-red-800 text-xs font-semibold underline px-2 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  onClick={() =>
                    setWeftEntries((prev) => [
                      ...prev,
                      { Date: currentDate(), Type: 'Weft', Weight: '', Notes: '' },
                    ])
                  }
                >
                  + Add Weft / Kuri Cone
                </Button>
              </div>

              {/* Weight Reconciliation Totals */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 pt-3 border-t border-slate-200 text-sm">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-semibold">Warp Wt</div>
                  <div className="text-sm font-extrabold text-slate-800">{warpWtNum.toFixed(2)} kg</div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-semibold">Weft Wt</div>
                  <div className="text-sm font-extrabold text-slate-800">{weftSum.toFixed(2)} kg</div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-semibold">Kuri Cone</div>
                  <div className="text-sm font-extrabold text-slate-800">{kuriSum.toFixed(2)} kg</div>
                </div>
                <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-2.5">
                  <div className="text-indigo-700 font-semibold">Babbin (Est.)</div>
                  <div className="text-sm font-extrabold text-indigo-900">{babbinRan} kg</div>
                </div>
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-2.5">
                  <div className="text-blue-700 font-semibold">Total Given</div>
                  <div className="text-sm font-black text-blue-900">{totalGivenWt.toFixed(2)} kg</div>
                </div>
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5">
                  <div className='flex'>
                    <div className="text-amber-800 font-semibold">Warp&nbsp;Waste&nbsp;%</div>
                    <div className="font-bold ml-1 text-amber-700">{totalWeight.toFixed(2)}&nbsp;kg</div>
                  </div>
                  <div className="text-sm font-extrabold text-amber-900">{warpWasteWt.toFixed(3)} kg</div>

                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5">
                  <div className="text-emerald-700 font-semibold">Total Received</div>
                  <div className="text-sm font-black text-emerald-900">{totalReceivedWt.toFixed(2)} kg</div>
                  <div className="text-sm font-bold text-emerald-700">({totalRcvMeters.toFixed(2)}) m</div>
                  {returnConeSum > 0 && (
                    <div className="text-[10px] text-emerald-700">(Ret Cone: {returnConeSum.toFixed(2)})</div>
                  )}
                </div>
                <div
                  className={`rounded-lg border p-2.5 ${diffWt < -0.01
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : diffWt > 0.01
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    }`}
                >
                  <div className="font-semibold">
                    {diffWt < -0.01 ? 'Excess Weight' : diffWt > 0.01 ? 'Balance Wt' : 'Tallied'}
                  </div>
                  <div className="text-sm font-black">
                    {diffWt < -0.01
                      ? `+${Math.abs(diffWt).toFixed(2)} kg`
                      : `${diffWt.toFixed(2)} kg`}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
      <div className="mt-6 flex justify-end gap-4">
        <Link
          href="/admin/warp"
          className="flex h-10 items-center rounded-lg bg-blue-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-blue-200"
        >
          Cancel
        </Link>
        <Button type="button" onClick={handleSubmit} loading={isSubmitting}>Update</Button>
      </div>
    </form >
  );
}

interface PieceReceivedProps {
  summaryDetails: any;
  summaryProducts: any[];
  setSummaryProducts: React.Dispatch<React.SetStateAction<any[]>>;
  warpDetails: any[];
}

function PieceReceivedDetails({ summaryDetails, summaryProducts, setSummaryProducts, warpDetails }: PieceReceivedProps) {
  const meterPerDhoti = (summaryDetails?.DhotiMeter && Number(summaryDetails.DhotiMeter) > 0)
    ? Number(summaryDetails.DhotiMeter)
    : ((summaryDetails?.LoomId === 11 || summaryDetails?.LoomId === 33) ? 1.89 : 1.93);
  const handleChange = (
    index: number,
    field: string,
    value: string | number | null
  ) => {
    setSummaryProducts((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row
      )
    );
  };

  const addProduct = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setSummaryProducts((prev) => [
      ...prev,
      { DcId: undefined, WarpId: null, Dc: "", Date: currentDate(), Piece: 0, Count: "", Weight: "" },
    ]);
  };

  const activeWarps = warpDetails.filter((w: any) => !w.CompletedDate);

  const autoFillWarps = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const warpsToFill = activeWarps.length > 0 ? activeWarps : warpDetails;
    if (!warpsToFill.length) return;
    const newRows = warpsToFill.map((w: any) => ({
      DcId: undefined,
      WarpId: w.WarpId,
      Dc: "",
      Date: currentDate(),
      Piece: 0,
      Count: "",
      Weight: ""
    }));
    setSummaryProducts((prev) => [...prev, ...newRows]);
  };

  const removeProduct = (indexToRemove: number) => {
    setSummaryProducts((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const totalPiece = summaryProducts?.length && summaryProducts.reduce(
    (sum, row) => sum + Number(row.Piece || 0),
    0
  );

  const totalDhoties = summaryProducts?.length && summaryProducts.reduce(
    (sum, row) => sum + Number(row.Count || 0),
    0
  );

  const totalWeight = summaryProducts?.length && summaryProducts.reduce(
    (sum, row) => sum + parseFloat(row.Weight || "0"),
    0
  );

  return (
    <div className="p-4 border rounded-lg mb-4 w-2/3 bg-white">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Piece Received Details</h2>
        {warpDetails.length > 0 && (
          <button
            type="button"
            onClick={autoFillWarps}
            className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 font-semibold px-3 py-1.5 rounded border border-blue-200 transition-colors"
          >
            + Add Row For Each {activeWarps.length < warpDetails.length ? "Active " : ""}Warp ({activeWarps.length})
          </button>
        )}
      </div>

      {summaryProducts?.length ? (
        <div className="flex flex-col gap-2 mb-4 w-full">
          <div className="flex gap-2 font-semibold text-xs text-gray-600 mb-1 w-full items-center">
            <span className="w-6 text-center">S.No</span>
            <span className="w-[20%]">Warp</span>
            <span className="w-[22%]">Date</span>
            <span className="w-[14%]">DC No</span>
            <span className="w-[12%]">Piece</span>
            <span className="w-[12%]">Count</span>
            <span className="w-[12%]">Weight</span>
            <span className="w-12"></span>
          </div>

          {summaryProducts.map((row, rowIndex: number) => (
            <div
              key={`summary_row_${rowIndex}`}
              className="flex gap-2 items-center w-full"
            >
              <p className="w-6 text-center font-medium text-xs">{rowIndex + 1}</p>

              {/* Warp Selector */}
              <select
                value={row.WarpId || ""}
                onChange={(e) =>
                  handleChange(rowIndex, "WarpId", e.target.value ? Number(e.target.value) : null)
                }
                className={`border p-2 rounded w-[180px] text-xs ${!row.WarpId || activeWarps.map(w => w.WarpId).includes(row.WarpId) ? 'bg-white' : 'bg-green-300'}`}
                disabled={row.WarpId && !activeWarps.map(w => w.WarpId).includes(row.WarpId)}
              >
                <option value="">General / Unassigned</option>
                {warpDetails.map((w: any, wIdx: number) => (
                  <option key={`w_opt_${w.WarpId}`} value={w.WarpId}>
                    Warp #{wIdx + 1} {w?.LoomNumber ? '(' + w?.LoomNumber + ')' : ''} {w.CompletedDate ? " (Completed)" : ""}
                  </option>
                ))}
              </select>

              {/* Date */}
              <Input wrapperClassName="w-auto"
                type="date"
                value={row.Date ? formatDateToLocalNew(row.Date) : ""}
                onChange={(e) =>
                  handleChange(rowIndex, "Date", e.target.value)
                }
                className="border p-2 rounded w-[22%] text-xs"
              />

              {/* Dc */}
              <Input wrapperClassName="w-auto"
                type="text"
                value={row.Dc || ""}
                onChange={(e) =>
                  handleChange(rowIndex, "Dc", e.target.value)
                }
                className="border p-2 rounded w-[14%] text-xs"
                placeholder="DC"
              />

              {/* piece */}
              <Input wrapperClassName="w-auto"
                type="number"
                value={row.Piece || ''}
                onChange={(e) =>
                  handleChange(rowIndex, "Piece", Number(e.target.value))
                }
                className="border p-2 rounded w-[12%] text-xs"
                placeholder="Piece"
              />

              {/* Count */}
              <Input wrapperClassName="w-auto"
                type="text"
                value={row.Count || ""}
                onChange={(e) =>
                  handleChange(rowIndex, "Count", e.target.value)
                }
                className="border p-2 rounded w-[12%] text-xs"
                placeholder="Count"
              />

              {/* weight */}
              <Input wrapperClassName="w-auto"
                type="text"
                value={row.Weight || ""}
                onChange={(e) =>
                  handleChange(rowIndex, "Weight", e.target.value)
                }
                className="border p-2 rounded w-[12%] text-xs"
                placeholder="Wt"
              /> {row.Weight ? ((Number(row.Weight) / Number(row.Count)).toFixed(3)) : "0.000"}

              {/* Remove Button */}
              <button
                type="button"
                onClick={() => removeProduct(rowIndex)}
                className="text-red-500 hover:text-red-700 text-xs underline w-12 text-left"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-gray-500 text-sm mb-4">No pieces received records added yet.</p>
      )}


      {/* Add Product Button */}
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={addProduct}
        >
          + Add Row
        </Button>
      </div>

      {/* Total */}
      <div className="flex border-t mt-4 pt-4">
        <div className="mt-2 font-bold text-sm pr-8">
          Piece: {totalPiece || 0}
        </div>
        <div className="mt-2 font-bold text-sm pr-8">
          Dhoties: {totalDhoties || 0}
        </div>
        <div className="mt-2 font-bold text-sm pr-8">
          Meter {totalDhoties ? ((totalDhoties || 0) * meterPerDhoti) : 0}
        </div>
        <div className="mt-2 font-bold text-sm">
          Weight: {(totalWeight || 0).toFixed(2)}
        </div>
      </div>
    </div>
  );
}
