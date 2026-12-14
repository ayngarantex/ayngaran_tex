'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { XMarkIcon } from '@heroicons/react/24/outline';

export default function BabbinFilters({ looms }: { looms: any[] }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const currentLoomId = searchParams.get('loomId') || '';
  const currentColor = searchParams.get('color') || '';

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1');
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={currentLoomId}
        onChange={(e) => updateParam('loomId', e.target.value)}
        aria-label="Filter by Loom"
        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
      >
        <option value="">All Looms</option>
        <option value="in_hand">In Hand Stock</option>
        {looms.map((l) => (
          <option key={l.LoomId} value={l.LoomId}>
            {l.LoomName} ({l.LoomType || 'loom'})
          </option>
        ))}
      </select>

      {currentColor && (
        <button
          type="button"
          onClick={() => updateParam('color', '')}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-50 border border-indigo-200 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
        >
          Color: {currentColor}
          <XMarkIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
