import SideNav from '@/app/ui/dashboard/sidenav';
import { LoadingProvider } from '@/app/ui/loading-context';

export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-hidden flex-col lg:h-screen lg:flex-row lg:overflow-hidden bg-slate-50 text-slate-900 print:bg-white print:h-auto print:min-h-0">
      <div className="sticky top-0 z-40 w-full flex-none lg:static lg:w-64 no-print">
        <SideNav />
      </div>
      <div className="flex-grow min-w-0 max-w-full overflow-x-hidden p-3 sm:p-5 lg:overflow-y-auto lg:p-8 bg-slate-50 print:p-0 print:bg-white print:overflow-visible">
        <LoadingProvider>
          {children}
        </LoadingProvider>
      </div>
    </div>
  );
}