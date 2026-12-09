'use client';

import { createContext, useContext, useTransition, useState, ReactNode, useCallback } from 'react';
import Image from 'next/image';
import AyngaranLogo from '@/app/ui/ayngaran-logo.jpeg';

interface LoadingContextType {
  isLoading: boolean;
  startTransition: (callback: () => void) => void;
  showLoading: () => void;
  hideLoading: () => void;
}

const LoadingContext = createContext<LoadingContextType | null>(null);

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [isPending, startTransitionReact] = useTransition();
  const [manualLoadingCount, setManualLoadingCount] = useState(0);

  const showLoading = useCallback(() => {
    setManualLoadingCount((c) => c + 1);
  }, []);

  const hideLoading = useCallback(() => {
    setManualLoadingCount((c) => Math.max(0, c - 1));
  }, []);

  const startTransition = useCallback((callback: () => void) => {
    startTransitionReact(() => {
      callback();
    });
  }, [startTransitionReact]);

  const isLoading = isPending || manualLoadingCount > 0;

  return (
    <LoadingContext.Provider value={{ isLoading, startTransition, showLoading, hideLoading }}>
      {isLoading && (
        <>
          <style dangerouslySetInnerHTML={{
            __html: `
              @keyframes loading-bar-smooth {
                0% { transform: translateX(-100%); }
                50% { transform: translateX(30%); }
                100% { transform: translateX(200%); }
              }
            `
          }} />
          {/* Top glowing progress bar for mobile & desktop */}
          <div className="fixed top-0 left-0 w-full h-[4px] bg-blue-100 z-[99999] overflow-hidden shadow-sm">
            <div 
              className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 w-2/3 rounded-full shadow-[0_0_8px_rgba(37,99,235,0.8)]" 
              style={{ animation: 'loading-bar-smooth 1.2s infinite ease-in-out' }}
            />
          </div>

          {/* Floating Processing Toast Badge (Very clear on Mobile screens) */}
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:bottom-auto sm:top-5 sm:right-6 sm:left-auto sm:translate-x-0 z-[99999] flex items-center gap-2.5 px-4 py-2 bg-white/95 text-slate-800 text-xs font-semibold rounded-full shadow-xl border border-slate-200 backdrop-blur-md pointer-events-none transition-all duration-200 animate-in fade-in">
            <div className="relative h-5 w-7 shrink-0 overflow-hidden">
              <Image
                src={AyngaranLogo}
                alt="Ayngaran Tex"
                fill
                className="object-contain opacity-25 mix-blend-multiply"
                unoptimized
              />
              <div
                className="absolute inset-0"
                style={{ animation: 'loading-bar-smooth 1.2s infinite ease-in-out' }}
              >
                <Image
                  src={AyngaranLogo}
                  alt="Ayngaran Tex"
                  fill
                  className="object-contain mix-blend-multiply"
                  unoptimized
                />
              </div>
            </div>
            <span>Processing...</span>
          </div>
        </>
      )}
      <div>
        {children}
      </div>
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    return {
      isLoading: false,
      startTransition: (cb: () => void) => cb(),
      showLoading: () => {},
      hideLoading: () => {},
    };
  }
  return ctx;
}
