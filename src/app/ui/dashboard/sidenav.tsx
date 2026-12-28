'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import NavLinks from '@/app/ui/dashboard/nav-links';
import Image from "next/image";
import AyngaranLogo from '@/app/ui/ayngaran-logo-black.jpeg';
import { PowerIcon, Bars3Icon, XMarkIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/navigation';

export default function SideNav() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, startRefreshTransition] = useTransition();
  const router = useRouter();

  const handleRefresh = () => {
    startRefreshTransition(() => {
      router.refresh();
    });
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch (e) {
      console.error('Logout error:', e);
    }
    document.cookie = 'token=; Max-Age=0; path=/;';
    router.push('/admin/login');
  };

  return (
    <div className="flex h-full flex-col">
      {/* Mobile & Tablet Top Bar */}
      <div className="flex items-center justify-between bg-black px-4 py-3 text-white lg:hidden border-b border-slate-800">
        <Link href="/admin" className="flex items-center gap-2">
          <Image
            src={AyngaranLogo}
            alt="Ayngaran Logo"
            width={40}
            height={40}
            className="w-10 h-10 object-contain rounded-md"
            loading="eager"
            priority
            unoptimized
          />
          <span className="text-lg font-bold tracking-wide text-white">Ayngaran Tex</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="rounded-lg bg-slate-800 p-2 text-white hover:bg-slate-700 disabled:opacity-70 transition-colors cursor-pointer"
            aria-label="Refresh page"
            title="Refresh latest data"
          >
            <ArrowPathIcon className={`h-6 w-6 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="rounded-lg bg-slate-800 p-2 text-white hover:bg-slate-700"
            aria-label="Toggle Navigation Menu"
          >
            {isOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Backdrop & Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs lg:hidden" onClick={() => setIsOpen(false)}>
          <div
            className="fixed inset-y-0 left-0 z-50 w-72 bg-slate-50 p-4 shadow-2xl flex flex-col border-r border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 bg-black p-3 rounded-lg text-white">
              <div className="flex items-center gap-2">
                <Image
                  src={AyngaranLogo}
                  alt="Ayngaran Logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 object-contain"
                  loading="eager"
                  unoptimized
                />
                <span className="text-base font-bold text-white">Ayngaran Tex</span>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-slate-300 hover:text-white"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 py-2">
              <NavLinks onItemClick={() => setIsOpen(false)} />
            </div>

            <div className="pt-4 border-t border-slate-200 mt-auto">
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-lg bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors shadow-xs"
              >
                <PowerIcon className="h-5 w-5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Scrollable Nav Container */}
      <div className="hidden lg:flex h-full flex-col px-3 py-4 bg-slate-50 border-r border-slate-200">
        <Link
          className="mb-4 flex flex-col items-center justify-center rounded-xl bg-black p-4 text-center shadow-md"
          href="/admin"
        >
          <Image
            src={AyngaranLogo}
            alt="Ayngaran Logo"
            width={96}
            height={56}
            className="w-24 h-14 object-contain mb-1"
            loading="eager"
            priority
            unoptimized
          />
          <span className="text-xl font-extrabold text-white tracking-wide">Ayngaran Tex</span>
        </Link>

        <div className="flex grow flex-col space-y-2 overflow-y-auto pr-1">
          <NavLinks />
        </div>

        <div className="pt-4 mt-auto border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex w-full items-center gap-3 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 border border-emerald-200 hover:border-transparent disabled:opacity-70 cursor-pointer"
          >
            <ArrowPathIcon className={`h-5 w-5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="font-semibold">{isRefreshing ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg bg-red-50 hover:bg-red-600 text-red-700 hover:text-white px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 border border-red-200 hover:border-transparent"
          >
            <PowerIcon className="h-5 w-5 shrink-0" />
            <span className="font-semibold">Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
