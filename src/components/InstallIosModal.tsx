import React from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import { QrCodeBox } from './QrCodeBox.tsx';

export const InstallIosModal: React.FC = () => {
  const { installOpen, setInstallOpen } = useMadar();

  if (!installOpen) return null;

  const currentUrl =
    typeof window !== 'undefined'
      ? new URL(import.meta.env.BASE_URL, window.location.origin).href
      : 'https://jemo1417.github.io/my-project/dist/';

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm no-print"
      dir="rtl"
      onClick={() => setInstallOpen(false)}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-lg shadow-sky-500/20">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                تثبيت «مدار» على الآيفون
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تجربة تطبيق أصلي (PWA) مع دعم العمل دون إنترنت
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInstallOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <QrCodeBox value={currentUrl} size={156} />
          <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            امسح رمز QR بكاميرا الآيفون لفتح التطبيق في Safari
          </p>
          <span className="font-mono-num mt-1 rounded-lg bg-slate-200/70 px-2.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {currentUrl}
          </span>
        </div>

        <div className="space-y-3">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-3.5 w-3.5 text-sky-500" />
            خطوات التثبيت عبر متصفح Safari
          </h4>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-xs font-bold text-sky-600 dark:text-sky-400">
              1
            </div>
            <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              افتح الرابط في متصفح <strong className="text-slate-900 dark:text-white">Safari</strong> على الآيفون، ثم اضغط زر{' '}
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                <Share className="h-3 w-3" /> مشاركة
              </span>{' '}
              أسفل الشاشة.
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-xs font-bold text-sky-600 dark:text-sky-400">
              2
            </div>
            <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              مرّر القائمة واختر{' '}
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                <PlusSquare className="h-3 w-3" /> إضافة إلى الصفحة الرئيسية
              </span>
              .
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              اضغط <strong className="text-slate-900 dark:text-white">إضافة (Add)</strong> — سيظهر تطبيق «مدار» بأيقونته الخاصة على شاشتك ويعمل بملء الشاشة وحتى دون اتصال بالإنترنت.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setInstallOpen(false)}
          className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:hover:bg-sky-600"
        >
          حسناً، فهمت
        </button>
      </div>
    </div>,
    document.body
  );
};
