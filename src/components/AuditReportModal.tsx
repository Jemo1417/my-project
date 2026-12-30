import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import { generateAuditCsv, generateAuditText } from '../lib/reportGenerator.ts';

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AuditReportModal: React.FC = () => {
  const { state, readiness, auditOpen, setAuditOpen, notify } = useMadar();
  const [copied, setCopied] = useState(false);

  if (!auditOpen) return null;

  const connectedCount = state.devices.filter((d) => d.connected && !d.blocked).length;
  const blockedCount = state.devices.filter((d) => d.blocked).length;
  const totalWeeklyGb = state.devices.reduce((acc, d) => acc + d.weeklyUsageGb, 0);
  const stamp = new Date().toISOString().slice(0, 10);

  const handleDownloadTxt = () => {
    downloadBlob(
      generateAuditText(state),
      `madar-audit-report-${stamp}.txt`,
      'text/plain;charset=utf-8'
    );
    notify('تم تصدير التقرير النصي (.txt)', 'success');
  };

  const handleDownloadCsv = () => {
    downloadBlob(
      generateAuditCsv(state),
      `madar-devices-report-${stamp}.csv`,
      'text/csv;charset=utf-8'
    );
    notify('تم تصدير جدول الأجهزة (.csv) متوافق مع Excel', 'success');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generateAuditText(state));
      setCopied(true);
      notify('تم نسخ التقرير التنفيذي إلى الحافظة', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('تعذّر النسخ التلقائي', 'warning');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 backdrop-blur-sm"
      dir="rtl"
      onClick={() => setAuditOpen(false)}
    >
      <div
        className="print-only-area flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                التقرير الأمني والاستهلاكي الشامل — مدار
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                صدر بتاريخ {new Date().toLocaleString('ar-SA')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAuditOpen(false)}
            className="no-print rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-600"
          >
            <FileText className="h-3.5 w-3.5" />
            تصدير نصي (.txt)
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            تصدير Excel (.csv)
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'تم النسخ' : 'نسخ التقرير'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Printer className="h-3.5 w-3.5" />
            طباعة مباشرة
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Executive KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الجاهزية الأمنية</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {readiness.score}/{readiness.maxScore}
              </div>
              <div className="text-[11px] text-slate-500">{readiness.percentage}% محصّنة</div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الأجهزة المتصلة</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
                {connectedCount}
              </div>
              <div className="text-[11px] text-slate-500">{blockedCount} محظورة</div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الاستهلاك الأسبوعي</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {totalWeeklyGb.toFixed(1)} GB
              </div>
              <div className="text-[11px] text-slate-500">إجمالي الشبكة</div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">بوابة الراوتر</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {state.wifi.gatewayIp}
              </div>
              <div className="text-[11px] text-slate-500">
                {state.wifi.hiddenSsid ? 'شبكة مخفية' : 'شبكة ظاهرة'}
              </div>
            </div>
          </div>

          {/* Wi-Fi Summary */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h3 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">
              إعدادات الواي فاي الحالية
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-500">اسم الشبكة: </span>
                <strong className="font-mono-num text-slate-900 dark:text-white">{state.wifi.ssid}</strong>
              </div>
              <div>
                <span className="text-slate-500">التشفير: </span>
                <strong className="font-mono-num text-slate-900 dark:text-white">{state.wifi.encryption}</strong>
              </div>
              <div>
                <span className="text-slate-500">شبكة الضيوف: </span>
                <strong className="text-slate-900 dark:text-white">
                  {state.wifi.guestEnabled
                    ? `مفعّلة (${state.wifi.guestSpeedLimitMbps} Mbps)`
                    : 'معطّلة'}
                </strong>
              </div>
            </div>
          </div>

          {/* Devices Table */}
          <div>
            <h3 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">
              جدول الأجهزة المتصلة والمحظورة ({state.devices.length})
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900/70 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">الجهاز</th>
                    <th className="px-3 py-2.5 font-semibold">IP</th>
                    <th className="px-3 py-2.5 font-semibold">MAC</th>
                    <th className="px-3 py-2.5 font-semibold">الحالة</th>
                    <th className="px-3 py-2.5 font-semibold">الاستهلاك الأسبوعي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {state.devices.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                      <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                        {d.name}
                        <div className="text-[10px] text-slate-500">{d.manufacturer}</div>
                      </td>
                      <td className="font-mono-num px-3 py-2.5 text-slate-600 dark:text-slate-300">{d.ip}</td>
                      <td className="font-mono-num px-3 py-2.5 text-slate-600 dark:text-slate-300">{d.mac}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            d.blocked
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : d.connected
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {d.blocked ? 'محظور' : d.connected ? 'متصل' : 'غير متصل'}
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                        {d.weeklyUsageGb.toFixed(2)} GB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Latest Security Logs */}
          <div>
            <h3 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">
              أحدث الأحداث الأمنية
            </h3>
            <div className="space-y-2">
              {state.securityLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{log.title}</div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">{log.details}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        log.severity === 'critical'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : log.severity === 'warning'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {log.severity === 'critical'
                        ? 'حرج'
                        : log.severity === 'warning'
                        ? 'تحذير'
                        : 'معلومة'}
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString('ar-SA', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
            <Download className="h-4 w-4 shrink-0" />
            <span>
              ملف <strong className="font-mono-num">.csv</strong> يدعم ترميز UTF-8 BOM لفتح الحروف العربية بوضوح تام داخل Microsoft Excel.
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
