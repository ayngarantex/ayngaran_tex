import Image from 'next/image';
import AyngaranLogo from '@/app/ui/ayngaran-logo.jpeg';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-4">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes logo-reveal-ltr {
              0% { clip-path: inset(0 100% 0 0); opacity: 0.4; }
              55% { clip-path: inset(0 0% 0 0); opacity: 1; }
              85% { clip-path: inset(0 0% 0 0); opacity: 1; }
              100% { clip-path: inset(0 0% 0 100%); opacity: 0.4; }
            }
          `,
        }}
      />

      <div className="relative h-20 w-28 sm:h-24 sm:w-32 select-none">
        {/* Faded base logo */}
        <Image
          src={AyngaranLogo}
          alt="Ayngaran Tex"
          fill
          className="object-contain opacity-25 mix-blend-multiply"
          priority
          unoptimized
        />
        {/* Left-to-right full-opacity reveal */}
        <div
          className="absolute inset-0"
          style={{ animation: 'logo-reveal-ltr 1.4s infinite ease-in-out' }}
        >
          <Image
            src={AyngaranLogo}
            alt="Ayngaran Tex"
            fill
            className="object-contain mix-blend-multiply"
            priority
            unoptimized
          />
        </div>
      </div>

      {/* <span className="text-xs font-semibold tracking-widest uppercase text-slate-500">
        Loading...
      </span> */}
    </div>
  );
}
