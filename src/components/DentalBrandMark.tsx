import type { Lang } from '../types/clinic.ts';

interface DentalBrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  lang?: Lang;
  subtitle?: string;
}

export function DentalBrandMark({
  size = 'md',
  showWordmark = true,
  lang = 'ar',
  subtitle,
}: DentalBrandMarkProps) {
  const boxSize =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const titleClass =
    size === 'sm' ? 'text-sm font-bold' : size === 'lg' ? 'text-xl font-bold' : 'text-base font-bold';

  return (
    <div className="inline-flex items-center gap-3 shrink-0">
      <div
        className={`${boxSize} rounded-xl bg-gradient-to-br from-[#1686D9] to-[#35B6D2] p-2 shadow-sm shadow-[#1686D9]/20 flex items-center justify-center shrink-0`}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
          aria-hidden="true"
        >
          <path
            d="M15.6 9.5C11.2 9.5 8 13.1 8 18.4c0 6.5 2.9 12.2 4.7 19.7.6 2.5 3.1 2.7 4.2.3l2.6-6.1c1.3-3.1 5.7-3.1 7 0l2.6 6.1c1.1 2.4 3.6 2.2 4.2-.3C35.1 30.6 38 24.9 38 18.4c0-5.3-3.2-8.9-7.6-8.9-2.6 0-4.6 1.4-6.4 1.4-1.8 0-3.8-1.4-6.4-1.4z"
            fill="#FFFFFF"
          />
          <path
            d="M14.2 15.6c1.2-1.8 3.2-2.6 5.2-2.2"
            stroke="#35B6D2"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="34" cy="14" r="2.2" fill="#EBF6FD" opacity="0.9" />
        </svg>
      </div>

      {showWordmark && (
        <div className="min-w-0">
          <div className={`${titleClass} tracking-tight text-[#142D4E] whitespace-nowrap leading-tight`}>
            Dental Clinic OS
          </div>
          {subtitle ? (
            <div className="text-[11px] text-[#6D8295] truncate mt-0.5">{subtitle}</div>
          ) : (
            <div className="text-[11px] text-[#6D8295] truncate mt-0.5">
              {lang === 'ar' ? 'منصة تشغيل عيادات الأسنان' : 'Dental Operations Platform'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
