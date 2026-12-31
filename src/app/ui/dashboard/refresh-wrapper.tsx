'use client';

import React, { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

const AUTO_REFRESH_IDLE_MS = 90 * 1000; // 90 seconds away/idle
const PULL_TRIGGER_PX = 50; // Damped pull distance (~100px finger drag)

export default function RefreshWrapper({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pullDistance, setPullDistance] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastActiveRef = useRef<number>(Date.now());
  const touchStartYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef<number>(0);

  const triggerRefresh = () => {
    lastActiveRef.current = Date.now();
    startTransition(() => {
      router.refresh();
    });
  };

  // Auto-refresh when returning to the app/tab after being away/idle
  useEffect(() => {
    const checkAndRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      const elapsed = Date.now() - lastActiveRef.current;
      if (elapsed >= AUTO_REFRESH_IDLE_MS) {
        triggerRefresh();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        lastActiveRef.current = Date.now();
      } else {
        checkAndRefresh();
      }
    };

    const handleFocus = () => {
      checkAndRefresh();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const isAtTop = () => {
    const winTop = typeof window !== 'undefined' ? window.scrollY <= 2 : true;
    const elTop = containerRef.current ? containerRef.current.scrollTop <= 2 : true;
    return winTop && elTop;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isPending || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[role="dialog"], .fixed.inset-0')) return;
    if (!isAtTop()) return;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || isPending || e.touches.length !== 1) return;
    if (!isAtTop()) {
      touchStartYRef.current = null;
      pullDistanceRef.current = 0;
      setPullDistance(0);
      return;
    }

    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta < -5) {
      touchStartYRef.current = null;
      pullDistanceRef.current = 0;
      setPullDistance(0);
      return;
    }

    if (delta > 10) {
      const damped = Math.min((delta - 10) * 0.5, 72);
      pullDistanceRef.current = damped;
      setPullDistance(damped);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartYRef.current === null) return;
    const pulled = pullDistanceRef.current;
    touchStartYRef.current = null;
    pullDistanceRef.current = 0;
    setPullDistance(0);

    if (pulled >= PULL_TRIGGER_PX && !isPending) {
      triggerRefresh();
    }
  };

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={className}
    >
      {(pullDistance > 0 || isPending) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-150 no-print"
          style={{ height: isPending ? 40 : Math.max(24, pullDistance) }}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 shadow-sm">
            <ArrowPathIcon
              className={`h-4 w-4 text-emerald-600 ${
                isPending ? 'animate-spin' : pullDistance >= PULL_TRIGGER_PX ? 'rotate-180 transition-transform' : ''
              }`}
            />
            <span>
              {isPending
                ? 'Refreshing latest data...'
                : pullDistance >= PULL_TRIGGER_PX
                  ? 'Release to refresh'
                  : 'Pull down to refresh'}
            </span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
