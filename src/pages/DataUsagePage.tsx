import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, BarChart3, HardDrive } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMadar } from '../context/MadarContext.tsx';
import { CATEGORY_META, DAY_LABELS_SHORT, HOUR_LABELS } from '../data/seedData.ts';

export const DataUsagePage: React.FC = () => {
  const { state } = useMadar();
  const [period, setPeriod] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');

  const selectedDevice = useMemo(
    () => state.devices.find((d) => d.id === selectedDeviceId) ?? null,
    [state.devices, selectedDeviceId]
  );

  const chartData = useMemo(() => {
    const sourceDevices = selectedDevice ? [selectedDevice] : state.devices;
    const labels = period === 'weekly' ? DAY_LABELS_SHORT : HOUR_LABELS;
    return labels.map((label, idx) => {
      const total = sourceDevices.reduce((sum, d) => {
        const val = period === 'weekly' ? d.weeklySeriesGb[idx] : d.dailySeriesGb[idx];
        return sum + (val ?? 0);
      }, 0);
      // Camera/IoT uploads proportionally more than regular devices
      const uploadRatio =
        selectedDevice?.category === 'camera_iot' ? 0.78 : 0.23;
      const upload = total * uploadRatio;
      const download = total - upload;
      return {
        label,
        download: Number(download.toFixed(2)),
        upload: Number(upload.toFixed(2)),
        total: Number(total.toFixed(2)),
      };
    });
  }, [state.devices, selectedDevice, period]);

  const totals = useMemo(() => {
    const dl = chartData.reduce((s, p) => s + p.download, 0);
    const ul = chartData.reduce((s, p) => s + p.upload, 0);
    return { dl, ul, total: dl + ul };
  }, [chartData]);

  const totalWeeklyNetwork = useMemo(
    () => Math.max(0.01, state.devices.reduce((s, d) => s + d.weeklyUsageGb, 0)),
    [state.devices]
  );

  const rankedDevices = useMemo(
    () => [...state.devices].sort((a, b) => b.weeklyUsageGb - a.weeklyUsageGb),
    [state.devices]
  );

  return (
    <div className="space-y-5 animate-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            استهلاك البيانات والرسوم البيانية
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            راقب حجم التحميل والرفع بالجيجابايت يومياً وأسبوعياً لإجمالي الشبكة أو لكل جهاز على حدة.
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPeriod('daily')}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                period === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              يومي
            </button>
            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                period === 'weekly'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              أسبوعي
            </button>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`rounded-lg px-3 py-1.5 transition ${
                chartType === 'bar'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              أعمدة
            </button>
            <button
              type="button"
              onClick={() => setChartType('area')}
              className={`rounded-lg px-3 py-1.5 transition ${
                chartType === 'area'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              مساحة
            </button>
          </div>
        </div>

        <select
          value={selectedDeviceId}
          onChange={(e) => setSelectedDeviceId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">إجمالي الشبكة ({state.devices.length} أجهزة)</option>
          {state.devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.ip})
            </option>
          ))}
        </select>
      </div>

      {/* Totals KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900/5 text-slate-700 dark:bg-white/10 dark:text-slate-200">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">
              الإجمالي ({period === 'weekly' ? 'أسبوعياً' : 'اليوم'})
            </div>
            <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {totals.total.toFixed(2)} GB
            </div>
          </div>
        </div>

        <div className="surface-card flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500">
            <ArrowDown className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">التحميل (Download)</div>
            <div className="font-mono-num text-2xl font-bold text-sky-600 dark:text-sky-400">
              {totals.dl.toFixed(2)} GB
            </div>
          </div>
        </div>

        <div className="surface-card flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
            <ArrowUp className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">الرفع (Upload)</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {totals.ul.toFixed(2)} GB
            </div>
          </div>
        </div>
      </div>

      {/* Main Chart Card */}
      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-sky-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {selectedDevice ? `استهلاك «${selectedDevice.name}»` : 'استهلاك إجمالي الشبكة'} (
              {period === 'weekly' ? 'آخر 7 أيام' : 'خلال اليوم'})
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              تحميل
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              رفع
            </span>
          </div>
        </div>

        <div className="h-80 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" GB"
                />
                <Tooltip
                  cursor={{ fill: 'rgba(14, 165, 233, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '14px',
                    color: '#f8fafc',
                    fontSize: '12px',
                    direction: 'rtl',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toFixed(2)} GB`,
                    name === 'download' ? 'التحميل' : 'الرفع',
                  ]}
                />
                <Bar dataKey="download" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                <Bar dataKey="upload" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="duDlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="duUlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '14px',
                    color: '#f8fafc',
                    fontSize: '12px',
                    direction: 'rtl',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toFixed(2)} GB`,
                    name === 'download' ? 'التحميل' : 'الرفع',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="download"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  fill="url(#duDlGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="upload"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#duUlGrad)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Consuming Devices Table */}
      <div className="surface-card overflow-hidden">
        <div className="border-b border-slate-200 p-5 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            جدول أكثر الأجهزة استهلاكاً
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            اضغط على أي جهاز لتصفية الرسم البياني أعلاه فوراً
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">الجهاز</th>
                <th className="px-4 py-3 font-semibold">الفئة</th>
                <th className="px-4 py-3 font-semibold">اليومي</th>
                <th className="px-4 py-3 font-semibold">الأسبوعي</th>
                <th className="px-4 py-3 font-semibold">نسبة الاستهلاك</th>
                <th className="px-4 py-3 font-semibold">السرعة اللحظية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rankedDevices.map((d) => {
                const share = Math.round((d.weeklyUsageGb / totalWeeklyNetwork) * 100);
                const active = selectedDeviceId === d.id;
                const cat = CATEGORY_META[d.category];
                return (
                  <tr
                    key={d.id}
                    onClick={() => setSelectedDeviceId(active ? 'all' : d.id)}
                    className={`cursor-pointer transition ${
                      active
                        ? 'bg-sky-500/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{d.name}</div>
                      <div className="font-mono-num text-[10px] text-slate-400">{d.ip}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                      >
                        {cat.label}
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                      {d.dailyUsageGb.toFixed(2)} GB
                    </td>
                    <td className="font-mono-num px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {d.weeklyUsageGb.toFixed(2)} GB
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[120px] items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${share}%`, backgroundColor: cat.color }}
                          />
                        </div>
                        <span className="font-mono-num w-9 text-left font-semibold text-slate-600 dark:text-slate-300">
                          {share}%
                        </span>
                      </div>
                    </td>
                    <td className="font-mono-num px-4 py-3 text-sky-600 dark:text-sky-400">
                      ↓{d.downloadMbps.toFixed(1)} ↑{d.uploadMbps.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
