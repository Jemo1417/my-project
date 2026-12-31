import React, { useMemo } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Clock,
  EyeOff,
  FileBarChart2,
  Lock,
  MoonStar,
  Power,
  RefreshCw,
  Router,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OppoRouterControlPanel } from '../components/OppoRouterControlPanel.tsx';
import { useMadar } from '../context/MadarContext.tsx';
import { CATEGORY_META, HOUR_LABELS } from '../data/seedData.ts';

function formatUptime(totalSec: number): string {
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  return `${days}ي ${hours}س ${mins}د`;
}

export const OverviewPage: React.FC = () => {
  const {
    state,
    readiness,
    sleepStatus,
    broadcastStatus,
    isRestartingNetwork,
    toggleWifiBroadcast,
    restartNetwork,
    activateCyberFortress,
    requestProtectedAction,
    setAuditOpen,
    setActiveTab,
    triggerSleepOverride,
    clearSleepOverride,
  } = useMadar();

  const wifiDown = state.wifi.broadcastPaused || isRestartingNetwork;

  const stats = useMemo(() => {
    const activeDevices = state.devices.filter(
      (d) => d.connected && !d.blocked && (!wifiDown || d.band === 'LAN')
    );
    const blockedCount = state.devices.filter((d) => d.blocked).length;
    const totalDl = wifiDown
      ? 0
      : activeDevices.reduce((sum, d) => sum + d.downloadMbps, 0);
    const totalUl = wifiDown
      ? 0
      : activeDevices.reduce((sum, d) => sum + d.uploadMbps, 0);
    const totalDailyGb = state.devices.reduce((sum, d) => sum + d.dailyUsageGb, 0);
    return {
      connectedCount: activeDevices.length,
      blockedCount,
      totalDl,
      totalUl,
      totalDailyGb,
    };
  }, [state.devices, wifiDown]);

  const hourlySeries = useMemo(() => {
    return HOUR_LABELS.map((label, idx) => {
      const gb = state.devices.reduce((acc, d) => acc + (d.dailySeriesGb[idx] ?? 0), 0);
      return {
        hour: label,
        download: Number((gb * 0.78).toFixed(2)),
        upload: Number((gb * 0.22).toFixed(2)),
      };
    });
  }, [state.devices]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {
      phone: 0,
      laptop: 0,
      tv: 0,
      gaming: 0,
      camera_iot: 0,
    };
    state.devices.forEach((d) => {
      if (!d.blocked) map[d.category] = (map[d.category] ?? 0) + 1;
    });
    return Object.entries(map).map(([key, count]) => ({
      key,
      count,
      ...CATEGORY_META[key as keyof typeof CATEGORY_META],
    }));
  }, [state.devices]);

  const isMaxSecurity = readiness.score === 10;

  return (
    <div className="space-y-5 animate-enter">
      {/* Hero Banner */}
      <section className="surface-card bg-radar-grid relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-20 -left-20 h-60 w-60 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 -bottom-20 h-60 w-60 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  broadcastStatus === 'active'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : broadcastStatus === 'restarting'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : broadcastStatus === 'sleep'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {broadcastStatus === 'active' ? (
                  <Wifi className="h-3.5 w-3.5" />
                ) : broadcastStatus === 'restarting' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : broadcastStatus === 'sleep' ? (
                  <MoonStar className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                {broadcastStatus === 'active'
                  ? 'البث نشط ومستقر'
                  : broadcastStatus === 'restarting'
                  ? 'جاري إعادة تشغيل الشبكة...'
                  : broadcastStatus === 'sleep'
                  ? 'وضع النوم التلقائي نشط'
                  : 'بث الواي فاي متوقف يدوياً'}
              </span>

              {state.wifi.hiddenSsid && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <EyeOff className="h-3.5 w-3.5" />
                  شبكة مخفية
                </span>
              )}

              {isMaxSecurity && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  حصن سيبراني 10/10
                </span>
              )}

              {state.security.wifiControlLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                  <Lock className="h-3.5 w-3.5" />
                  إغلاق كامل للتحكم
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              لوحة قيادة شبكة «<span className="ltr-num font-mono">{state.wifi.ssid}</span>»
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
              مراقبة حية للأجهزة المتصلة، سرعة التدفق، جدولة النوم الذكية، وحماية متكاملة للراوتر ضد هجمات WPS وDeauth وARP وتزوير DNS.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-wrap lg:justify-end">
            <button
              type="button"
              disabled={isRestartingNetwork}
              onClick={() =>
                requestProtectedAction('تغيير حالة بث الواي فاي', toggleWifiBroadcast)
              }
              className={`inline-flex whitespace-nowrap items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition shadow-sm disabled:cursor-not-allowed disabled:opacity-60 ${
                state.wifi.broadcastPaused
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700'
              }`}
            >
              <Power className="h-4 w-4" />
              {state.wifi.broadcastPaused ? 'تشغيل الواي فاي' : 'إيقاف الواي فاي'}
            </button>

            <button
              type="button"
              disabled={isRestartingNetwork}
              onClick={() =>
                requestProtectedAction('إعادة تشغيل الشبكة والراوتر', restartNetwork)
              }
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-2xl border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-700 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-sky-300"
            >
              <RefreshCw className={`h-4 w-4 ${isRestartingNetwork ? 'animate-spin' : ''}`} />
              {isRestartingNetwork ? 'جاري إعادة التشغيل...' : 'إعادة تشغيل الشبكة'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('lockdown')}
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-2xl bg-gradient-to-l from-rose-600 to-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-110"
            >
              <Lock className="h-4 w-4" />
              إدارة وإغلاق جميع الثغرات
            </button>

            <button
              type="button"
              onClick={() =>
                requestProtectedAction(
                  'تفعيل الحصن السيبراني الأقصى (10/10)',
                  activateCyberFortress
                )
              }
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-600 to-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-500/20 transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              {isMaxSecurity ? 'الحصن الأقصى مفعّل (10/10)' : 'تفعيل الحصن السيبراني الأقصى'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Shield className="h-4 w-4" />
              مختبر الأمن السيبراني الحي
            </button>

            <button
              type="button"
              onClick={() => setAuditOpen(true)}
              className="inline-flex whitespace-nowrap items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              <FileBarChart2 className="h-4 w-4 text-sky-500" />
              التقرير الأمني
            </button>
          </div>
        </div>

        {/* Sleep Override Bar */}
        {(sleepStatus.isGlobalSleepActive || sleepStatus.overrideActive) && (
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs">
            <span className="font-semibold text-amber-800 dark:text-amber-300">
              {sleepStatus.overrideActive
                ? 'تم تفعيل التجاوز اليدوي المؤقت لساعات النوم — البث متاح الآن.'
                : `ساعات النوم نشطة: ${sleepStatus.exemptedDeviceIds.length} أجهزة موثوقة مستثناة وتعمل باستمرار.`}
            </span>
            {sleepStatus.overrideActive ? (
              <button
                type="button"
                onClick={() =>
                  state.security.wifiControlLocked
                    ? requestProtectedAction('إنهاء التجاوز اليدوي لساعات النوم', clearSleepOverride)
                    : clearSleepOverride()
                }
                className="rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
              >
                إنهاء التجاوز
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  state.security.wifiControlLocked
                    ? requestProtectedAction('تجاوز مؤقت لساعات النوم (60 دقيقة)', () => triggerSleepOverride(60))
                    : triggerSleepOverride(60)
                }
                className="rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
              >
                تجاوز مؤقت (60 د)
              </button>
            )}
          </div>
        )}
      </section>

      {/* Real OPPO 5G CPE T2 Direct Control Strip */}
      <OppoRouterControlPanel
        variant="compact"
        onOpenFullGuide={() => setActiveTab('wifi')}
      />

      {/* KPI Grid (6 core summary cards) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {/* Broadcast Status */}
        <div className="surface-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              حالة البث
            </span>
            <Wifi
              className={`h-4 w-4 ${
                broadcastStatus === 'active'
                  ? 'text-emerald-500'
                  : broadcastStatus === 'restarting'
                  ? 'text-sky-500'
                  : broadcastStatus === 'sleep'
                  ? 'text-amber-500'
                  : 'text-rose-500'
              }`}
            />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
            {broadcastStatus === 'active'
              ? 'نشط'
              : broadcastStatus === 'restarting'
              ? 'يعيد التشغيل...'
              : broadcastStatus === 'sleep'
              ? 'وضع النوم'
              : 'متوقف'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {state.wifi.band24Enabled && state.wifi.band5Enabled
              ? '2.4GHz + 5GHz'
              : state.wifi.band5Enabled
              ? '5GHz فقط'
              : state.wifi.band24Enabled
              ? '2.4GHz فقط'
              : 'النطاقات متوقفة'}
          </div>
        </div>

        {/* Connected & Blocked */}
        <div
          className="surface-card cursor-pointer p-4 transition hover:border-sky-400"
          onClick={() => setActiveTab('devices')}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              الأجهزة المتصلة
            </span>
            <Smartphone className="h-4 w-4 text-sky-500" />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {stats.connectedCount}
          </div>
          <div className="mt-1 text-[11px] text-rose-500 font-medium">
            {stats.blockedCount} محظورة
          </div>
        </div>

        {/* Live DL Speed */}
        <div className="surface-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              سرعة التحميل
            </span>
            <ArrowDown className="h-4 w-4 text-sky-500" />
          </div>
          <div className="font-mono-num mt-2 text-xl font-bold text-sky-600 dark:text-sky-400">
            {stats.totalDl.toFixed(1)}
            <span className="ml-1 text-[11px] font-medium text-slate-400">Mbps</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">تدفق لحظي</div>
        </div>

        {/* Live UL Speed */}
        <div className="surface-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              سرعة الرفع
            </span>
            <ArrowUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="font-mono-num mt-2 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats.totalUl.toFixed(1)}
            <span className="ml-1 text-[11px] font-medium text-slate-400">Mbps</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">تدفق لحظي</div>
        </div>

        {/* Security Readiness */}
        <div
          className="surface-card cursor-pointer p-4 transition hover:border-emerald-400"
          onClick={() => setActiveTab('security')}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              الجاهزية الأمنية
            </span>
            <Shield
              className={`h-4 w-4 ${
                readiness.score === 10
                  ? 'text-emerald-500'
                  : readiness.score >= 7
                  ? 'text-sky-500'
                  : 'text-amber-500'
              }`}
            />
          </div>
          <div
            className={`font-mono-num mt-2 text-2xl font-bold ${
              readiness.score === 10
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {readiness.score}/{readiness.maxScore}
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                readiness.score === 10 ? 'bg-emerald-500' : 'bg-sky-500'
              }`}
              style={{ width: `${readiness.percentage}%` }}
            />
          </div>
        </div>

        {/* Gateway IP & Uptime */}
        <div className="surface-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              بوابة الراوتر
            </span>
            <Router className="h-4 w-4 text-slate-400" />
          </div>
          <div className="font-mono-num mt-2 text-base font-bold text-slate-900 dark:text-white">
            {state.wifi.gatewayIp}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Clock className="h-3 w-3" />
            <span className="tabular-nums">{formatUptime(state.uptimeSeconds)}</span>
          </div>
        </div>
      </section>

      {/* Main Content Split: Traffic Chart + Categories / Logs */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Live Traffic Area Chart */}
        <div className="surface-card p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                حركة البيانات اليومية (GB)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                إجمالي اليوم: <strong className="font-mono-num text-slate-800 dark:text-slate-200">{stats.totalDailyGb.toFixed(2)} GB</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('usage')}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-sky-600 transition hover:bg-sky-50 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-slate-800"
            >
              التحليل التفصيلي ←
            </button>
          </div>

          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlySeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="ovDlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="ovUlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="hour"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                    direction: 'rtl',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toFixed(2)} GB`,
                    name === 'download' ? 'تحميل' : 'رفع',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="download"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  fill="url(#ovDlGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="upload"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#ovUlGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Device Distribution */}
        <div className="surface-card p-5">
          <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-white">
            توزيع الأجهزة حسب النوع
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            إجمالي الأجهزة المسموح بها حالياً
          </p>

          <div className="space-y-3.5">
            {categoryBreakdown.map((item) => {
              const pct =
                state.devices.length > 0
                  ? Math.round((item.count / Math.max(1, state.devices.length - stats.blockedCount)) * 100)
                  : 0;
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.label}
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Row: Top Devices + Recent Security Logs */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Top Active Devices */}
        <div className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              أكثر الأجهزة نشاطاً الآن
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              إدارة الكل
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.devices
              .filter((d) => !d.blocked)
              .sort((a, b) => b.downloadMbps + b.uploadMbps - (a.downloadMbps + a.uploadMbps))
              .slice(0, 4)
              .map((d) => {
                const pausedWifiDevice = wifiDown && d.band !== 'LAN';
                return (
                <div key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {d.name}
                      </span>
                      {d.trusted && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          موثوق
                        </span>
                      )}
                      {pausedWifiDevice && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isRestartingNetwork
                              ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isRestartingNetwork ? 'إعادة تشغيل...' : 'البث متوقف'}
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {d.ip} • {d.band}
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    <div className="font-mono-num text-xs font-bold text-sky-600 dark:text-sky-400">
                      ↓ {(pausedWifiDevice ? 0 : d.downloadMbps).toFixed(1)} Mbps
                    </div>
                    <div className="font-mono-num text-[11px] text-emerald-600 dark:text-emerald-400">
                      ↑ {(pausedWifiDevice ? 0 : d.uploadMbps).toFixed(1)} Mbps
                    </div>
                  </div>
                </div>
                );
              })}
          </div>
        </div>

        {/* Recent Security Log */}
        <div className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              أحدث الأحداث الأمنية
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              فتح الحصن
            </button>
          </div>
          <div className="space-y-2.5">
            {state.securityLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-900/40"
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    log.severity === 'critical'
                      ? 'bg-rose-500/15 text-rose-500'
                      : log.severity === 'warning'
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-sky-500/15 text-sky-500'
                  }`}
                >
                  {log.severity === 'critical' ? (
                    <ShieldAlert className="h-4 w-4" />
                  ) : (
                    <Activity className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {log.title}
                    </span>
                    <span className="font-mono-num shrink-0 text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString('ar-SA', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {log.details}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
