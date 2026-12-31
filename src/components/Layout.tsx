import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileBarChart2,
  Gauge,
  LayoutDashboard,
  Lock,
  Moon,
  MoonStar,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import { normalizeRouterUrl } from '../lib/routerControl.ts';
import type { NavTab } from '../types/network.ts';

interface NavItem {
  id: NavTab | 'audit';
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'نظرة عامة', shortLabel: 'الرئيسية', icon: LayoutDashboard },
  { id: 'lockdown', label: 'إدارة وإغلاق الثغرات', shortLabel: 'إغلاق الثغرات', icon: Lock },
  { id: 'wifi', label: 'إعدادات الواي فاي', shortLabel: 'الواي فاي', icon: Wifi },
  { id: 'sleep', label: 'جدولة ساعات النوم', shortLabel: 'النوم', icon: MoonStar },
  { id: 'devices', label: 'الأجهزة المتصلة', shortLabel: 'الأجهزة', icon: Smartphone },
  { id: 'usage', label: 'استهلاك البيانات', shortLabel: 'الاستهلاك', icon: BarChart3 },
  { id: 'speedtest', label: 'فحص السرعة', shortLabel: 'السرعة', icon: Gauge },
  { id: 'security', label: 'الحصن السيبراني', shortLabel: 'الأمان', icon: ShieldCheck },
  { id: 'audit', label: 'التقرير الشامل', shortLabel: 'التقرير', icon: FileBarChart2 },
];

const MOBILE_BOTTOM_ITEMS: NavItem[] = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  NAV_ITEMS[2],
  NAV_ITEMS[4],
  NAV_ITEMS[7],
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    isOnline,
    readiness,
    broadcastStatus,
    isRestartingNetwork,
    toasts,
    dismissToast,
    setAuditOpen,
    setInstallOpen,
    setSearchOpen,
    toggleSound,
    approvePendingAttempt,
    blockPendingAttempt,
    requestProtectedAction,
  } = useMadar();

  const handleNav = (id: NavTab | 'audit') => {
    if (id === 'audit') {
      setAuditOpen(true);
      return;
    }
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const wifiDown = state.wifi.broadcastPaused || isRestartingNetwork;
  const connectedCount = state.devices.filter(
    (d) => d.connected && !d.blocked && (!wifiDown || d.band === 'LAN')
  ).length;
  const routerAccess = normalizeRouterUrl(state.routerProfile.adminIp);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f3f6fb] text-slate-900 dark:bg-[#070b14] dark:text-slate-100">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 no-print">
          <WifiOff className="h-3.5 w-3.5" />
          <span>أنت غير متصل بالإنترنت — التطبيق يعمل محلياً ويحفظ جميع إعداداتك بأمان.</span>
        </div>
      )}

      <div className="flex min-h-screen w-full">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:border-l lg:border-slate-200/90 lg:bg-white lg:p-4 dark:lg:border-slate-800/90 dark:lg:bg-[#0b111f]">
          {/* Brand Logo */}
          <div className="mb-6 flex items-center gap-3 px-2 pt-1">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 shadow-lg ring-1 ring-sky-500/30 dark:from-sky-500/20 dark:to-emerald-500/20">
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="مدار" className="h-9 w-9 rounded-xl" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  مدار
                </span>
                <span className="font-mono-num rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                  Madar
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                إدارة الشبكة والحصن السيبراني
              </p>
            </div>
          </div>

          {/* Broadcast Status Mini Pill */}
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                    broadcastStatus === 'active'
                      ? 'bg-emerald-400'
                      : broadcastStatus === 'restarting'
                      ? 'bg-sky-400'
                      : broadcastStatus === 'sleep'
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    broadcastStatus === 'active'
                      ? 'bg-emerald-500'
                      : broadcastStatus === 'restarting'
                      ? 'bg-sky-500'
                      : broadcastStatus === 'sleep'
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                />
              </span>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {broadcastStatus === 'active'
                  ? 'البث نشط'
                  : broadcastStatus === 'restarting'
                  ? 'جاري إعادة التشغيل...'
                  : broadcastStatus === 'sleep'
                  ? 'وضع النوم'
                  : 'البث متوقف'}
              </span>
            </div>
            <span className="font-mono-num text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {readiness.score}/{readiness.maxScore}
            </span>
          </div>

          {/* Nav Links (8 Pages) */}
          <nav className="flex-1 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'lockdown' && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : state.security.wifiControlLocked
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {state.security.wifiControlLocked ? 'مقفل' : 'مفتوح'}
                    </span>
                  )}
                  {item.id === 'devices' && (
                    <span
                      className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {connectedCount}
                    </span>
                  )}
                  {item.id === 'security' && (
                    <span
                      className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? 'bg-white/20 text-white'
                          : readiness.score === 10
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {readiness.score}/10
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Sidebar Info */}
          <div className="mt-4 rounded-2xl border border-sky-500/20 bg-sky-500/5 p-3.5 dark:bg-sky-500/10">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <span className="flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5" />
                <span>{state.routerProfile.model}</span>
              </span>
            </div>
            <div className="font-mono-num mt-1 text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
              {routerAccess.host}
            </div>
            <div className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {state.wifi.ssid} • {state.wifi.hiddenSsid ? 'مخفية' : 'ظاهرة'}
            </div>
            <a
              href={routerAccess.baseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-sky-600"
            >
              <ExternalLink className="h-3 w-3" />
              <span>فتح لوحة الراوتر الحقيقية</span>
            </a>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 px-3 py-2.5 backdrop-blur-md sm:px-6 dark:border-slate-800/80 dark:bg-[#0b111f]/85 pt-safe">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
              {/* Mobile Brand + Search */}
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex items-center gap-2 lg:hidden">
                  <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="مدار" className="h-8 w-8 rounded-xl" />
                  <span className="text-base font-bold text-slate-900 dark:text-white">مدار</span>
                </div>

                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 transition hover:border-sky-400 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:border-sky-500 dark:hover:text-slate-200 md:w-72"
                >
                  <Search className="h-3.5 w-3.5 text-sky-500" />
                  <span className="flex-1 text-right">بحث ذكي في الأجهزة والإعدادات...</span>
                  <kbd className="font-mono-num rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    ⌘K
                  </kbd>
                </button>
              </div>

              {/* Header Quick Actions */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 sm:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  aria-label="بحث ذكي"
                >
                  <Search className="h-4 w-4" />
                </button>

                <a
                  href={routerAccess.baseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-600"
                  title={`فتح لوحة ${state.routerProfile.model} (${routerAccess.host})`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">لوحة OPPO</span>
                  <span className="sm:hidden">الراوتر</span>
                </a>

                <button
                  type="button"
                  onClick={() => setInstallOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">تثبيت على الآيفون</span>
                  <span className="sm:hidden">تثبيت</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuditOpen(true)}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FileBarChart2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>التقرير</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  title={state.security.soundEnabled ? 'كتم التنبيهات الصوتية' : 'تشغيل التنبيهات الصوتية'}
                  aria-label={state.security.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
                >
                  {state.security.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
                  aria-label="تبديل المظهر"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-slate-700" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Mobile Horizontal Quick Tab Strip for All 8 Sections */}
          <div className="no-print no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/70 bg-white/70 px-3 py-2 lg:hidden dark:border-slate-800/70 dark:bg-[#0b111f]/70">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800/80 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Complete Lockdown Active Strip */}
          {state.security.wifiControlLocked && (
            <div className="no-print border-b border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-center text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" />
                وضع الإغلاق الكامل للتحكم في الواي فاي مفعّل — جميع التعديلات محمية بقفل PIN المشفر
              </span>
            </div>
          )}

          {/* Pending New Device Alert Banner */}
          {state.pendingAttempt && (
            <div className="no-print mx-auto mt-3 w-full max-w-7xl px-3 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 shadow-sm dark:bg-amber-500/15 animate-enter">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      تنبيه فوري: محاولة اتصال جهاز جديد ({state.pendingAttempt.name})
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      الشركة: {state.pendingAttempt.manufacturer} • MAC:{' '}
                      <span className="font-mono-num">{state.pendingAttempt.mac}</span> • IP مقترح:{' '}
                      <span className="font-mono-num">{state.pendingAttempt.suggestedIp}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      requestProtectedAction(
                        `السماح للجهاز الجديد ${state.pendingAttempt?.name ?? ''}`,
                        approvePendingAttempt
                      )
                    }
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    موافقة والسماح
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      requestProtectedAction(
                        `حظر الجهاز ${state.pendingAttempt?.name ?? ''}`,
                        blockPendingAttempt
                      )
                    }
                    className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                  >
                    حظر فوري
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-8">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 backdrop-blur-md lg:hidden dark:border-slate-800/90 dark:bg-[#0b111f]/95 pb-safe">
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  active
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <div
                  className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                    active ? 'bg-sky-500/15' : ''
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toasts */}
      <div className="no-print fixed bottom-20 left-4 z-[110] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-[#0f172a]/95 animate-enter"
          >
            {toast.severity === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : toast.severity === 'critical' ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {toast.title}
              </div>
              {toast.description && (
                <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="إخفاء"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
