import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  Info,
  Router,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import {
  OPPO_CONNECT_IOS_URL,
  OPPO_CPE_T2_PROFILE,
  OPPO_T2_CONTROL_MAP,
  buildOppoSettingsSummary,
  normalizeRouterUrl,
} from '../lib/routerControl.ts';

interface OppoRouterControlPanelProps {
  variant?: 'full' | 'compact';
  onOpenFullGuide?: () => void;
}

export const OppoRouterControlPanel: React.FC<OppoRouterControlPanelProps> = ({
  variant = 'full',
  onOpenFullGuide,
}) => {
  const {
    state,
    updateRouterProfile,
    notify,
  } = useMadar();

  const [urlInput, setUrlInput] = useState(state.routerProfile.adminIp);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    setUrlInput(state.routerProfile.adminIp);
  }, [state.routerProfile.adminIp]);
  const [mapOpen, setMapOpen] = useState(true);
  const [activeControlId, setActiveControlId] = useState<string>(
    OPPO_T2_CONTROL_MAP[0].id
  );
  const [copiedSummary, setCopiedSummary] = useState(false);

  const normalizedIp = useMemo(
    () => normalizeRouterUrl(state.routerProfile.adminIp),
    [state.routerProfile.adminIp]
  );
  const normalizedDomain = useMemo(
    () =>
      normalizeRouterUrl(
        state.routerProfile.adminDomain || OPPO_CPE_T2_PROFILE.adminDomain,
        OPPO_CPE_T2_PROFILE.adminIp
      ),
    [state.routerProfile.adminDomain]
  );

  const liveInputPreview = useMemo(
    () => normalizeRouterUrl(urlInput),
    [urlInput]
  );

  const gatewayMismatch = state.wifi.gatewayIp !== state.routerProfile.adminIp;
  const isCustomHardenedGateway =
    normalizedIp.host !== OPPO_CPE_T2_PROFILE.adminIp;

  const handleSaveCustomAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const res = normalizeRouterUrl(urlInput);
    if (!res.valid) {
      notify('العنوان غير صالح — أدخل مثل 192.168.0.1 أو oppowifi.com', 'warning');
      return;
    }
    updateRouterProfile({
      adminIp: res.host,
    });
    setUrlInput(res.host);
    setEditOpen(false);
    if (res.hadSessionHash) {
      notify(
        'تم حفظ العنوان الأساسي بدون رمز الجلسة المؤقت',
        'info',
        `تم تثبيت ${res.baseUrl} لأن رمز #/... ينتهي تلقائياً بعد تسجيل الخروج.`
      );
    }
  };

  const handleCopySummary = async () => {
    const text = buildOppoSettingsSummary(state.wifi, state.routerProfile);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      notify('تم نسخ ملخص إعدادات OPPO 5G CPE T2', 'success');
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      notify('تعذّر النسخ إلى الحافظة', 'warning');
    }
  };

  if (variant === 'compact') {
    return (
      <section className="rounded-3xl border border-sky-500/30 bg-gradient-to-l from-sky-500/10 via-white to-emerald-500/10 p-4 shadow-sm sm:p-5 dark:from-sky-500/15 dark:via-[#0d1424] dark:to-emerald-500/10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Router className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  التحكم الفعلي في راوتر {state.routerProfile.model}
                </h2>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  لوحة مدار تعمل محلياً فقط
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                متصفح الجوال يمنع أي تطبيق ويب (HTTPS) من إرسال أوامر مباشرة إلى راوتر الشبكة المحلية (<span className="font-mono-num font-semibold" dir="ltr">{normalizedIp.host}</span>). للتحكم الفعلي بالواي فاي والأجهزة افتح لوحة الراوتر أو تطبيق OPPO الرسمي مباشرة:
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <a
              href={normalizedIp.baseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-600"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>
                فتح لوحة OPPO (<span className="font-mono-num" dir="ltr">{normalizedIp.host}</span>)
              </span>
            </a>

            <a
              href={normalizedDomain.baseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-white px-3.5 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-50 dark:bg-slate-900/70 dark:text-sky-300 dark:hover:bg-slate-800"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="font-mono-num" dir="ltr">
                {normalizedDomain.host}
              </span>
            </a>

            <a
              href={OPPO_CONNECT_IOS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>تطبيق OPPO Connect</span>
            </a>

            {onOpenFullGuide && (
              <button
                type="button"
                onClick={onOpenFullGuide}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>خريطة التحكم</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const activeControl =
    OPPO_T2_CONTROL_MAP.find((item) => item.id === activeControlId) ??
    OPPO_T2_CONTROL_MAP[0];

  return (
    <section className="space-y-4 rounded-3xl border border-sky-500/35 bg-sky-500/[0.04] p-4 sm:p-5 dark:bg-sky-500/[0.08]">
      {/* Header & Honest Explanation */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <Router className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                مركز التحكم الحقيقي — {state.routerProfile.model}
              </h2>
              <span className="font-mono-num rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300" dir="ltr">
                {normalizedIp.host}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">لماذا لا يتحكم تطبيق الويب بالراوتر مباشرة؟</strong>{' '}
              المتصفحات (Safari وChrome) تمنع أي موقع يعمل بـ <span className="font-mono-num">HTTPS</span> من إرسال أوامر إلى عنوان الراوتر الداخلي <span className="font-mono-num">HTTP ({normalizedIp.host})</span> بسبب قيود أمان المتصفح (Mixed Content وCORS)، كما أن راوتر OPPO 5G CPE T2 لا يقبل أوامر التحكم إلا من صفحته الداخلية أو تطبيق <strong>OPPO Connect</strong> الرسمي.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Wrench className="h-3.5 w-3.5 text-sky-500" />
          <span>تعديل رابط الراوتر</span>
        </button>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={normalizedIp.baseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-600"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>
            فتح لوحة OPPO مباشرة (
            <span className="font-mono-num" dir="ltr">
              {normalizedIp.host}
            </span>
            )
          </span>
        </a>

        <a
          href={normalizedDomain.baseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-white px-3.5 py-2.5 text-xs font-bold text-sky-700 transition hover:bg-sky-50 dark:bg-slate-900/70 dark:text-sky-300 dark:hover:bg-slate-800"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>
            فتح عبر <span className="font-mono-num" dir="ltr">{normalizedDomain.host}</span>
          </span>
        </a>

        <a
          href={OPPO_CONNECT_IOS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>تطبيق OPPO Connect الرسمي (آيفون)</span>
        </a>

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white dark:hover:bg-slate-800"
        >
          {copiedSummary ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-sky-500" />
          )}
          <span>{copiedSummary ? 'تم النسخ!' : 'نسخ إعدادات مدار للصقها'}</span>
        </button>

        {isCustomHardenedGateway && (
          <a
            href={`http://${OPPO_CPE_T2_PROFILE.adminIp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
            title="العنوان الافتراضي قبل تغيير LAN IP داخل الراوتر"
          >
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono-num" dir="ltr">
              192.168.0.1
            </span>
          </a>
        )}

        {gatewayMismatch && (
          <button
            type="button"
            onClick={() => updateRouterProfile({ adminIp: state.wifi.gatewayIp })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-500/25 dark:text-amber-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              مزامنة رابط الإدارة مع البوابة ({state.wifi.gatewayIp})
            </span>
          </button>
        )}
      </div>

      {/* Optional Custom Router URL Editor */}
      {editOpen && (
        <form
          onSubmit={handleSaveCustomAddress}
          className="space-y-2.5 rounded-2xl border border-sky-500/25 bg-white/80 p-3.5 dark:bg-slate-950/50"
        >
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
            عنوان لوحة الراوتر (IP أو الرابط)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              dir="ltr"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="192.168.0.1"
              className="font-mono-num flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-white hover:bg-sky-600"
            >
              حفظ العنوان
            </button>
          </div>
          {liveInputPreview.hadSessionHash && (
            <p className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                الجزء بعد <span className="font-mono-num">/#/</span> هو رمز جلسة مؤقت ينتهي بعد الخروج — سيتم حفظ الرابط الثابت{' '}
                <strong className="font-mono-num" dir="ltr">
                  {liveInputPreview.baseUrl}
                </strong>{' '}
                ليعمل معك دائماً.
              </span>
            </p>
          )}
        </form>
      )}

      {/* Interactive Complete Control Map for OPPO 5G CPE T2 */}
      <div className="rounded-2xl border border-sky-500/20 bg-white/80 p-3.5 dark:bg-slate-950/45">
        <button
          type="button"
          onClick={() => setMapOpen((v) => !v)}
          className="flex w-full items-center justify-between text-right text-xs font-bold text-slate-900 dark:text-white"
        >
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 text-sky-500" />
            <span>خريطة التحكم الكامل داخل لوحة OPPO 5G CPE T2 (خطوة بخطوة)</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              mapOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {mapOpen && (
          <div className="mt-3 space-y-3">
            {/* Control Topic Pills */}
            <div className="flex flex-wrap gap-1.5">
              {OPPO_T2_CONTROL_MAP.map((item) => {
                const active = item.id === activeControl.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveControlId(item.id)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'bg-sky-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.title}
                  </button>
                );
              })}
            </div>

            {/* Active Topic Details */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {activeControl.title}
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
                    {activeControl.menuPathAr}
                  </span>
                  <span
                    className="font-mono-num rounded-md bg-slate-200/80 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    dir="ltr"
                  >
                    {activeControl.menuPathEn}
                  </span>
                </div>
              </div>
              <ol className="mt-2.5 list-inside list-decimal space-y-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                {activeControl.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            {/* iPhone Home Screen Shortcut Tip */}
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
              <strong className="text-emerald-700 dark:text-emerald-400">
                نصيحة للتحكم السريع من الآيفون:
              </strong>{' '}
              افتح{' '}
              <span className="font-mono-num font-semibold" dir="ltr">
                http://{normalizedIp.host}
              </span>{' '}
              في Safari واضغط <strong>مشاركة ← إضافة إلى الصفحة الرئيسية</strong> ليصبح لديك أيقونة تحكم فوري بالراوتر بجانب تطبيق «مدار»، أو استخدم تطبيق <strong>OPPO Connect</strong> الرسمي.
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
