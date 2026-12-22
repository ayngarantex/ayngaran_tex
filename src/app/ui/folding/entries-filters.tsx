'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export default function EntriesFilters({ items }: { items: string[] }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const currentType = searchParams.get('entryType') || '';
  const currentProduct = searchParams.get('product') || '';

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', 'entries');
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
        value={currentType}
        onChange={(e) => updateParam('entryType', e.target.value)}
        aria-label="Filter by Given or Taken"
        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700"
      >
        <option value="">All (Given &amp; Taken)</option>
        <option value="Given">Given</option>
        <option value="Return">Taken (Return)</option>
        <option value="Transfer">Transfer</option>
      </select>

      <select
        value={currentProduct}
        onChange={(e) => updateParam('product', e.target.value)}
        aria-label="Filter by Product"
        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700"
      >
        <option value="">All Products</option>
        {items.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  );
}
