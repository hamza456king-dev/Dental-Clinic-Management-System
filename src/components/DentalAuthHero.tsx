import { useState, type MouseEvent } from 'react';
import {
  Activity,
  AlignCenter,
  Baby,
  Database,
  FlaskConical,
  Layers,
  PackageCheck,
  Scan,
  Scissors,
  Sparkles,
  Wallet,
  X,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { Lang } from '../types/clinic.ts';
import royalToothEmblem from '../assets/images/royal_tooth_emblem_1797695274597.jpg';

interface DentalAuthHeroProps {
  lang: Lang;
  onEnterDemo?: () => void;
  demoBusy?: boolean;
}

interface SpecialtyNode {
  id: string;
  labelAr: string;
  labelEn: string;
  summaryAr: string;
  summaryEn: string;
  moduleTag: string;
  x: number;
  y: number;
  icon: typeof Activity;
}

interface StatusPillItem {
  id: 'ehr' | 'fefo' | 'fx' | 'sandbox';
  labelAr: string;
  labelEn: string;
  detailAr: string;
  detailEn: string;
  positionClass: string;
  icon: typeof Database;
}

const SPECIALTY_NODES: SpecialtyNode[] = [
  {
    id: 'ortho',
    labelAr: 'تقويم الأسنان',
    labelEn: 'Orthodontics',
    summaryAr: 'متابعة خطط التقويم، المراحل الدورية، وصور المقارنة داخل الملف الطبي السني.',
    summaryEn: 'Track orthodontic treatment stages, periodic visits, and comparison imagery in EHR.',
    moduleTag: 'EHR · Treatment Plans',
    x: 50,
    y: 11,
    icon: AlignCenter,
  },
  {
    id: 'implants',
    labelAr: 'زراعة الأسنان',
    labelEn: 'Implants',
    summaryAr: 'تخطيط مواقع الزرعات على المخطط ثلاثي الأبعاد مع ربط رقم الدفعة Lot والمواد.',
    summaryEn: 'Plan implant placements on the 3D odontogram with linked FEFO lot traceability.',
    moduleTag: '3D Chart · FEFO Lot',
    x: 74,
    y: 25,
    icon: Layers,
  },
  {
    id: 'endo',
    labelAr: 'علاج العصب',
    labelEn: 'Endodontics',
    summaryAr: 'توثيق القنوات الجذرية وجلسات الحشو مع خصم آلي لمواد المعالجة اللبية.',
    summaryEn: 'Record root canal sessions and pulp therapy with automatic FEFO material deduction.',
    moduleTag: 'Clinical · Consumption',
    x: 84,
    y: 48,
    icon: Activity,
  },
  {
    id: 'veneers',
    labelAr: 'تجميل الأسنان',
    labelEn: 'Veneers',
    summaryAr: 'إدارة حالات الفينير والتبييض وتقديرات التكلفة والربحية بعملتي USD و SYP.',
    summaryEn: 'Manage veneer & whitening cases with dual-currency USD/SYP quoting and margins.',
    moduleTag: 'Costing · USD / SYP',
    x: 75,
    y: 72,
    icon: Sparkles,
  },
  {
    id: 'surgery',
    labelAr: 'خلع وجراحة',
    labelEn: 'Surgery',
    summaryAr: 'سجل التنفيذ الجراحي، التنبيهات الدوائية والحساسيات، والموافقات الطبية.',
    summaryEn: 'Surgical execution logs, allergy alerts, prescriptions, and clinical consents.',
    moduleTag: 'EHR · Audit Trail',
    x: 50,
    y: 88,
    icon: Scissors,
  },
  {
    id: 'radiology',
    labelAr: 'أشعة بانورامية',
    labelEn: 'Radiology',
    summaryAr: 'حفظ محلي آمن لصور البانوراما والأشعة الذروية وربطها مباشرة بالسن والزيارة.',
    summaryEn: 'Encrypted local storage for panoramic & periapical X-rays linked to tooth records.',
    moduleTag: 'Local Vault · CBCT',
    x: 24,
    y: 71,
    icon: Scan,
  },
  {
    id: 'pedodontics',
    labelAr: 'طب أسنان الأطفال',
    labelEn: 'Pedodontics',
    summaryAr: 'تبديل فوري بين ترقيم الأسنان اللبنية والدائمة وفق معيار FDI أو Universal.',
    summaryEn: 'Instant switching between primary and permanent charts with FDI / Universal notation.',
    moduleTag: 'FDI · Primary Chart',
    x: 18,
    y: 46,
    icon: Baby,
  },
];

const STATUS_PILLS: StatusPillItem[] = [
  {
    id: 'ehr',
    labelAr: 'السجلات الإلكترونية – EHR',
    labelEn: 'Electronic Records – EHR',
    detailAr: 'ملف مريض متكامل من 9 أقسام مع مخطط أسنان ثلاثي الأبعاد وبحث فوري Ctrl+K محلياً.',
    detailEn: '9-tab patient record with interactive 3D odontogram and instant local FTS5 search.',
    positionClass: 'top-4 left-4 xl:top-7 xl:left-7',
    icon: Database,
  },
  {
    id: 'fefo',
    labelAr: 'إدارة المخزون والصلاحية – FEFO',
    labelEn: 'Inventory & Expiry – FEFO',
    detailAr: 'صرف تلقائي للدفعات الأقرب انتهاءً (First-Expired, First-Out) مع ربط مباشر بكل إجراء.',
    detailEn: 'Automatic First-Expired, First-Out lot consumption tied to every approved procedure.',
    positionClass: 'top-4 right-4 xl:top-7 xl:right-7',
    icon: PackageCheck,
  },
  {
    id: 'fx',
    labelAr: 'تعدد العملات – USD / SYP',
    labelEn: 'Multi-Currency – USD / SYP',
    detailAr: 'فوترة وصناديق نقدية وسعر صرف موثّق بالدولار والليرة السورية بدقة عشرية كاملة.',
    detailEn: 'Dual-currency invoicing, cashboxes, and dated FX snapshots in USD and SYP.',
    positionClass: 'bottom-[118px] left-4 xl:bottom-[132px] xl:left-7',
    icon: Wallet,
  },
  {
    id: 'sandbox',
    labelAr: 'وضع تجريبي معزول – Isolated Sandbox',
    labelEn: 'Isolated Sandbox Mode',
    detailAr: 'بيئة تعريفية آمنة تعمل في الذاكرة فقط دون أي تأثير على قاعدة بيانات العيادة الفعلية.',
    detailEn: 'Safe introductory sandbox running purely in memory — zero writes to your real clinic DB.',
    positionClass: 'bottom-[118px] right-4 xl:bottom-[132px] xl:right-7',
    icon: FlaskConical,
  },
];

export function DentalAuthHero({ lang, onEnterDemo, demoBusy = false }: DentalAuthHeroProps) {
  const isAr = lang === 'ar';
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [activePillId, setActivePillId] = useState<StatusPillItem['id'] | null>(null);
  const [imgError, setImgError] = useState(false);

  const activeNode = SPECIALTY_NODES.find((n) => n.id === activeNodeId) ?? null;
  const activePill = STATUS_PILLS.find((p) => p.id === activePillId) ?? null;

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Math.max(-3.5, Math.min(3.5, -relY * 6)),
      y: Math.max(-3.5, Math.min(3.5, relX * 6)),
    });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      aria-label={isAr ? 'الواجهة البصرية لنظام عيادة الأسنان' : 'Dental Clinic OS visual showcase'}
      className="relative flex min-h-[440px] lg:min-h-full flex-col justify-between overflow-hidden bg-[linear-gradient(145deg,#0B3F93_0%,#1565C0_48%,#0D47A1_100%)] text-white select-none"
    >
      {/* Subtle geometric medical constellation background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 900 760"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]"
      >
        <defs>
          <radialGradient id="constellationFade" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#90CAF9" stopOpacity="0.1" />
            <stop offset="65%" stopColor="#90CAF9" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#90CAF9" stopOpacity="0.9" />
          </radialGradient>
        </defs>
        <g stroke="url(#constellationFade)" strokeWidth="0.9" fill="none">
          <polyline points="20,120 130,80 210,190 95,240 20,120" />
          <polyline points="680,70 790,130 855,40 760,220 680,70" />
          <polyline points="720,460 865,420 820,585 690,540 720,460" />
          <polyline points="35,510 155,460 210,595 85,650 35,510" />
          <line x1="210" y1="190" x2="310" y2="110" />
          <line x1="760" y1="220" x2="650" y2="260" />
          <line x1="210" y1="595" x2="340" y2="635" />
          <line x1="690" y1="540" x2="600" y2="640" />
        </g>
        <g fill="#E3F2FD">
          <circle cx="130" cy="80" r="2.5" opacity="0.6" />
          <circle cx="210" cy="190" r="2" opacity="0.5" />
          <circle cx="95" cy="240" r="1.8" opacity="0.45" />
          <circle cx="680" cy="70" r="2.2" opacity="0.55" />
          <circle cx="790" cy="130" r="3" opacity="0.65" />
          <circle cx="855" cy="40" r="2" opacity="0.5" />
          <circle cx="760" cy="220" r="1.8" opacity="0.45" />
          <circle cx="865" cy="420" r="2.2" opacity="0.5" />
          <circle cx="820" cy="585" r="2.6" opacity="0.6" />
          <circle cx="155" cy="460" r="2" opacity="0.45" />
          <circle cx="85" cy="650" r="2.8" opacity="0.6" />
          <circle cx="340" cy="635" r="1.6" opacity="0.4" />
        </g>
      </svg>

      {/* Soft atmospheric depth lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[540px] w-[540px] rounded-full bg-[#38BDF8]/18 blur-[95px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#64B5F6]/20 blur-[80px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#082B6B]/65 blur-[90px]"
      />

      {/* Desktop 4 Corner Floating Frosted-Glass Status Pills */}
      <div className="hidden lg:block">
        {STATUS_PILLS.map((pill) => {
          const Icon = pill.icon;
          const isOpen = activePillId === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setActiveNodeId(null);
                setActivePillId(isOpen ? null : pill.id);
              }}
              dir={isAr ? 'rtl' : 'ltr'}
              className={`absolute z-30 ${pill.positionClass} inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11.5px] font-medium backdrop-blur-md transition-all duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                isOpen
                  ? 'border-white/70 bg-white/24 text-white shadow-[0_8px_30px_rgba(6,32,78,0.35)] scale-[1.03]'
                  : 'border-white/25 bg-white/12 text-white/95 hover:border-white/50 hover:bg-white/20 shadow-[0_4px_20px_rgba(6,32,78,0.22)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-[#B9ECFF]" />
              <span>{isAr ? pill.labelAr : pill.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Center Interactive Orbital Showcase Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 pt-7 pb-3 sm:px-8 lg:px-10 lg:pt-14 lg:pb-2">
        <div
          className="relative w-full max-w-[330px] sm:max-w-[440px] lg:max-w-[540px] xl:max-w-[600px] aspect-square max-h-[310px] sm:max-h-[400px] lg:max-h-[500px] flex items-center justify-center transition-transform duration-300 ease-out"
          style={{
            transform: `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          {/* SVG Orbital Light Rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 600"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="ringGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#90CAF9" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#E0F7FA" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#64B5F6" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            {/* Outer static fine orbital track connecting the 7 specialty nodes */}
            <circle
              cx="300"
              cy="300"
              r="224"
              fill="none"
              stroke="rgba(224,242,254,0.22)"
              strokeWidth="1.25"
            />
            {/* Slowly rotating dashed halo */}
            <circle
              cx="300"
              cy="300"
              r="224"
              fill="none"
              stroke="url(#ringGlow)"
              strokeWidth="1.6"
              strokeDasharray="16 22 4 22"
              className="dental-slow-spin origin-center"
              style={{ transformOrigin: '300px 300px' }}
            />
            {/* Inner subtle tilted glow ring */}
            <circle
              cx="300"
              cy="300"
              r="168"
              fill="none"
              stroke={activeNode ? 'rgba(186,230,253,0.55)' : 'rgba(186,230,253,0.2)'}
              strokeWidth={activeNode ? '1.8' : '1'}
              strokeDasharray="8 14"
              className="dental-slow-spin-reverse transition-all duration-300"
              style={{ transformOrigin: '300px 300px' }}
            />
            {/* Subtle highlight spoke line when a specialty node is active */}
            {activeNode && (
              <line
                x1="300"
                y1="300"
                x2={(activeNode.x / 100) * 600}
                y2={(activeNode.y / 100) * 600}
                stroke="rgba(224,247,250,0.65)"
                strokeWidth="1.4"
                strokeDasharray="4 5"
              />
            )}
          </svg>

          {/* Breathing radial glow behind the 3D crystal tooth */}
          <div
            aria-hidden="true"
            className={`dental-aura-breathe pointer-events-none absolute h-[52%] w-[52%] rounded-full transition-all duration-300 ${
              activeNode ? 'bg-[#7DD3FC]/35 blur-[52px]' : 'bg-[#60A5FA]/24 blur-[44px]'
            }`}
          />

          {/* Soft floating ambient light particles */}
          <span
            aria-hidden="true"
            className="dental-particle hidden sm:block absolute top-[20%] left-[24%] h-1.5 w-1.5 rounded-full bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.9)]"
          />
          <span
            aria-hidden="true"
            className="dental-particle hidden sm:block absolute bottom-[22%] right-[24%] h-1.5 w-1.5 rounded-full bg-[#B9ECFF]/85 shadow-[0_0_10px_rgba(185,236,255,0.85)]"
            style={{ animationDelay: '1.8s' }}
          />
          <span
            aria-hidden="true"
            className="dental-particle hidden sm:block absolute top-[30%] right-[19%] h-1 w-1 rounded-full bg-white/70"
            style={{ animationDelay: '3.1s' }}
          />

          {/* Centerpiece 3D Translucent Porcelain Tooth Emblem */}
          <div className="dental-hero-float relative z-10 flex h-[60%] w-[60%] items-center justify-center">
            {imgError ? (
              <div className="flex h-44 w-44 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md">
                <svg viewBox="0 0 64 64" fill="none" className="h-28 w-28" aria-hidden="true">
                  <path
                    d="M21.8 14.5C16.2 14.5 12 19 12 25.8c0 8.2 3.8 15.4 6 24.8.8 3.2 4 3.4 5.4.4l3.3-7.8c1.7-3.9 7.3-3.9 9 0l3.3 7.8c1.4 3 4.6 2.8 5.4-.4 2.2-9.4 6-16.6 6-24.8 0-6.8-4.2-11.3-9.8-11.3-3.4 0-6 1.8-8.2 1.8s-4.8-1.8-8.2-1.8z"
                    fill="rgba(255,255,255,0.92)"
                  />
                </svg>
              </div>
            ) : (
              <img
                src={royalToothEmblem}
                alt={
                  isAr
                    ? 'شعار ثلاثي الأبعاد شفاف لسن خزفي محاط بحلقات ضوئية مدارية'
                    : 'Translucent 3D porcelain tooth emblem surrounded by orbital light rings'
                }
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full select-none object-contain pointer-events-none mix-blend-lighten brightness-[1.08] contrast-[1.08] drop-shadow-[0_18px_42px_rgba(125,211,252,0.28)]"
                style={{
                  maskImage:
                    'radial-gradient(circle at 50% 50%, #000 48%, rgba(0,0,0,0.8) 64%, transparent 82%)',
                  WebkitMaskImage:
                    'radial-gradient(circle at 50% 50%, #000 48%, rgba(0,0,0,0.8) 64%, transparent 82%)',
                }}
              />
            )}
          </div>

          {/* 7 Interactive Orbital Specialty Nodes (Desktop radial positioning) */}
          <div className="hidden lg:block">
            {SPECIALTY_NODES.map((node) => {
              const Icon = node.icon;
              const isActive = activeNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onMouseEnter={() => {
                    setActivePillId(null);
                    setActiveNodeId(node.id);
                  }}
                  onFocus={() => {
                    setActivePillId(null);
                    setActiveNodeId(node.id);
                  }}
                  onClick={() => {
                    setActivePillId(null);
                    setActiveNodeId(isActive ? null : node.id);
                  }}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`group absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 focus-visible:outline-none cursor-pointer transition-transform duration-200 ${
                    isActive ? 'scale-110 z-30' : 'hover:scale-105'
                  }`}
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 ${
                      isActive
                        ? 'border-white bg-white text-[#0D47A1] shadow-[0_0_24px_rgba(186,230,253,0.75)]'
                        : 'border-white/40 bg-[#1565C0]/65 text-white shadow-[0_6px_18px_rgba(6,32,78,0.28)] group-hover:border-white/80 group-hover:bg-white/22'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                  </span>
                  <span className="text-center leading-tight drop-shadow-[0_1px_6px_rgba(7,31,74,0.85)]">
                    <span className="block text-[11px] font-semibold text-white whitespace-nowrap">
                      {isAr ? node.labelAr : node.labelEn}
                    </span>
                    <span className="block text-[9.5px] font-medium text-[#CFE9FF]/90 whitespace-nowrap">
                      {isAr ? node.labelEn : node.labelAr}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Popover Card for Specialty Node or Status Pill (Zero clutter when closed) */}
        {(activeNode || activePill) && (
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="mt-3 w-full max-w-md rounded-2xl border border-white/30 bg-[#0A2F72]/80 px-4 py-3 text-start backdrop-blur-xl shadow-[0_16px_38px_rgba(4,20,52,0.45)] transition-all duration-200 lg:absolute lg:bottom-[138px] lg:left-1/2 lg:-translate-x-1/2 lg:z-40 lg:mt-0"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  {activeNode
                    ? isAr
                      ? `${activeNode.labelAr} — ${activeNode.labelEn}`
                      : `${activeNode.labelEn} — ${activeNode.labelAr}`
                    : activePill
                      ? isAr
                        ? activePill.labelAr
                        : activePill.labelEn
                      : ''}
                </div>
                {activeNode && (
                  <div className="mt-0.5 font-mono text-[10px] text-[#9BE3FF]" dir="ltr">
                    {activeNode.moduleTag}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveNodeId(null);
                  setActivePillId(null);
                }}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="rounded-lg p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/90">
              {activeNode
                ? isAr
                  ? activeNode.summaryAr
                  : activeNode.summaryEn
                : activePill
                  ? isAr
                    ? activePill.detailAr
                    : activePill.detailEn
                  : ''}
            </p>
            {activePill?.id === 'sandbox' && onEnterDemo && (
              <button
                type="button"
                onClick={onEnterDemo}
                disabled={demoBusy}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-[#0D47A1] transition hover:bg-[#E3F2FD] disabled:opacity-60 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>
                  {demoBusy
                    ? isAr
                      ? 'جارٍ فتح الوضع التجريبي...'
                      : 'Launching Sandbox...'
                    : isAr
                      ? 'تشغيل الوضع التجريبي الآن'
                      : 'Launch Demo Sandbox Now'}
                </span>
                {isAr ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        )}

        {/* Mobile / Tablet Compact Interactive Status Pills & Specialties */}
        <div className="mt-4 w-full max-w-lg lg:hidden space-y-2.5" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="grid grid-cols-2 gap-2">
            {STATUS_PILLS.map((pill) => {
              const Icon = pill.icon;
              const isOpen = activePillId === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setActiveNodeId(null);
                    setActivePillId(isOpen ? null : pill.id);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[10.5px] font-medium backdrop-blur-md transition text-start ${
                    isOpen
                      ? 'border-white/65 bg-white/24 text-white'
                      : 'border-white/25 bg-white/10 text-white/95'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#B9ECFF]" />
                  <span className="truncate">{isAr ? pill.labelAr : pill.labelEn}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {SPECIALTY_NODES.map((node) => {
              const Icon = node.icon;
              const isActive = activeNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setActivePillId(null);
                    setActiveNodeId(isActive ? null : node.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] backdrop-blur-sm transition ${
                    isActive
                      ? 'border-white bg-white text-[#0D47A1] font-semibold'
                      : 'border-white/25 bg-white/10 text-white/90'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span className="whitespace-nowrap">{isAr ? node.labelAr : node.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Readability Scrim & Crisp Editorial Headline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#082B6B]/85 via-[#0B3D91]/40 to-transparent"
      />
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="relative z-20 px-6 pb-8 pt-4 sm:px-10 sm:pb-10 lg:px-12 lg:pb-10 text-center"
      >
        <h2
          className="text-xl sm:text-2xl xl:text-[2rem] font-bold tracking-tight text-white leading-snug"
          style={{ textWrap: 'balance' }}
        >
          {isAr
            ? 'نظام تشغيل متكامل لعيادة الأسنان'
            : 'An Integrated Operating System for Dental Clinics'}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-xs sm:text-sm xl:text-[15px] leading-relaxed text-[#E3F2FD]/92">
          {isAr
            ? 'إدارة المواعيد، المرضى، المخزون، والعمليات المالية في واجهة واحدة ذكية'
            : 'Manage appointments, patients, inventory, and finances in one intelligent interface.'}
        </p>
      </div>
    </section>
  );
}
