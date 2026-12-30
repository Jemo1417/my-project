import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Gauge,
  History,
  Play,
  Server,
  Trash2,
  Waves,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import { useMadar } from '../context/MadarContext.tsx';

type TestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'done';

const SERVERS = [
  'الرياض — الألياف الوطنية',
  'جدة — بوابة الخليج',
  'دبي — مركز الشرق الأوسط',
  'الدمام — العقدة الشرقية',
];

export const SpeedTestPage: React.FC = () => {
  const { state, addSpeedTestResult, clearSpeedHistory, notify } = useMadar();
  const [phase, setPhase] = useState<TestPhase>('idle');
  const [server, setServer] = useState(SERVERS[0]);
  const [liveSpeed, setLiveSpeed] = useState(0);
  const [ping, setPing] = useState<number | null>(null);
  const [jitter, setJitter] = useState<number | null>(null);
  const [download, setDownload] = useState<number | null>(null);
  const [upload, setUpload] = useState<number | null>(null);
  const [spark, setSpark] = useState<{ i: number; v: number }[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const startTest = () => {
    if (phase !== 'idle' && phase !== 'done') return;
    if (timerRef.current) window.clearInterval(timerRef.current);

    setPhase('ping');
    setPing(null);
    setJitter(null);
    setDownload(null);
    setUpload(null);
    setLiveSpeed(0);
    setSpark([]);

    const targetPing = Math.round(8 + Math.random() * 14);
    const targetJitter = Number((1.1 + Math.random() * 2.9).toFixed(1));
    const targetDl = Number((285 + Math.random() * 145).toFixed(1));
    const targetUl = Number((95 + Math.random() * 75).toFixed(1));

    let tick = 0;
    timerRef.current = window.setInterval(() => {
      tick += 1;

      if (tick <= 8) {
        setPhase('ping');
        setPing(Math.round(targetPing + (Math.random() - 0.5) * 6));
        setJitter(Number((targetJitter + (Math.random() - 0.5) * 0.8).toFixed(1)));
      } else if (tick === 9) {
        setPing(targetPing);
        setJitter(targetJitter);
        setPhase('download');
      } else if (tick <= 30) {
        const progress = (tick - 8) / 22;
        const eased = 1 - Math.pow(1 - progress, 2.5);
        const val = Number(
          Math.max(12, targetDl * eased + (Math.random() - 0.5) * 26).toFixed(1)
        );
        setLiveSpeed(val);
        setDownload(val);
        setSpark((prev) => [...prev.slice(-24), { i: tick, v: val }]);
      } else if (tick === 31) {
        setDownload(targetDl);
        setPhase('upload');
        setSpark([]);
      } else if (tick <= 50) {
        const progress = (tick - 30) / 20;
        const eased = 1 - Math.pow(1 - progress, 2.3);
        const val = Number(
          Math.max(6, targetUl * eased + (Math.random() - 0.5) * 14).toFixed(1)
        );
        setLiveSpeed(val);
        setUpload(val);
        setSpark((prev) => [...prev.slice(-24), { i: tick, v: val }]);
      } else {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setUpload(targetUl);
        setLiveSpeed(targetDl);
        setPhase('done');
        addSpeedTestResult({
          downloadMbps: targetDl,
          uploadMbps: targetUl,
          pingMs: targetPing,
          jitterMs: targetJitter,
          server,
        });
        notify('اكتمل فحص سرعة الإنترنت وحُفظ في السجل', 'success');
      }
    }, 100);
  };

  const maxGauge = 500;
  const gaugePct = Math.min(1, liveSpeed / maxGauge);
  const strokeDasharray = 502; // semicircle ~ pi*r (r=160)
  const strokeDashoffset = strokeDasharray * (1 - gaugePct);
  const running = phase !== 'idle' && phase !== 'done';

  const phaseLabel: Record<TestPhase, string> = {
    idle: 'جاهز للفحص',
    ping: 'جاري قياس البنق والتذبذب...',
    download: 'جاري فحص سرعة التحميل...',
    upload: 'جاري فحص سرعة الرفع...',
    done: 'اكتمل الفحص بنجاح',
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            فحص سرعة الإنترنت (Speed Test)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            محاكي تفاعلي لقياس التحميل، الرفع، البنق (Ping)، والتذبذب (Jitter) مع سجل تاريخي.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900">
          <Server className="h-3.5 w-3.5 text-sky-500" />
          <select
            value={server}
            disabled={running}
            onChange={(e) => setServer(e.target.value)}
            className="bg-transparent font-semibold text-slate-800 outline-none dark:text-slate-200"
          >
            {SERVERS.map((s) => (
              <option key={s} value={s} className="dark:bg-slate-900">
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Gauge Card */}
      <div className="surface-card bg-radar-grid flex flex-col items-center p-6 sm:p-8">
        <span className="mb-3 rounded-full bg-sky-500/10 px-3.5 py-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
          {phaseLabel[phase]}
        </span>

        {/* SVG Semicircle Gauge */}
        <div className="relative w-full max-w-sm">
          <svg viewBox="0 0 380 210" className="w-full overflow-visible">
            <defs>
              <linearGradient id="speedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="60%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <path
              d="M 30 190 A 160 160 0 0 1 350 190"
              fill="none"
              stroke="currentColor"
              strokeWidth="20"
              strokeLinecap="round"
              className="text-slate-200 dark:text-slate-800"
            />
            <path
              d="M 30 190 A 160 160 0 0 1 350 190"
              fill="none"
              stroke="url(#speedGrad)"
              strokeWidth="20"
              strokeLinecap="round"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-150"
            />
          </svg>
          <div className="absolute inset-x-0 bottom-2 text-center">
            <div className="font-mono-num text-5xl font-bold tracking-tight text-slate-900 dark:text-white">
              {liveSpeed.toFixed(1)}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold text-slate-500">
              Mbps
            </div>
          </div>
        </div>

        {/* Live Sparkline */}
        <div className="mt-4 h-16 w-full max-w-md" dir="ltr">
          {spark.length > 1 && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spark}>
                <YAxis hide domain={[0, 'dataMax + 30']} />
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={phase === 'upload' ? '#10b981' : '#0ea5e9'}
                  strokeWidth={2}
                  fill={phase === 'upload' ? 'rgba(16,185,129,0.2)' : 'rgba(14,165,233,0.2)'}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 4 Metric Pills */}
        <div className="mt-5 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-center dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <ArrowDown className="h-3.5 w-3.5 text-sky-500" /> التحميل
            </div>
            <div className="font-mono-num mt-1 text-lg font-bold text-sky-600 dark:text-sky-400">
              {download !== null ? `${download.toFixed(1)}` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">Mbps</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-center dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <ArrowUp className="h-3.5 w-3.5 text-emerald-500" /> الرفع
            </div>
            <div className="font-mono-num mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {upload !== null ? `${upload.toFixed(1)}` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">Mbps</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-center dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <Activity className="h-3.5 w-3.5 text-amber-500" /> البنق (Ping)
            </div>
            <div className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {ping !== null ? `${ping}` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">ms</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-center dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <Waves className="h-3.5 w-3.5 text-cyan-500" /> التذبذب (Jitter)
            </div>
            <div className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {jitter !== null ? `${jitter}` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">ms</div>
          </div>
        </div>

        <button
          type="button"
          onClick={startTest}
          disabled={running}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-sky-500 to-emerald-500 px-8 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {running ? (
            <>
              <Gauge className="h-4 w-4 animate-spin" />
              جاري الفحص...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              بدء فحص السرعة الآن
            </>
          )}
        </button>

        <p className="mt-3 text-[11px] text-slate-400">
          ملاحظة: الفحص يعمل كمحاكي تفاعلي لقياس الأداء وتوثيق السجل داخل التطبيق.
        </p>
      </div>

      {/* Historical Results */}
      <div className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-sky-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              السجل التاريخي للفحوصات ({state.speedHistory.length})
            </h2>
          </div>
          {state.speedHistory.length > 0 && (
            <button
              type="button"
              onClick={clearSpeedHistory}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح السجل
            </button>
          )}
        </div>

        {state.speedHistory.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            لا توجد فحوصات محفوظة بعد. اضغط «بدء فحص السرعة الآن».
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">التاريخ والوقت</th>
                  <th className="px-4 py-3 font-semibold">الخادم</th>
                  <th className="px-4 py-3 font-semibold">التحميل</th>
                  <th className="px-4 py-3 font-semibold">الرفع</th>
                  <th className="px-4 py-3 font-semibold">البنق</th>
                  <th className="px-4 py-3 font-semibold">التذبذب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.speedHistory.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {new Date(row.timestamp).toLocaleString('ar-SA', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {row.server}
                    </td>
                    <td className="font-mono-num px-4 py-3 font-bold text-sky-600 dark:text-sky-400">
                      {row.downloadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="font-mono-num px-4 py-3 font-bold text-emerald-600 dark:text-emerald-400">
                      {row.uploadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="font-mono-num px-4 py-3 text-slate-700 dark:text-slate-300">
                      {row.pingMs} ms
                    </td>
                    <td className="font-mono-num px-4 py-3 text-slate-500">
                      {row.jitterMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
