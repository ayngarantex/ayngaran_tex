'use client';
import { Input } from '@/app/ui/common/input';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import AyngaranLogo from '@/app/ui/ayngaran-logo.jpeg';
import { getProductMetadata } from '@/app/lib/productMetadata';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { useDebounce } from 'use-debounce';

interface Product {
  Id: number;
  Name: string | null;
  Type: string | null;
  HSNCode: string | null;
  Image?: string | null;
  Tags?: string | null;
  Description?: string | null;
  Details?: string | null;
  AvailableStock?: number | null;
  SoldCount?: number | null;
}

interface ProductCatalogProps {
  initialProducts: Product[];
}

export default function ProductCatalog({ initialProducts }: ProductCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery] = useDebounce(searchQuery, 200);

  // Perform client-side filtering in real-time using the debounced query
  const filteredProducts = useMemo(() => {
    const query = debouncedSearchQuery.trim().toLowerCase();
    if (!query) return initialProducts;

    return initialProducts.filter((product) => {
      const name = (product.Name || '').toLowerCase();
      const type = (product.Type || '').toLowerCase();
      const hsn = (product.HSNCode || '').toLowerCase();
      return name.includes(query) || type.includes(query) || hsn.includes(query);
    });
  }, [debouncedSearchQuery, initialProducts]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
      {/* Compact Flipkart/Amazon-style Sticky Header */}
      <header className="sticky top-0 z-50 bg-slate-900 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="bg-white rounded-md p-1 shrink-0">
              <Image
                src={AyngaranLogo}
                alt="Ayngaran Logo"
                width={36}
                height={24}
                className="w-8 h-5 sm:w-9 sm:h-6 object-contain"
                loading="eager"
                priority
                unoptimized
              />
            </div>
            <span className="text-sm sm:text-lg font-extrabold tracking-tight text-white truncate">
              Ayngaran Tex
            </span>
          </Link>

          {/* Search Bar (inline on tablet/desktop, full-width second row on mobile) */}
          <div className="order-3 md:order-2 w-full md:flex-1 md:max-w-xl bg-white rounded-lg flex items-center gap-1.5 px-2 py-0.5 shadow-xs">
            <div className="relative flex-grow">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dhoties, towels, border, cream..."
                className="w-full h-9 bg-transparent pl-8 pr-2 py-1 text-xs sm:text-sm text-slate-900 outline-none placeholder-slate-400 border-none"
              />
            </div>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-slate-500 hover:text-slate-800 px-2 font-bold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <Link
            href="/admin"
            className="order-2 md:order-3 inline-flex items-center justify-center rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold text-white transition-colors shrink-0"
          >
            <span className="sm:hidden">Admin</span>
            <span className="hidden sm:inline">Admin Portal</span>
          </Link>
        </div>
      </header>

      {/* Product Grid Section */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 flex-grow w-full">
        <div className="mb-5 sm:mb-8 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900">Catalog</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1">Showing premium quality weaves available</p>
          </div>
          <span className="text-[11px] sm:text-xs font-semibold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200 whitespace-nowrap">
            {filteredProducts.length} Products
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200 shadow-sm">
            <p className="text-slate-500 font-medium text-base sm:text-lg">No products found matching &quot;{searchQuery}&quot;</p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-4 text-sm font-bold text-blue-600 hover:underline"
            >
              Clear search filter
            </button>
          </div>
        ) : (
          /* 2x2 on mobile/APK, 3 on tablet, 4 on desktop */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
            {filteredProducts.map((product) => {
              const meta = getProductMetadata(product);
              return (
                <Link
                  key={product.Id}
                  href={`/products/${product.Id}`}
                  className="w-full flex flex-col rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:border-blue-300 transition-all group animate-fadeIn"
                >
                  {/* Image Aspect ratio 4:3 */}
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={meta.imageUrl}
                      alt={product.Name + ' ' + product.Details || 'Fabric Image'}
                      className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-white/90 backdrop-blur-xs px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[9px] sm:text-[10px] font-bold text-slate-900 shadow-xs tracking-wider uppercase border border-slate-200/30">
                      {product.HSNCode ? `HSN: ${product.HSNCode}` : 'Textile'}
                    </div>
                  </div>

                  {/* Product Details inside Card */}
                  <div className="p-3 sm:p-5 flex-grow flex flex-col justify-between">
                    <div>
                      {/* Name */}
                      <h3 className="text-xs sm:text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                        {product.Name + ' ' + product.Details || 'Premium Fabric'}
                      </h3>

                      {/* Tags */}
                      <div className="flex flex-wrap gap-1 mt-1.5 sm:mt-2.5">
                        {meta.tags.slice(0, 2).map((tag, idx) => (
                          <span
                            key={idx}
                            className="text-[9px] sm:text-[10px] font-bold bg-blue-50 text-blue-700 px-1.5 sm:px-2 py-0.5 rounded-md border border-blue-100/30"
                          >
                            # {tag}
                          </span>
                        ))}
                      </div>

                      {/* Description Preview */}
                      <p className="text-[11px] sm:text-xs text-slate-500 mt-2 sm:mt-3.5 line-clamp-2 leading-relaxed">
                        {meta.description}
                      </p>
                    </div>

                    {/* View Details Link */}
                    <div className="mt-3 sm:mt-5 border-t border-slate-100 pt-2.5 sm:pt-4 text-[11px] sm:text-xs font-bold text-blue-700">
                      View Details →
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      {/* Elegant Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h4 className="text-white font-bold text-base mb-3">Ayngaran Tex</h4>
            <p className="text-sm text-slate-400 leading-relaxed">
              Manufacturers and distributors of premium handloom and powerloom cotton textiles. Committed to quality weaving and traditional designs since 2022.
            </p>
          </div>
          <div>
            <h4 className="text-white font-bold text-base mb-3">Address & Contact</h4>
            <p className="text-sm text-slate-450 leading-relaxed">
              198 B Annan Nagar 5th Street,<br />
              Sabari Cables Severice, <br />
              Erode, Tamil Nadu, India.<br />
              Mobile: +91 9003613503
              +91 9994874400
            </p>
          </div>
          <div>
            <h4 className="text-white font-bold text-base mb-3">Operating Hours</h4>
            <p className="text-sm text-slate-455 leading-relaxed">
              Monday - Saturday: 9:00 AM - 8:00 PM<br />
              Sunday: Closed
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-8 border-t border-slate-800 text-center text-xs text-slate-500">
          &copy; {new Date().getFullYear()} Ayngaran Tex. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
