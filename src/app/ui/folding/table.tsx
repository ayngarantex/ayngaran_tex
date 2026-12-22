import React from 'react';
import { FoldingItems, formatDate, pageLimit } from "@/app/lib/utils";
import { fetchFoldingEntries } from "@/app/api/node/folding";
import { UpdateFolding, DeleteFolding } from "./buttons";
import { CalendarIcon, DocumentTextIcon } from "@heroicons/react/24/outline";

export default async function Table({
  query,
  currentPage,
  entryType = '',
  product = '',
  looms = [],
}: {
  query: string;
  currentPage: number;
  entryType?: string;
  product?: string;
  looms?: any[];
}) {
  const allItems = FoldingItems();
  const foldingItemList = product && allItems.includes(product) ? [product] : allItems;
  const entries = await fetchFoldingEntries(query, currentPage, pageLimit, entryType, product);

  const getRowTotal = (entry: any) =>
    product ? Number(entry.Items?.[product] || 0) : Number(entry.TotalCount || 0);

  // Compute column totals for current page (Given adds, Return reduces, Transfer adjusts net)
  const columnTotals: Record<string, { given: number; return: number; transfer: number; net: number; folded: number }> = {};
  foldingItemList.forEach(item => {
    let given = 0;
    let ret = 0;
    let transfer = 0;
    let folded = 0;
    entries.forEach((entry: any) => {
      const val = Number(entry.Items?.[item]) || 0;
      if (entry.Type === 'Transfer') {
        transfer += val;
      } else if (entry.Type === 'Return') {
        ret += val;
      } else {
        given += val;
      }
      if (entry.FoldedStatus?.toLowerCase() === 'folded') {
        folded += val;
      }
    });
    columnTotals[item] = { given, return: ret, transfer, net: given - ret + transfer, folded };
  });

  const totalPageGiven = entries.reduce((sum: number, entry: any) => {
    return sum + (entry.Type !== 'Return' && entry.Type !== 'Transfer' ? getRowTotal(entry) : 0);
  }, 0);
  const totalPageReturn = entries.reduce((sum: number, entry: any) => {
    return sum + (entry.Type === 'Return' ? getRowTotal(entry) : 0);
  }, 0);
  const totalPageFolded = entries.reduce((sum: number, entry: any) => {
    return sum + (entry.FoldedStatus?.toLowerCase() === 'folded' ? getRowTotal(entry) : 0);
  }, 0);
  const grandTotalPieces = totalPageGiven - totalPageReturn;

  return (
    <div className="mt-4 flow-root">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-xs text-slate-600">
          <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="py-3.5 pl-6 pr-3 whitespace-nowrap">
                Date
              </th>
              <th scope="col" className="px-3 py-3.5 whitespace-nowrap">
                DC #
              </th>
              {foldingItemList.map((item: string) => (
                <th key={item} scope="col" className="px-3 py-3.5 text-right whitespace-nowrap">
                  {item}
                </th>
              ))}
              <th scope="col" className="px-4 py-3.5 text-right font-extrabold text-slate-800 whitespace-nowrap bg-emerald-50/50">
                Total (Pcs)
              </th>
              <th scope="col" className="py-3.5 pl-3 pr-6 text-center whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>

          {entries.length > 0 && (
            <tfoot className="bg-slate-50/95 border-t-2 border-slate-300 font-bold text-slate-700">
              <tr>
                <td colSpan={2} className="py-3 pl-6 pr-3 uppercase tracking-wider text-xs">
                  <div className="font-bold text-slate-800">Page Total:</div>
                  <div className="text-[10px] text-slate-400 font-normal">Given / Return / Net</div>
                </td>
                {foldingItemList.map((item: string) => {
                  const stats = columnTotals[item] || { given: 0, return: 0, net: 0, folded: 0 };
                  const hasActivity = stats.given > 0 || stats.return > 0 || stats.folded > 0;
                  return (
                    <td key={item} className="px-3 py-2 text-right whitespace-nowrap">
                      {hasActivity ? (
                        <div className="flex flex-col items-end text-[11px] leading-tight">
                          {stats.given > 0 && (
                            <span className="text-blue-700 font-bold text-[10px]">+{stats.given.toLocaleString()}</span>
                          )}
                          {stats.return > 0 && (
                            <span className="text-amber-700 font-bold text-[10px]">-{stats.return.toLocaleString()}</span>
                          )}
                          {stats.folded > 0 && (
                            <span className="text-purple-700 font-bold text-[9px]">({stats.folded.toLocaleString()} fld)</span>
                          )}
                          <span className={`font-black pt-0.5 border-t border-slate-200 ${stats.net > 0 ? 'text-emerald-800' : stats.net < 0 ? 'text-amber-800' : 'text-slate-500'}`}>
                            {stats.net.toLocaleString()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-2 text-right whitespace-nowrap bg-emerald-100/60">
                  <div className="flex flex-col items-end text-[11px] leading-tight">
                    <span className="text-blue-800 font-bold text-[10px]">+{totalPageGiven.toLocaleString()}</span>
                    <span className="text-amber-800 font-bold text-[10px]">-{totalPageReturn.toLocaleString()}</span>
                    {totalPageFolded > 0 && (
                      <span className="text-purple-800 font-black text-[10px] bg-purple-100 px-1.5 py-0.5 rounded border border-purple-200 mt-0.5">
                        {totalPageFolded.toLocaleString()} Pcs Folded
                      </span>
                    )}
                    <span className="font-black text-emerald-900 text-sm pt-0.5 border-t border-emerald-300">
                      {grandTotalPieces.toLocaleString()} Pcs
                    </span>
                  </div>
                </td>
                <td className="py-3 pl-3 pr-6 text-center">&nbsp;</td>
              </tr>
            </tfoot>
          )}

          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={foldingItemList.length + 4} className="py-12 text-center text-sm font-medium text-slate-400">
                  No folding entries found. Click "+ New" to record a folding entry.
                </td>
              </tr>
            ) : (
              entries.map((entry: any) => {
                const isTransfer = entry.Type === 'Transfer';
                return (
                <tr key={entry.FoldingId} className={`hover:bg-slate-50/80 transition-colors ${isTransfer ? 'bg-indigo-50/60' : entry.Type === 'Return' ? 'bg-red-200' : ''}`}>
                  <td className="py-3 pl-6 pr-3 whitespace-nowrap font-bold text-slate-800">
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="h-4 w-4 text-emerald-600" />
                      <span>{formatDate(entry.Date)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap font-medium text-slate-600">
                    <div className="flex flex-col gap-1 items-start">
                      {entry.DcNumber ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-700">
                          <DocumentTextIcon className="h-3 w-3 text-slate-400" />
                          {entry.DcNumber}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                      <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                        {entry.Folder}
                      </span>
                      {(() => {
                        const st = entry.FoldedStatus?.toLowerCase();
                        if (entry.Type === 'Transfer') {
                          return (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                              Transfer
                            </span>
                          );
                        }
                        if (entry.Type !== 'Return' && st === 'folded') {
                          return (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                              F (No Wage)
                            </span>
                          );
                        }
                        if (entry.Type === 'Return' && st === 'shortage') {
                          return (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200">
                              Shortage
                            </span>
                          );
                        }
                        if (entry.Type === 'Return' && st === 'without_folding') {
                          return (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              Without Folding
                            </span>
                          );
                        }
                        if (entry.Type === 'Return' && st === 'damage') {
                          return (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              Damage
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </td>
                  {foldingItemList.map((item: string) => {
                    const count = Number(entry.Items?.[item]) || 0;
                    return (
                      <td key={item} className="px-3 py-3 text-right whitespace-nowrap">
                        {count !== 0 ? (
                          <span className={`font-bold px-1.5 py-0.5 rounded ${
                            isTransfer
                              ? count < 0
                                ? 'text-rose-800 bg-rose-100/80'
                                : 'text-emerald-800 bg-emerald-100/80'
                              : 'text-slate-800 bg-slate-100/70'
                          }`}>
                            {isTransfer && count > 0 ? `+${count.toLocaleString()}` : count.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right font-extrabold whitespace-nowrap bg-emerald-50/30">
                    <div className="flex flex-col items-end">
                      {isTransfer ? (
                        <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                          Transfer
                        </span>
                      ) : (
                        <span className={`font-black ${entry.Type === 'Return' ? 'text-amber-800' : 'text-blue-800'}`}>
                          {entry.Type === 'Return' ? '-' : '+'}{getRowTotal(entry).toLocaleString()} <span className="text-[10px] font-normal text-slate-400">Pcs</span>
                        </span>
                      )}
                      {entry.Type !== 'Return' && entry.Type !== 'Transfer' && entry.FoldedStatus?.toLowerCase() === 'folded' && (
                        <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 mt-0.5">
                          F (No Wage): {getRowTotal(entry).toLocaleString()} Pcs
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pl-3 pr-6 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <UpdateFolding entry={entry} looms={looms} type={entry.Type} />
                      <DeleteFolding id={entry.FoldingId} />
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
